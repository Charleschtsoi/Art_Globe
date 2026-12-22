import { GITHUB_URL } from '../../data/siteStats'

export function SiteFooter({ t }) {
  return (
    <footer className="border-t border-white/10 bg-[#060810] px-6 py-10 text-center text-sm text-[#8c857a]">
      <div className="mx-auto max-w-5xl">
        <p className="m-0 text-[#bdb5a8]">{t('footer.mit')}</p>
        <p className="mt-2 text-xs text-[#8c857a]">{t('footer.attribution')}</p>
        <p className="mt-4 mb-0">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#d8b36a] no-underline transition-colors hover:text-[#ecd092] hover:underline"
          >
            {t('footer.viewSource')} ↗
          </a>
        </p>
      </div>
    </footer>
  )
}
