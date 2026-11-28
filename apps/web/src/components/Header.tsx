import { useState } from 'react';

import { useI18n } from '../contexts/I18nContext';
import { localeNames, type Locale } from '../i18n';
import { Link, usePath } from '../utils/router';
import { cn } from '../utils/cn';
import { WalletButton } from './WalletButton';

const LINKS = [
  { to: '/', key: 'nav.home' },
  { to: '/dashboard', key: 'nav.dashboard' },
  { to: '/groups', key: 'nav.explore' },
  { to: '/groups/new', key: 'nav.create' },
  { to: '/my-groups', key: 'nav.myGroups' },
  { to: '/history', key: 'nav.history' },
  { to: '/profile', key: 'nav.profile' },
  { to: '/assistant', key: 'nav.assistant' },
] as const;

export function Header() {
  const { t, locale, setLocale } = useI18n();
  const path = usePath();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" ariaLabel={t('common.appName')}>
          <span className="flex size-9 items-center justify-center rounded-xl bg-forest text-mint">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 17c0-6 4-10 10-11 1 7-3 12-10 11Z" strokeLinejoin="round" />
              <path d="M5 20c3-5 6-8 10-11" strokeLinecap="round" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-extrabold tracking-[0.12em] text-forest">
              {t('common.appName')}
            </span>
            <span className="hidden text-[10px] font-medium tracking-wide text-ink-muted sm:block">
              {t('common.protocolName')}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label={t('nav.mainNavigation')}>
          {LINKS.map((link) => {
            const active = link.to === '/' ? path === '/' : path.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active ? 'bg-forest text-mint' : 'text-ink-muted hover:bg-white hover:text-forest',
                )}
              >
                {t(link.key)}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div
            className="hidden items-center rounded-lg border border-line bg-white p-0.5 sm:flex"
            role="group"
            aria-label={t('nav.language')}
          >
            {(['es', 'en'] as Locale[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setLocale(item)}
                aria-pressed={locale === item}
                className={cn(
                  'rounded-md px-2 py-1 text-xs font-bold transition-colors',
                  locale === item ? 'bg-forest text-mint' : 'text-ink-muted hover:text-forest',
                )}
                title={localeNames[item]}
              >
                {item.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="hidden sm:block">
            <WalletButton compact />
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-forest hover:bg-white lg:hidden"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
              {menuOpen ? (
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav className="border-t border-line bg-white px-4 py-3 lg:hidden" aria-label={t('nav.mobileNavigation')}>
          <div className="grid gap-1">
            {LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  'rounded-lg px-3 py-2.5 text-sm font-medium',
                  path === link.to ? 'bg-forest text-mint' : 'text-forest hover:bg-cream',
                )}
              >
                {t(link.key)}
              </Link>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <div className="flex gap-1" role="group" aria-label={t('nav.language')}>
              {(['es', 'en'] as Locale[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLocale(item)}
                  aria-pressed={locale === item}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-bold',
                    locale === item ? 'bg-forest text-mint' : 'bg-cream text-ink-muted',
                  )}
                >
                  {localeNames[item]}
                </button>
              ))}
            </div>
            <WalletButton compact />
          </div>
        </nav>
      ) : null}
    </header>
  );
}
