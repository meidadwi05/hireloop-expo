const VALID_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.id",
  "yahoo.co.uk",
  "yahoo.co.jp",
  "yahoo.com.sg",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "outlook.co.id",
  "hotmail.com",
  "hotmail.co.id",
  "live.com",
  "icloud.com",
  "me.com",
  "mail.com",
  "email.com",
  "proton.me",
  "protonmail.com",
  "yopmail.com",
]);

const TARGET_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "yahoo.co.id",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "yopmail.com",
];

const TLD_TYPOS: Record<string, string> = {
  con: "com",
  cmo: "com",
  cm: "com",
  comm: "com",
  c0m: "com",
  vom: "com",
  xom: "com",
  om: "com",
  "co.di": "co.id",
  "co.i": "co.id",
};

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function matchClosestProviderDomain(domain: string): string | null {
  if (VALID_DOMAINS.has(domain)) return null;

  let bestDomain: string | null = null;
  let bestDistance = Infinity;

  for (const target of TARGET_DOMAINS) {
    const dist = levenshtein(domain, target);
    if (dist > 0 && dist <= 2 && dist < bestDistance) {
      bestDistance = dist;
      bestDomain = target;
    }
  }

  return bestDomain;
}

export interface EmailTypoSuggestion {
  typedDomain: string;
  suggestedDomain: string;
  suggestedEmail: string;
}

/**
 * Detects Gmail/Yahoo/provider & TLD typos in an email address and returns a suggested correction.
 */
export function detectEmailDomainTypo(email: string): EmailTypoSuggestion | null {
  const trimmed = (email || "").trim();
  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex <= 0) return null;

  const localPart = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1).toLowerCase();
  if (!domain || !domain.includes(".")) return null;

  if (VALID_DOMAINS.has(domain)) return null;

  // 1. Obvious TLD typos (e.g. .con, .cmo, .comm, .co.di)
  for (const [badTld, goodTld] of Object.entries(TLD_TYPOS)) {
    const suffix = `.${badTld}`;
    if (domain.endsWith(suffix)) {
      const fixedDomain = `${domain.slice(0, -suffix.length)}.${goodTld}`;
      const deeper = matchClosestProviderDomain(fixedDomain);
      const suggestedDomain = deeper ?? fixedDomain;
      return {
        typedDomain: domain,
        suggestedDomain,
        suggestedEmail: `${localPart}@${suggestedDomain}`,
      };
    }
  }

  // 2. Levenshtein distance <= 2 against major provider domains
  const closest = matchClosestProviderDomain(domain);
  if (closest) {
    return {
      typedDomain: domain,
      suggestedDomain: closest,
      suggestedEmail: `${localPart}@${closest}`,
    };
  }

  // 3. Invalid TLD combinations on gmail / yahoo SLD (e.g. gmail.co.id, gmai.co, yaho.co)
  const dotIndex = domain.indexOf(".");
  const sld = dotIndex !== -1 ? domain.slice(0, dotIndex) : domain;
  const tld = dotIndex !== -1 ? domain.slice(dotIndex + 1) : "";

  if (sld.length >= 3) {
    if (levenshtein(sld, "gmail") <= 1 || sld === "gmaill" || sld === "gmial" || sld === "gamil") {
      return {
        typedDomain: domain,
        suggestedDomain: "gmail.com",
        suggestedEmail: `${localPart}@gmail.com`,
      };
    }

    if (levenshtein(sld, "yahoo") <= 1 || sld === "yahooo" || sld === "yhaoo" || sld === "yahho") {
      const suggestedDomain = tld.startsWith("co") || tld.includes("id") ? "yahoo.co.id" : "yahoo.com";
      return {
        typedDomain: domain,
        suggestedDomain,
        suggestedEmail: `${localPart}@${suggestedDomain}`,
      };
    }
  }

  return null;
}
