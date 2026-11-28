import { useI18n } from '../contexts/I18nContext';
import { cn } from '../utils/cn';

export function RoundProgress({
  current,
  total,
  collected,
  required,
  distributed = false,
  compact = false,
}: {
  current: number;
  total: number;
  collected: number;
  required: number;
  distributed?: boolean;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const safeRequired = Math.max(required, 1);
  const roundPercent = Math.min(100, Math.round((collected / safeRequired) * 100));


  return (
    <div className={cn('space-y-4', compact && 'space-y-2')}>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
          <span className="text-ink-muted">{t('details.roundProgress')}</span>
          <span className="tabular text-forest">
            {distributed
              ? t('details.distributed')
              : t('details.roundContributions', { count: collected, total: safeRequired })}
          </span>
        </div>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-cream"
          role="progressbar"
          aria-valuenow={collected}
          aria-valuemin={0}
          aria-valuemax={safeRequired}
          aria-label={t('details.roundProgress')}
        >
          <div
            className="h-full rounded-full bg-mint transition-[width] duration-500"
            style={{ width: `${distributed ? 100 : roundPercent}%` }}
          />
        </div>
      </div>
      {!compact ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
            <span className="text-ink-muted">{t('details.cycleProgress')}</span>
            <span className="tabular text-forest">
              {t('details.roundOf', { current, total })}
            </span>
          </div>
          <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: Math.max(total, 1) }, (_, index) => (
              <span
                key={index}
                className={cn(
                  'h-1.5 flex-1 rounded-full',
                  index < current ? 'bg-deep' : 'bg-line',
                )}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
