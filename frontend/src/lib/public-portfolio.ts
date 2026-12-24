// Lightweight client-side deduplication for public portfolio metadata
// shared across PublicHeader and PublicFooter on subpages.

interface CachedPortfolio {
  profile?: {
    full_name?: string;
    headline?: string;
    has_resume?: boolean;
    social_links?: Record<string, string>;
  };
  projects?: {
    slug: string;
    name: string;
    description: string;
  }[];
  garage_posts?: {
    slug: string;
    title: string;
    summary: string;
    language: "en" | "fa";
  }[];
}

let inFlight: Promise<CachedPortfolio | null> | null = null;
let cachedData: CachedPortfolio | null = null;
let cachedAt = 0;

export function fetchPublicPortfolioCached(): Promise<CachedPortfolio | null> {
  const now = Date.now();
  if (cachedData && now - cachedAt < 15_000) {
    return Promise.resolve(cachedData);
  }
  if (inFlight) return inFlight;

  inFlight = fetch("/api/v1/public/portfolio")
    .then((r) => (r.ok ? (r.json() as Promise<CachedPortfolio>) : null))
    .then((data) => {
      if (data) {
        cachedData = data;
        cachedAt = Date.now();
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}
