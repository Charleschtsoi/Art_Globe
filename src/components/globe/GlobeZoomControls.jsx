export function GlobeZoomControls({
  t,
  cameraAltitude,
  minAltitude,
  maxAltitude,
  onZoomIn,
  onZoomOut,
  onResetView,
  autoRotateEnabled = true,
  onToggleAutoRotate,
  isMobileLayout = false,
  inspectorOpen = false,
  zIndex
}) {
  if (isMobileLayout && inspectorOpen) return null

  const canZoomIn = Number.isFinite(cameraAltitude) && cameraAltitude > minAltitude + 0.01
  const canZoomOut = Number.isFinite(cameraAltitude) && cameraAltitude < maxAltitude - 0.01

  return (
    <div
      className="ag-glass"
      style={{
        position: 'fixed',
        right: !isMobileLayout && inspectorOpen ? 424 : 'max(16px, env(safe-area-inset-right, 0px))',
        bottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
        zIndex,
        display: 'flex',
        flexDirection: 'column',
        padding: 4,
        gap: 4,
        borderRadius: 14,
        pointerEvents: 'auto',
        transition: 'right 0.28s var(--ag-ease-spring)'
      }}
    >
      <button
        type="button"
        aria-label={t('controls.zoomInAria')}
        onClick={onZoomIn}
        disabled={!canZoomIn}
        className="ag-btn"
        style={{
          width: 44,
          height: 44,
          borderRadius: 10,
          border: 'none',
          background: 'transparent',
          fontSize: 20,
          fontWeight: 500
        }}
      >
        +
      </button>
      <div style={{ height: 1, background: 'rgba(255, 255, 255, 0.09)', margin: '0 6px' }} />
      <button
        type="button"
        aria-label={t('controls.zoomOutAria')}
        onClick={onZoomOut}
        disabled={!canZoomOut}
        className="ag-btn"
        style={{
          width: 44,
          height: 44,
          borderRadius: 10,
          border: 'none',
          background: 'transparent',
          fontSize: 20,
          fontWeight: 500
        }}
      >
        −
      </button>
      {onResetView ? (
        <>
          <div style={{ height: 1, background: 'rgba(255, 255, 255, 0.09)', margin: '0 6px' }} />
          <button
            type="button"
            aria-label={t('controls.resetViewAria')}
            onClick={onResetView}
            className="ag-btn"
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              border: 'none',
              background: 'transparent'
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
              <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </>
      ) : null}
      {onToggleAutoRotate ? (
        <>
          <div style={{ height: 1, background: 'rgba(255, 255, 255, 0.09)', margin: '0 6px' }} />
          <button
            type="button"
            aria-label={autoRotateEnabled ? t('controls.autoRotateOnAria') : t('controls.autoRotateOffAria')}
            aria-pressed={autoRotateEnabled}
            onClick={onToggleAutoRotate}
            className="ag-btn"
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              border: 'none',
              background: autoRotateEnabled ? 'rgba(216, 179, 106, 0.14)' : 'transparent',
              color: autoRotateEnabled ? 'var(--ag-accent-gold-bright)' : 'var(--ag-ink-secondary)'
            }}
          >
            {autoRotateEnabled ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.14v14l11-7-11-7z" />
              </svg>
            )}
          </button>
        </>
      ) : null}
    </div>
  )
}
