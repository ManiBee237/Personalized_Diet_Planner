// src/pages/Plan.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { store } from "../lib/storage";
import { suitabilityScore, hardFilter } from "../lib/scorer";

const SLOTS = ["breakfast", "lunch", "snack", "dinner"];
const TODAY_ISO = new Date().toISOString().slice(0, 10);

// Seed sample recipes (used by fallback card)
function addSampleRecipes() {
  const samples = [
    { id: 1, title: "Oats & Milk", meal_slot: ["breakfast"], macros: { cal: 250, protein: 12, carbs: 35, fat: 6 } },
    { id: 2, title: "Grilled Chicken", meal_slot: ["lunch"], macros: { cal: 400, protein: 35, carbs: 10, fat: 12 } },
    { id: 3, title: "Vegetable Sandwich", meal_slot: ["snack"], macros: { cal: 180, protein: 8, carbs: 28, fat: 5 } },
    { id: 4, title: "Paneer Curry with Rice", meal_slot: ["dinner"], macros: { cal: 500, protein: 25, carbs: 50, fat: 15 } },
  ];
  store.set("recipes", samples);
  return samples;
}

export default function Plan() {
  const user = store.get("user");
  const recipes = store.get("recipes", []);
  const savedPlan = store.get("plan");

  const [needsRecipes, setNeedsRecipes] = useState(false);
  const [view, setView] = useState(store.get("plan_view") || "table"); // 'table' | 'cards'
  const [margin, setMargin] = useState(clampNum(store.get("plan_margin") ?? 0.08, 0, 0.3));
  const [startDate, setStartDate] = useState(
    savedPlan?.start_date && isISODate(savedPlan.start_date) ? savedPlan.start_date : TODAY_ISO
  );
  const [generated, setGenerated] = useState(savedPlan || null);

  useEffect(() => { store.set("plan_margin", margin); }, [margin]);
  useEffect(() => { store.set("plan_view", view); }, [view]);

  if (!user) return <div className="text-sm text-gray-600">Set up your profile first.</div>;

  const target = useMemo(
    () => (user?.targets ?? { calories: 2000, protein_g: 90, carbs_g: 220, fat_g: 60 }),
    [user]
  );
  const minCal = target.calories * (1 - margin);
  const maxCal = target.calories * (1 + margin);

  const indexById = useMemo(() => Object.fromEntries(recipes.map(r => [r.id, r])), [recipes]);

  // Precompute top candidates per slot (filtered + scored)
  const tops = useMemo(() => {
    const out = {};
    for (const slot of SLOTS) {
      const cands = recipes
        .filter(r => Array.isArray(r.meal_slot) && r.meal_slot.includes(slot) && hardFilter(user, r))
        .map(r => ({ ...r, score: suitabilityScore(user, r.macros) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);
      out[slot] = cands;
    }
    return out;
  }, [recipes, user]);

  const dayTotals = useMemo(() => {
    if (!generated) return [];
    return generated.days.map(day => {
      const items = SLOTS.map(s => indexById[day.slots[s]]).filter(Boolean);
      return {
        date: day.date,
        cal: sum(items, r => r?.macros?.cal),
        P: sum(items, r => r?.macros?.protein),
        C: sum(items, r => r?.macros?.carbs),
        F: sum(items, r => r?.macros?.fat),
      };
    });
  }, [generated, indexById]);

  function generate() {
    if (!hasAtLeastOneCandidatePerSlot(tops)) {
      setGenerated(null);
      setNeedsRecipes(true);
      return;
    }

    const baseDate = parseISO(startDate) ?? new Date();
    const days = [];

    // simple seeded rotation based on startDate
    const seed = [...startDate].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const rot = (arr, k) => (arr.length ? [...arr.slice(k % arr.length), ...arr.slice(0, k % arr.length)] : arr);
    const topsRot = Object.fromEntries(SLOTS.map(s => [s, rot(tops[s], seed + s.length)]));

    for (let d = 0; d < 7; d++) {
      const pick = slot => topsRot[slot][d % topsRot[slot].length] || null;
      const chosen = { breakfast: pick("breakfast"), lunch: pick("lunch"), snack: pick("snack"), dinner: pick("dinner") };

      // quick repair: nudge snack to fit band
      let cal = sumSlots(chosen, "cal");
      if (cal > maxCal && topsRot.snack.length > 0) {
        chosen.snack = [...topsRot.snack].sort((a, b) => (a.macros?.cal || 0) - (b.macros?.cal || 0))[0];
      } else if (cal < minCal && topsRot.snack.length > 0) {
        chosen.snack = [...topsRot.snack].sort((a, b) => (b.macros?.cal || 0) - (a.macros?.cal || 0))[0];
      }

      const dateISO = toISO(addDays(baseDate, d));
      days.push({
        date: dateISO,
        slots: Object.fromEntries(Object.entries(chosen).map(([k, v]) => [k, v?.id || null])),
        locks: {},
        note: "", // user-notes per day
      });
    }
    const out = { start_date: days[0].date, days };
    store.set("plan", out);
    setGenerated(out);
  }

  function clearPlan() { store.remove("plan"); setGenerated(null); }

  function savePlan(next) { setGenerated(next); store.set("plan", next); }

  function replaceCell(dayIdx, slot, nextId) {
    if (!generated) return;
    const next = structuredClone(generated);
    next.days[dayIdx].slots[slot] = nextId || null;
    savePlan(next);
  }

  function toggleLock(dayIdx, slot) {
    if (!generated) return;
    const next = structuredClone(generated);
    const prev = !!next.days[dayIdx].locks?.[slot];
    next.days[dayIdx].locks = next.days[dayIdx].locks || {};
    next.days[dayIdx].locks[slot] = !prev;
    savePlan(next);
  }

  function shuffleRow(dayIdx) {
    if (!generated || !hasAtLeastOneCandidatePerSlot(tops)) return;
    const next = structuredClone(generated);
    const day = next.days[dayIdx];

    for (const slot of SLOTS) {
      if (day.locks?.[slot]) continue;
      const list = tops[slot]; if (!list.length) continue;
      const curId = day.slots[slot];
      const pos = Math.max(0, list.findIndex(r => r.id === curId));
      const candidate = list[(pos + 1) % list.length];
      day.slots[slot] = candidate?.id ?? curId;
    }
    savePlan(next);
  }

  function rebalanceDay(dayIdx) {
    if (!generated) return;
    const next = structuredClone(generated);
    const day = next.days[dayIdx];

    let best = { slots: { ...day.slots }, cal: scoreCal(day.slots) };
    const trySwap = (slot, cmp) => {
      const list = tops[slot] || [];
      for (const cand of list) {
        if (day.locks?.[slot]) continue;
        const prev = day.slots[slot];
        day.slots[slot] = cand.id;
        const cal = scoreCal(day.slots);
        if (Math.abs(cal - target.calories) < Math.abs(best.cal - target.calories)) {
          best = { slots: { ...day.slots }, cal };
        }
        day.slots[slot] = prev;
      }
    };
    trySwap("snack"); trySwap("dinner");

    day.slots = best.slots;
    savePlan(next);
  }

  function scoreCal(slots) {
    const items = SLOTS.map(s => indexById[slots[s]]).filter(Boolean);
    return sum(items, r => r?.macros?.cal);
  }

  function shiftWeek(byDays) {
    if (!generated) return;
    const next = structuredClone(generated);
    next.days = next.days.map((d, i) => ({ ...d, date: toISO(addDays(parseISO(next.start_date) ?? new Date(), i + byDays)) }));
    next.start_date = next.days[0].date;
    savePlan(next);
    setStartDate(next.start_date);
  }

  function importJSON(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data?.days || !Array.isArray(data.days)) throw new Error("Invalid plan JSON");
        savePlan(data);
        setStartDate(data.start_date || data.days?.[0]?.date || TODAY_ISO);
      } catch (err) {
        alert("Import failed: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const totalsToday = idx => dayTotals[idx] ?? { cal: 0, P: 0, C: 0, F: 0 };
  const canGenerate = hasAtLeastOneCandidatePerSlot(tops);

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="card p-4 flex flex-col gap-4 md:flex-row md:items-end print:hidden">
        <div className="flex-1">
          <div className="text-xs font-medium text-gray-600 mb-1">Week start date</div>
          <input type="date" className="input" value={startDate} onChange={e => setStartDate(e.target.value)} />
        </div>

        <div className="flex-1">
          <div className="text-xs font-medium text-gray-600 mb-1">Calorie margin (±{Math.round(margin * 100)}%)</div>
          <div className="flex items-center gap-3">
            <input
              type="range" min={0} max={0.3} step={0.01}
              className="w-full"
              value={margin}
              onChange={e => setMargin(clampNum(parseFloat(e.target.value), 0, 0.3))}
            />
            <input
              type="number" min="0" max="0.3" step="0.01"
              className="input w-24"
              value={margin}
              onChange={e => setMargin(clampNum(parseFloat(e.target.value || "0.08"), 0, 0.3))}
            />
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Target: <b>{target.calories} kcal</b> (ok {Math.round(minCal)}–{Math.round(maxCal)} kcal)
          </p>
        </div>

        <div className="flex gap-2 md:ml-auto">
          <button onClick={generate} className="btn">Generate 7-day plan</button>
          {generated && (
            <>
              <button onClick={() => shiftWeek(-7)} className="btn btn-ghost" title="Move week back">◀︎ Week</button>
              <button onClick={() => shiftWeek(+7)} className="btn btn-ghost" title="Move week forward">Week ▶︎</button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:ml-4">
          <button
            className={`btn btn-ghost ${view === "table" ? "bg-black/5 dark:bg-white/10" : ""}`}
            onClick={() => setView("table")}
          >
            Table
          </button>
          <button
            className={`btn btn-ghost ${view === "cards" ? "bg-black/5 dark:bg.white/10" : ""}`}
            onClick={() => setView("cards")}
          >
            Cards
          </button>
          {generated && (
            <button onClick={() => window.print()} className="btn btn-ghost">Print / PDF</button>
          )}
        </div>
      </div>

      {/* Friendly fallback card */}
      {needsRecipes && (
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-6 text-center print:hidden">
          <h2 className="text-lg font-semibold text-yellow-800">Not enough recipes!</h2>
          <p className="text-sm text-yellow-700 mt-1">
            Add at least one recipe for each meal: breakfast, lunch, snack, dinner.  
            You can add them in <b>Settings</b> or load sample recipes below.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => { addSampleRecipes(); window.location.reload(); }}
              className="btn btn-brand"
            >
              Add Sample Recipes
            </button>
            <button onClick={() => setNeedsRecipes(false)} className="btn btn-ghost">Dismiss</button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!generated && <EmptyState canGenerate={canGenerate} onGenerate={generate} />}

      {/* Plan content */}
      {generated && (
        <>
          {view === "table" ? (
            <div className="overflow-x-auto rounded-2xl border relative">
              <table className="table">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="w-[110px]">Date</th>
                    {SLOTS.map(s => <th key={s} className="capitalize">{s}</th>)}
                    <th className="w-[90px] text-right">kCal</th>
                    <th className="w-[60px] text-right">P</th>
                    <th className="w-[60px] text-right">C</th>
                    <th className="w-[60px] text-right">F</th>
                    <th className="w-[160px] text-right print:hidden"></th>
                  </tr>
                </thead>
                <tbody>
                  {generated.days.map((d, idx) => {
                    const t = totalsToday(idx);
                    const inBand = within(t.cal, minCal, maxCal);
                    return (
                      <tr key={d.date} className="align-top">
                        <td className="whitespace-nowrap">
                          <div className="font-medium">{formatDay(d.date)}</div>
                          <div className="text-xs text-gray-500">{d.date}</div>
                          <div className="mt-2 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-1.5 ${inBand ? "" : ""}`}
                              style={{
                                width: `${Math.min(100, Math.round((t.cal / (target.calories || 1)) * 100))}%`,
                                background: inBand ? "var(--brand)" : "#ef4444",
                              }}
                            />
                          </div>
                        </td>

                        {SLOTS.map(slot => {
                          const curId = d.slots[slot];
                          const rec = indexById[curId];
                          const slotList = tops[slot] || [];
                          const locked = !!d.locks?.[slot];
                          return (
                            <td key={slot} className="min-w-[220px]">
                              <CellSelector
                                title={rec?.title}
                                currentId={curId}
                                options={slotList}
                                locked={locked}
                                onChange={nextId => replaceCell(idx, slot, nextId)}
                                onToggleLock={() => toggleLock(idx, slot)}
                              />
                              <div className="mt-1 flex gap-2 text-[10px] text-gray-500">
                                <Chip label="kCal" value={rec?.macros?.cal} />
                                <Chip label="P" value={rec?.macros?.protein} />
                                <Chip label="C" value={rec?.macros?.carbs} />
                                <Chip label="F" value={rec?.macros?.fat} />
                              </div>
                            </td>
                          );
                        })}

                        <td className={`text-right font-semibold ${inBand ? "text-green-600" : "text-red-600"}`}>
                          {Math.round(t.cal || 0)}
                        </td>
                        <td className="text-right">{Math.round(t.P || 0)}</td>
                        <td className="text-right">{Math.round(t.C || 0)}</td>
                        <td className="text-right">{Math.round(t.F || 0)}</td>

                        <td className="text-right print:hidden">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => rebalanceDay(idx)} className="btn btn-ghost" title="Nudge meals to hit calories">Rebalance</button>
                            <button onClick={() => shuffleRow(idx)} className="btn btn-ghost" title="Shuffle this day (keeps locked)">Shuffle</button>
                          </div>
                          <textarea
                            placeholder="Add a note…"
                            className="input mt-2 text-xs"
                            value={generated.days[idx].note || ""}
                            onChange={e => {
                              const next = structuredClone(generated);
                              next.days[idx].note = e.target.value;
                              savePlan(next);
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="print:break-inside-avoid">
                  <tr>
                    <td colSpan={SLOTS.length + 5} className="px-3 py-3 align-top">
                      <WeeklySummary dayTotals={dayTotals} target={target} margin={margin} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            // Card view (mobile-friendly)
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {generated.days.map((d, idx) => {
                const t = totalsToday(idx);
                const inBand = within(t.cal, minCal, maxCal);
                return (
                  <div key={d.date} className="card overflow-hidden">
                    <div className="p-4 border-b border-[var(--border)]">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold">{formatDay(d.date)}</div>
                          <div className="text-xs text-gray-500">{d.date}</div>
                        </div>
                        <div className={`text-sm font-semibold ${inBand ? "text-green-600" : "text-red-600"}`}>
                          {Math.round(t.cal)} kcal
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-black/10 dark:bg.white/10 overflow-hidden">
                        <div
                          className="h-1.5"
                          style={{
                            width: `${Math.min(100, Math.round((t.cal / (target.calories || 1)) * 100))}%`,
                            background: inBand ? "var(--brand)" : "#ef4444",
                          }}
                        />
                      </div>
                    </div>
                    <div className="p-4 space-y-2">
                      {SLOTS.map(slot => {
                        const curId = d.slots[slot];
                        const rec = indexById[curId];
                        const slotList = tops[slot] || [];
                        const locked = !!d.locks?.[slot];
                        return (
                          <div key={slot} className="border rounded-xl p-2">
                            <div className="flex items-center justify-between">
                              <div className="text-xs uppercase text-gray-500">{slot}</div>
                              <button onClick={() => toggleLock(idx, slot)} className="text-xs btn-ghost px-2 py-1 rounded-lg">
                                {locked ? "🔒" : "🔓"}
                              </button>
                            </div>
                            <div className="mt-1">
                              <CellSelector
                                title={rec?.title}
                                currentId={curId}
                                options={slotList}
                                locked={locked}
                                onChange={nextId => replaceCell(idx, slot, nextId)}
                                onToggleLock={() => toggleLock(idx, slot)}
                              />
                              <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-gray-500">
                                <Chip label="kCal" value={rec?.macros?.cal} />
                                <Chip label="P" value={rec?.macros?.protein} />
                                <Chip label="C" value={rec?.macros?.carbs} />
                                <Chip label="F" value={rec?.macros?.fat} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div className="flex gap-2 pt-1">
                        <button onClick={() => rebalanceDay(idx)} className="btn btn-ghost flex-1">Rebalance</button>
                        <button onClick={() => shuffleRow(idx)} className="btn btn-ghost flex-1">Shuffle</button>
                      </div>
                      <textarea
                        placeholder="Add a note…"
                        className="input text-xs"
                        value={generated.days[idx].note || ""}
                        onChange={e => {
                          const next = structuredClone(generated);
                          next.days[idx].note = e.target.value;
                          savePlan(next);
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 print:hidden">
            <button onClick={() => downloadJSON(generated, "diet-plan.json")} className="btn btn-ghost">Download JSON</button>
            <label className="btn btn-ghost cursor-pointer">
              <input type="file" accept="application/json" className="hidden" onChange={importJSON} />
              Import JSON
            </label>
            <button onClick={clearPlan} className="btn btn-ghost">Clear Plan</button>
            <div className="sm:ml-auto text-xs text-gray-500 self-center">
              Tip: click a meal to swap or lock it. Use <span className="font-mono">Rebalance</span> or <span className="font-mono">Shuffle</span> for each day.
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Small Components ---------- */

function EmptyState({ canGenerate, onGenerate }) {
  return (
    <div className="card p-6 text-center print:hidden">
      <div className="text-lg font-semibold">No plan yet</div>
      <p className="text-sm text-gray-600 mt-1">
        You can generate a 7-day plan once you have at least one recipe for each meal.
        If you’re testing, use <b>Add Sample Recipes</b> from the warning card.
      </p>
      <div className="mt-4">
        <button onClick={onGenerate} className="btn disabled:opacity-50" disabled={!canGenerate}>
          Generate 7-day plan
        </button>
      </div>
      {!canGenerate && (
        <p className="text-xs text-red-600 mt-3">
          Add at least one suitable recipe for each slot (breakfast, lunch, snack, dinner).
        </p>
      )}
    </div>
  );
}

function Chip({ label, value }) {
  return (
    <span className="chip">
      <span className="opacity-70">{label}</span>
      <span className="font-medium">{fmtNum(value)}</span>
    </span>
  );
}

function WeeklySummary({ dayTotals, target, margin }) {
  if (!dayTotals?.length) return null;
  const sums = dayTotals.reduce(
    (acc, d) => ({ cal: acc.cal + (d?.cal || 0), P: acc.P + (d?.P || 0), C: acc.C + (d?.C || 0), F: acc.F + (d?.F || 0) }),
    { cal: 0, P: 0, C: 0, F: 0 }
  );

  const avg = { cal: sums.cal / dayTotals.length, P: sums.P / dayTotals.length, C: sums.C / dayTotals.length, F: sums.F / dayTotals.length };
  const minCal = target.calories * (1 - margin), maxCal = target.calories * (1 + margin);
  const ok = within(avg.cal, minCal, maxCal);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-[var(--border)] p-3">
        <div className="text-sm font-semibold mb-1">Daily Averages (7-day)</div>
        <div className="text-xs text-gray-500 mb-3">
          Target {target.calories} kcal/day (ok {Math.round(minCal)}–{Math.round(maxCal)})
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge label="kCal" value={avg.cal} highlight={ok} />
          <Badge label="P" value={avg.P} />
          <Badge label="C" value={avg.C} />
          <Badge label="F" value={avg.F} />
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border)] p-3">
        <div className="text-sm font-semibold mb-2">Progress vs Target</div>
        <Progress label="kCal" value={avg.cal} max={target.calories} />
        <Progress label="Protein" value={avg.P} max={target.protein_g} />
        <Progress label="Carbs" value={avg.C} max={target.carbs_g} />
        <Progress label="Fat" value={avg.F} max={target.fat_g} />
      </div>
    </div>
  );
}

function Badge({ label, value, highlight }) {
  const cls = highlight ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-50 text-gray-700 border-gray-200";
  return (
    <span className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 text-sm ${cls}`}>
      <span className="text-xs opacity-70">{label}</span>
      <span className="font-semibold">{fmtNum(value)}</span>
    </span>
  );
}

function Progress({ label, value, max }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className="mb-2">
      <div className="flex justify-between text-[11px] mb-1">
        <span className="opacity-80">{label}</span>
        <span className="opacity-70">{fmtNum(value)} / {fmtNum(max)}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: "var(--brand)" }} />
      </div>
    </div>
  );
}

function CellSelector({ title, currentId, options, locked, onChange, onToggleLock }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <button
          ref={btnRef}
          onClick={() => setOpen(v => !v)}
          className="px-3 py-1.5 rounded-lg border w-full text-left hover:bg-black/5 dark:hover:bg.white/10"
          title={title || "Select"}
        >
          {title || <span className="opacity-50">Select…</span>}
        </button>
        <button
          onClick={onToggleLock}
          className={`px-2 py-1 rounded-lg border text-xs ${locked ? "bg-yellow-50 border-yellow-200 text-yellow-700" : ""}`}
          title={locked ? "Unlock" : "Lock this meal"}
        >
          {locked ? "🔒" : "🔓"}
        </button>
      </div>

      {open && (
        <div className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-xl border bg-[var(--panel)] shadow">
          <button
            className={`block w-full text-left px-3 py-2 text-sm hover:bg-black/5 dark:hover:bg.white/10 ${!currentId ? "bg-black/5 dark:bg.white/10" : ""}`}
            onClick={() => { onChange(null); setOpen(false); }}
          >
            — None —
          </button>
          {options.map(opt => (
            <button
              key={opt.id}
              className={`block w-full text-left px-3 py-2 text-sm hover:bg-black/5 dark:hover:bg.white/10 ${
                currentId === opt.id ? "bg-black/5 dark:bg.white/10" : ""
              }`}
              onClick={() => { onChange(opt.id); setOpen(false); }}
              title={opt.title}
            >
              <div className="font-medium">{opt.title}</div>
              <div className="text-[11px] opacity-70">
                {fmtNum(opt?.macros?.cal)} kcal · P{fmtNum(opt?.macros?.protein)} C{fmtNum(opt?.macros?.carbs)} F{fmtNum(opt?.macros?.fat)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Helpers ---------- */
function sum(arr, pluck) { return arr.reduce((a, x) => a + (toNum(pluck(x)) || 0), 0); }
function sumSlots(chosen, key) {
  return Object.values(chosen).filter(Boolean).reduce((a, r) => a + (toNum(r?.macros?.[key]) || 0), 0);
}
function toNum(n) { return typeof n === "number" && !isNaN(n) ? n : 0; }
function fmtNum(n, d = 0) { const v = toNum(n); return Number.isFinite(v) ? v.toFixed(d) : "-"; }
function clampNum(n, min, max) { const v = isNaN(n) ? min : n; return Math.max(min, Math.min(max, v)); }
function within(x, lo, hi) { return x >= lo && x <= hi; }
function parseISO(s) { if (!isISODate(s)) return null; const [y,m,d]=s.split("-").map(z=>parseInt(z,10)); return new Date(y, m-1, d); }
function toISO(dt) { const y=dt.getFullYear(); const m=String(dt.getMonth()+1).padStart(2,"0"); const d=String(dt.getDate()).padStart(2,"0"); return `${y}-${m}-${d}`; }
function addDays(dt,n){ const x=new Date(dt.getTime()); x.setDate(x.getDate()+n); return x; }
function isISODate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || ""); }
function formatDay(iso){ try{ const dt=parseISO(iso) ?? new Date(); return dt.toLocaleDateString(undefined,{ weekday:"short" }); } catch { return iso; } }
function hasAtLeastOneCandidatePerSlot(tops){ return SLOTS.every(s => (tops[s]?.length || 0) > 0); }
function downloadJSON(obj, name) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
