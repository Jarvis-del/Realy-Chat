// Prepares an image picked by the user for upload.
// Phone photos are often 3-10 MB; sent as base64 they blow past the server's request limit
// and make uploads slow. So everything except GIFs is scaled down and re-encoded as JPEG
// before sending (a 1600px photo is typically a few hundred KB and looks the same in chat).

const MAX_GIF_BYTES = 4 * 1024 * 1024;
const MAX_RESULT_CHARS = 8 * 1024 * 1024; // size of the final base64 string we are willing to send

const readAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Couldn't read that file."));
    reader.readAsDataURL(file);
  });

const loadBitmap = async (file) => {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // fall through to the <img> approach (older browsers)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Couldn't open that image. Try a JPG or PNG."));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
};

// returns a data URL ready to send, or throws an Error whose message can be shown to the user
export async function prepareImage(file, { maxDimension = 1600, quality = 0.82 } = {}) {
  if (!file) throw new Error("No file selected.");
  if (!file.type?.startsWith("image/")) throw new Error("Please select an image file.");

  // GIFs would lose their animation if redrawn on a canvas, so send them as they are
  if (file.type === "image/gif") {
    if (file.size > MAX_GIF_BYTES) throw new Error("That GIF is too large (max 4 MB).");
    return readAsDataURL(file);
  }

  const bitmap = await loadBitmap(file);
  const width = bitmap.width;
  const height = bitmap.height;
  if (!width || !height) throw new Error("Couldn't open that image.");

  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const ctx = canvas.getContext("2d");
  // JPEG has no transparency: put transparent PNGs on white instead of black
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  if (dataUrl.length > MAX_RESULT_CHARS) throw new Error("That image is too large. Please choose a smaller one.");
  return dataUrl;
}
