const WATCHLIST_KEY = 'pasanaku.watchlist';
const ACTIVITY_KEY = 'pasanaku.activity';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be disabled; watchlist is only a convenience */
  }
}

/** Local references only. Financial values are NEVER stored locally. */
export function getWatchlist(): string[] {
  const values = readJson<unknown>(WATCHLIST_KEY, []);
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : [];
}

export function addToWatchlist(groupId: string): void {
  const current = new Set(getWatchlist());
  current.add(groupId);
  writeJson(WATCHLIST_KEY, [...current]);
}

export function removeFromWatchlist(groupId: string): void {
  writeJson(
    WATCHLIST_KEY,
    getWatchlist().filter((id) => id !== groupId),
  );
}

export type LocalActivity = {
  signature: string;
  groupId: string;
  action: string;
  timestamp: number;
};

export function getLocalActivity(): LocalActivity[] {
  const values = readJson<unknown>(ACTIVITY_KEY, []);
  return Array.isArray(values)
    ? values.filter(
        (value): value is LocalActivity =>
          Boolean(value) &&
          typeof value === 'object' &&
          typeof (value as LocalActivity).signature === 'string',
      )
    : [];
}

export function addLocalActivity(entry: LocalActivity): void {
  writeJson(ACTIVITY_KEY, [entry, ...getLocalActivity()].slice(0, 100));
}
