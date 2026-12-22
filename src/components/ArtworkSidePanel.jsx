import { useEffect, useMemo, useRef, useState } from 'react'
import artPlaceholder from '../assets/art-placeholder.svg'
import { resolveArtworkImageUrl } from '../lib/imageResolver.js'
import { resolveValidatedPeriod, scoreArtworkDisplayQuality } from '../lib/artworkQuality.js'
import ZoomableArtworkStage from './ZoomableArtworkStage.jsx'

const MOBILE_PEEK_RATIO = 0.54
const MOBILE_FULL_RATIO = 0.92
const MOBILE_DISMISS_RATIO = 0.28

function getThumbUrl(art) {
  const url = resolveArtworkImageUrl(art, { size: 'thumb' })
  if (!url || url.startsWith('/artworks/')) return ''
  return url
}

function rankArtworkCard(art) {
  return scoreArtworkDisplayQuality(art, Boolean(getThumbUrl(art)))
}

export default function ArtworkSidePanel({
  item,
  onClose,
  onSelectArtwork,
  onPresent,
  dataReady = true,
  locationQueue = [],
  locationIndex = 0,
  onNavigateLocation,
  presentModeOpen = false,
  isMobileLayout = false,
  t
}) {
  const panelRef = useRef(null)
  const sheetDragRef = useRef({ active: false, startY: 0, startHeightPx: 0, pointerId: null })
  const [sheetDetent, setSheetDetent] = useState('peek')
  const [dragHeightPx, setDragHeightPx] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [query, setQuery] = useState('')
  const [clusterQuery, setClusterQuery] = useState('')
  const [visibleGridCount, setVisibleGridCount] = useState(60)

  const isClusterPicker = Boolean(item?.isClusterPicker && Array.isArray(item?.clusterArtworks))
  const isMuseumStack = Boolean(item?.isMuseumStack && Array.isArray(item?.artworks))

  const showLocationNav = !isClusterPicker && locationQueue.length > 1
  const canGoPrev = showLocationNav && locationIndex > 0
  const canGoNext = showLocationNav && locationIndex < locationQueue.length - 1

  const filteredMuseumArtworks = useMemo(() => {
    if (!isMuseumStack) return []
    const q = query.trim().toLowerCase()
    const base = !q
      ? item.artworks
      : item.artworks.filter((art) => {
          const title = String(art?.displayTitle ?? art?.title ?? '').toLowerCase()
          const artist = String(art?.displayArtist ?? art?.artist ?? '').toLowerCase()
          return title.includes(q) || artist.includes(q)
        })
    return [...base].sort((a, b) => rankArtworkCard(b) - rankArtworkCard(a))
  }, [isMuseumStack, item, query])

  const filteredClusterArtworks = useMemo(() => {
    if (!isClusterPicker) return []
    const q = clusterQuery.trim().toLowerCase()
    const list = item.clusterArtworks
    const base = !q
      ? list
      : list.filter((art) => {
          const title = String(art?.displayTitle ?? art?.title ?? '').toLowerCase()
          const artist = String(art?.displayArtist ?? art?.artist ?? '').toLowerCase()
          const museum = String(
            art?.displayMuseumName ?? art?.museumName ?? art?.current_location?.museum ?? ''
          ).toLowerCase()
          return title.includes(q) || artist.includes(q) || museum.includes(q)
        })
    return [...base].sort((a, b) => rankArtworkCard(b) - rankArtworkCard(a))
  }, [isClusterPicker, item, clusterQuery])

  const selectedArtwork = useMemo(() => {
    if (isClusterPicker) return null
    if (!isMuseumStack) return item
    if (!selectedId) return null
    return filteredMuseumArtworks.find((art) => String(art.id) === String(selectedId)) ?? null
  }, [filteredMuseumArtworks, isClusterPicker, isMuseumStack, item, selectedId])

  const imageEnabled = Boolean(dataReady && selectedArtwork && !isClusterPicker)

  const itemKey = String(
    item?.isClusterPicker
      ? `cluster-${item.clusterId ?? item.clusterCount}`
      : item?.artwork_id ?? item?.id ?? 'x'
  )
  const titleId = useMemo(() => `side-panel-title-${itemKey}`, [itemKey])
  const descId = useMemo(() => `side-panel-desc-${itemKey}`, [itemKey])

  useEffect(() => {
    if (!item) return undefined
    panelRef.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      const target = event.target
      const isTyping =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      if (
        !isTyping &&
        (event.key === 'p' || event.key === 'P') &&
        selectedArtwork &&
        onPresent &&
        !isClusterPicker
      ) {
        event.preventDefault()
        onPresent(selectedArtwork)
        return
      }
      if (!isTyping && !presentModeOpen && showLocationNav && onNavigateLocation) {
        if (event.key === 'ArrowLeft' && canGoPrev) {
          event.preventDefault()
          onNavigateLocation(-1)
        } else if (event.key === 'ArrowRight' && canGoNext) {
          event.preventDefault()
          onNavigateLocation(1)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    item,
    onClose,
    onPresent,
    selectedArtwork,
    isClusterPicker,
    presentModeOpen,
    showLocationNav,
    onNavigateLocation,
    canGoPrev,
    canGoNext
  ])

  if (!item) return null

  const onHandlePointerDown = (e) => {
    if (!isMobileLayout || !panelRef.current) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const rect = panelRef.current.getBoundingClientRect()
    sheetDragRef.current = {
      active: true,
      startY: e.clientY,
      startHeightPx: rect.height,
      pointerId: e.pointerId
    }
    setDragHeightPx(rect.height)
  }

  const onHandlePointerMove = (e) => {
    if (!sheetDragRef.current.active) return
    const dy = sheetDragRef.current.startY - e.clientY
    const vh = window.innerHeight || 800
    const next = Math.max(vh * 0.16, Math.min(vh * 0.95, sheetDragRef.current.startHeightPx + dy))
    setDragHeightPx(next)
  }

  const onHandlePointerUp = (e) => {
    if (!sheetDragRef.current.active) return
    sheetDragRef.current.active = false
    if (sheetDragRef.current.pointerId != null) {
      e.currentTarget.releasePointerCapture?.(sheetDragRef.current.pointerId)
    }
    const vh = window.innerHeight || 800
    const moved = Math.abs(e.clientY - sheetDragRef.current.startY)
    if (moved < 6) {
      setDragHeightPx(null)
      setSheetDetent((prev) => (prev === 'full' ? 'peek' : 'full'))
      return
    }
    const finalHeight = dragHeightPx ?? sheetDragRef.current.startHeightPx
    const ratio = finalHeight / vh
    setDragHeightPx(null)
    if (ratio < MOBILE_DISMISS_RATIO) {
      onClose?.()
    } else if (ratio > (MOBILE_PEEK_RATIO + MOBILE_FULL_RATIO) / 2) {
      setSheetDetent('full')
    } else {
      setSheetDetent('peek')
    }
  }

  const sheetStyle = isMobileLayout
    ? {
        height:
          dragHeightPx != null
            ? `${Math.round(dragHeightPx)}px`
            : sheetDetent === 'full'
              ? `${Math.round(MOBILE_FULL_RATIO * 100)}dvh`
              : `${Math.round(MOBILE_PEEK_RATIO * 100)}dvh`,
        transition: dragHeightPx != null ? 'none' : 'height 0.28s var(--ag-ease-spring)'
      }
    : undefined

  const mobileGrabHandle = isMobileLayout ? (
    <div
      role="button"
      tabIndex={0}
      aria-label={t('panel.sheetResizeAria')}
      onPointerDown={onHandlePointerDown}
      onPointerMove={onHandlePointerMove}
      onPointerUp={onHandlePointerUp}
      onPointerCancel={onHandlePointerUp}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setSheetDetent((prev) => (prev === 'full' ? 'peek' : 'full'))
        }
      }}
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '10px 0 6px',
        touchAction: 'none',
        cursor: 'ns-resize',
        flexShrink: 0
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 40,
          height: 4,
          borderRadius: 999,
          background: 'rgba(255, 255, 255, 0.28)'
        }}
      />
    </div>
  ) : null

  const headerBar = (titleText, extraActions = null) => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: isMobileLayout ? '4px 16px 12px' : '16px 18px 12px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        flexShrink: 0
      }}
    >
      <h2
        id={titleId}
        className="ag-serif"
        style={{
          margin: 0,
          fontSize: 18,
          fontWeight: 600,
          lineHeight: 1.25,
          color: 'var(--ag-ink-primary)',
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}
      >
        {titleText}
      </h2>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        {extraActions}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('panel.closeAria')}
          className="ag-btn"
          style={{ height: 32, padding: '0 11px', fontSize: 12 }}
        >
          {t('panel.close')}
        </button>
      </div>
    </div>
  )

  const renderArtworkCardGrid = (list, onPick, ariaLabel) => {
    const shownList = list.slice(0, visibleGridCount)
    const remaining = Math.max(0, list.length - shownList.length)
    return (
      <div
        role="listbox"
        aria-label={ariaLabel}
        className="ag-scroll"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gridAutoRows: 'max-content',
          gap: 10,
          overflowY: 'auto',
          paddingRight: 2,
          alignContent: 'start',
          minHeight: 0,
          flex: 1,
          WebkitOverflowScrolling: 'touch'
        }}
      >
        {shownList.map((art) => {
          const title = art.displayTitle ?? art.title ?? t('unknown.title')
          const artist = art.displayArtist ?? art.artist ?? ''
          const museum = art.displayMuseumName ?? art.museumName ?? art.current_location?.museum ?? ''
          const thumb = getThumbUrl(art)
          const isActive = selectedArtwork && String(art.id) === String(selectedArtwork.id)
          return (
            <button
              key={String(art.id)}
              type="button"
              role="option"
              aria-selected={Boolean(isActive)}
              onClick={() => onPick(art)}
              aria-label={t('panel.openArtworkAria', { title, artist })}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                width: '100%',
                minHeight: 168,
                padding: 0,
                borderRadius: 12,
                overflow: 'hidden',
                border: isActive
                  ? '1px solid var(--ag-border-gold-strong)'
                  : '1px solid rgba(255, 255, 255, 0.09)',
                background: isActive ? 'rgba(216, 179, 106, 0.14)' : 'rgba(255, 255, 255, 0.03)',
                cursor: 'pointer',
                textAlign: 'left',
                color: 'var(--ag-ink-primary)',
                transition: 'border-color 0.16s ease, background-color 0.16s ease'
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: 104,
                  flexShrink: 0,
                  background: '#0b0e17',
                  overflow: 'hidden',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.06)'
                }}
              >
                <img
                  src={thumb || artPlaceholder}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = artPlaceholder
                  }}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div
                style={{
                  padding: '8px 9px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  flexShrink: 0
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    lineHeight: 1.3,
                    color: 'var(--ag-ink-primary)',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}
                >
                  {title}
                </span>
                {artist ? (
                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--ag-ink-secondary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {artist}
                  </span>
                ) : null}
                {museum ? (
                  <span
                    style={{
                      fontSize: 10.5,
                      color: 'var(--ag-accent-gold)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {museum}
                  </span>
                ) : null}
              </div>
            </button>
          )
        })}
        {remaining > 0 && (
          <div style={{ gridColumn: '1 / -1', padding: '4px 0 8px', textAlign: 'center' }}>
            <button
              type="button"
              className="ag-btn ag-btn-gold"
              onClick={() => setVisibleGridCount((c) => c + 60)}
              style={{ height: 36, padding: '0 16px', fontSize: 12 }}
            >
              +{Math.min(60, remaining)} / {remaining.toLocaleString()}
            </button>
          </div>
        )}
        {list.length === 0 && (
          <div
            style={{
              gridColumn: '1 / -1',
              fontSize: 13,
              color: 'var(--ag-ink-secondary)',
              padding: '16px 4px',
              textAlign: 'center'
            }}
          >
            {t('panel.noSearchResults')}
          </div>
        )}
      </div>
    )
  }

  const searchInputBox = (value, onChange, placeholder, ariaLabel) => (
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      style={{
        width: '100%',
        height: 36,
        marginBottom: 12,
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.11)',
        color: 'var(--ag-ink-primary)',
        borderRadius: 10,
        padding: '0 12px',
        fontFamily: 'var(--font-sans)',
        fontSize: 13,
        boxSizing: 'border-box',
        flexShrink: 0
      }}
    />
  )

  const panelClassName = isMobileLayout ? 'ag-inspector-mobile' : 'ag-inspector-desktop'

  if (isClusterPicker) {
    const count = item.clusterCount ?? filteredClusterArtworks.length
    return (
      <aside
        key={itemKey}
        ref={panelRef}
        tabIndex={-1}
        role="complementary"
        aria-labelledby={titleId}
        className={panelClassName}
        style={sheetStyle}
      >
        {mobileGrabHandle}
        {headerBar(t('panel.clusterTitle'))}
        <div
          style={{
            padding: '12px 16px 16px',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            flex: 1,
            overflow: 'hidden'
          }}
        >
          <p style={{ margin: '0 0 10px 0', color: 'var(--ag-accent-gold)', fontSize: 12.5, fontWeight: 500 }}>
            {t('panel.clusterHint', { count })}
          </p>
          {searchInputBox(
            clusterQuery,
            setClusterQuery,
            t('panel.clusterSearchPlaceholder'),
            t('panel.clusterSearchAria')
          )}
          {renderArtworkCardGrid(
            filteredClusterArtworks,
            (art) => typeof onSelectArtwork === 'function' && onSelectArtwork(art),
            t('panel.clusterListAria')
          )}
        </div>
      </aside>
    )
  }

  if (!selectedArtwork && isMuseumStack) {
    return (
      <aside
        key={itemKey}
        ref={panelRef}
        tabIndex={-1}
        role="complementary"
        aria-labelledby={titleId}
        className={panelClassName}
        style={sheetStyle}
      >
        {mobileGrabHandle}
        {headerBar(`${item.museumName}${t('panel.collectionSuffix')}`)}
        <div
          style={{
            padding: '12px 16px 16px',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            flex: 1,
            overflow: 'hidden'
          }}
        >
          <p style={{ margin: '0 0 10px 0', color: 'var(--ag-accent-gold)', fontSize: 12.5, fontWeight: 500 }}>
            {t('panel.museumCount', { count: item.stackCount })}
          </p>
          {searchInputBox(
            query,
            setQuery,
            t('panel.museumSearchPlaceholder'),
            t('panel.museumSearchAria')
          )}
          {renderArtworkCardGrid(
            filteredMuseumArtworks,
            (art) => {
              setSelectedId(art.id)
            },
            t('panel.museumListAria')
          )}
        </div>
      </aside>
    )
  }

  if (!selectedArtwork) {
    return (
      <aside
        key={itemKey}
        ref={panelRef}
        tabIndex={-1}
        role="complementary"
        aria-labelledby={titleId}
        className={panelClassName}
        style={sheetStyle}
      >
        {mobileGrabHandle}
        {headerBar(t('panel.detailsTitle'))}
        <div style={{ padding: '16px 18px', color: 'var(--ag-ink-secondary)', fontSize: 13, lineHeight: 1.6 }}>
          {t('panel.unavailable')}
        </div>
      </aside>
    )
  }

  const artworkTitle = selectedArtwork.displayTitle ?? selectedArtwork.title
  const artistName = selectedArtwork.displayArtist ?? selectedArtwork.artist
  const yearValue = selectedArtwork.displayYear ?? selectedArtwork.creation_year ?? selectedArtwork.year
  const mediumValue = selectedArtwork.displayMedium ?? selectedArtwork.medium
  const locationParts = [
    selectedArtwork.displayMuseumName ??
      selectedArtwork.current_location?.museum ??
      selectedArtwork.museumName,
    selectedArtwork.displayCity || selectedArtwork.current_location?.city,
    selectedArtwork.displayCountry || selectedArtwork.current_location?.country
  ].filter(Boolean)
  const descriptionText =
    selectedArtwork.displayHistorical ??
    selectedArtwork.displayDescription ??
    selectedArtwork.historical_text ??
    selectedArtwork.description

  const periodKey = String(selectedArtwork.displayPeriod ?? resolveValidatedPeriod(selectedArtwork) ?? '')
  const periodText =
    periodKey && periodKey !== 'unknown' && t(`period.${periodKey}`) !== `period.${periodKey}`
      ? t(`period.${periodKey}`)
      : ''

  return (
    <aside
      key={itemKey}
      ref={panelRef}
      tabIndex={-1}
      role="complementary"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className={panelClassName}
      style={sheetStyle}
    >
      {mobileGrabHandle}
      {headerBar(
        isMuseumStack
          ? `${item.museumName}${t('panel.collectionSuffix')}`
          : t('panel.detailsTitle'),
        selectedArtwork && onPresent && !isClusterPicker ? (
          <button
            type="button"
            onClick={() => onPresent(selectedArtwork)}
            aria-label={t('panel.presentAria')}
            data-testid="present-mode-open"
            className="ag-btn ag-btn-gold"
            style={{ height: 32, padding: '0 12px', fontSize: 12 }}
          >
            {t('panel.present')}
          </button>
        ) : null
      )}

      {showLocationNav && (
        <div
          data-testid="panel-location-nav"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 16px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
            background: 'rgba(255, 255, 255, 0.02)',
            flexShrink: 0
          }}
        >
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => canGoPrev && onNavigateLocation?.(-1)}
            aria-label={t('panel.prevAria')}
            data-testid="panel-location-prev"
            className="ag-btn"
            style={{ height: 30, padding: '0 10px', fontSize: 12 }}
          >
            {t('panel.prev')}
          </button>
          <span
            style={{
              fontSize: 12,
              color: 'var(--ag-accent-gold)',
              textAlign: 'center',
              flex: 1,
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {t('panel.locationProgress', { index: locationIndex + 1, total: locationQueue.length })}
          </span>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => canGoNext && onNavigateLocation?.(1)}
            aria-label={t('panel.nextAria')}
            data-testid="panel-location-next"
            className="ag-btn"
            style={{ height: 30, padding: '0 10px', fontSize: 12 }}
          >
            {t('panel.next')}
          </button>
        </div>
      )}

      <div
        className="ag-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '14px 16px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
      >
        <ZoomableArtworkStage
          artwork={selectedArtwork}
          enabled={imageEnabled}
          alt={artworkTitle}
          height={isMobileLayout ? 210 : 250}
          showHint={!isMobileLayout}
          t={t}
        />

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            {periodText ? (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--ag-accent-gold-bright)',
                  background: 'rgba(216, 179, 106, 0.14)',
                  border: '1px solid rgba(216, 179, 106, 0.30)',
                  padding: '2px 9px',
                  borderRadius: 999
                }}
              >
                {periodText}
              </span>
            ) : null}
          </div>
          <h3
            className="ag-serif"
            style={{
              margin: '0 0 4px 0',
              fontSize: 22,
              fontWeight: 600,
              lineHeight: 1.25,
              color: 'var(--ag-ink-primary)'
            }}
          >
            {artworkTitle}
          </h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ag-accent-gold)', fontWeight: 500 }}>
            {artistName}
          </p>
        </div>

        <dl
          style={{
            margin: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '10px 12px',
            padding: '12px 14px',
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.07)'
          }}
        >
          <div>
            <dt style={{ fontSize: 11, color: 'var(--ag-ink-muted)', marginBottom: 2 }}>{t('panel.artist')}</dt>
            <dd style={{ margin: 0, fontSize: 13, color: 'var(--ag-ink-primary)', fontWeight: 500 }}>
              {artistName}
            </dd>
          </div>
          <div>
            <dt style={{ fontSize: 11, color: 'var(--ag-ink-muted)', marginBottom: 2 }}>{t('panel.year')}</dt>
            <dd style={{ margin: 0, fontSize: 13, color: 'var(--ag-ink-primary)', fontWeight: 500 }}>
              {yearValue}
            </dd>
          </div>
          <div>
            <dt style={{ fontSize: 11, color: 'var(--ag-ink-muted)', marginBottom: 2 }}>{t('panel.medium')}</dt>
            <dd style={{ margin: 0, fontSize: 13, color: 'var(--ag-ink-primary)' }}>{mediumValue}</dd>
          </div>
          <div>
            <dt style={{ fontSize: 11, color: 'var(--ag-ink-muted)', marginBottom: 2 }}>{t('panel.location')}</dt>
            <dd style={{ margin: 0, fontSize: 13, color: 'var(--ag-ink-primary)' }}>
              {locationParts.join(', ')}
            </dd>
          </div>
        </dl>

        {descriptionText ? (
          <p
            id={descId}
            style={{
              margin: 0,
              fontSize: 14,
              lineHeight: 1.68,
              color: 'var(--ag-ink-secondary)'
            }}
          >
            {descriptionText}
          </p>
        ) : null}

        {isMuseumStack && (
          <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: 12 }}>
            <p style={{ margin: '0 0 8px 0', color: 'var(--ag-accent-gold)', fontSize: 12, fontWeight: 600 }}>
              {t('panel.museumCount', { count: item.stackCount })}
            </p>
            {searchInputBox(
              query,
              setQuery,
              t('panel.museumSearchPlaceholder'),
              t('panel.museumSearchAria')
            )}
            <div style={{ maxHeight: 220, display: 'flex', flexDirection: 'column' }}>
              {renderArtworkCardGrid(
                filteredMuseumArtworks,
                (art) => {
                  setSelectedId(art.id)
                },
                t('panel.museumListAria')
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
