import { useCallback, useRef, useState } from 'react'
import LazyArtworkImage from './LazyArtworkImage.jsx'

const MIN_SCALE = 1
const MAX_SCALE = 5
const ZOOM_STEP = 0.35

export default function ZoomableArtworkStage(props) {
  const artworkKey = String(props.artwork?.artwork_id ?? props.artwork?.id ?? 'none')
  return <ZoomableArtworkCanvas key={artworkKey} {...props} />
}

function ZoomableArtworkCanvas({
  artwork,
  enabled = true,
  alt = '',
  height = 240,
  showHint = false,
  t
}) {
  const stageRef = useRef(null)
  const dragRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, fromX: 0, fromY: 0 })
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [imageLoadState, setImageLoadState] = useState('idle')

  const clampOffset = useCallback((x, y, nextScale) => {
    if (nextScale <= 1) return { x: 0, y: 0 }
    const rect = stageRef.current?.getBoundingClientRect()
    const maxX = rect ? ((nextScale - 1) * rect.width) / 2 : 240
    const maxY = rect ? ((nextScale - 1) * rect.height) / 2 : 180
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y))
    }
  }, [])

  const applyScale = useCallback(
    (updater) => {
      setScale((prev) => {
        const raw = typeof updater === 'function' ? updater(prev) : updater
        const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number(raw.toFixed(2))))
        setOffset((cur) => clampOffset(cur.x, cur.y, next))
        return next
      })
    },
    [clampOffset]
  )

  const zoomIn = useCallback(() => applyScale((s) => s + ZOOM_STEP), [applyScale])
  const zoomOut = useCallback(() => applyScale((s) => s - ZOOM_STEP), [applyScale])
  const resetZoom = useCallback(() => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }, [])

  const onWheel = useCallback(
    (e) => {
      e.preventDefault()
      const delta = e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP
      applyScale((s) => s + delta)
    },
    [applyScale]
  )

  const onPointerDown = (e) => {
    if (scale <= 1 || e.button !== 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      fromX: offset.x,
      fromY: offset.y
    }
    setIsDragging(true)
  }

  const onPointerMove = (e) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setOffset(clampOffset(dragRef.current.fromX + dx, dragRef.current.fromY + dy, scale))
  }

  const endDrag = (e) => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    setIsDragging(false)
    if (dragRef.current.pointerId != null) {
      e.currentTarget.releasePointerCapture?.(dragRef.current.pointerId)
    }
  }

  const onDoubleClick = () => {
    if (scale > 1.05) {
      resetZoom()
    } else {
      applyScale(2.4)
    }
  }

  return (
    <div
      ref={stageRef}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onDoubleClick}
      style={{
        height,
        width: '100%',
        borderRadius: 14,
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.09)',
        background: '#090b12',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        userSelect: 'none',
        touchAction: scale > 1 ? 'none' : 'pan-y',
        cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in'
      }}
    >
      <LazyArtworkImage
        artwork={artwork}
        size="detail"
        enabled={enabled}
        alt={alt}
        objectFit="contain"
        onLoadStateChange={setImageLoadState}
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
          transition: isDragging ? 'none' : 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: 'none'
        }}
      />

      {imageLoadState === 'loading' && (
        <div
          data-testid="panel-image-loading"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            background: 'rgba(9, 11, 18, 0.78)',
            color: 'var(--ag-ink-primary)',
            pointerEvents: 'none'
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: '2.5px solid rgba(216, 179, 106, 0.25)',
              borderTopColor: 'var(--ag-accent-gold)',
              animation: 'panelImageSpin 0.85s linear infinite'
            }}
          />
          <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ag-ink-secondary)' }}>
            {t('panel.imageLoading')}
          </span>
        </div>
      )}

      {(imageLoadState === 'error' || imageLoadState === 'unavailable') && (
        <div
          data-testid="panel-image-unavailable"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 16px',
            background: 'rgba(9, 11, 18, 0.88)',
            color: 'var(--ag-ink-secondary)',
            fontSize: 13,
            textAlign: 'center',
            pointerEvents: 'none'
          }}
        >
          {t('panel.imageUnavailable')}
        </div>
      )}

      {showHint && scale === 1 && imageLoadState === 'loaded' ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            padding: '4px 9px',
            borderRadius: 999,
            background: 'rgba(13, 17, 29, 0.72)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
            fontSize: 11,
            color: 'var(--ag-ink-secondary)',
            pointerEvents: 'none'
          }}
        >
          {t('panel.panHint')}
        </div>
      ) : null}

      <div
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="ag-glass"
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 10,
          transform: 'translateX(-50%)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 2,
          padding: 3,
          borderRadius: 999,
          zIndex: 3
        }}
      >
        <button
          type="button"
          onClick={zoomOut}
          disabled={scale <= MIN_SCALE}
          aria-label={t('panel.zoomOutAria')}
          className="ag-btn"
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            border: 'none',
            background: 'transparent',
            fontSize: 15
          }}
        >
          −
        </button>
        <span
          style={{
            minWidth: 42,
            textAlign: 'center',
            fontSize: 11,
            fontWeight: 600,
            color: 'var(--ag-ink-primary)',
            fontVariantNumeric: 'tabular-nums'
          }}
        >
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={zoomIn}
          disabled={scale >= MAX_SCALE}
          aria-label={t('panel.zoomInAria')}
          className="ag-btn"
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            border: 'none',
            background: 'transparent',
            fontSize: 15
          }}
        >
          +
        </button>
        {scale > 1.01 ? (
          <button
            type="button"
            onClick={resetZoom}
            aria-label={t('panel.resetZoomAria')}
            className="ag-btn"
            style={{
              height: 28,
              padding: '0 9px',
              borderRadius: 999,
              border: 'none',
              background: 'rgba(216, 179, 106, 0.16)',
              color: 'var(--ag-accent-gold-bright)',
              fontSize: 11
            }}
          >
            {t('panel.reset')}
          </button>
        ) : null}
      </div>
    </div>
  )
}
