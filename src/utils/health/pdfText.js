// Reads a report ON THE DEVICE: text pages become text chunks, scanned pages and photos become small images.
// The PDF file itself is never uploaded. pdf.js is loaded only when someone adds a report.
import { itemsToLines, stripIdentity, hasTextLayer, chunkPages } from "./chunks.js";
import { MAX_PAGES } from "./api.js";

const IMAGE_SIDE = 1600;
const fail = (message, code) => Object.assign(new Error(message), { code });

// Draw an image source on a canvas no bigger than IMAGE_SIDE and return JPEG base64.
const toJpeg = (draw, w, h) => {
  const scale = Math.min(1, IMAGE_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  draw(canvas.getContext("2d"), canvas.width, canvas.height);
  return { data: canvas.toDataURL("image/jpeg", 0.8).split(",")[1], mimeType: "image/jpeg" };
};

async function imageChunk(file) {
  const bitmap = await createImageBitmap(file).catch(() => { throw fail("We couldn't open that photo.", "bad_file"); });
  const image = toJpeg((ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h), bitmap.width, bitmap.height);
  bitmap.close?.();
  return [{ id: "c1", kind: "image", pages: [1, 1], image }];
}

async function pdfChunks(file, onStatus) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  let doc;
  try { doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; }
  catch { throw fail("We couldn't open that PDF.", "pdf"); }
  if (doc.numPages > MAX_PAGES) throw fail(`That report has ${doc.numPages} pages. Please use one with ${MAX_PAGES} or fewer, or just the pages with results.`, "too_large");

  const textPages = [], imageChunks = [];
  for (let n = 1; n <= doc.numPages; n++) {
    onStatus?.(`Opening page ${n} of ${doc.numPages} on your device`);
    const page = await doc.getPage(n);
    const lines = stripIdentity(itemsToLines((await page.getTextContent()).items));
    if (hasTextLayer(lines)) { textPages.push({ page: n, lines }); continue; }
    // No text on this page (a scan or a photo): send a modest-size picture of it instead.
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width; canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    const image = toJpeg((ctx, w, h) => ctx.drawImage(canvas, 0, 0, w, h), canvas.width, canvas.height);
    imageChunks.push({ kind: "image", pages: [n, n], image });
  }
  await doc.destroy?.();
  const text = chunkPages(textPages);
  return [...text, ...imageChunks].sort((a, b) => a.pages[0] - b.pages[0]).map((c, i) => ({ ...c, id: `c${i + 1}` }));
}

/** file -> { chunks, pageCount, textChunks, imageChunks } ready to send piece by piece. Throws an Error with a `code`. */
export async function prepareFile(file, { onStatus } = {}) {
  const chunks = file.type === "application/pdf" ? await pdfChunks(file, onStatus) : await imageChunk(file);
  if (!chunks.length) throw fail("We couldn't find anything to read in that file.", "empty");
  return {
    chunks,
    pageCount: Math.max(...chunks.map((c) => c.pages[1])),
    textChunks: chunks.filter((c) => c.kind === "text").length,
    imageChunks: chunks.filter((c) => c.kind === "image").length,
  };
}
