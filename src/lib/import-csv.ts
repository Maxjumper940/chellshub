import { nairaToKobo } from "@/lib/money";
import { parseCategoryName, parseProductName } from "@/lib/validate";

export const MAX_IMPORT_PHOTO_BYTES = 4 * 1024 * 1024;
export const IMPORT_COLUMNS = ["name", "price", "category", "image"] as const;

const PHOTO_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

export type ImportPreviewRow = {
  line: number;
  name: string;
  price: string;
  category: string;
  image: string;
  priceKobo: number | null;
  errors: string[];
};

export type ChosenPhoto = {
  name: string;
  size: number;
};

export type ImportCatalogItem = {
  name: string;
  imageFile: string;
};

export function planImportRow(
  name: string,
  objectPath: string | null,
  updateExisting: boolean,
  catalog: readonly ImportCatalogItem[],
): { action: "create" | "update" | "skip"; error: string | null } {
  const key = name.trim().toLowerCase();
  const matches = catalog.filter((item) => item.name.trim().toLowerCase() === key);
  if (updateExisting && matches.length > 1) {
    return { action: "create", error: `More than one product is named ${name}.` };
  }
  if (updateExisting && matches.length === 1) {
    return { action: "update", error: null };
  }
  if (
    objectPath &&
    catalog.some((item) => item.name.trim().toLowerCase() === key && item.imageFile === objectPath)
  ) {
    return { action: "skip", error: null };
  }
  return { action: "create", error: null };
}

export function importBasename(fileName: string): string {
  const parts = fileName.split(/[/\\]/);
  return (parts[parts.length - 1] ?? "").trim();
}

export function photoExtension(fileName: string): "jpg" | "png" | "webp" | "gif" | null {
  const base = importBasename(fileName).toLowerCase();
  const dot = base.lastIndexOf(".");
  if (dot < 1) return null;
  const extension = base.slice(dot + 1);
  if (!PHOTO_EXTENSIONS.has(extension)) return null;
  return extension === "jpeg" ? "jpg" : (extension as "jpg" | "png" | "webp" | "gif");
}

export async function importObjectPath(fileName: string): Promise<string | null> {
  const extension = photoExtension(fileName);
  if (!extension) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(importBasename(fileName).toLowerCase()));
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32);
  return `i-${hex}.${extension}`;
}

export function isImportObjectPath(value: string): boolean {
  return /^i-[a-f0-9]{32}\.(jpg|png|webp|gif)$/.test(value);
}

export function sniffImageBytes(bytes: Uint8Array): "jpg" | "png" | "webp" | "gif" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (bytes.length >= 6) {
    const head = String.fromCharCode(...bytes.slice(0, 6));
    if (head === "GIF87a" || head === "GIF89a") return "gif";
  }
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") {
    return "webp";
  }
  return null;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((record) => record.some((value) => value.trim() !== ""));
}

export function previewImport(csvText: string, photos: readonly ChosenPhoto[]): { error: string } | { rows: ImportPreviewRow[] } {
  const table = parseCsv(csvText);
  if (table.length === 0) return { error: "The CSV is empty. The first row must be name,price,category,image." };

  const header = table[0].map((cell) => cell.trim().toLowerCase());
  const columns = new Map<string, number>();
  header.forEach((name, index) => {
    if (!columns.has(name)) columns.set(name, index);
  });
  for (const column of IMPORT_COLUMNS) {
    if (!columns.has(column)) {
      return { error: "The first row must include name, price, category, and image." };
    }
  }

  const byName = new Map<string, ChosenPhoto[]>();
  for (const photo of photos) {
    const key = importBasename(photo.name).toLowerCase();
    if (!key) continue;
    const list = byName.get(key) ?? [];
    list.push(photo);
    byName.set(key, list);
  }

  const rows: ImportPreviewRow[] = [];
  const seen = new Set<string>();
  for (let index = 1; index < table.length; index += 1) {
    const record = table[index];
    const read = (column: string) => {
      const position = columns.get(column) ?? -1;
      return (record[position] ?? "").trim();
    };
    const nameRaw = read("name");
    const priceRaw = read("price");
    const categoryRaw = read("category");
    const imageRaw = read("image");
    const errors: string[] = [];
    const name = parseProductName(nameRaw);
    if (!name) errors.push("Type a product name, up to 80 characters.");

    let priceKobo: number | null = null;
    if (priceRaw) {
      priceKobo = nairaToKobo(priceRaw);
      if (priceKobo === null) errors.push("Price must be a naira amount such as 1500 or 1500.50, or be left blank.");
    }

    if (categoryRaw && !parseCategoryName(categoryRaw)) {
      errors.push("Category names can be up to 40 characters.");
    }

    const imageBase = importBasename(imageRaw);
    if (!imageBase) {
      errors.push("Type the photo file name in the image column.");
    } else if (!photoExtension(imageBase)) {
      errors.push("The photo must be a JPG, PNG, WEBP, or GIF file.");
    } else {
      const matches = byName.get(imageBase.toLowerCase()) ?? [];
      if (matches.length === 0) errors.push(`Choose a photo named ${imageBase}.`);
      else if (matches.length > 1) errors.push(`Two chosen photos are named ${imageBase}.`);
      else if (matches[0].size > MAX_IMPORT_PHOTO_BYTES) errors.push("That photo is over 4 MB.");
      else if (matches[0].size <= 0) errors.push("That photo is empty.");
    }

    const duplicateKey = `${(name ?? nameRaw).toLowerCase()}\n${imageBase.toLowerCase()}`;
    if (name && imageBase && seen.has(duplicateKey)) {
      errors.push("This name and photo are already on an earlier row.");
    }
    if (name && imageBase) seen.add(duplicateKey);

    rows.push({
      line: index + 1,
      name: name ?? nameRaw,
      price: priceRaw,
      category: categoryRaw,
      image: imageBase || imageRaw,
      priceKobo: priceRaw ? priceKobo : null,
      errors,
    });
  }

  if (rows.length === 0) return { error: "The CSV has no product rows under the header." };
  return { rows };
}
