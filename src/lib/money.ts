const MAX_WHOLE_DIGITS = 9;

export function nairaToKobo(input: string): number | null {
  const cleaned = input.replace(/₦/g, "").replace(/,/g, "").replace(/\s/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [whole, frac = ""] = cleaned.split(".");
  if (whole.length > MAX_WHOLE_DIGITS) return null;

  const kobo = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(kobo)) return null;
  return kobo;
}

export function koboToInput(kobo: number): string {
  const whole = Math.floor(Math.abs(kobo) / 100);
  const frac = Math.abs(kobo) % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(2, "0")}`;
}

export function formatNaira(kobo: number): string {
  const negative = kobo < 0;
  const abs = Math.abs(kobo);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const withCommas = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const amount = frac === 0 ? withCommas : `${withCommas}.${String(frac).padStart(2, "0")}`;
  return `${negative ? "-" : ""}₦${amount}`;
}
