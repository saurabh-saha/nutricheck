// Browser side of "See options": the country (never a precise location), the search links, the call to our function, and the generic label tips
// that are shown whatever the AI does. Only { nutrient, country, form } is ever sent. No lab values, no names.
import { auth } from "../firebaseConfig";
import { COPY } from "./copy";
import { NUTRIENTS } from "./supplements";

const ENDPOINT = "/.netlify/functions/supplement-options";
const KEY = "nutricheck-country";
export const FORM_IDS = ["any", "softgel", "capsule", "tablet", "sachet", "drops"];
export const COUNTRIES = ["IN", "US", "GB", "CA", "AU", "NZ", "IE", "SG", "AE", "ZA", "NG", "KE", "PK", "BD", "LK", "NP", "MY", "PH", "DE", "FR", "ES", "IT", "NL", "BR", "MX"];

/** "en-IN" -> "IN". Region only, from the browser's language setting; null when it has none. */
export function countryFromLocale(locale) {
  const m = /^[a-z]{2,3}[-_]([A-Za-z]{2})\b/.exec(locale || "");
  return m ? m[1].toUpperCase() : null;
}
export function rememberedCountry(store = globalThis.localStorage, nav = globalThis.navigator) {
  let saved = null;
  try { saved = store?.getItem(KEY); } catch { /* storage blocked */ }
  if (saved && /^[A-Z]{2}$/.test(saved)) return saved;
  return (nav?.languages || [nav?.language]).map(countryFromLocale).find(Boolean) || null;
}
export function rememberCountry(code, store = globalThis.localStorage) {
  if (!/^[A-Z]{2}$/.test(code)) return;
  try { store?.setItem(KEY, code); } catch { /* storage blocked */ }
}
export const countryName = (code) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch { return code; } };

/** A normal web search in a new tab: no affiliate parameters, no tracking. */
export const searchUrl = (query, country) => `https://www.google.com/search?${new URLSearchParams({ q: `${query} supplement${country ? ` ${countryName(country)}` : ""}` })}`;

/** The generic tips: always shown, with or without the AI. */
export const labelTips = (nutrient) => [...(COPY.options.tips[nutrient] || []), ...COPY.options.tips.common];

/** The exact body sent to the function (tests assert these three fields). */
export const requestBody = ({ nutrient, country, form }) => ({ nutrient, country, form });

/** -> [{ name, form, label }]. Throws an Error with a `code` ("auth", "limit", "unavailable", "network"). */
export async function fetchOptions({ nutrient, country, form }, { fetchImpl = fetch, signal } = {}) {
  const fail = (code) => Object.assign(new Error(code), { code });
  if (!NUTRIENTS[nutrient]) throw fail("unavailable");
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) throw fail("auth");
  let res;
  try { res = await fetchImpl(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(requestBody({ nutrient, country, form })), signal }); }
  catch { throw fail("network"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw fail(data.code === "limit" ? "limit" : data.code === "auth" ? "auth" : "unavailable");
  return Array.isArray(data.options) ? data.options : [];
}
