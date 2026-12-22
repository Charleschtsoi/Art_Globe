import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import globeHeroImg from '../assets/globe-hero.jpg'
import { SiteNav } from '../components/layout/SiteNav'
import { SiteFooter } from '../components/layout/SiteFooter'
import { CURATED_JOURNEYS } from '../constants/curatedJourneys'
import { siteStats } from '../data/siteStats'
import { trackCta, trackPageView } from '../lib/analytics'
import { readStoredLocale, writeStoredLocale, translate } from '../i18n/translations'

export default function LandingPage() {
  const [locale, setLocale] = useState(() => readStoredLocale())
  const t = (key, vars) => translate(locale, key, vars)

  useEffect(() => {
    writeStoredLocale(locale)
    document.documentElement.lang = locale === 'zhHant' ? 'zh-Hant' : 'en'
    trackPageView('/')
  }, [locale])

  const handleExplore = () => trackCta('explore_globe', '/explore')
  const handleAbout = () => trackCta('how_built', '/about')

  return (
    <div
      className="min-h-dvh text-[#f5f0e6]"
      style={{
        background:
          'radial-gradient(ellipse 110% 70% at 68% 12%, #131d3b 0%, #090e1f 42%, #060912 100%)'
      }}
    >
      <SiteNav t={t} locale={locale} setLocale={setLocale} />

      <main>
        {/* Editorial Split-Stage Hero */}
        <section className="mx-auto max-w-6xl px-5 pt-12 pb-16 sm:px-6 md:pt-20 md:pb-24">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d8b36a]">
                {t('landing.eyebrow')}
              </p>
              <h1 className="ag-serif mt-4 text-4xl font-semibold leading-[1.12] tracking-tight text-[#f5f0e6] sm:text-5xl lg:text-[54px]">
                {t('landing.title')}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#bdb5a8] sm:text-lg">
                {t('landing.subtitle', { count: siteStats.totalArtworks.toLocaleString() })}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/explore"
                  onClick={handleExplore}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#d8b36a] px-7 text-sm font-semibold text-[#0b0f1b] no-underline shadow-[0_12px_32px_rgba(216,179,106,0.22)] transition hover:bg-[#ecd092]"
                >
                  {t('landing.ctaExplore')}
                </Link>
                <Link
                  to="/about"
                  onClick={handleAbout}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] px-7 text-sm font-medium text-[#f5f0e6] no-underline transition hover:border-[#d8b36a]/60 hover:bg-white/[0.08]"
                >
                  {t('landing.ctaAbout')}
                </Link>
              </div>

              <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-8 sm:grid-cols-4">
                <StatItem label={t('landing.statArtworks')} value={siteStats.totalArtworks.toLocaleString()} />
                <StatItem label={t('landing.statRegions')} value={String(siteStats.regionCount)} />
                <StatItem label={t('landing.statEras')} value="7" />
                <StatItem label={t('landing.statLanguages')} value="EN · 繁" />
              </dl>
            </div>

            <div className="lg:col-span-6">
              <Link
                to="/explore"
                onClick={handleExplore}
                className="group relative block overflow-hidden rounded-2xl border border-white/12 bg-[#0a0d17] shadow-[0_28px_80px_rgba(0,0,0,0.65)] transition hover:border-[#d8b36a]/50"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#080b14]">
                  <img
                    src={globeHeroImg}
                    alt={t('landing.title')}
                    className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060912]/90 via-transparent to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
                  <div>
                    <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-[#d8b36a]">
                      {t('landing.heroCaptionTitle')}
                    </p>
                    <p className="mt-1 mb-0 text-xs text-[#d6cfc3] sm:text-sm">
                      {t('landing.heroCaptionSub')}
                    </p>
                  </div>
                  <span className="hidden shrink-0 rounded-full border border-[#d8b36a]/40 bg-[#0d111d]/80 px-3 py-1.5 text-xs font-medium text-[#ecd092] backdrop-blur-md transition group-hover:border-[#ecd092] group-hover:bg-[#d8b36a] group-hover:text-[#0b0f1b] sm:inline-flex">
                    {t('landing.ctaExplore')} →
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Curated Journeys Grid */}
        <section className="border-y border-white/10 bg-white/[0.02] py-16 md:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d8b36a]">
                  {t('landing.journeysEyebrow')}
                </p>
                <h2 className="ag-serif mt-2 text-2xl font-semibold text-[#f5f0e6] sm:text-3xl">
                  {t('landing.journeysTitle')}
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[#bdb5a8] sm:text-base">
                  {t('landing.journeysSubtitle')}
                </p>
              </div>
              <Link
                to="/explore"
                onClick={handleExplore}
                className="text-sm font-medium text-[#d8b36a] no-underline transition hover:text-[#ecd092]"
              >
                {t('landing.ctaExplore')} →
              </Link>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CURATED_JOURNEYS.map((journey) => (
                <Link
                  key={journey.id}
                  to={`/explore?journey=${encodeURIComponent(journey.id)}`}
                  onClick={() => trackCta(`journey_${journey.id}`, `/explore?journey=${journey.id}`)}
                  className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d111d]/80 p-5 no-underline transition duration-200 hover:-translate-y-0.5 hover:border-[#d8b36a]/45 hover:bg-[#121829]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[#d8b36a]">
                        {t(journey.regionKey)}
                      </span>
                      <span className="font-mono text-[11px] text-[#8c857a]">
                        {journey.coordsLabel}
                      </span>
                    </div>
                    <h3 className="ag-serif mt-3 text-xl font-semibold text-[#f5f0e6] transition-colors group-hover:text-[#ecd092]">
                      {t(journey.titleKey)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#bdb5a8]">
                      {t(journey.subtitleKey)}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-3.5">
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[#d6cfc3]">
                      {t(journey.eraKey)}
                    </span>
                    <span className="text-xs font-semibold text-[#d8b36a] transition-transform group-hover:translate-x-0.5">
                      {t('landing.journeyLaunch')}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Three Editorial Pillars */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 md:py-20">
          <h2 className="ag-serif text-center text-2xl font-semibold text-[#f5f0e6] sm:text-3xl">
            {t('landing.pillarsTitle')}
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <PillarCard index="01" title={t('landing.pillar1Title')} body={t('landing.pillar1Body')} />
            <PillarCard index="02" title={t('landing.pillar2Title')} body={t('landing.pillar2Body')} />
            <PillarCard index="03" title={t('landing.pillar3Title')} body={t('landing.pillar3Body')} />
          </div>
        </section>
      </main>

      <SiteFooter t={t} />
    </div>
  )
}

function StatItem({ label, value }) {
  return (
    <div>
      <dd className="ag-serif m-0 text-2xl font-semibold text-[#ecd092] sm:text-3xl">{value}</dd>
      <dt className="mt-1 text-xs font-medium text-[#8c857a]">{label}</dt>
    </div>
  )
}

function PillarCard({ index, title, body }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
      <span className="font-mono text-xs font-semibold tracking-widest text-[#d8b36a]">{index}</span>
      <h3 className="ag-serif mt-3 text-xl font-semibold text-[#f5f0e6]">{title}</h3>
      <p className="mt-2.5 text-sm leading-relaxed text-[#bdb5a8]">{body}</p>
    </article>
  )
}
