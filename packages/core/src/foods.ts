/**
 * Kerala food library: typical home portions with approximate nutrition, so common dishes
 * can be logged instantly (no AI call). Values are estimates for typical Kerala home
 * cooking and MUST be reviewed by a registered dietitian before launch.
 */

export type FoodTag = "veg" | "egg" | "fish" | "meat" | "sweet" | "fried";

export interface LibraryFood {
  id: string;
  name: string;
  /** Malayalam name. */
  ml: string;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  tags: FoodTag[];
  /** Extra search words (Manglish spellings, alternate names). */
  keywords?: string[];
}

const f = (
  id: string, name: string, ml: string, portion: string,
  calories: number, proteinG: number, carbsG: number, fatG: number, fiberG: number,
  tags: FoodTag[], keywords: string[] = [],
): LibraryFood => ({ id, name, ml, portion, calories, proteinG, carbsG, fatG, fiberG, tags, keywords });

export const KERALA_FOODS: LibraryFood[] = [
  // Breakfast
  f("puttu", "Puttu", "പുട്ട്", "1 piece (about 120 g)", 240, 4, 46, 4, 3, ["veg"], ["puttu podi", "rice puttu"]),
  f("ragi-puttu", "Ragi puttu", "റാഗി പുട്ട്", "1 piece (about 120 g)", 220, 5, 42, 4, 6, ["veg"], ["muthari puttu", "finger millet"]),
  f("kadala-curry", "Kadala curry", "കടല കറി", "1 cup", 230, 11, 30, 8, 9, ["veg"], ["black chana", "chickpea curry"]),
  f("appam", "Appam", "അപ്പം", "1 piece", 120, 2, 24, 2, 1, ["veg"], ["palappam", "vellayappam", "kallappam"]),
  f("idiyappam", "Idiyappam", "ഇടിയപ്പം", "2 pieces", 170, 3, 37, 1, 1, ["veg"], ["string hoppers", "noolappam"]),
  f("idli", "Idli", "ഇഡ്ഡലി", "1 piece", 60, 2, 12, 0.3, 0.6, ["veg"], ["idly"]),
  f("dosa", "Dosa", "ദോശ", "1 plain", 170, 4, 28, 5, 1, ["veg"], ["dosha"]),
  f("masala-dosa", "Masala dosa", "മസാല ദോശ", "1", 350, 7, 48, 14, 4, ["veg"]),
  f("ragi-dosa", "Ragi dosa", "റാഗി ദോശ", "1", 130, 3, 22, 3, 3, ["veg"]),
  f("uttapam", "Uttapam", "ഊത്തപ്പം", "1", 210, 5, 32, 6, 2, ["veg"]),
  f("upma", "Upma", "ഉപ്പുമാവ്", "1 cup", 250, 6, 36, 9, 3, ["veg"], ["uppumavu", "rava upma"]),
  f("oats-porridge", "Oats porridge with milk", "ഓട്സ്", "1 cup", 220, 9, 32, 6, 4, ["veg"], ["oats kanji"]),
  f("kanji", "Kanji (rice gruel)", "കഞ്ഞി", "1 bowl", 160, 3, 35, 0.5, 1, ["veg"], ["rice kanji", "conjee"]),
  f("pathiri", "Pathiri", "പത്തിരി", "1", 90, 2, 19, 0.5, 0.5, ["veg"], ["ari pathiri"]),
  f("veg-stew", "Vegetable stew", "വെജിറ്റബിൾ സ്റ്റൂ", "1 cup", 180, 3, 14, 13, 3, ["veg"], ["ishtu"]),
  f("egg-roast", "Egg roast", "മുട്ട റോസ്റ്റ്", "1 egg with gravy", 210, 8, 9, 15, 2, ["egg"], ["mutta roast"]),
  f("boiled-egg", "Boiled egg", "പുഴുങ്ങിയ മുട്ട", "1 egg", 75, 6, 0.5, 5, 0, ["egg"], ["mutta"]),
  f("omelette", "Omelette", "ഓംലെറ്റ്", "2 eggs", 190, 13, 2, 15, 0.5, ["egg"]),
  f("chapati", "Chapati", "ചപ്പാത്തി", "1 (about 40 g)", 110, 3, 18, 3, 2, ["veg"], ["chappathi", "roti"]),
  f("porotta", "Porotta", "പൊറോട്ട", "1 (about 90 g)", 300, 6, 40, 13, 1, ["veg", "fried"], ["parotta", "parotha", "barotta"]),

  // Rice and vegetable curries
  f("matta-rice", "Kerala red (matta) rice", "ചോറ് (മട്ട)", "1 cup cooked", 190, 4, 42, 0.5, 2, ["veg"], ["chor", "choru", "red rice", "rice"]),
  f("white-rice", "White rice", "വെള്ള ചോറ്", "1 cup cooked", 205, 4, 45, 0.4, 0.6, ["veg"], ["rice", "choru"]),
  f("sambar", "Sambar", "സാമ്പാർ", "1 cup", 140, 7, 20, 4, 5, ["veg"]),
  f("parippu", "Parippu curry (dal)", "പരിപ്പ് കറി", "1 cup", 200, 11, 25, 6, 7, ["veg"], ["dal", "dhal", "moong dal"]),
  f("avial", "Avial", "അവിയൽ", "1 cup", 190, 4, 14, 13, 5, ["veg"], ["aviyal"]),
  f("cabbage-thoran", "Cabbage thoran", "കാബേജ് തോരൻ", "1/2 cup", 90, 2, 8, 6, 3, ["veg"], ["thoran", "poriyal"]),
  f("beans-thoran", "Beans thoran", "ബീൻസ് തോരൻ", "1/2 cup", 90, 3, 9, 5, 4, ["veg"], ["thoran"]),
  f("cheera-thoran", "Cheera (spinach) thoran", "ചീര തോരൻ", "1/2 cup", 80, 3, 6, 5, 3, ["veg"], ["amaranth", "spinach"]),
  f("olan", "Olan", "ഓലൻ", "1 cup", 120, 4, 14, 6, 4, ["veg"]),
  f("erissery", "Erissery", "എരിശ്ശേരി", "1 cup", 200, 6, 24, 9, 6, ["veg"], ["pumpkin"]),
  f("kootu-curry", "Kootu curry", "കൂട്ടുകറി", "1 cup", 220, 8, 24, 10, 7, ["veg"]),
  f("pulissery", "Pulissery (moru curry)", "പുളിശ്ശേരി", "1 cup", 110, 4, 9, 6, 1, ["veg"], ["moru curry", "kalan"]),
  f("rasam", "Rasam", "രസം", "1 cup", 60, 2, 9, 2, 1, ["veg"]),
  f("pachadi", "Pachadi / kichadi", "പച്ചടി", "1/2 cup", 90, 3, 6, 6, 1, ["veg"], ["kichadi"]),
  f("curd", "Curd", "തൈര്", "1/2 cup", 70, 4, 5, 4, 0, ["veg"], ["thairu", "yogurt"]),
  f("buttermilk", "Buttermilk (sambharam)", "സംഭാരം", "1 glass", 45, 2, 4, 2, 0, ["veg"], ["moru"]),
  f("papadam", "Papadam (fried)", "പപ്പടം", "1", 60, 1, 4, 4.5, 0.5, ["veg", "fried"], ["pappadam"]),
  f("pickle", "Pickle", "അച്ചാർ", "1 tbsp", 30, 0, 2, 2.5, 0.5, ["veg"], ["achar"]),
  f("sadya", "Kerala sadya (full)", "സദ്യ", "1 full leaf with payasam", 1200, 25, 190, 38, 18, ["veg", "sweet"], ["feast", "wedding sadya"]),
  f("payasam", "Payasam", "പായസം", "1 cup", 330, 6, 52, 11, 1, ["veg", "sweet"], ["palada", "ada pradhaman", "kheer"]),
  f("kappa", "Kappa (tapioca), boiled", "കപ്പ", "1 cup (about 200 g)", 330, 3, 78, 0.6, 4, ["veg"], ["tapioca", "cassava", "kappa puzhukku"]),

  // Fish, meat, egg
  f("fish-curry", "Kerala fish curry", "മീൻ കറി", "1 cup with 2 pieces", 230, 22, 6, 13, 1, ["fish"], ["meen curry", "fish molee"]),
  f("fish-fry", "Fish fry", "മീൻ വറുത്തത്", "1 piece (about 80 g)", 200, 17, 4, 13, 0.5, ["fish", "fried"], ["meen varuthathu", "karimeen fry"]),
  f("meen-pollichathu", "Meen pollichathu", "മീൻ പൊള്ളിച്ചത്", "1 fish (about 150 g)", 280, 26, 6, 17, 1, ["fish"], ["pearl spot", "karimeen"]),
  f("prawn-roast", "Prawn roast", "ചെമ്മീൻ റോസ്റ്റ്", "1 cup", 260, 24, 8, 15, 1, ["fish"], ["chemmeen"]),
  f("chemmeen-curry", "Chemmeen (prawn) curry", "ചെമ്മീൻ കറി", "1 cup", 220, 20, 8, 12, 1, ["fish"]),
  f("chicken-curry", "Chicken curry", "ചിക്കൻ കറി", "1 cup", 300, 25, 8, 18, 2, ["meat"], ["kozhi curry"]),
  f("chicken-fry", "Chicken fry", "ചിക്കൻ ഫ്രൈ", "4 pieces (about 150 g)", 380, 30, 10, 24, 1, ["meat", "fried"], ["kozhi varuthathu"]),
  f("beef-fry", "Beef fry (ularthiyathu)", "ബീഫ് ഫ്രൈ", "1 cup (about 120 g)", 400, 32, 6, 27, 1, ["meat"], ["beef ularthiyathu", "beef roast"]),
  f("mutton-curry", "Mutton curry", "മട്ടൻ കറി", "1 cup", 340, 24, 7, 24, 1, ["meat"]),
  f("egg-curry", "Egg curry", "മുട്ട കറി", "2 eggs with gravy", 280, 14, 10, 20, 2, ["egg"], ["mutta curry"]),
  f("chicken-biryani", "Chicken biryani", "ചിക്കൻ ബിരിയാണി", "1 plate (about 350 g)", 600, 28, 70, 22, 3, ["meat"], ["biriyani", "thalassery biryani"]),
  f("ghee-rice", "Ghee rice", "നെയ്ച്ചോറ്", "1 cup", 300, 4, 44, 12, 1, ["veg"], ["neychoru"]),

  // Snacks and drinks
  f("pazhampori", "Pazhampori (banana fritter)", "പഴംപൊരി", "1", 180, 2, 26, 8, 2, ["veg", "fried", "sweet"], ["ethakka appam", "banana fry"]),
  f("parippu-vada", "Parippu vada", "പരിപ്പുവട", "1", 140, 5, 13, 8, 3, ["veg", "fried"], ["dal vada"]),
  f("uzhunnu-vada", "Uzhunnu vada", "ഉഴുന്നുവട", "1", 150, 5, 13, 9, 2, ["veg", "fried"], ["medu vada"]),
  f("unniyappam", "Unniyappam", "ഉണ്ണിയപ്പം", "2 pieces", 160, 2, 26, 6, 1, ["veg", "fried", "sweet"]),
  f("banana-chips", "Banana chips", "കായ വറുത്തത്", "30 g", 160, 1, 17, 10, 2, ["veg", "fried"], ["kaya varuthathu", "upperi"]),
  f("sukhiyan", "Sukhiyan", "സുഖിയൻ", "1", 160, 4, 26, 5, 3, ["veg", "fried", "sweet"]),
  f("egg-puffs", "Egg puffs", "മുട്ട പഫ്സ്", "1", 300, 8, 25, 19, 1, ["egg", "fried"], ["puffs"]),
  f("samosa", "Samosa", "സമൂസ", "1", 260, 4, 28, 15, 2, ["veg", "fried"]),
  f("sprouts", "Sprouted moong / chana salad", "മുളപ്പിച്ച പയർ", "1 cup", 130, 9, 21, 1, 7, ["veg"], ["sprouts", "cherupayar"]),
  f("nendran-banana", "Nendran banana", "നേന്ത്രപ്പഴം", "1 medium", 150, 1.5, 36, 0.4, 3, ["veg"], ["ethapazham", "banana"]),
  f("tea", "Tea with milk and sugar", "ചായ", "1 cup", 90, 2, 14, 2.5, 0, ["veg"], ["chaya", "chai"]),
  f("coffee", "Coffee with milk and sugar", "കാപ്പി", "1 cup", 90, 2, 13, 3, 0, ["veg"], ["kaapi"]),
  f("tender-coconut", "Tender coconut water", "ഇളനീർ", "1 coconut", 45, 1.5, 9, 0.5, 2, ["veg"], ["karikku", "elaneer"]),
];

const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();

/** Finds library foods by English, Malayalam or Manglish name. Best matches first. */
export function searchFoods(query: string, limit = 8): LibraryFood[] {
  const q = norm(query);
  if (!q) return [];
  const scored = KERALA_FOODS.map((food) => {
    const names = [food.name, food.ml, food.id.replace(/-/g, " "), ...(food.keywords ?? [])].map(norm);
    let score = 0;
    for (const n of names) {
      if (n === q) score = Math.max(score, 100);
      else if (n.startsWith(q)) score = Math.max(score, 80);
      else if (n.split(" ").some((w) => w.startsWith(q))) score = Math.max(score, 60);
      else if (n.includes(q)) score = Math.max(score, 40);
    }
    return { food, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit)
    .map((s) => s.food);
}

export function findFood(id: string): LibraryFood | undefined {
  return KERALA_FOODS.find((food) => food.id === id);
}
