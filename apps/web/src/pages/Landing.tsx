import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useGroup } from '../hooks/useGroup';
import { formatUnits } from '../services/solana/format';
import { Link } from '../utils/router';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { GroupCardSkeleton } from '../components/Skeleton';

const STEPS = [
  { number: '01', title: 'landing.step1Title', text: 'landing.step1Text' },
  { number: '02', title: 'landing.step2Title', text: 'landing.step2Text' },
  { number: '03', title: 'landing.step3Title', text: 'landing.step3Text' },
] as const;

const BENEFITS = [
  { title: 'landing.benefit1Title', text: 'landing.benefit1Text' },
  { title: 'landing.benefit2Title', text: 'landing.benefit2Text' },
  { title: 'landing.benefit3Title', text: 'landing.benefit3Text' },
] as const;

const CTA_PRIMARY =
  'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-mint px-6 text-sm font-bold text-forest transition-colors hover:bg-[#5fd19c]';
const CTA_SECONDARY =
  'inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/30 px-6 text-sm font-bold text-white transition-colors hover:bg-white/10';

export function Landing() {
  const { t } = useI18n();
  const demo = useGroup(config.demoGroupId === undefined ? undefined : String(config.demoGroupId));

  return (
    <div className="space-y-20 pb-20">
      <section className="surface-dark relative overflow-hidden px-6 py-16 sm:px-12 sm:py-24">
        <div
          className="pointer-events-none absolute -right-24 -top-32 size-96 rounded-full bg-mint/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="animate-fade-up">
            <Badge tone="dark" className="mb-6">
              {t('landing.heroKicker')}
            </Badge>
            <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.1] text-white sm:text-5xl lg:text-6xl">
              {t('landing.heroTitle')}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-cream/80 sm:text-lg">
              {t('landing.heroDescription')}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/groups" className={CTA_PRIMARY}>
                {t('landing.ctaExplore')}
                <span aria-hidden="true">→</span>
              </Link>
              <Link to="/groups/new" className={CTA_SECONDARY}>
                {t('landing.ctaCreate')}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-cream/70">
              <span className="inline-flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-mint" /> {t('common.onChainOnly')}
              </span>
              <Link to="/dashboard" className="font-semibold text-mint hover:underline">
                {t('landing.ctaDashboard')} →
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="animate-fade-up rounded-3xl border border-mint/25 bg-forest/70 p-6 backdrop-blur">
              <div className="mb-5 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-mint">
                  {t('common.protocolName')}
                </p>
                <span className="size-2 animate-pulse rounded-full bg-mint" aria-hidden="true" />
              </div>
              <div className="space-y-3">
                {STEPS.map((step) => (
                  <div
                    key={step.number}
                    className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5"
                  >
                    <span className="tabular flex size-8 items-center justify-center rounded-lg bg-mint/20 text-sm font-bold text-mint">
                      {step.number}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{t(step.title)}</p>
                      <p className="mt-0.5 text-xs text-cream/60">{t(step.text)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-2xl bg-mint/10 p-4 text-xs leading-relaxed text-cream/80">
                <p className="font-bold text-mint">{t('landing.tokenNoteTitle')}</p>
                <p className="mt-1.5">{t('common.testTokenDisclaimer')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-3xl font-extrabold text-forest">{t('landing.howTitle')}</h2>
          <p className="mt-2 text-sm text-ink-muted">{t('landing.howSubtitle')}</p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map((step) => (
            <Card key={step.number}>
              <span className="tabular flex size-10 items-center justify-center rounded-xl bg-mint/25 text-sm font-extrabold text-deep">
                {step.number}
              </span>
              <h3 className="mt-4 text-lg font-bold text-forest">{t(step.title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t(step.text)}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-3xl font-extrabold text-forest">{t('landing.benefitsTitle')}</h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title} className="rounded-2xl border-l-4 border-mint bg-white p-5">
              <h3 className="font-bold text-forest">{t(benefit.title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t(benefit.text)}</p>
            </div>
          ))}
        </div>
      </section>

      {config.demoGroupId !== undefined ? (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-3xl font-extrabold text-forest">{t('landing.demoTitle')}</h2>
              <p className="mt-2 text-sm text-ink-muted">{t('landing.demoDescription')}</p>
            </div>
          </div>
          {demo.loading ? (
            <GroupCardSkeleton />
          ) : demo.data ? (
            <div className="max-w-xl">
              <div className="mb-3 text-sm font-medium text-deep">
                {demo.data.group.name} · {formatUnits(demo.data.group.contributionAmount)}/{' '}
                {config.tokenLabel}
              </div>
              <Link
                to={`/groups/${demo.data.id}`}
                className="inline-flex h-11 items-center rounded-xl bg-forest px-5 text-sm font-bold text-mint hover:bg-deep"
              >
                {t('landing.seeGroup')}
              </Link>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">{t('details.loadError')}</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
