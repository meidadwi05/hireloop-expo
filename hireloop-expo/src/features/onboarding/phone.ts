export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '');
  return digits.replace(/^0?(?=8)/, '62');
}

export function validPhone(raw: string) {
  return /^628\d{8,12}$/.test(normalizePhone(raw));
}
