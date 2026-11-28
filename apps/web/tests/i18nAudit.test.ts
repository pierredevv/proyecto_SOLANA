import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  DEFAULT_LOCALE,
  dictionaries,
  isLocale,
  translate,
  type Locale,
} from '../src/i18n/index.ts';
import { GROUP_STATUS } from '../../../packages/shared/src/constants.ts';

const LOCALES: Locale[] = ['es', 'en'];

function leaves(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === 'object'
      ? leaves(child as Record<string, unknown>, path)
      : [path];
  });
}

const esKeys = leaves(dictionaries.es).sort();
const enKeys = leaves(dictionaries.en).sort();

test('es y en tienen exactamente las mismas claves', () => {
  assert.ok(esKeys.length > 0);
  assert.deepEqual(enKeys, esKeys);
  assert.equal(new Set(esKeys).size, esKeys.length, 'no debe haber claves duplicadas');
});

test('todas las claves resuelven a texto en ambos idiomas', () => {
  for (const locale of LOCALES) {
    for (const key of esKeys) {
      const value = translate(locale, key);
      assert.equal(typeof value, 'string');
      assert.notEqual(value, key, `${locale}: clave sin traducir ${key}`);
      assert.ok(value.length > 0, `${locale}: valor vacío ${key}`);
    }
  }
});

test('los estados on-chain tienen etiqueta traducida en ambos idiomas', () => {
  for (const name of Object.keys(GROUP_STATUS)) {
    const key = `status.${name}`;
    assert.ok(esKeys.includes(key), `falta ${key} en el diccionario`);
    for (const locale of LOCALES) {
      assert.notEqual(translate(locale, key), key, `${locale}: ${key} sin traducir`);
    }
  }
  assert.notEqual(translate('es', 'status.PayoutReady'), translate('en', 'status.PayoutReady'));
});

test('el español es el idioma por defecto y el único fallback', () => {
  assert.equal(DEFAULT_LOCALE, 'es');
  assert.equal(isLocale('es'), true);
  assert.equal(isLocale('en'), true);
  assert.equal(isLocale('fr'), false);
  assert.equal(isLocale(null), false);
  assert.equal(isLocale(undefined), false);
});

test('la interpolación sustituye variables y deja las desconocidas intactas', () => {
  assert.match(translate('es', 'create.membersHint', { min: 3, max: 20 }), /3.*20/);
  assert.match(translate('en', 'explore.groupsFound', { count: 7 }), /7 groups/);
  assert.match(translate('es', 'create.membersHint', { min: 3, max: 20, extra: 'x' }), /3.*20/);
  assert.equal(translate('es', 'common.empty', { unused: 'x' }), dictionaries.es.common.empty);
});

test('los textos corregidos siguen traducidos y no vuelven a estar hardcodeados', () => {
  assert.notEqual(translate('es', 'common.pageNotFound'), translate('en', 'common.pageNotFound'));
  assert.notEqual(translate('es', 'nav.mainNavigation'), translate('en', 'nav.mainNavigation'));
  assert.notEqual(translate('es', 'nav.mobileNavigation'), translate('en', 'nav.mobileNavigation'));

  const sources = ['src/App.tsx', 'src/components/Header.tsx']
    .map((path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'))
    .join('\n');
  assert.ok(!sources.includes('description="Page not found"'));
  assert.ok(!sources.includes('aria-label="Main navigation"'));
  assert.ok(!sources.includes('aria-label="Mobile navigation"'));
});
