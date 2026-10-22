export const DEFAULT_WHATSAPP_NUMBER = "+2349067998885";

export function whatsAppDigits(number: string): string {
  return number.replace(/\D/g, "");
}

// Nigerian numbers are often typed as 0803..., which WhatsApp needs as 234803...
export function internationalDigits(number: string): string {
  const digits = whatsAppDigits(number);
  if (digits.length === 11 && digits.startsWith("0")) return `234${digits.slice(1)}`;
  return digits;
}

export function chatUrl(number: string, message: string): string {
  return `https://wa.me/${internationalDigits(number)}?text=${encodeURIComponent(message)}`;
}

export function orderQuestionUrl(number: string, code: string): string {
  return chatUrl(number, `Hello, I am asking about my order ${code}.`);
}

export function askForPriceUrl(number: string, productName: string): string {
  const digits = whatsAppDigits(number);
  const message = `Hello, I would like to ask the price of ${productName}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
