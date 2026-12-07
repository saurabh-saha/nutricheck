// A chosen photo -> a contract attachment: downscaled JPEG (the server limit is small), base64 data plus a preview URL.
const MAX_SIDE = 1024;

export async function fileToAttachment(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const url = canvas.toDataURL("image/jpeg", 0.8);
  return { type: "image", mimeType: "image/jpeg", name: file.name || "photo.jpg", data: url.split(",")[1], preview: url };
}
