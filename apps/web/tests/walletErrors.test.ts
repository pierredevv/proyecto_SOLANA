import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { translate } from '../src/i18n/index.ts';
import { classifyError, classifyWalletError } from '../src/utils/errors.ts';

const LOCALES = ['es', 'en'] as const;

function assertLocalized(key: string): void {
  for (const locale of LOCALES) {
    const value = translate(locale, key);
    assert.notEqual(value, key, `${locale}: clave sin traducir ${key}`);
    assert.ok(!value.includes('https://'), `${locale}: se filtró una URL en ${key}`);
  }
}

test('classifyWalletError devuelve claves localizadas y nunca el texto crudo', () => {
  const cases: Array<[unknown, string]> = [
    [{ name: 'WalletSignTransactionError' }, 'tx.rejected'],
    [{ code: 4001 }, 'tx.rejected'],
    [{ message: 'No compatible wallet detected' }, 'wallet.notDetected'],
    [{ message: 'Wallet not installed' }, 'wallet.notDetected'],
    [{ message: 'Wrong network selected in wallet' }, 'wallet.wrongNetwork'],
    [{ message: 'Insufficient SOL for fee' }, 'wallet.insufficientSol'],
    [{ message: 'Insufficient token balance for this contribution' }, 'wallet.insufficientTokens'],
    [{ message: 'Provider failed at https://example.invalid/key?token=abc' }, 'tx.unknownError'],
  ];

  for (const [error, expected] of cases) {
    const key = classifyWalletError(error);
    assert.equal(key, expected);
    assertLocalized(key);
  }
});

test('classifyError distingue tokens insuficientes de SOL insuficiente', () => {
  assert.equal(classifyError(new Error('Insufficient token balance')), 'wallet.insufficientTokens');
  assert.equal(classifyError(new Error('Insufficient funds for fee')), 'wallet.insufficientSol');
  assert.equal(classifyError(new Error('User rejected the request')), 'tx.rejected');
  assert.equal(classifyError(new Error('boom')), 'tx.unknownError');
  assertLocalized(classifyError(new Error('Insufficient token balance')));
});

test('el banner de token de prueba es explícito en ambos idiomas', () => {
  const key = 'common.testTokenBanner';
  assertLocalized(key);
  assert.match(translate('es', key), /no es USDC oficial/i);
  assert.match(translate('en', key), /not official USDC/i);
  assert.match(translate('es', key), /no tiene valor monetario/i);
  assert.match(translate('en', key), /no monetary value/i);

  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /role="note"/);
  assert.match(app, /t\('common\.testTokenBanner'\)/);
});

test('la pista de red se interpola y no afirma una red distinta', () => {
  assert.match(translate('es', 'wallet.networkHint', { network: 'devnet' }), /devnet/);
  assert.match(translate('en', 'wallet.networkHint', { network: 'devnet' }), /devnet/);
  assertLocalized('wallet.networkHint');
});
