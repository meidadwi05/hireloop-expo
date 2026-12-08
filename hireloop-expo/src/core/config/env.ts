const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
const rawLandingPageUrl = process.env.EXPO_PUBLIC_LANDING_PAGE_URL?.trim();

function normalizeHttpUrl(value: string | undefined, variableName: string): string | undefined {
  if (!value) return undefined;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${variableName} harus berupa URL HTTP/HTTPS yang valid.`);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`${variableName} hanya mendukung protokol HTTP atau HTTPS.`);
  }

  return value.replace(/\/+$/, '');
}

const apiUrl = normalizeHttpUrl(rawApiUrl, 'EXPO_PUBLIC_API_URL');
const landingPageUrl = normalizeHttpUrl(rawLandingPageUrl, 'EXPO_PUBLIC_LANDING_PAGE_URL') ?? 'https://hireloop.site';

export const env = {
  apiUrl,
  landingPageUrl,
  isApiConfigured: Boolean(apiUrl),
} as const;

export function requireApiUrl(): string {
  if (!apiUrl) {
    throw new Error(
      'EXPO_PUBLIC_API_URL belum dikonfigurasi. Atur environment Expo/EAS lalu restart Metro.',
    );
  }

  return apiUrl;
}
