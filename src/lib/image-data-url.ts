export interface CompressedImageOptions {
  maxBytes?: number;
  maxDimension?: number;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("The image could not be converted."));
        return;
      }
      resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function makeCompressedImageDataUrl(
  file: File,
  options: CompressedImageOptions = {},
): Promise<string> {
  const maxBytes = options.maxBytes ?? 140 * 1024;
  const maxDimension = options.maxDimension ?? 1440;

  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file.");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 20 MB.");
  }
  if (file.type === "image/svg+xml") {
    if (file.size > maxBytes) {
      throw new Error("This SVG is too large; export a smaller illustration.");
    }
    return blobToDataUrl(file);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image format could not be opened. Try PNG, JPG, or WebP.");
  }

  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image compression is unavailable in this browser.");

    let scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const qualities = [0.86, 0.74, 0.62, 0.5, 0.38];

    for (let attempt = 0; attempt < 10; attempt += 1) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of qualities) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, "image/webp", quality);
        });
        if (blob && blob.size <= maxBytes) return blobToDataUrl(blob);
      }
      scale *= 0.82;
      if (Math.max(bitmap.width, bitmap.height) * scale < 96) break;
    }

    throw new Error("This image is still too large after compression. Choose a simpler image.");
  } finally {
    bitmap.close();
  }
}
