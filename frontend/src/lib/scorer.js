// Scoring utilities for suitability 0..1 with condition-aware penalties.
// Exports: bmi, suitabilityScore, scoreWithParts, hardFilter

export function bmi(user) {
  return user?.weight_kg && user?.height_cm
    ? user.weight_kg / ((user.height_cm / 100) ** 2)
    : 24;
}

function actBoost(user) {
  const a = user?.activity_level || "light";
  return a === "active" ? 0.05 : a === "moderate" ? 0.03 : 0;
}

function getTargets(user) {
  const t = user?.targets || {};
  return {
    calories: Number.isFinite(t.calories) ? t.calories : 2000,
    protein_g: Number.isFinite(t.protein_g) ? t.protein_g : 80,
    carbs_g: Number.isFinite(t.carbs_g) ? t.carbs_g : 220,
    fat_g: Number.isFinite(t.fat_g) ? t.fat_g : 60,
  };
}

function safeMacros(m = {}) {
  return {
    cal:           Number.isFinite(m.cal) ? m.cal : 0,
    protein:       Number.isFinite(m.protein) ? m.protein : 0,
    carbs:         Number.isFinite(m.carbs) ? m.carbs : 0,
    fat:           Number.isFinite(m.fat) ? m.fat : 0,
    sugar:         Number.isFinite(m.sugar) ? m.sugar : 0,
    sat_fat:       Number.isFinite(m.sat_fat) ? m.sat_fat : 0,
    fiber:         Number.isFinite(m.fiber) ? m.fiber : 0,
    cholesterol_mg:Number.isFinite(m.cholesterol_mg) ? m.cholesterol_mg : 0,
    gi:            Number.isFinite(m.gi) ? m.gi : 55,
  };
}

// Simple final score 0..1
export function suitabilityScore(user, macros) {
  const { total } = scoreWithParts(user, macros);
  return total;
}

// Detailed score + breakdown parts for “Why this meal?”
export function scoreWithParts(user, macros) {
  const m = safeMacros(macros);
  const t = getTargets(user);

  // Base: closeness to targets (bigger diffs → lower base)
  const diffCal = Math.abs(m.cal - t.calories);
  const diffP   = Math.abs(m.protein - t.protein_g);
  const diffC   = Math.abs(m.carbs - t.carbs_g);
  const diffF   = Math.abs(m.fat - t.fat_g);
  const base = Math.max(0, 1 - (diffCal/800 + diffP/60 + diffC/150 + diffF/50));

  // Penalties
  const conditions = new Set(user?.conditions || []);
  let penDiab = 0, penChol = 0, penCal = 0;

  if (conditions.has("type2_diabetes")) {
    // sugar and GI sensitivity
    penDiab -= Math.min(0.5,
      (m.sugar/50) * 0.4 + Math.max(0, (m.gi - 55) / 40) * 0.3
    );
  }

  if (conditions.has("hypercholesterolemia")) {
    // sat fat and cholesterol sensitivity
    penChol -= Math.min(0.5,
      (m.sat_fat/20) * 0.35 + (m.cholesterol_mg/300) * 0.35
    );
  }

  // Over-calorie soft penalty
  penCal -= Math.min(0.2, Math.max(0, (m.cal - t.calories) / 1200) * 0.2);

  const boost = actBoost(user);
  const total = clamp01(base + penDiab + penChol + penCal + boost);

  const parts = [
    { label: "+ Base (targets match)", value: +base },
    { label: "- Diabetes (sugar/GI)", value: +penDiab },
    { label: "- Cholesterol (sat fat/chol)", value: +penChol },
    { label: "- Over-calorie", value: +penCal },
    { label: "+ Activity boost", value: +boost },
  ];

  return { total, parts };
}

// Hard filters before scoring (diet, allergies via tags)
export function hardFilter(user, recipe) {
  const diet = user?.diet || "veg";
  const tags = new Set(recipe?.tags || []);
  if (diet === "veg" && !tags.has("veg")) return false;
  if (diet === "vegan" && !tags.has("vegan")) return false;

  const allergies = new Set((user?.allergies || []).map(a => String(a).toLowerCase()));
  if ([...allergies].some(a => tags.has(a))) return false;

  return true;
}

function clamp01(x){ return Math.max(0, Math.min(1, x)); }
