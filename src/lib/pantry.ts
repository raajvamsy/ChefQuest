/** What people commonly have in an Indian kitchen, grouped the way they think about it. */
export const PANTRY: { group: string; items: string[] }[] = [
  { group: "Vegetables", items: ["Onion", "Tomato", "Potato", "Green chilli", "Ginger", "Garlic", "Coriander leaves", "Curry leaves", "Carrot", "Beans", "Capsicum", "Cabbage", "Cauliflower", "Brinjal", "Okra", "Spinach", "Methi leaves", "Green peas", "Bottle gourd", "Drumstick", "Mushroom", "Sweet corn", "Cucumber", "Lemon", "Coconut"] },
  { group: "Dairy and eggs", items: ["Eggs", "Milk", "Curd", "Paneer", "Butter", "Cream", "Cheese"] },
  { group: "Rice, flours and grains", items: ["Rice", "Basmati rice", "Wheat flour", "Rava", "Poha", "Besan", "Maida", "Bread", "Vermicelli", "Oats", "Ragi flour", "Dosa batter"] },
  { group: "Dals and beans", items: ["Toor dal", "Moong dal", "Chana dal", "Urad dal", "Masoor dal", "Chickpeas", "Rajma", "Peanuts"] },
  { group: "Meat and fish", items: ["Chicken", "Mutton", "Fish", "Prawns"] },
  { group: "Masalas and extras", items: ["Garam masala", "Coriander powder", "Sambar powder", "Tamarind", "Jaggery", "Cashews", "Ghee", "Soy sauce", "Tomato ketchup"] },
];

export const UTENSILS = ["Kadai", "Frying pan", "Tawa", "Pressure cooker", "Pot", "Mixer grinder", "Idli steamer", "Oven", "Microwave", "Air fryer", "Rice cooker", "Sandwich toaster"];
export const DEFAULT_UTENSILS = ["Kadai", "Tawa", "Pressure cooker", "Mixer grinder"];
export const TIMES = [{ label: "Any time", value: 0 }, { label: "15 min", value: 15 }, { label: "30 min", value: 30 }, { label: "45 min", value: 45 }, { label: "1 hour", value: 60 }];

export const listParam = (v?: string) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);

/** Where the picked ingredients, utensils and time are kept in the browser. */
export const PANTRY_KEY = "cq-pantry";
