// Exercise videos: which exercises have one (from the videos function, remembered on this device), where it
// lives (the R2 bucket), and saving today's clips so they play at the gym without signal.
import { auth } from "./firebaseConfig";

const FN = "/.netlify/functions/videos";
export const VIDEO_BASE = import.meta.env.VITE_VIDEO_BASE || "https://pub-f616be8e9b3147ea8fd7502e3845f43b.r2.dev";
export const VIDEO_CACHE = "exercise-videos"; // the service worker's cache for clips (vite.config.js)
const KEY = "nutricheck-video-index";

export const videoUrl = (id, base = VIDEO_BASE) => `${base}/${id}.mp4`;

const remembered = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };

/** Exercise ids with a video: the last list we saw at once, refreshed in the background. -> Set */
export function knownVideos() { return new Set(remembered()?.ids || []); }

export async function refreshVideoIndex() {
  try {
    const res = await fetch(FN);
    if (!res.ok) return knownVideos();
    const data = await res.json();
    try { localStorage.setItem(KEY, JSON.stringify({ ids: data.ids || [], base: data.base, at: Date.now() })); } catch { /* storage full or blocked */ }
    return new Set(data.ids || []);
  } catch {
    return knownVideos(); // offline: what we knew
  }
}

/** Whether a clip is saved on this phone. */
export async function isSavedOffline(id) {
  try { return Boolean(await (await caches.open(VIDEO_CACHE)).match(videoUrl(id))); } catch { return false; }
}

/** Save clips on this phone (on a good connection): fetches each in full so the service worker keeps it. -> ids saved */
export async function saveForOffline(ids) {
  if (typeof caches === "undefined" || !navigator.onLine) return [];
  const conn = navigator.connection;
  if (conn?.saveData) return []; // the phone asked to save data
  const cache = await caches.open(VIDEO_CACHE);
  const saved = [];
  for (const id of ids) {
    const url = videoUrl(id);
    try {
      if (await cache.match(url)) { saved.push(id); continue; }
      const res = await fetch(url, { mode: "cors" });
      if (res.ok) { await cache.put(url, res.clone()); saved.push(id); }
    } catch { /* try again next time */ }
  }
  return saved;
}

// ---- Admin ----
const withToken = async () => ({ "Content-Type": "application/json", ...(auth.currentUser ? { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` } : {}) });

// Asked once per signed-in account per page load (the menu asks on every page).
const adminAnswer = new Map();
export async function amIAdmin() {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  if (!adminAnswer.has(uid)) {
    adminAnswer.set(uid, (async () => {
      try { const res = await fetch(`${FN}?whoami`, { headers: await withToken() }); return res.ok && (await res.json()).admin === true; } catch { return false; }
    })());
  }
  return adminAnswer.get(uid);
}

async function admin(action, extra = {}) {
  const res = await fetch(FN, { method: "POST", headers: await withToken(), body: JSON.stringify({ action, ...extra }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
  return data;
}

/** Upload one clip for an exercise; onProgress(0..1). -> the new list of ids with videos */
export async function uploadVideo(id, file, onProgress = () => {}) {
  const { url } = await admin("upload", { id, type: file.type, size: file.size });
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed: check the bucket's CORS policy allows PUT"));
    xhr.send(file);
  });
  // A replaced clip: drop the old copy saved on this phone.
  try { await (await caches.open(VIDEO_CACHE)).delete(videoUrl(id)); } catch { /* ignore */ }
  const { ids } = await admin("refresh");
  try { localStorage.setItem(KEY, JSON.stringify({ ids, at: Date.now() })); } catch { /* ignore */ }
  return new Set(ids);
}

export async function deleteVideo(id) {
  const { ids } = await admin("delete", { id });
  try { await (await caches.open(VIDEO_CACHE)).delete(videoUrl(id)); } catch { /* ignore */ }
  try { localStorage.setItem(KEY, JSON.stringify({ ids, at: Date.now() })); } catch { /* ignore */ }
  return new Set(ids);
}
