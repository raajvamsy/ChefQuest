/** Rough kind of dish, from its name. Used to find a photo when the exact dish has none, and to draw its card. */
export type DishType =
  | "biryani" | "rice" | "dosa" | "bread" | "dal" | "curry" | "fry" | "soup" | "chutney"
  | "sweet" | "snack" | "egg" | "chicken" | "fish" | "paneer" | "salad" | "drink" | "dish";

const RULES: [DishType, RegExp][] = [
  ["biryani", /biryani|biriyani|pulao|pulav|tehri/],
  ["dosa", /dosa|idli|uttapam|uthappam|pesarattu|appam|upma|pongal|poha|chilla|cheela/],
  ["bread", /roti|chapati|paratha|parotta|naan|puri|poori|bhatura|kulcha|thepla|phulka/],
  ["sweet", /kheer|payasam|halwa|ladoo|laddu|barfi|burfi|jamun|kesari|sheera|sweet|dessert|pudding|cake/],
  ["drink", /lassi|chai|tea|coffee|juice|shake|smoothie|buttermilk|chaas|sherbet|drink/],
  ["egg", /\begg|omelette|omelet|anda|bhurji/],
  ["chicken", /chicken|kodi|murgh|tikka/],
  ["fish", /fish|prawn|shrimp|meen|machli|chepala|crab/],
  ["paneer", /paneer/],
  ["soup", /soup|rasam|shorba|charu|pulusu|sambar/],
  ["dal", /dal|daal|pappu|lentil|chana|rajma|chole|kadhi/],
  ["chutney", /chutney|pachadi|raita|pickle|thokku|dip/],
  ["snack", /pakora|pakoda|bajji|bonda|vada|samosa|cutlet|tikki|chaat|bhel|kachori|dhokla|snack|toast|sandwich|roll|frankie/],
  ["salad", /salad|kosambari|sundal/],
  ["rice", /rice|annam|khichdi|bath\b|bhath/],
  ["fry", /fry|sabzi|sabji|poriyal|thoran|vepudu|stir|saute|sauté|bhaji|bhurta/],
  ["curry", /curry|masala|gravy|korma|kurma|kootu|kuzhambu|pulusu|makhani|kadai|kofta/],
];

export function dishType(title: string): DishType {
  const t = title.toLowerCase();
  return RULES.find(([, re]) => re.test(t))?.[0] ?? "dish";
}

/** What to search for when the dish name itself finds no photo. */
export const typePhotoQuery: Record<DishType, string> = {
  biryani: "biryani", rice: "indian rice dish", dosa: "dosa", bread: "roti flatbread", dal: "dal lentils",
  curry: "indian curry", fry: "indian vegetable stir fry", soup: "indian soup bowl", chutney: "chutney",
  sweet: "indian sweets", snack: "indian snacks", egg: "egg curry", chicken: "chicken curry", fish: "fish curry",
  paneer: "paneer", salad: "indian salad", drink: "lassi", dish: "indian food thali",
};
