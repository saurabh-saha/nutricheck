// Can the browser open this picture? (A photo it can't decode would only fail later, at "Analyse my plate".)
export async function canReadImage(file) {
  if (typeof createImageBitmap !== "function") return true; // can't tell: let the upload step decide
  try {
    const bitmap = await createImageBitmap(file);
    bitmap.close?.();
    return true;
  } catch {
    return false;
  }
}
