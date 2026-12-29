export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '');
  return digits.replace(/^0?(?=8)/, '62');
}
