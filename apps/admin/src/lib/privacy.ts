/** Admins see people as a short random-looking ID, never a name or email. */
export const pseudonym = (userId: string | null) => (userId ? `u-${userId.slice(-6)}` : "signed out");

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE = /\+?\d(?:[\s-]?\d){9,13}/g;

/** Applied again when showing text, for anything stored before redaction (e.g. coach chats). */
export const redact = (text: string) => text.replace(EMAIL, "[email]").replace(PHONE, "[phone]");

/** Friendly feature names for API routes and in-app actions. Unknown ones show as-is. */
const FEATURES: [RegExp, string][] = [
  [/^POST \/api\/meals\/estimate$/, "Meal estimate (AI)"],
  [/^POST \/api\/meals$/, "Log a meal"],
  [/^PATCH \/api\/meals\/:id$/, "Edit a meal"],
  [/^DELETE \/api\/meals\/:id$/, "Delete a meal"],
  [/^\w+ \/api\/meals\/:id\/photo$/, "Meal photo"],
  [/^POST \/api\/advice$/, "Help me pick (photos)"],
  [/^POST \/api\/companion$/, "Coach chat"],
  [/^DELETE \/api\/companion$/, "Clear coach chat"],
  [/^POST \/api\/plan$/, "Create meal plan"],
  [/^\w+ \/api\/plan\/grocery$/, "Grocery list"],
  [/^\w+ \/api\/recipes$/, "Recipes / cook"],
  [/^\w+ \/api\/pantry$/, "Pantry"],
  [/^\w+ \/api\/shops$/, "WhatsApp my shop"],
  [/^\w+ \/api\/grocery\/instamart/, "Instamart"],
  [/^\w+ \/api\/delivery/, "Order food (delivery)"],
  [/^\w+ \/api\/labs/, "Blood reports"],
  [/^\w+ \/api\/weights$/, "Weight log"],
  [/^\w+ \/api\/activities$/, "Workouts"],
  [/^\w+ \/api\/occasions$/, "Occasions"],
  [/^\w+ \/api\/family/, "Family"],
  [/^\w+ \/api\/groups$/, "Groups"],
  [/^\w+ \/api\/report$/, "Doctor report"],
  [/^\w+ \/api\/tts$/, "Spoken replies (voice)"],
  [/^\w+ \/api\/connector/, "Connect Claude"],
  [/^\w+ \/api\/profile$/, "Profile"],
  [/^POST \/api\/auth\/signup$/, "Sign up"],
  [/^POST \/api\/auth\/login$/, "Log in"],
  [/^\w+ \/api\/auth\//, "Account (auth)"],
  [/^\w+ \/api\/account/, "Account (data)"],
  [/^\w+ \/api\/progress/, "Progress"],
];

export function featureName(path: string | null): string {
  if (!path) return "(unknown)";
  return FEATURES.find(([re]) => re.test(path))?.[1] ?? path;
}

export const ACTIONS: Record<string, string> = {
  "meal.portion": "Portion button",
  "meal.split_bill": "Split the bill",
  "voice.start": "Voice input",
};

export const TEXT_FEATURES: Record<string, string> = {
  "meal.describe": "Meal description",
  "meal.photo_note": "Note with a meal photo",
  "ask.pick": "Help me pick question",
  "coach.message": "Coach chat",
  "meal.title": "Logged meal name",
};
