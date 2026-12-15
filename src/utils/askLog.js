import { handleAddEntry } from "./nutritionTracker";
import { getMealBreakdownFromGemini } from "./gemini.jsx";
import { logDay } from "./askData";
import { splitFoodQuery } from "./multiFood";
import { nutritionFor } from "./units";

const portionData = (item) => ({
  ...(item.image ? { image: item.image } : {}),
  ...(item.per100g ? { per100g: item.per100g } : {}),
  ...(item.unitGrams ? { unitGrams: item.unitGrams } : {}),
  ...(item.defaultUnit ? { defaultUnit: item.defaultUnit } : {}),
});
/** Looks the proposed foods up (the same lookup as the Add food screen) so the card can show the numbers before anything is saved. -> [{ item, nutrition }] */
export async function lookupLogged(log) {
  const items = await getMealBreakdownFromGemini(log.text, splitFoodQuery(log.text));
  const rows = items.map((item) => ({ item, nutrition: nutritionFor(item, item.baseQuantity, item.baseUnit) })).filter((r) => r.nutrition);
  if (!rows.length) throw new Error("I couldn't work out the nutrition for that. Try adding it from Nutrition.");
  return rows;
}

/** Saves looked-up rows as entries. Returns how many foods were added. */
export async function saveRows(rows, log, now = new Date()) {
  const date = logDay(log.day, now);
  let added = 0;
  for (const { item, nutrition } of rows) {
    let failed = false;
    await handleAddEntry({ dish: item.name, quantity: item.baseQuantity, unit: item.baseUnit, nutrition, thumb: item.imageUrl || null, extras: portionData(item), selectedDate: date, meal: log.meal, onError: () => { failed = true; } });
    if (!failed) added++;
  }
  if (!added) throw new Error("Couldn't save that. Please try again.");
  return added;
}

/** What the rows come to, for the card. */
export const rowsTotal = (rows) => {
  const sum = (k) => Math.round(rows.reduce((s, r) => s + (Number(r.nutrition?.[k]) || 0), 0));
  return { calories: sum("calories"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat") };
};
