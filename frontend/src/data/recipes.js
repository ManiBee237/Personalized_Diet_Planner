// ingredients are [ { food_id, qty } ] where qty is in that food's unit
export const RECIPES = [
  {
    id: "oats_upma",
    title: "Oats Upma",
    meal_slot: ["breakfast"],
    ingredients: [
      { food_id: "oats", qty: 40 },
      { food_id: "sprouts", qty: 50 }
    ],
    tags: ["breakfast","veg","low_gi","diabetic_friendly"],
    // macros = summed from ingredients (precomputed for speed here)
    macros: { cal: 215, protein: 8, carbs: 35, fat: 3.5, sugar: 2.5, sat_fat: 0.6, fiber: 6, cholesterol_mg: 0, gi: 50 }
  },
  {
    id: "curd_chapati",
    title: "Curd + Chapati",
    meal_slot: ["lunch","dinner"],
    ingredients: [
      { food_id: "curd", qty: 150 },
      { food_id: "chapati", qty: 90 }
    ],
    tags: ["veg"],
    macros: { cal: 361, protein: 13, carbs: 49, fat: 10.3, sugar: 7, sat_fat: 3.6, fiber: 6, cholesterol_mg: 20, gi: 58 }
  },
  {
    id: "veg_plate_brown_rice",
    title: "Veg Plate (Brown Rice + Sabzi + Salad)",
    meal_slot: ["lunch","dinner"],
    ingredients: [
      { food_id: "brown_rice", qty: 180 },
      { food_id: "veg_sabzi", qty: 200 },
      { food_id: "salad", qty: 150 }
    ],
    tags: ["veg","low_gi","diabetic_friendly"],
    macros: { cal: 485, protein: 12, carbs: 84, fat: 7, sugar: 9, sat_fat: 1.2, fiber: 9.5, cholesterol_mg: 0, gi: 50 }
  },
  {
    id: "sprouts_salad",
    title: "Sprouts Salad Bowl",
    meal_slot: ["snack"],
    ingredients: [
      { food_id: "sprouts", qty: 120 },
      { food_id: "salad", qty: 100 }
    ],
    tags: ["veg","vegan","low_gi","diabetic_friendly"],
    macros: { cal: 144, protein: 11, carbs: 22, fat: 2, sugar: 6, sat_fat: 0.2, fiber: 6, cholesterol_mg: 0, gi: 35 }
  },
  {
    id: "grilled_chicken_plate",
    title: "Grilled Chicken + Brown Rice + Salad",
    meal_slot: ["lunch","dinner"],
    ingredients: [
      { food_id: "grilled_chicken", qty: 150 },
      { food_id: "brown_rice", qty: 150 },
      { food_id: "salad", qty: 120 }
    ],
    tags: ["non-veg","low_gi"],
    macros: { cal: 530, protein: 52, carbs: 40, fat: 14, sugar: 6, sat_fat: 2.3, fiber: 4, cholesterol_mg: 120, gi: 40 }
  },
  {
    id: "paneer_bhurji_chapati",
    title: "Paneer Bhurji + Chapati",
    meal_slot: ["lunch","dinner"],
    ingredients: [
      { food_id: "paneer", qty: 100 },
      { food_id: "chapati", qty: 90 }
    ],
    tags: ["veg"],
    macros: { cal: 448, protein: 25, carbs: 26, fat: 27, sugar: 7, sat_fat: 12, fiber: 5, cholesterol_mg: 70, gi: 40 }
  }
];
