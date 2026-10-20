export const DEFAULT_WHATSAPP_NUMBER = "+2349067998885";

export function whatsAppDigits(number: string): string {
  return number.replace(/\D/g, "");
}

export function askForPriceUrl(number: string, productName: string): string {
  const digits = whatsAppDigits(number);
  const message = `Hello, I would like to ask the price of ${productName}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
