import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteNav } from '../components/layout/SiteNav'
import { SiteFooter } from '../components/layout/SiteFooter'
import { GITHUB_URL, LIVE_URL, siteStats } from '../data/siteStats'
import { trackPageView } from '../lib/analytics'
import { readStoredLocale, writeStoredLocale, translate } from '../i18n/translations'

const SKILLS = [
  { areaKey: 'about.skillReact', evidenceKey: 'about.evidenceReact' },
  { areaKey: 'about.skill3d', evidenceKey: 'about.evidence3d' },
  { areaKey: 'about.skillData', evidenceKey: 'about.evidenceData' },
  { areaKey: 'about.skillGeo', evidenceKey: 'about.evidenceGeo' },
  { areaKey: 'about.skillPerf', evidenceKey: 'about.evidencePerf' },
  { areaKey: 'about.skillBackend', evidenceKey: 'about.evidenceBackend' },
  { areaKey: 'about.skillDevops', evidenceKey: 'about.evidenceDevops' },
  { areaKey: 'about.skillQa', evidenceKey: 'about.evidenceQa' },
  { areaKey: 'about.skillI18n', evidenceKey: 'about.evidenceI18n' }
]

const CHALLENGES = [
  'about.challenge1',
  'about.challenge2',
  'about.challenge3',
  'about.challenge4'
]

export default function AboutPage() {
  const [locale, setLocale] = useState(() => readStoredLocale())
  const t = (key, vars) => translate(locale, key, vars)

  useEffect(() => {
    writeStoredLocale(locale)
    document.documentElement.lang = locale === 'zhHant' ? 'zh-Hant' : 'en'
    trackPageView('/about')
  }, [locale])

  const generatedDate = new Date(siteStats.generatedAt).toLocaleDateString(
    locale === 'zhHant' ? 'zh-Hant' : 'en',
    { year: 'numeric', month: 'long', day: 'numeric' }
  )

  const pipelineSteps = t('about.architectureDiagram')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && line !== '↓')

  return (
    <div
      className="min-h-dvh text-[#f5f0e6]"
      style={{
        background:
          'radial-gradient(ellipse 110% 70% at 50% 0%, #121b36 0%, #090d1c 42%, #060912 100%)'
      }}
    >
      <SiteNav t={t} locale={locale} setLocale={setLocale} />
      <main className="mx-auto max-w-4xl px-5 py-12 sm:px-6 md:py-16">
        <header className="mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d8b36a]">
            {t('about.eyebrow')}
          </p>
          <h1 className="ag-serif mt-3 text-3xl font-semibold text-[#f5f0e6] md:text-4xl">
            {t('about.title')}
          </h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-[#bdb5a8]">{t('about.intro')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/explore"
              className="inline-flex h-10 items-center rounded-full bg-[#d8b36a] px-6 text-sm font-semibold text-[#0b0f1b] no-underline transition hover:bg-[#ecd092]"
            >
              {t('landing.ctaExplore')}
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center rounded-full border border-white/15 bg-white/[0.04] px-6 text-sm font-medium text-[#f5f0e6] no-underline transition hover:border-[#d8b36a]/60 hover:bg-white/[0.08]"
            >
              {t('nav.github')} ↗
            </a>
          </div>
        </header>

        <section id="data" className="mb-12 rounded-2xl border border-white/10 bg-[#0d111d]/85 p-6">
          <h2 className="ag-serif text-xl font-semibold text-[#f5f0e6]">{t('about.dataTitle')}</h2>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 md:grid-cols-4">
            <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3.5">
              <dt className="text-xs text-[#8c857a]">{t('landing.statArtworks')}</dt>
              <dd className="ag-serif mt-1 text-xl font-semibold text-[#ecd092]">
                {siteStats.totalArtworks.toLocaleString()}
              </dd>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3.5">
              <dt className="text-xs text-[#8c857a]">{t('landing.statChunks')}</dt>
              <dd className="ag-serif mt-1 text-xl font-semibold text-[#ecd092]">
                {siteStats.totalChunks}
              </dd>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3.5">
              <dt className="text-xs text-[#8c857a]">{t('about.lastPipeline')}</dt>
              <dd className="mt-1 font-medium text-[#f5f0e6]">{generatedDate}</dd>
            </div>
            <div className="rounded-xl border border-white/8 bg-white/[0.03] p-3.5">
              <dt className="text-xs text-[#8c857a]">{t('about.liveDemo')}</dt>
              <dd className="mt-1">
                <a
                  href={LIVE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#d8b36a] no-underline hover:underline"
                >
                  {LIVE_URL.replace('https://', '')}
                </a>
              </dd>
            </div>
          </dl>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-[#8c857a]">
            {t('about.dataSources')}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {siteStats.dataSources.map((src) => (
              <span
                key={src}
                className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[#d6cfc3]"
              >
                {src}
              </span>
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="ag-serif text-xl font-semibold text-[#f5f0e6]">{t('about.architectureTitle')}</h2>
          <ol className="mt-4 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {pipelineSteps.map((step, idx) => (
              <li
                key={step}
                className="rounded-xl border border-white/10 bg-[#0d111d]/80 p-4"
              >
                <span className="font-mono text-[11px] font-semibold text-[#d8b36a]">
                  0{idx + 1}
                </span>
                <p className="mt-1.5 mb-0 text-sm font-medium leading-snug text-[#f5f0e6]">
                  {step}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section id="skills" className="mb-12">
          <h2 className="ag-serif text-xl font-semibold text-[#f5f0e6]">{t('about.skillsTitle')}</h2>
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {SKILLS.map(({ areaKey, evidenceKey }) => (
              <article
                key={areaKey}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
              >
                <h3 className="m-0 text-sm font-semibold text-[#ecd092]">{t(areaKey)}</h3>
                <p className="mt-1.5 mb-0 text-xs leading-relaxed text-[#bdb5a8]">
                  {t(evidenceKey)}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="mb-6">
          <h2 className="ag-serif text-xl font-semibold text-[#f5f0e6]">{t('about.challengesTitle')}</h2>
          <ul className="mt-4 space-y-2.5 pl-5 text-sm leading-relaxed text-[#bdb5a8]">
            {CHALLENGES.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter t={t} />
    </div>
  )
}
