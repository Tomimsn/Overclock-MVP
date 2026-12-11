import { DEFAULT_QUOTES } from '@/domain/constants';

export function getAllQuotes(customQuotes: string[] = []): string[] {
  return [...DEFAULT_QUOTES, ...customQuotes.filter((q) => q.trim().length > 0)];
}

export function pickRandomQuote(customQuotes: string[] = [], exclude?: string): string {
  const pool = getAllQuotes(customQuotes);
  if (pool.length === 0) return DEFAULT_QUOTES[0];
  if (pool.length === 1) return pool[0];

  const candidates = exclude ? pool.filter((q) => q !== exclude) : pool;
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(Math.random() * list.length)];
}
