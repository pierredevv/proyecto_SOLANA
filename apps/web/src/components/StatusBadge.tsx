import { useI18n } from '../contexts/I18nContext';
import { statusName } from '../services/solana/format';
import { Badge, type BadgeTone } from './Badge';

const TONES: Record<string, BadgeTone> = {
  Created: 'neutral',
  Filling: 'amber',
  Ready: 'mint',
  Active: 'green',
  PayoutReady: 'mint',
  Completed: 'dark',
  Cancelled: 'red',
};

export function StatusBadge({ status }: { status: unknown }) {
  const { t } = useI18n();
  const name = statusName(status);
  if (!name) return <Badge>—</Badge>;
  return (
    <Badge tone={TONES[name] ?? 'neutral'}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {t(`status.${name}`)}
    </Badge>
  );
}
