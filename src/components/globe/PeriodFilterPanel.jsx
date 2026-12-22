export function PeriodFilterPanel({
  t,
  datasetStats,
  selectedPeriods,
  setSelectedPeriods,
  showAllArtworks = false,
  setShowAllArtworks,
  isMobileLayout,
  inspectorOpen = false,
  zIndex
}) {
  const togglePeriod = (name) => {
    setSelectedPeriods((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    )
  }

  const formatPeriodName = (name) => {
    const label = t(`period.${name}`)
    return label === `period.${name}` ? name.replaceAll('_', ' ') : label
  }

  if (isMobileLayout) {
    return (
      <div
        role="complementary"
        aria-label={t('timeline.filtersAria')}
        style={{
          position: 'fixed',
          top: 'calc(max(10px, env(safe-area-inset-top, 0px)) + 54px)',
          left: 'max(10px, env(safe-area-inset-left, 0px))',
          right: 'max(10px, env(safe-area-inset-right, 0px))',
          zIndex,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          pointerEvents: 'none'
        }}
      >
        <div
          className="ag-scroll-hidden"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            overflowX: 'auto',
            paddingBottom: 2,
            pointerEvents: 'auto',
            WebkitOverflowScrolling: 'touch'
          }}
        >
          <button
            type="button"
            onClick={() => setSelectedPeriods([])}
            aria-pressed={selectedPeriods.length === 0}
            className="ag-glass"
            style={{
              flexShrink: 0,
              height: 32,
              padding: '0 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              color: selectedPeriods.length === 0 ? '#111521' : 'var(--ag-ink-primary)',
              background:
                selectedPeriods.length === 0
                  ? 'var(--ag-accent-gold)'
                  : 'var(--ag-glass-bg)',
              borderColor:
                selectedPeriods.length === 0
                  ? 'var(--ag-accent-gold-bright)'
                  : 'var(--ag-border-subtle)'
            }}
          >
            {t('period.all')}
          </button>
          {datasetStats.periods.map(([name, count]) => {
            const active = selectedPeriods.includes(name)
            return (
              <button
                key={`period-${name}`}
                type="button"
                aria-pressed={active}
                onClick={() => togglePeriod(name)}
                className="ag-glass"
                style={{
                  flexShrink: 0,
                  height: 32,
                  padding: '0 11px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  color: active ? '#111521' : 'var(--ag-ink-primary)',
                  background: active ? 'var(--ag-accent-gold)' : 'var(--ag-glass-bg)',
                  borderColor: active ? 'var(--ag-accent-gold-bright)' : 'var(--ag-border-subtle)',
                  textTransform: 'capitalize'
                }}
              >
                <span>{formatPeriodName(name)}</span>
                <span style={{ fontSize: 11, opacity: active ? 0.8 : 0.65 }}>
                  {count.toLocaleString()}
                </span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            pointerEvents: 'auto'
          }}
        >
          <span
            className="ag-glass"
            style={{
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 11,
              color: 'var(--ag-ink-secondary)'
            }}
          >
            {t('stats.visible')}: {datasetStats.visible.toLocaleString()} / {datasetStats.total.toLocaleString()}
          </span>
          <label
            className="ag-glass"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 11,
              color: 'var(--ag-ink-secondary)',
              cursor: 'pointer'
            }}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={showAllArtworks}
              onChange={(event) => setShowAllArtworks?.(event.target.checked)}
              data-testid="show-all-artworks-toggle"
            />
            <span className="ag-switch" data-checked={showAllArtworks ? 'true' : 'false'} aria-hidden="true">
              <span className="ag-switch-thumb" />
            </span>
            <span>{t('stats.allImagesToggle')}</span>
          </label>
        </div>
      </div>
    )
  }

  return (
    <div
      role="complementary"
      aria-label={t('timeline.filtersAria')}
      className="ag-glass"
      style={{
        position: 'fixed',
        left: inspectorOpen ? 'calc((100vw - 416px) / 2)' : '50%',
        bottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
        transform: 'translateX(-50%)',
        zIndex,
        maxWidth: inspectorOpen ? 'min(760px, calc(100vw - 448px))' : 'min(880px, calc(100vw - 140px))',
        borderRadius: 16,
        padding: '10px 14px',
        color: 'var(--ag-ink-primary)',
        pointerEvents: 'auto',
        transition: 'left 0.28s var(--ag-ease-spring), max-width 0.28s var(--ag-ease-spring)'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          marginBottom: 8,
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ag-ink-primary)' }}>
            {t('stats.periodFilterTitle')}
          </span>
          <span style={{ fontSize: 12, color: 'var(--ag-ink-secondary)' }}>
            {t('stats.visible')}: {datasetStats.visible.toLocaleString()} / {datasetStats.total.toLocaleString()}
          </span>
          {selectedPeriods.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedPeriods([])}
              className="ag-btn"
              style={{
                padding: '2px 8px',
                fontSize: 11,
                borderRadius: 999
              }}
            >
              {t('stats.clear')} ({selectedPeriods.length})
            </button>
          )}
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--ag-ink-secondary)',
            cursor: 'pointer'
          }}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={showAllArtworks}
            onChange={(event) => setShowAllArtworks?.(event.target.checked)}
            data-testid="show-all-artworks-toggle"
          />
          <span className="ag-switch" data-checked={showAllArtworks ? 'true' : 'false'} aria-hidden="true">
            <span className="ag-switch-thumb" />
          </span>
          <span>{t('stats.showAllArtworks')}</span>
        </label>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6
        }}
      >
        <button
          type="button"
          onClick={() => setSelectedPeriods([])}
          aria-pressed={selectedPeriods.length === 0}
          style={{
            flexShrink: 0,
            height: 30,
            padding: '0 11px',
            borderRadius: 999,
            border:
              selectedPeriods.length === 0
                ? '1px solid var(--ag-accent-gold-bright)'
                : '1px solid var(--ag-border-subtle)',
            background:
              selectedPeriods.length === 0
                ? 'var(--ag-accent-gold)'
                : 'rgba(255, 255, 255, 0.04)',
            color: selectedPeriods.length === 0 ? '#111521' : 'var(--ag-ink-primary)',
            fontSize: 12,
            fontWeight: selectedPeriods.length === 0 ? 600 : 500,
            cursor: 'pointer',
            transition: 'all 0.16s ease'
          }}
        >
          {t('period.all')}
        </button>

        {datasetStats.periods.map(([name, count]) => {
          const active = selectedPeriods.includes(name)
          return (
            <button
              key={`period-${name}`}
              type="button"
              aria-pressed={active}
              onClick={() => togglePeriod(name)}
              style={{
                flexShrink: 0,
                height: 30,
                padding: '0 11px',
                borderRadius: 999,
                border: active
                  ? '1px solid var(--ag-accent-gold-bright)'
                  : '1px solid var(--ag-border-subtle)',
                background: active ? 'var(--ag-accent-gold)' : 'rgba(255, 255, 255, 0.04)',
                color: active ? '#111521' : 'var(--ag-ink-primary)',
                fontSize: 12,
                fontWeight: active ? 600 : 500,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                textTransform: 'capitalize',
                transition: 'all 0.16s ease'
              }}
            >
              <span>{formatPeriodName(name)}</span>
              <span
                style={{
                  fontSize: 11,
                  opacity: active ? 0.78 : 0.62,
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                {count.toLocaleString()}
              </span>
            </button>
          )
        })}
      </div>

      {selectedPeriods.length > 0 && datasetStats.visible === 0 && (
        <div style={{ fontSize: 12, color: 'var(--ag-accent-gold)', marginTop: 6 }}>
          {t('stats.empty')}
        </div>
      )}
    </div>
  )
}
