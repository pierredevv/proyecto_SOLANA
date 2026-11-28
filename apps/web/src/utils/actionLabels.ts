import type { TranslationKey } from '../i18n';
import type { ActionKind } from '../types';

export const ACTION_LABELS: Record<ActionKind, TranslationKey> = {
  join: 'details.join',
  start: 'details.start',
  preContribute: 'details.preContribute',
  deposit: 'details.deposit',
  release: 'details.release',
  cancel: 'details.cancel',
  refund: 'details.refund',
};
