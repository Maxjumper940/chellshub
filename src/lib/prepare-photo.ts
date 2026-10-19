const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const UNREADABLE = "Could not read that photo. Please try a JPG or PNG.";

type LoadedPhoto = {
  width: number;
  height: number;
  source: CanvasImageSource;
  close?: () => void;
};

async function loadPhoto(file: File): Promise<LoadedPhoto> {
  try {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      close: () => bitmap.close(),
    };
  } catch {
    // Some phone photos decode through an image element instead.
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error(UNREADABLE));
      element.src = url;
    });
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      source: image,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function preparePhoto(file: File): Promise<File> {
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That photo is too large. Please choose one under 25 MB.");
  }

  let loaded: LoadedPhoto;
  try {
    loaded = await loadPhoto(file);
  } catch {
    throw new Error(UNREADABLE);
  }

  try {
    const longest = Math.max(loaded.width, loaded.height);
    if (!longest) throw new Error(UNREADABLE);
    const scale = longest > 1600 ? 1600 / longest : 1;
    const width = Math.max(1, Math.round(loaded.width * scale));
    const height = Math.max(1, Math.round(loaded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(UNREADABLE);
    context.drawImage(loaded.source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.82);
    });
    if (!blob) throw new Error(UNREADABLE);
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally {
    loaded.close?.();
  }
}
