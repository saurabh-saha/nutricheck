// Plain-language text for targets, reasons and explanations: every sentence meant to be read by someone in a hurry lives here, so it can be
// reviewed in one place. Short sentences, everyday words, neutral and non-medical ("often linked to", "can help"), and always a way to
// say "talk to your doctor". A test checks sentence length and a list of jargon words.

const name = (n) => n; // a marker name as the report prints it, for example "LDL cholesterol"

export const COPY = {
  notMedicalAdvice: "This is general information, not medical advice. Talk to your doctor or pharmacist.",
  estimate: "These numbers are AI estimates of each food. Treat them as a guide, not a lab result.",

  // ---- Why a target is what it is
  reason: {
    sugar: () => "Too much sugar can push up blood sugar and the fats in your blood. We keep it under 10 out of every 100 calories you eat. Fruit, curd and nuts are better picks than sweets.",
    saturatedFat: () => "Saturated fat is the hard fat in ghee, butter and fried food. Too much is often linked to high cholesterol. We keep it under 10 out of every 100 calories.",
    saturatedFatLowered: (n) => `Your ${name(n)} is high, so we lowered your limit to 7 out of every 100 calories. Try dal, vegetables and nuts instead of ghee, butter and fried snacks.`,
    omega3: (grams) => `Omega-3 fats are good for your heart. Plants like flaxseed, chia and walnuts give one kind, called ALA. Aim for about ${grams} g a day.`,
    fibreRaised: (n, grams) => `Your ${name(n)} is high, so we added ${grams} g to your fibre goal. Fibre from dal, vegetables and oats can help.`,
    microRaised: (n) => `Your ${name(n)} is low, so we raised this goal. Food gives some of it. Your doctor can tell you if you need more.`,
    micro: () => "This is a general daily goal for adults.",
  },

  // ---- "What is this?" at the top of a tile or ring sheet
  what: {
    sugar: "Sugar is the sweet carbohydrate in fruit, milk, sweets and drinks.",
    saturatedFat: "Saturated fat is the hard fat in ghee, butter, cream and fried food.",
    omega3: "Omega-3 fats help your heart and blood vessels. ALA is the kind found in plants.",
    epaDha: "EPA and DHA are omega-3 fats from fish. Your body can use them straight away.",
    vitaminD: "Vitamin D helps your body use calcium for strong bones. Sunlight helps your skin make it.",
    vitaminB12: "Vitamin B12 helps your nerves and your blood. Milk, curd, paneer, eggs and fish have it.",
    iron: "Iron helps your blood carry oxygen. Dal, rajma, chole and leafy greens have it.",
    calcium: "Calcium builds strong bones and teeth. Milk, curd and paneer have it.",
    vitaminC: "Vitamin C helps your body heal and take in iron. Lemon, amla, guava and oranges have it.",
    potassium: "Potassium helps your muscles and your heartbeat. Bananas, coconut water and dal have it.",
    sodium: "Sodium comes mostly from salt. Too much is often linked to high blood pressure.",
    magnesium: "Magnesium helps your muscles and nerves. Nuts, beans and whole grains have it.",
    zinc: "Zinc helps your body fight germs and heal. Nuts, beans and dairy have it.",
  },

  // ---- Omega-3 sheet: two kinds
  omega3Tabs: {
    ala: "Plants (ALA)",
    fish: "Fish (EPA + DHA)",
    alaIntro: "ALA is the omega-3 in plants like flaxseed, chia and walnuts. This tracks ALA from your food.",
    fishIntro: "Fish and fish-oil capsules give EPA and DHA. Your body can use these straight away, so we track them on their own, in mg.",
    fishGuide: "Many guides suggest about 250 to 500 mg a day for healthy adults. This is general guidance, not a prescription.",
    fishNone: "None of today's foods has an EPA and DHA estimate yet.",
  },

  // ---- The report streak sheet
  cycle: {
    streak: (n) => `${n} report cycle${n === 1 ? "" : "s"} in a row`,
    none: "No report yet. Add one to start your streak.",
    what: (months) => `A cycle is ${months} months. Add a lab report in each one to keep the streak.`,
    cadence: "6 months is our default. Your doctor decides how often you need tests.",
    interval: "Remind me every",
    reminderTitle: "Report reminder",
    change: "Change reminder in Goals",
  },

  // ---- Supplements
  supplements: {
    note: "Follow the dose your doctor or the label gives you.",
    recordOnly: "NutriCheck only keeps a record. It does not suggest or change any dose.",
    separate: "Supplements are shown apart from food.",
  },
  history: {
    empty: "No doses logged yet.",
    setUp: "Set up supplements in Food",
    scheduled: "Scheduled",
    extra: "Extra",
    window: "Shows the last 120 days of doses.",
  },
  tracker: {
    title: "Supplements",
    mark: "Mark taken",
    takeNow: "Mark as taken",
    logTitle: "Mark this dose as taken?",
    cancel: "Cancel",
    confirmLog: "Yes, I took it",
    undoTitle: "Remove this dose?",
    keep: "Keep it",
    undo: "Remove",
    log: "Log a dose",
    taken: "Taken",
    later: "Later this week",
    missed: "Missed doses",
    missedNote: "Follow what your doctor told you.",
    edit: "Edit",
    history: "History",
    setUp: "Set up supplements",
    none: "No supplements set up yet.",
  },
  targets: {
    heading: "Limits and goals",
    sharedNote: "Amounts on Nutrition are AI estimates of each food. Tap (i) on a row to learn more.",
    info: "More about this target",
    reset: "Reset to suggested",
    lowered: "Lowered for your cholesterol",
    raised: "Raised for your lab result",
    suggested: (v, unit) => `Suggested ${v} ${unit}`,
    vitaminsHeading: "Vitamins and minerals",
  },
  ideas: {
    heading: "Worth asking your doctor about",
    seeOptions: "See options",
    add: "Add to my supplements",
    disclaimer: "Ask your doctor or pharmacist before starting any supplement. This is general information, not medical advice.",
    brandNote: "Brand names are AI suggestions. They may be wrong or not sold near you.",
    severe: "Please talk to your doctor soon.",
    reason: { vitaminD: (n) => `Your ${name(n)} is low.`, b12: (n) => `Your ${name(n)} is low.`, iron: (n) => `Your ${name(n)} is low.`, omega3: (n) => `Your ${name(n)} is high.`, calcium: (n) => `Your ${name(n)} is low.` },
  },
  options: {
    title: (nutrient) => `${nutrient} options`,
    country: "Based on your country, not your exact location.",
    pickCountry: "Pick your country",
    change: "Change country",
    formLabel: "Form",
    loading: "Looking for options...",
    aiHeading: "AI suggestions",
    aiNote: "Brand names are AI suggestions. They may be wrong or not sold near you.",
    unavailable: "No AI suggestions right now. The tips and links below still work.",
    signIn: "Sign in to see AI suggestions. The tips and links below still work.",
    tipsHeading: "What to read on the label",
    search: "Search",
    searchGeneric: "Search online",
    add: "Add to my supplements",
    doseNote: "You enter the dose yourself, from your doctor or the label.",
    tips: {
      common: ["Check the amount in each serving.", "Check how many servings are in the pack.", "Look for the nutrient and its form on the label."],
      vitaminD: ["Look for D3 or D2. Both are sold."],
      b12: ["Look for the form, such as methylcobalamin or cyanocobalamin."],
      iron: ["Check the form, such as ferrous sulfate, and the iron in each serving."],
      omega3: ["Check the EPA and DHA in each serving, not only the total oil."],
      calcium: ["Check the form, such as citrate or carbonate, and the calcium in each serving."],
      magnesium: ["Check the form and the magnesium in each serving."],
      zinc: ["Check the form and the zinc in each serving."],
      vitaminC: ["Check the vitamin C in each serving."],
    },
    forms: { any: "Any form", softgel: "Softgel", capsule: "Capsule", tablet: "Tablet", sachet: "Sachet", drops: "Drops" },
  },
  questions: {
    heading: "Questions for my doctor",
    food: (n, dir) => `My ${name(n)} is ${dir}. What can I change in my food?`,
    supplement: (n) => `Do I need a supplement for my ${name(n)}?`,
    meaning: (n, dir) => `My ${name(n)} is ${dir}. What does this mean for me?`,
    severe: (n) => `My ${name(n)} is well outside the usual range. What should happen next?`,
    copy: "Copy for my visit",
    share: "Share",
  },
};

/** Every fixed string in COPY, and every function string called with sample values: for the reading-level test. */
export function allCopy() {
  const out = [];
  const walk = (v) => {
    if (typeof v === "string") out.push(v);
    else if (typeof v === "function") out.push(v("LDL cholesterol", 5, 1.6));
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(COPY);
  out.push(COPY.reason.omega3(1.6), COPY.reason.fibreRaised("total cholesterol", 5), COPY.questions.food("LDL cholesterol", "high"));
  return out;
}
