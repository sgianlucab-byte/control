export const MAX_MONEY = 1_000_000_000_000;
export function canonicalDigits(value: string) {
  return value.replace(/^0+(?=\d)/, "");
}
export function formatMoneyDigits(value: string) {
  const digits = canonicalDigits(value);
  return digits ? "$" + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "";
}
export function digitCount(value: string) {
  return (value.match(/\d/g) ?? []).length;
}
export function caretForDigits(formatted: string, count: number) {
  if (!formatted) return 0;
  if (count <= 0) return 1;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++)
    if (/\d/.test(formatted[i]) && ++seen === count) return i + 1;
  return formatted.length;
}
/** Pasted values may use CLP separators or other common currency grouping.
 * Fractions are rejected instead of silently converting 30,50 into 3050 pesos. */
export function parsePastedMoney(value: string): string | null {
  let text = value.trim().replace(/CLP/gi, "").replace(/\$/g, "").trim();
  if (!text || /[^\d.,\s]/.test(text)) return null;
  text = text.replace(/[\s\u00a0\u202f]/g, "");
  if (/^\d+$/.test(text)) return canonicalDigits(text);
  if (/^\d{1,3}(?:\.\d{3})+$/.test(text) || /^\d{1,3}(?:,\d{3})+$/.test(text))
    return canonicalDigits(text.replace(/[.,]/g, ""));
  const decimal = text.match(/^(.+)[.,](\d{1,2})$/);
  if (decimal && /^0+$/.test(decimal[2])) {
    const integer = decimal[1];
    if (
      /^\d+$/.test(integer) ||
      /^\d{1,3}(?:\.\d{3})+$/.test(integer) ||
      /^\d{1,3}(?:,\d{3})+$/.test(integer)
    )
      return canonicalDigits(integer.replace(/[.,]/g, ""));
  }
  return null;
}
export function spliceMoneyDigits(
  value: string,
  start: number,
  end: number,
  insert: string,
) {
  const joined = value.slice(0, start) + insert + value.slice(end),
    digits = canonicalDigits(joined);
  const removed = joined.length - digits.length;
  return { digits, caret: Math.max(0, start + insert.length - removed) };
}
