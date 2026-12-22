import { useCallback, useEffect, useMemo, useRef } from 'react'
import { formatGeoCue, getTeachingSummary } from '../lib/teachingSummary.js'
import { resolveValidatedPeriod } from '../lib/artworkQuality.js'
import ZoomableArtworkStage from './ZoomableArtworkStage.jsx'

export default function PresentModeOverlay({
  artwork,
  queue = [],
  queueIndex = 0,
  onClose,
  onNavigate,
  dataReady = true,
  isMobileLayout = false,
  t
}) {
  const dialogRef = useRef(null)
  const liveRef = useRef(null)

  const title = artwork?.displayTitle ?? artwork?.title ?? ''
  const artist = artwork?.displayArtist ?? artwork?.artist ?? ''
  const year = artwork?.displayYear ?? artwork?.creation_year ?? artwork?.year ?? ''
  const medium = artwork?.displayMedium ?? artwork?.medium ?? ''
  const museum =
    artwork?.displayMuseumName ?? artwork?.museumName ?? artwork?.current_location?.museum ?? ''
  const city = artwork?.displayCity ?? artwork?.current_location?.city ?? ''
  const country = artwork?.displayCountry ?? artwork?.current_location?.country ?? ''
  const periodKey = String(artwork?.displayPeriod ?? resolveValidatedPeriod(artwork) ?? '')
  const periodLabel =
    periodKey && periodKey !== 'unknown' && t(`period.${periodKey}`) !== `period.${periodKey}`
      ? t(`period.${periodKey}`)
      : ''
  const geoCue = formatGeoCue(artwork?.lat, artwork?.lng)
  const summary = useMemo(() => getTeachingSummary(artwork, { t }), [artwork, t])
  const sourceUrl = String(artwork?.sourceUrl ?? '').trim()

  const canPrev = queue.length > 1 && queueIndex > 0
  const canNext = queue.length > 1 && queueIndex < queue.length - 1

  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose?.()
        return
      }
      if (event.key === 'ArrowLeft' && canPrev) {
        event.preventDefault()
        onNavigate?.(queueIndex - 1)
        return
      }
      if (event.key === 'ArrowRight' && canNext) {
        event.preventDefault()
        onNavigate?.(queueIndex + 1)
      }
    },
    [canNext, canPrev, onClose, onNavigate, queueIndex]
  )

  useEffect(() => {
    dialogRef.current?.focus()
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  useEffect(() => {
    if (liveRef.current && title) {
      liveRef.current.textContent = `${title} — ${artist}`
    }
  }, [title, artist, queueIndex])

  if (!artwork) return null

  const locationLine = [city, country].filter(Boolean).join(', ')

  return (
    <div
      data-testid="present-mode-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10060,
        background: 'rgba(7, 9, 14, 0.97)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        isolation: 'isolate',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-sans)',
        color: 'var(--ag-ink-primary)'
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="present-mode-title"
        tabIndex={-1}
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          outline: 'none'
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: 'clamp(12px, 2vh, 18px) clamp(16px, 3vw, 28px)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            flexWrap: 'wrap',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onClose}
              className="ag-btn"
              style={{ height: 36, padding: '0 14px', fontSize: 13 }}
              aria-label={t('present.exitAria')}
            >
              {t('present.exit')}
            </button>
            {periodLabel ? (
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--ag-accent-gold-bright)',
                  background: 'rgba(216, 179, 106, 0.14)',
                  border: '1px solid rgba(216, 179, 106, 0.32)',
                  borderRadius: 999,
                  padding: '5px 12px'
                }}
              >
                {periodLabel}
                {year && year !== t('unknown.year') ? ` · ${year}` : ''}
              </span>
            ) : null}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => onNavigate?.(queueIndex - 1)}
              className="ag-btn"
              style={{ height: 36, padding: '0 14px', fontSize: 13 }}
              aria-label={t('present.prevAria')}
            >
              {t('present.prev')}
            </button>
            <span
              style={{
                fontSize: 13,
                color: 'var(--ag-ink-secondary)',
                minWidth: 64,
                textAlign: 'center',
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {queue.length > 1 ? `${queueIndex + 1} / ${queue.length}` : ''}
            </span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => onNavigate?.(queueIndex + 1)}
              className="ag-btn"
              style={{ height: 36, padding: '0 14px', fontSize: 13 }}
              aria-label={t('present.nextAria')}
            >
              {t('present.next')}
            </button>
          </div>
        </header>

        <div
          className="present-mode-card ag-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            margin: isMobileLayout ? 12 : 'clamp(16px, 2.5vh, 28px)',
            display: 'grid',
            gridTemplateColumns: isMobileLayout ? '1fr' : 'minmax(0, 1.25fr) minmax(0, 0.75fr)',
            gap: isMobileLayout ? 16 : 'clamp(20px, 3vw, 36px)',
            overflowY: isMobileLayout ? 'auto' : 'hidden',
            alignItems: 'stretch'
          }}
        >
          <div
            style={{
              minHeight: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <ZoomableArtworkStage
              artwork={artwork}
              enabled={dataReady}
              alt={title}
              height={isMobileLayout ? '44vh' : '100%'}
              showHint={!isMobileLayout}
              t={t}
            />
          </div>

          <div
            className="ag-scroll"
            style={{
              background: 'rgba(15, 19, 30, 0.92)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              borderRadius: 18,
              padding: 'clamp(18px, 2.6vw, 30px)',
              overflowY: isMobileLayout ? 'visible' : 'auto',
              color: 'var(--ag-ink-secondary)',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <p ref={liveRef} className="sr-only" aria-live="polite" />
            <h2
              id="present-mode-title"
              className="ag-serif"
              style={{
                margin: '0 0 8px',
                fontSize: 'clamp(24px, 3vw, 36px)',
                fontWeight: 600,
                lineHeight: 1.2,
                color: 'var(--ag-ink-primary)'
              }}
            >
              {title}
            </h2>
            <p
              style={{
                margin: '0 0 22px',
                fontSize: 'clamp(15px, 1.8vw, 20px)',
                color: 'var(--ag-accent-gold)',
                fontWeight: 500
              }}
            >
              {artist}
              {year && year !== t('unknown.year') ? ` · ${year}` : ''}
            </p>

            <div
              style={{
                marginBottom: 20,
                padding: '14px 16px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)'
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--ag-accent-gold)',
                  marginBottom: 6
                }}
              >
                {t('present.locationHeading')}
              </div>
              <div
                style={{
                  fontSize: 'clamp(15px, 1.6vw, 18px)',
                  color: 'var(--ag-ink-primary)',
                  fontWeight: 600
                }}
              >
                {museum || t('unknown.museum')}
              </div>
              {locationLine ? (
                <div style={{ fontSize: 'clamp(13px, 1.4vw, 16px)', marginTop: 4, color: 'var(--ag-ink-secondary)' }}>
                  {locationLine}
                </div>
              ) : null}
              {geoCue ? (
                <div style={{ fontSize: 12, marginTop: 8, color: '#9e978b', fontVariantNumeric: 'tabular-nums' }}>
                  {t('present.geoCue', { coords: geoCue })}
                </div>
              ) : null}
            </div>

            {medium && medium !== t('unknown.medium') ? (
              <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--ag-ink-secondary)' }}>
                <strong style={{ color: 'var(--ag-ink-primary)', fontWeight: 600 }}>{t('panel.medium')}:</strong>{' '}
                {medium}
              </p>
            ) : null}

            <div
              style={{
                fontSize: 'clamp(15px, 1.55vw, 18px)',
                lineHeight: 1.7,
                color: '#e5dfd4'
              }}
            >
              {summary}
            </div>

            {sourceUrl ? (
              <p style={{ marginTop: 'auto', paddingTop: 22, marginBottom: 0 }}>
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ag-btn ag-btn-gold"
                  style={{ height: 36, padding: '0 14px', textDecoration: 'none', fontSize: 13 }}
                >
                  {t('present.openSource')}
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
