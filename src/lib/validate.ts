export function parseEmailAddress(input: string): string | null {
  const email = input.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (/[\u0000-\u001f\u007f]/.test(email)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function parseHelperName(input: string): string | null {
  if (/[\u0000-\u001f\u007f]/.test(input)) return null;
  const name = input.replace(/\s+/g, " ").trim();
  if (name.length > 80) return null;
  return name;
}

export function parseCategoryName(input: string): string | null {
  if (/[\u0000-\u001f\u007f]/.test(input)) return null;
  const name = input.replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > 40) return null;
  return name;
}

export function parseProductName(input: string): string | null {
  if (/[\u0000-\u001f\u007f]/.test(input)) return null;
  const name = input.replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > 80) return null;
  return name;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function parseCustomerName(input: string): string | null {
  return parseProductName(input);
}

export function parsePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  const compact = trimmed.replace(/[\s().-]/g, "");
  if (!/^\+?\d{7,15}$/.test(compact)) return null;
  return compact;
}

export function parseAddress(input: string): string | null {
  if (/[\u0000-\u001f\u007f]/.test(input)) return null;
  const address = input.replace(/\s+/g, " ").trim();
  if (address.length < 5 || address.length > 200) return null;
  return address;
}

export function parseCity(input: string): string | null {
  if (/[\u0000-\u001f\u007f]/.test(input)) return null;
  const city = input.replace(/\s+/g, " ").trim();
  if (city.length < 2 || city.length > 80) return null;
  return city;
}

export function parseNotes(input: string): string | null {
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(input)) return null;
  const notes = input.replace(/\r\n/g, "\n").trim();
  if (notes.length > 400) return null;
  return notes;
}

export function parseProductDescription(input: string): string | null {
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(input)) return null;
  const description = input.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (description.length > 1000) return null;
  return description;
}

export function parseReviewName(input: string): string | null {
  return parseProductName(input);
}

export function parseRating(input: string): number | null {
  if (!/^[1-5]$/.test(input.trim())) return null;
  return Number(input.trim());
}

export function parseReviewBody(input: string): string | null {
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(input)) return null;
  const body = input.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (body.length < 2 || body.length > 600) return null;
  return body;
}
