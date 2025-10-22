import { useEffect, useMemo, useState } from "react";
import { store } from "../lib/storage";
import { toCSV } from "../lib/utils";

/**
 * Grocery.jsx
 * - Aggregates ingredients from the current plan into a grocery list
 * - UX: search, sort, purchased check, inline qty edits, custom items
 * - Export CSV, Copy CSV, Print, Reset
 * - Persists state in localStorage (dp_grocery_* keys via store helper)
 */

const SLOTS = ["breakfast", "lunch", "snack", "dinner"];
const OV_KEY = "grocery_overrides";   // { [foodId]: number }
const CK_KEY = "grocery_checked";     // string[] of foodIds (including custom IDs)
const CU_KEY = "grocery_custom";      // [{id,name,qty,unit}]
const UI_KEY = "grocery_ui";          // { sortKey, sortDir, search, hidePurchased, round }

export default function Grocery() {
  const plan = store.get("plan");
  const recipes = store.get("recipes", []);
  const foods = store.get("foods", []);

  // ----- Guard -----
  if (!plan) {
    return (
      <div className="text-sm text-gray-600">
        Generate a plan first (see <b>Plan</b> tab). Your grocery list will appear here.
      </div>
    );
  }

  // ----- Local state (persisted UI) -----
  const [ui, setUI] = useState(() =>
    store.get(UI_KEY, {
      sortKey: "name",   // name | qty | unit
      sortDir: "asc",    // asc | desc
      search: "",
      hidePurchased: false,
      round: 1,          // 1 = 0.1 precision; 0 = raw; 5 = nearest 5, etc.
    })
  );
  useEffect(() => store.set(UI_KEY, ui), [ui]);

  const [overrides, setOverrides] = useState(() => store.get(OV_KEY, {}));
  useEffect(() => store.set(OV_KEY, overrides), [overrides]);

  const [checked, setChecked] = useState(() => new Set(store.get(CK_KEY, [])));
  useEffect(() => store.set(CK_KEY, [...checked]), [checked]);

  const [customItems, setCustomItems] = useState(() => store.get(CU_KEY, []));
  useEffect(() => store.set(CU_KEY, customItems), [customItems]);

  // ----- Build grocery from plan -----
  const recipeIndex = useMemo(
    () => Object.fromEntries(recipes.map((r) => [r.id, r])),
    [recipes]
  );
  const foodIndex = useMemo(
    () => Object.fromEntries(foods.map((f) => [f.id, f])),
    [foods]
  );

  const baseRows = useMemo(() => {
    const need = new Map(); // id -> { name, unit, qty }

    for (const day of plan.days) {
      for (const slot of SLOTS) {
        const rid = day.slots[slot];
        if (!rid) continue;
        const r = recipeIndex[rid];
        if (!r) continue;

        for (const ing of r.ingredients) {
          const f = foodIndex[ing.food_id];
          if (!f) continue;
          const key = f.id;
          const cur = need.get(key) || { id: key, name: f.name, unit: f.unit, qty: 0 };
          cur.qty += ing.qty;
          need.set(key, cur);
        }
      }
    }

    // Apply overrides (edits)
    for (const [fid, newQty] of Object.entries(overrides)) {
      if (!need.has(fid)) continue;
      need.get(fid).qty = parseFloat(newQty) || 0;
    }

    // Attach custom user-added items
    for (const ci of customItems) {
      const key = ci.id;
      const cur = need.get(key) || { id: key, name: ci.name, unit: ci.unit || "", qty: 0, _custom: true };
      cur.qty += parseFloat(ci.qty) || 0;
      cur._custom = true;
      need.set(key, cur);
    }

    return [...need.values()];
  }, [plan, recipeIndex, foodIndex, overrides, customItems]);

  // ----- UI helpers -----
  const roundedRows = useMemo(() => {
    const r = ui.round;
    const rounder = (v) => {
      if (!r) return v; // 0 = raw
      if (r === 1) return Math.round(v * 10) / 10; // 0.1 precision
      return Math.round(v / r) * r;                // nearest N (5, 10, etc.)
    };
    return baseRows.map((row) => ({ ...row, qty: rounder(row.qty) }));
  }, [baseRows, ui.round]);

  const filteredRows = useMemo(() => {
    const q = ui.search.trim().toLowerCase();
    let rows = roundedRows.filter((r) => (q ? r.name.toLowerCase().includes(q) : true));
    if (ui.hidePurchased) rows = rows.filter((r) => !checked.has(r.id));
    return rows.sort((a, b) => compare(a, b, ui.sortKey, ui.sortDir));
  }, [roundedRows, ui.search, ui.hidePurchased, ui.sortKey, ui.sortDir, checked]);

  const totals = useMemo(() => {
    // Sum by unit
    const t = new Map();
    for (const r of roundedRows) {
      const key = r.unit || "";
      t.set(key, (t.get(key) || 0) + (r.qty || 0));
    }
    return [...t.entries()].map(([unit, qty]) => ({ unit, qty }));
  }, [roundedRows]);

  // ----- Actions -----
  const toggleChecked = (id) => {
    const next = new Set(checked);
    next.has(id) ? next.delete(id) : next.add(id);
    setChecked(next);
  };

  const markAll = () => {
    const next = new Set(checked);
    for (const r of filteredRows) next.add(r.id);
    setChecked(next);
  };
  const clearPurchased = () => setChecked(new Set());

  const onEditQty = (id, nextQty) => {
    setOverrides((prev) => ({ ...prev, [id]: nextQty }));
  };

  const onDeleteCustom = (id) => {
    setCustomItems((prev) => prev.filter((x) => x.id !== id));
    setOverrides((prev) => {
      const n = { ...prev };
      delete n[id];
      return n;
    });
    setChecked((prev) => {
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
  };

  const onAddCustom = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = (form.get("name") || "").toString().trim();
    const qty  = parseFloat(form.get("qty") || "0");
    const unit = (form.get("unit") || "").toString().trim();
    if (!name || !qty) return;
    const id = `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${Date.now()}`;
    setCustomItems((prev) => [...prev, { id, name, qty, unit }]);
    e.currentTarget.reset();
  };

  const exportCSV = () => {
    const csv = toCSV(
      roundedRows.map((r) => ({ name: r.name, qty: r.qty, unit: r.unit })),
      ["name", "qty", "unit"]
    );
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: "grocery.csv" });
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const copyCSV = async () => {
    try {
      const csv = toCSV(
        roundedRows.map((r) => ({ name: r.name, qty: r.qty, unit: r.unit })),
        ["name", "qty", "unit"]
      );
      await navigator.clipboard.writeText(csv);
      alert("Copied CSV to clipboard");
    } catch {
      alert("Copy failed. Your browser may block clipboard access.");
    }
  };

  const printList = () => {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    const rows = roundedRows
      .map((r) => `<tr><td>${escapeHtml(r.name)}</td><td>${r.qty}</td><td>${r.unit || ""}</td></tr>`)
      .join("");
    w.document.write(`
      <html><head><title>Grocery List</title>
      <style>
        body{font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,Arial;padding:20px}
        table{border-collapse:collapse;width:100%}
        th,td{border:1px solid #ddd;padding:8px;text-align:left}
        th{background:#f3f4f6}
        h1{font-size:18px;margin-bottom:10px}
      </style>
      </head><body>
      <h1>Grocery List</h1>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Unit</th></tr></thead>
      <tbody>${rows}</tbody></table>
      </body></html>
    `);
    w.document.close();
    w.focus();
    w.print();
  };

  const resetList = () => {
    setOverrides({});
    setChecked(new Set());
    setCustomItems([]);
    alert("Grocery list reset. It now reflects the current plan totals.");
  };

  // ----- Render -----
  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          placeholder="Search items..."
          className="rounded-xl border px-3 py-2"
          value={ui.search}
          onChange={(e) => setUI((s) => ({ ...s, search: e.target.value }))}
        />

        <select
          className="rounded-xl border px-3 py-2"
          value={ui.sortKey}
          onChange={(e) => setUI((s) => ({ ...s, sortKey: e.target.value }))}
        >
          <option value="name">Sort: Name</option>
          <option value="qty">Sort: Quantity</option>
          <option value="unit">Sort: Unit</option>
        </select>

        <select
          className="rounded-xl border px-3 py-2"
          value={ui.sortDir}
          onChange={(e) => setUI((s) => ({ ...s, sortDir: e.target.value }))}
        >
          <option value="asc">Asc</option>
          <option value="desc">Desc</option>
        </select>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={ui.hidePurchased}
            onChange={(e) => setUI((s) => ({ ...s, hidePurchased: e.target.checked }))}
          />
          Hide purchased
        </label>

        <select
          className="rounded-xl border px-3 py-2"
          value={ui.round}
          onChange={(e) => setUI((s) => ({ ...s, round: parseFloat(e.target.value) }))}
          title="Quantity rounding"
        >
          <option value={0}>Rounding: None</option>
          <option value={1}>Rounding: 0.1</option>
          <option value={5}>Rounding: 5</option>
          <option value={10}>Rounding: 10</option>
        </select>

        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={exportCSV} className="px-3 py-2 rounded-xl border">Export CSV</button>
          <button onClick={copyCSV} className="px-3 py-2 rounded-xl border">Copy CSV</button>
          <button onClick={printList} className="px-3 py-2 rounded-xl border">Print</button>
          <button onClick={markAll} className="px-3 py-2 rounded-xl border">Mark all</button>
          <button onClick={clearPurchased} className="px-3 py-2 rounded-xl border">Clear purchased</button>
          <button onClick={resetList} className="px-3 py-2 rounded-xl border">Reset</button>
        </div>
      </div>

      {/* Totals */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
        {totals.map((t) => (
          <span key={t.unit || "unitless"} className="rounded-lg bg-gray-100 px-2 py-1">
            Total {t.unit || "unitless"}: <b>{fmt(t.qty)}</b>
          </span>
        ))}
        <span className="rounded-lg bg-gray-100 px-2 py-1">
          Items: <b>{roundedRows.length}</b>
        </span>
      </div>

      {/* List */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="[&>th]:px-3 [&>th]:py-2 bg-gray-100 text-left">
              <th>✓</th>
              <th>Item</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Type</th>
              <th className="w-1">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((r) => {
              const isChecked = checked.has(r.id);
              return (
                <tr key={r.id} className="[&>td]:px-3 [&>td]:py-2 border-b">
                  <td>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleChecked(r.id)}
                      title="Mark purchased"
                    />
                  </td>
                  <td className={isChecked ? "line-through text-gray-400" : ""}>{r.name}</td>
                  <td className="align-middle">
                    <InlineQty
                      value={overrides[r.id] ?? r.qty}
                      onChange={(v) => onEditQty(r.id, v)}
                    />
                  </td>
                  <td>{r.unit || ""}</td>
                  <td>
                    {r._custom ? (
                      <span className="rounded-md bg-amber-50 px-2 py-1 text-amber-700 text-xs">custom</span>
                    ) : (
                      <span className="rounded-md bg-gray-50 px-2 py-1 text-gray-600 text-xs">plan</span>
                    )}
                  </td>
                  <td>
                    {r._custom ? (
                      <button
                        onClick={() => onDeleteCustom(r.id)}
                        className="text-xs text-red-600 underline"
                        title="Remove custom item"
                      >
                        delete
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-gray-500">
                  No items match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add custom item */}
      <form onSubmit={onAddCustom} className="rounded-xl border p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs mb-1">Item name</label>
          <input name="name" className="rounded-xl border px-3 py-2" placeholder="e.g., Eggs" required />
        </div>
        <div>
          <label className="block text-xs mb-1">Qty</label>
          <input name="qty" type="number" step="0.1" className="rounded-xl border px-3 py-2 w-28" required />
        </div>
        <div>
          <label className="block text-xs mb-1">Unit</label>
          <input name="unit" className="rounded-xl border px-3 py-2 w-28" placeholder="g / pcs" />
        </div>
        <button className="px-4 py-2 rounded-xl bg-black text-white">Add item</button>
        <p className="text-xs text-gray-500 ml-auto">
          Custom items are saved locally and included in exports.
        </p>
      </form>
    </div>
  );
}

// ---------- Small Components / Utils ----------

function InlineQty({ value, onChange }) {
  const [val, setVal] = useState(value ?? 0);
  useEffect(() => setVal(value ?? 0), [value]);

  // Debounce save for better typing UX
  useEffect(() => {
    const id = setTimeout(() => onChange(val), 250);
    return () => clearTimeout(id);
  }, [val]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <input
      type="number"
      step="0.1"
      className="rounded-lg border px-2 py-1 w-28"
      value={val}
      onChange={(e) => setVal(parseFloat(e.target.value || "0"))}
      title="Edit quantity"
    />
  );
}

function compare(a, b, key, dir) {
  const s = dir === "asc" ? 1 : -1;
  if (key === "qty") return s * ((a.qty || 0) - (b.qty || 0));
  if (key === "unit") return s * (a.unit || "").localeCompare(b.unit || "");
  return s * (a.name || "").localeCompare(b.name || "");
}

function fmt(n) {
  if (n == null) return "";
  return Math.round(n * 10) / 10;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
