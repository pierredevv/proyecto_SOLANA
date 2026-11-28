import { Assistant } from './pages/Assistant';
import { EmptyState } from './components/EmptyState';
import { Header } from './components/Header';
import { useI18n } from './contexts/I18nContext';
import { CreateGroup } from './pages/CreateGroup';
import { Dashboard } from './pages/Dashboard';
import { ExploreGroups } from './pages/ExploreGroups';
import { GroupDetails } from './pages/GroupDetails';
import { Landing } from './pages/Landing';
import { MyGroups } from './pages/MyGroups';
import { Profile } from './pages/Profile';
import { TransactionHistory } from './pages/TransactionHistory';
import { matchRoute, usePath } from './utils/router';

function Routes() {
  const { t } = useI18n();
  const path = usePath();
  const groupRoute = matchRoute(path, '/groups/:id');

  if (path === '/') return <Landing />;
  if (path === '/dashboard') return <Dashboard />;
  if (path === '/groups') return <ExploreGroups />;
  if (path === '/groups/new') return <CreateGroup />;
  if (path === '/assistant') return <Assistant />;
  if (groupRoute?.id && /^\d+$/.test(groupRoute.id)) return <GroupDetails groupId={groupRoute.id} />;
  if (path === '/my-groups') return <MyGroups />;
  if (path === '/history') return <TransactionHistory />;
  if (path === '/profile') return <Profile />;
  return <EmptyState title="404" description={t('common.pageNotFound')} />;
}

export function App() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <button
        type="button"
        onClick={() => document.getElementById('main-content')?.focus()}
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-forest focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-mint"
      >
        {t('common.details')}
      </button>
      <Header />
      <div
        role="note"
        className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800"
      >
        {t('common.testTokenBanner')}
      </div>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
      >
        <Routes />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-ink-muted sm:px-6 lg:px-8">
          <div>
            <p className="font-extrabold tracking-[0.12em] text-forest">{t('common.appName')}</p>
            <p className="mt-1">{t('footer.tagline')}</p>
          </div>
          <div className="max-w-md text-right">
            <p className="font-semibold text-deep">{t('footer.builtOn')}</p>
            <p className="mt-1">{t('footer.disclaimer')}</p>
            <p className="mt-1">{t('footer.rights')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
