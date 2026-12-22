export function DataLoadingBanner({ t, phase, loaded, total, error, isMobileLayout = false }) {
  if (error) {
    return (
      <div
        role="alert"
        className="ag-glass-strong"
        style={{
          position: 'fixed',
          top: isMobileLayout ? 132 : 76,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 10050,
          borderColor: 'rgba(229, 115, 115, 0.45)',
          borderRadius: 14,
          padding: '12px 18px',
          color: 'var(--ag-ink-primary)',
          textAlign: 'center',
          maxWidth: 'min(340px, calc(100vw - 32px))'
        }}
      >
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{t('loading.errorTitle')}</p>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ag-ink-secondary)' }}>
          {t('loading.errorBody')}
        </p>
      </div>
    )
  }

  if (!phase) return null

  const title = phase === 'thumbs' ? t('loading.thumbsTitle') : t('loading.title')
  const progressKey = phase === 'thumbs' ? 'loading.thumbsProgress' : 'loading.progress'
  const pct = total > 0 ? Math.min(100, (loaded / total) * 100) : 0

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid={phase === 'thumbs' ? 'loading-banner-thumbs' : 'loading-banner-data'}
      className="ag-glass"
      style={{
        position: 'fixed',
        top: isMobileLayout ? 136 : 74,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 10050,
        borderRadius: 999,
        padding: '8px 16px',
        color: 'var(--ag-ink-primary)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth: 'calc(100vw - 32px)',
        pointerEvents: 'none'
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 14,
          height: 14,
          borderRadius: '50%',
          border: '2px solid rgba(216, 179, 106, 0.28)',
          borderTopColor: 'var(--ag-accent-gold)',
          animation: 'panelImageSpin 0.85s linear infinite',
          flexShrink: 0
        }}
      />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>{title}</span>
          <span style={{ fontSize: 11, color: 'var(--ag-ink-secondary)', fontVariantNumeric: 'tabular-nums' }}>
            {t(progressKey, { loaded: loaded.toLocaleString(), total: total.toLocaleString() })}
          </span>
        </div>
        {total > 0 && (
          <div
            style={{
              marginTop: 4,
              height: 2,
              borderRadius: 999,
              background: 'rgba(216, 179, 106, 0.2)',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${pct}%`,
                background: 'var(--ag-accent-gold)',
                transition: 'width 0.25s ease'
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
