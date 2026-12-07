// Sends a lab report to the Netlify function to be read. The function stores nothing; nothing is kept until the person saves.
import { auth } from "../firebaseConfig";

const ENDPOINT = "/.netlify/functions/health-extract";
export const MAX_FILE_BYTES = 3_200_000;
export const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

/** A message when the file cannot be sent, else null. */
export function checkUpload(file) {
  if (!file) return "Choose a file first.";
  if (!ACCEPT.split(",").includes(file.type)) return "Please choose a PDF or a JPEG, PNG or WebP photo.";
  if (file.size > MAX_FILE_BYTES) return "That file is over 3 MB. Try a photo of the key pages instead.";
  return null;
}

const toBase64 = (file) => new Promise((resolve, reject) => {
  const fr = new FileReader();
  fr.onload = () => resolve(String(fr.result).split(",")[1] || "");
  fr.onerror = () => reject(new Error("Couldn't open that file."));
  fr.readAsDataURL(file);
});

/** Returns { date, lab, markers } to review. Throws an Error with a message that is safe to show. */
export async function extractFromFile(file, { fetchImpl = fetch } = {}) {
  const bad = checkUpload(file);
  if (bad) throw new Error(bad);
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) throw new Error("Sign in to read a lab report.");
  let res;
  try {
    res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ file: { data: await toBase64(file), mimeType: file.type } }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (err) {
    throw new Error(err?.name === "TimeoutError" ? "Reading took too long. Try a smaller file or fewer pages." : "No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't read that report. Please try again.");
  return data.result;
}
