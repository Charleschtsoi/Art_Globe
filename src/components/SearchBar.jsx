import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import artPlaceholder from '../assets/art-placeholder.svg'
import { CURATED_JOURNEYS } from '../constants/curatedJourneys.js'
import { scoreArtworkDisplayQuality } from '../lib/artworkQuality.js'
import { resolveArtworkImageUrl } from '../lib/imageResolver.js'

const DROPDOWN_Z = 10055

function getResultThumb(art) {
  const url = resolveArtworkImageUrl(art, { size: 'thumb' })
  if (!url || url.startsWith('/artworks/')) return ''
  return url
}

function SearchBar({
  artworks = [],
  searchRecords = null,
  onSelectArtwork,
  onSelectJourney,
  quickActions = [],
  onSearchFocus,
  t
}) {
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const dropdownRef = useRef(null)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [dropdownRect, setDropdownRect] = useState(null)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query), 200)
    return () => window.clearTimeout(handle)
  }, [query])

  const trimmedQuery = debouncedQuery.trim().toLowerCase()

  const artworkResults = useMemo(() => {
    if (!trimmedQuery) return []
    const source = Array.isArray(searchRecords) && searchRecords.length > 0 ? searchRecords : artworks

    const matches = (art) => {
      const fields = [
        art?.displayTitle ?? art?.title,
        art?.displayArtist ?? art?.artist,
        art?.displayMuseumName ?? art?.museumName,
        art?.displayCity ?? art?.current_location?.city,
        art?.displayCountry ?? art?.current_location?.country,
        art?.title,
        art?.artist,
        art?.museumName ?? art?.museum,
        art?.museum,
        art?.city,
        art?.country,
        art?.current_location?.city,
        art?.current_location?.country
      ]
        .map((x) => String(x ?? '').toLowerCase())
        .filter(Boolean)

      return fields.some((f) => f.includes(trimmedQuery))
    }

    const filtered = []
    for (let i = 0; i < source.length; i += 1) {
      if (matches(source[i])) {
        filtered.push(source[i])
        if (filtered.length >= 48) break
      }
    }

    return filtered
      .sort(
        (a, b) =>
          scoreArtworkDisplayQuality(b, Boolean(getResultThumb(b))) -
          scoreArtworkDisplayQuality(a, Boolean(getResultThumb(a)))
      )
      .slice(0, 8)
  }, [artworks, trimmedQuery, searchRecords])

  const matchingJourneys = useMemo(() => {
    if (!onSelectJourney) return []
    if (!trimmedQuery) return CURATED_JOURNEYS
    return CURATED_JOURNEYS.filter((j) => {
      const hay = [t(j.titleKey), t(j.regionKey), t(j.subtitleKey), t(j.eraKey)]
        .join(' ')
        .toLowerCase()
      return hay.includes(trimmedQuery)
    }).slice(0, 3)
  }, [onSelectJourney, trimmedQuery, t])

  const matchingActions = useMemo(() => {
    if (!quickActions.length) return []
    if (!trimmedQuery) return quickActions
    return quickActions.filter((a) => String(a.label ?? '').toLowerCase().includes(trimmedQuery))
  }, [quickActions, trimmedQuery])

  // Flat navigable command list for keyboard Up/Down/Enter
  const flatItems = useMemo(() => {
    const items = []
    if (trimmedQuery) {
      artworkResults.forEach((art) => items.push({ kind: 'artwork', data: art }))
      matchingJourneys.forEach((j) => items.push({ kind: 'journey', data: j }))
      matchingActions.forEach((a) => items.push({ kind: 'action', data: a }))
    } else {
      matchingJourneys.forEach((j) => items.push({ kind: 'journey', data: j }))
      matchingActions.forEach((a) => items.push({ kind: 'action', data: a }))
    }
    return items
  }, [artworkResults, matchingActions, matchingJourneys, trimmedQuery])

  // Global Cmd+K / Ctrl+K / '/' shortcut to open Command Palette
  useEffect(() => {
    const onGlobalKey = (e) => {
      const target = e.target
      const isEditable =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        onSearchFocus?.()
        setIsOpen(true)
        setActiveIndex(0)
        return
      }
      if (!isEditable && e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        inputRef.current?.focus()
        onSearchFocus?.()
        setIsOpen(true)
        setActiveIndex(0)
      }
    }
    window.addEventListener('keydown', onGlobalKey)
    return () => window.removeEventListener('keydown', onGlobalKey)
  }, [onSearchFocus])

  useLayoutEffect(() => {
    if (!isOpen || !rootRef.current) return undefined
    const updatePosition = () => {
      const rect = rootRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.max(rect.width, Math.min(390, window.innerWidth - 24))
      const left = Math.min(rect.left, window.innerWidth - width - 12)
      setDropdownRect({
        top: rect.bottom + 8,
        left: Math.max(12, left),
        width
      })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen])

  useEffect(() => {
    const onDocMouseDown = (e) => {
      if (rootRef.current?.contains(e.target) || dropdownRef.current?.contains(e.target)) return
      setIsOpen(false)
    }
    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [])

  const executeItem = (entry) => {
    if (!entry) return
    if (entry.kind === 'artwork') {
      onSelectArtwork?.(entry.data)
    } else if (entry.kind === 'journey') {
      onSelectJourney?.(entry.data)
    } else if (entry.kind === 'action') {
      entry.data.onRun?.()
    }
    setIsOpen(false)
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isOpen) return
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsOpen(false)
        inputRef.current?.blur()
        return
      }
      if (flatItems.length === 0) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((idx) => Math.min(idx + 1, flatItems.length - 1))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((idx) => Math.max(idx - 1, 0))
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        const picked = flatItems[activeIndex] ?? flatItems[0]
        if (picked) {
          executeItem(picked)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const sectionLabelStyle = {
    fontSize: 10.5,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: 'var(--ag-ink-muted)',
    padding: '8px 10px 4px'
  }

  let runningIdx = 0

  const renderArtworkSection = () => {
    if (!trimmedQuery) return null
    return (
      <div>
        <div style={sectionLabelStyle}>{t('palette.sectionResults')}</div>
        {artworkResults.length === 0 ? (
          <div style={{ padding: '10px 12px', color: 'var(--ag-ink-secondary)', fontSize: 13 }}>
            {t('search.noResults')}
          </div>
        ) : (
          artworkResults.map((art, idx) => {
            const flatIdx = runningIdx++
            const title = art?.displayTitle ?? art?.title ?? ''
            const artist = art?.displayArtist ?? art?.artist ?? ''
            const museum = art?.displayMuseumName ?? art?.museumName ?? art?.museum ?? ''
            const city = art?.displayCity ?? art?.current_location?.city ?? ''
            const thumb = getResultThumb(art)
            const isSelected = flatIdx === activeIndex
            return (
              <button
                key={`art-${String(art?.id ?? art?.artwork_id ?? idx)}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(flatIdx)}
                onClick={() => executeItem({ kind: 'artwork', data: art })}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 9px',
                  borderRadius: 10,
                  border: isSelected
                    ? '1px solid rgba(216, 179, 106, 0.36)'
                    : '1px solid transparent',
                  background: isSelected ? 'rgba(216, 179, 106, 0.14)' : 'transparent',
                  cursor: 'pointer',
                  color: 'var(--ag-ink-primary)',
                  transition: 'background-color 0.14s ease, border-color 0.14s ease'
                }}
              >
                <img
                  src={thumb || artPlaceholder}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = artPlaceholder
                  }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 8,
                    objectFit: 'cover',
                    flexShrink: 0,
                    background: '#192030',
                    border: '1px solid rgba(255, 255, 255, 0.1)'
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      lineHeight: 1.3,
                      color: 'var(--ag-ink-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {title}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--ag-ink-secondary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {artist}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: 'var(--ag-accent-gold)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {[city || art?.displayCity, museum].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>
    )
  }

  const renderJourneysSection = () => {
    if (matchingJourneys.length === 0) return null
    return (
      <div>
        <div style={sectionLabelStyle}>{t('palette.sectionJourneys')}</div>
        {matchingJourneys.map((journey) => {
          const flatIdx = runningIdx++
          const isSelected = flatIdx === activeIndex
          return (
            <button
              key={`journey-${journey.id}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setActiveIndex(flatIdx)}
              onClick={() => executeItem({ kind: 'journey', data: journey })}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '8px 10px',
                borderRadius: 10,
                border: isSelected
                  ? '1px solid rgba(216, 179, 106, 0.36)'
                  : '1px solid transparent',
                background: isSelected ? 'rgba(216, 179, 106, 0.14)' : 'transparent',
                cursor: 'pointer',
                color: 'var(--ag-ink-primary)',
                transition: 'background-color 0.14s ease'
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ag-ink-primary)' }}>
                  {t(journey.titleKey)}
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--ag-ink-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {t(journey.regionKey)} · {t(journey.eraKey)}
                </div>
              </div>
              <span
                style={{
                  fontSize: 11,
                  color: 'var(--ag-accent-gold)',
                  fontVariantNumeric: 'tabular-nums',
                  flexShrink: 0
                }}
              >
                {journey.coordsLabel}
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  const renderActionsSection = () => {
    if (matchingActions.length === 0) return null
    return (
      <div>
        <div style={sectionLabelStyle}>{t('palette.sectionActions')}</div>
        {matchingActions.map((action) => {
          const flatIdx = runningIdx++
          const isSelected = flatIdx === activeIndex
          return (
            <button
              key={`action-${action.id}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setActiveIndex(flatIdx)}
              onClick={() => executeItem({ kind: 'action', data: action })}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 9,
                border: isSelected
                  ? '1px solid rgba(216, 179, 106, 0.36)'
                  : '1px solid transparent',
                background: isSelected ? 'rgba(216, 179, 106, 0.14)' : 'transparent',
                cursor: 'pointer',
                color: 'var(--ag-ink-secondary)',
                fontSize: 12.5,
                transition: 'background-color 0.14s ease'
              }}
            >
              <span style={{ color: isSelected ? 'var(--ag-ink-primary)' : 'var(--ag-ink-secondary)' }}>
                {action.label}
              </span>
              <span style={{ fontSize: 11, color: 'var(--ag-accent-gold)' }}>↵</span>
            </button>
          )
        })}
      </div>
    )
  }

  const dropdownNode =
    isOpen && dropdownRect
      ? createPortal(
          <div
            ref={dropdownRef}
            role="listbox"
            aria-label={t('search.resultsAria')}
            className="ag-glass-strong"
            style={{
              position: 'fixed',
              top: dropdownRect.top,
              left: dropdownRect.left,
              width: dropdownRect.width,
              maxHeight: 'min(580px, calc(100dvh - 108px))',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderRadius: 14,
              zIndex: DROPDOWN_Z,
              fontFamily: 'var(--font-sans)'
            }}
          >
            <div
              className="ag-scroll"
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: 6
              }}
            >
              {trimmedQuery ? (
                <>
                  {renderArtworkSection()}
                  {renderJourneysSection()}
                  {renderActionsSection()}
                </>
              ) : (
                <>
                  {renderJourneysSection()}
                  {renderActionsSection()}
                </>
              )}
            </div>
            <div
              aria-hidden="true"
              style={{
                padding: '7px 12px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(10, 13, 23, 0.65)',
                fontSize: 11,
                color: 'var(--ag-ink-muted)',
                display: 'flex',
                justifyContent: 'space-between',
                flexShrink: 0
              }}
            >
              <span>{t('palette.hintFooter')}</span>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <div ref={rootRef} style={{ position: 'relative', flex: 1, minWidth: 0 }}>
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          height: 36,
          padding: '0 10px',
          borderRadius: 10,
          background: 'rgba(255, 255, 255, 0.06)',
          border: isOpen
            ? '1px solid rgba(216, 179, 106, 0.48)'
            : '1px solid rgba(255, 255, 255, 0.10)',
          transition: 'border-color 0.18s ease, background-color 0.18s ease'
        }}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ color: 'var(--ag-accent-gold)', flexShrink: 0 }}
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            const next = e.target.value
            setQuery(next)
            setActiveIndex(0)
            setIsOpen(true)
          }}
          onFocus={() => {
            onSearchFocus?.()
            setIsOpen(true)
          }}
          aria-label={t('search.ariaLabel')}
          placeholder={t('search.placeholder')}
          style={{
            width: '100%',
            minWidth: 0,
            background: 'transparent',
            border: 'none',
            color: 'var(--ag-ink-primary)',
            fontFamily: 'var(--font-sans)',
            fontSize: 13,
            padding: 0
          }}
        />
        {query ? (
          <button
            type="button"
            aria-label={t('search.clearAria')}
            onClick={() => {
              setQuery('')
              setDebouncedQuery('')
              setActiveIndex(0)
              inputRef.current?.focus()
            }}
            style={{
              border: 'none',
              background: 'rgba(255, 255, 255, 0.12)',
              color: 'var(--ag-ink-primary)',
              width: 20,
              height: 20,
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            ×
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="ag-search-kbd"
            style={{
              fontFamily: 'var(--font-sans)',
              fontSize: 10,
              fontWeight: 600,
              color: 'var(--ag-ink-muted)',
              padding: '2px 5px',
              borderRadius: 5,
              border: '1px solid rgba(255, 255, 255, 0.12)',
              background: 'rgba(255, 255, 255, 0.04)',
              flexShrink: 0
            }}
          >
            {t('search.shortcutHint')}
          </kbd>
        )}
      </label>
      {dropdownNode}
    </div>
  )
}

export default SearchBar
