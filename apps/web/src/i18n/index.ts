import { en } from './en';
import { es } from './es';

/** Widen literal strings so `en` may supply any translation for the same keys. */
type Widened<T> = T extends string ? string : { [K in keyof T]: Widened<T[K]> };

export type Dictionary = Widened<typeof es>;
export type Locale = 'es' | 'en';

type Join<K extends string, P extends string> = `${K}.${P}`;
type Leaves<T> = {
  [K in keyof T & string]: T[K] extends string ? K : Join<K, Leaves<T[K]>>;
}[keyof T & string];

export type TranslationKey = Leaves<typeof es>;
export type TranslateVars = Record<string, string | number>;

export const dictionaries: Record<Locale, Dictionary> = { es, en };
export const DEFAULT_LOCALE: Locale = 'es';

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'es' || value === 'en';
}

function readPath(dictionary: Dictionary, key: string): string {
  const value = key.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object' && part in acc) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, dictionary);
  return typeof value === 'string' ? value : key;
}

export function translate(
  locale: Locale,
  key: string,
  vars?: TranslateVars,
): string {
  const raw = readPath(dictionaries[locale], key);
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export const localeNames: Record<Locale, string> = {
  es: 'Español',
  en: 'English',
};
