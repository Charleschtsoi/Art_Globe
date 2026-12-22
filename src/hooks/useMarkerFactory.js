import { useCallback } from 'react'
import artLoading from '../assets/art-loading.svg'
import artNoPreview from '../assets/art-no-preview.svg'
import artUnavailable from '../assets/art-unavailable.svg'
import { getCachedImageResult, preloadImageUrl } from '../lib/imageRequestQueue.js'
import { resolveMarkerThumbCandidates } from '../lib/markerThumbUrls.js'

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatClusterCount(count) {
  const n = Number(count) || 0
  if (n >= 1000) {
    const k = n / 1000
    return k >= 10 ? `${Math.round(k)}k` : `${k.toFixed(1).replace(/\.0$/, '')}k`
  }
  return String(n)
}

function resolvePinSize(art, markerZoomBand) {
  const base = markerZoomBand === 'far' ? 28 : markerZoomBand === 'mid' ? 34 : 40
  if (!art?.isCluster) return base
  const count = Number(art.clusterCount) || 2
  const boost = Math.min(12, Math.round(Math.log10(Math.max(2, count)) * 4))
  return base + boost
}

function tryLoadThumbCandidates(candidates, image, pin, trackMarkerTelemetry) {
  let index = 0

  const tryNext = () => {
    if (!image.isConnected) return

    while (index < candidates.length) {
      const url = candidates[index]
      index += 1
      const cached = getCachedImageResult(url)
      if (cached === 'error') continue
      if (cached === 'ok') {
        image.src = url
        image.dataset.fallbackTier = 'thumb'
        pin.classList.remove('art-marker-pin--loading')
        trackMarkerTelemetry('tierThumb')
        return
      }

      pin.classList.add('art-marker-pin--loading')
      preloadImageUrl(url).then((ok) => {
        if (!image.isConnected) return
        if (ok) {
          image.src = url
          image.dataset.fallbackTier = 'thumb'
          pin.classList.remove('art-marker-pin--loading')
          trackMarkerTelemetry('tierThumb')
        } else {
          tryNext()
        }
      })
      return
    }

    image.src = artUnavailable
    image.dataset.fallbackTier = 'error'
    pin.classList.remove('art-marker-pin--loading')
    trackMarkerTelemetry('thumbErrors')
  }

  tryNext()
}

export function useMarkerFactory({
  t,
  markerZoomBand,
  handlePointClick,
  trackMarkerTelemetry,
  thumbnailEpoch = 0
}) {
  const createArtworkElement = useCallback(
    (art) => {
      const artworkTitle = art.displayTitle ?? art.title
      const cardArtist = art.displayArtist ?? art.artist
      const cardMuseum = art.displayMuseumName ?? art.museumName ?? ''
      const cityName = art.isCluster ? '' : (art.displayCity ?? art.current_location?.city ?? '')
      const cardTitle = art.isCluster ? artworkTitle : (artworkTitle || cityName)
      const size = resolvePinSize(art, markerZoomBand)

      const wrapper = document.createElement('div')
      wrapper.className = 'art-marker-wrapper'
      wrapper.dataset.artId = String(art.id ?? '')
      wrapper.dataset.isCluster = art.isCluster ? 'true' : 'false'
      wrapper.style.width = `${size}px`
      wrapper.style.height = `${size}px`

      const pin = document.createElement('button')
      pin.type = 'button'
      pin.setAttribute(
        'aria-label',
        art.isCluster
          ? t('marker.clusterAria', { count: art.clusterCount ?? 0 })
          : t('marker.artworkAria', { title: artworkTitle, artist: cardArtist })
      )
      pin.style.width = `${size}px`
      pin.style.height = `${size}px`
      pin.className = art.isCluster
        ? 'art-marker-pin art-marker-pin--cluster'
        : 'art-marker-pin art-marker-pin--artwork'

      const image = document.createElement('img')
      const candidates = resolveMarkerThumbCandidates(art)

      if (candidates.length === 0) {
        image.src = artNoPreview
        image.dataset.fallbackTier = 'no-preview'
        trackMarkerTelemetry('tierPlaceholder')
      } else {
        const firstCached = candidates.find((url) => getCachedImageResult(url) === 'ok')
        if (firstCached) {
          image.src = firstCached
          image.dataset.fallbackTier = 'thumb'
          trackMarkerTelemetry('tierThumb')
        } else {
          image.src = artLoading
          image.dataset.fallbackTier = 'loading'
          trackMarkerTelemetry('tierPlaceholder')
          tryLoadThumbCandidates(candidates, image, pin, trackMarkerTelemetry)
        }
      }

      image.alt = t('marker.artworkAria', { title: artworkTitle, artist: cardArtist })
      image.style.width = '100%'
      image.style.height = '100%'
      image.style.objectFit = 'cover'
      image.style.display = 'block'
      pin.appendChild(image)
      wrapper.appendChild(pin)

      if (art.isCluster && (art.clusterCount ?? 0) > 1) {
        const badge = document.createElement('span')
        badge.className = 'art-marker-badge'
        badge.setAttribute('aria-hidden', 'true')
        badge.textContent = formatClusterCount(art.clusterCount)
        wrapper.appendChild(badge)
      }

      const hoverCard = document.createElement('button')
      hoverCard.type = 'button'
      hoverCard.tabIndex = -1
      hoverCard.className = 'art-marker-card'
      const subtitleLine = art.isCluster ? cardArtist : [cardArtist, cityName].filter(Boolean).join(' · ')
      hoverCard.innerHTML = `<span style="display:block;font-size:12px;font-weight:600;line-height:1.3;color:#f5f0e6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(cardTitle)}</span>
<span style="display:block;margin-top:2px;font-size:11px;color:#bdb5a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(subtitleLine)}</span>
${cardMuseum ? `<span style="display:block;margin-top:2px;font-size:11px;color:#d8b36a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(cardMuseum)}</span>` : ''}`
      hoverCard.setAttribute(
        'aria-label',
        art.isCluster
          ? t('marker.openClusterAria', { count: art.clusterCount ?? 0 })
          : t('marker.openArtwork', { title: artworkTitle })
      )
      wrapper.appendChild(hoverCard)

      const onHoverIn = () => {
        wrapper.classList.add('is-hovered')
      }
      const onHoverOut = () => {
        wrapper.classList.remove('is-hovered')
      }
      const triggerOpen = (event) => {
        event.stopPropagation()
        wrapper.classList.remove('is-hovered')
        pin.blur()
        handlePointClick(art)
      }

      pin.addEventListener('mouseenter', onHoverIn)
      pin.addEventListener('mouseleave', onHoverOut)
      pin.addEventListener('focus', onHoverIn)
      pin.addEventListener('blur', onHoverOut)
      hoverCard.addEventListener('mouseenter', onHoverIn)
      hoverCard.addEventListener('mouseleave', onHoverOut)
      pin.addEventListener('click', triggerOpen)
      hoverCard.addEventListener('click', triggerOpen)
      return wrapper
    },
    [handlePointClick, markerZoomBand, thumbnailEpoch, trackMarkerTelemetry, t]
  )

  return { createArtworkElement }
}
