import { Link, useLocation } from 'react-router-dom'
import { GITHUB_URL } from '../../data/siteStats'

export function SiteNav({ t, locale, setLocale }) {
  const location = useLocation()

  const linkClass = (path) => {
    const active = location.pathname === path
    return `text-sm font-medium no-underline transition-colors ${
      active ? 'text-[#ecd092]' : 'text-[#bdb5a8] hover:text-[#f5f0e6]'
    }`
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080b14]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
        <Link
          to="/"
          className="ag-serif text-lg font-bold tracking-tight text-[#ecd092] no-underline transition-colors hover:text-[#fff3d4]"
        >
          Art Globe
        </Link>

        <nav className="flex flex-wrap items-center gap-5">
          <Link to="/explore" className={linkClass('/explore')}>
            {t('nav.explore')}
          </Link>
          <Link to="/about" className={linkClass('/about')}>
            {t('nav.about')}
          </Link>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-[#bdb5a8] no-underline transition-colors hover:text-[#f5f0e6]"
          >
            {t('nav.github')}
          </a>

          <div className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] p-0.5">
            <button
              type="button"
              onClick={() => setLocale('en')}
              aria-pressed={locale === 'en'}
              aria-label={t('lang.en')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                locale === 'en'
                  ? 'bg-[#d8b36a] text-[#0c101b]'
                  : 'text-[#bdb5a8] hover:text-[#f5f0e6]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale('zhHant')}
              aria-pressed={locale === 'zhHant'}
              aria-label={t('lang.zhHant')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                locale === 'zhHant'
                  ? 'bg-[#d8b36a] text-[#0c101b]'
                  : 'text-[#bdb5a8] hover:text-[#f5f0e6]'
              }`}
            >
              繁
            </button>
          </div>
        </nav>
      </div>
    </header>
  )
}
