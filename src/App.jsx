import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Globe from 'react-globe.gl'
import * as THREE from 'three'
import ArtworkSidePanel from './components/ArtworkSidePanel'
import PresentModeOverlay from './components/PresentModeOverlay'
import SearchBar from './components/SearchBar'
import { DataLoadingBanner } from './components/globe/DataLoadingBanner'
import { GlobeZoomControls } from './components/globe/GlobeZoomControls'
import { OnboardingCoach } from './components/globe/OnboardingCoach'
import { PeriodFilterPanel } from './components/globe/PeriodFilterPanel'
import { useAuth } from './context/AuthContext.jsx'
import { useGlobeData } from './hooks/useGlobeData'
import { useMarkerFactory } from './hooks/useMarkerFactory'
import { useMarkerThumbnailBootstrap } from './hooks/useMarkerThumbnailBootstrap'
import { isSupabaseConfigured } from './lib/supabaseClient.js'
import { trackPageView } from './lib/analytics'
import { getZoomBand, resolveHtmlMarkerData, resolveLodData } from './services/artLod'
import { readStoredLocale, writeStoredLocale, translate } from './i18n/translations'
import { localizeArtworkDisplay } from './i18n/localizeArtworkDisplay'
import { buildLocationQueue, indexInPresentationQueue } from './lib/presentationQueue.js'
import { findCuratedJourney } from './constants/curatedJourneys.js'

/** Equirectangular blue marble (react-globe.gl / three-globe); omitting globeImageUrl renders a black sphere per library docs. */
const EARTH_BLUE_MARBLE_URL = 'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg'
const DEFAULT_POV = { lat: 24, lng: 90, altitude: 2.4 }
const MIN_CAMERA_ALTITUDE = 0.55
const MAX_CAMERA_ALTITUDE = 6.2
const ZOOM_STEP_RATIO = 0.82
const ZOOM_BUTTON_ANIMATION_MS = 620
/** Globe CSS2D labels get z-index up to ~number of markers; keep all fixed UI above that band. */
const Z_STATS_PERIOD = 10010
const Z_ZOOM_CONTROLS = 10015
const Z_TOP_HUD = 10025
const Z_CLUSTER_HINT = 10028

const spreadOutArtworks = (data) => {
  const locationCounts = {}
  return data.map((art) => {
    const locKey = `${art.lat}-${art.lng}`
    if (!locationCounts[locKey]) locationCounts[locKey] = 0
    const count = locationCounts[locKey]
    locationCounts[locKey] += 1
    if (count === 0) return art
    const radius = 0.005 + count * 0.002
    const angle = count * 1.5
    return {
      ...art,
      lat: art.lat + radius * Math.cos(angle),
      lng: art.lng + radius * Math.sin(angle)
    }
  })
}

function App() {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const {
    allArtworksBase,
    searchRecords,
    dataLoading,
    dataError,
    totalRecords,
    loadChunksById,
    loadSearchIndexLazy,
    maybePreloadRegion
  } = useGlobeData()
  const [activeMarker, setActiveMarker] = useState(null)
  const [presentArtwork, setPresentArtwork] = useState(null)
  const [presentQueueIndex, setPresentQueueIndex] = useState(0)
  const [thumbnailEpoch, setThumbnailEpoch] = useState(0)
  const [selectedPeriods, setSelectedPeriods] = useState([])
  const [showAllArtworks, setShowAllArtworks] = useState(false)
  const [clusterHint, setClusterHint] = useState('')
  const [cameraAltitude, setCameraAltitude] = useState(DEFAULT_POV.altitude)
  const [autoRotateEnabled, setAutoRotateEnabled] = useState(true)
  const [hasInteracted, setHasInteracted] = useState(false)
  const [forceHelpHint, setForceHelpHint] = useState(false)
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight })
  const [locale, setLocale] = useState(() => readStoredLocale())
  const globeRef = useRef(null)
  const controlsRef = useRef(null)
  const idleTimerRef = useRef(null)
  const clusterHintTimerRef = useRef(null)
  const zoomRafRef = useRef(null)
  const pendingAltitudeRef = useRef(DEFAULT_POV.altitude)
  const autoRotatePrefRef = useRef(true)
  const visualFxRef = useRef({
    cloudMesh: null,
    cloudGeometry: null,
    cloudMaterial: null,
    starField: null,
    starGeometry: null,
    starMaterial: null,
    starFieldFar: null,
    starGeometryFar: null,
    starMaterialFar: null,
    animationFrame: null,
    flyInTimer: null,
    initialized: false
  })
  const markerTelemetryRef = useRef({
    tierThumb: 0,
    tierPlaceholder: 0,
    thumbErrors: 0
  })
  const deepLinkHandledRef = useRef(false)
  const deepLinkLoadStartedRef = useRef(false)
  const [locationQueueSeed, setLocationQueueSeed] = useState(null)

  useEffect(() => {
    autoRotatePrefRef.current = autoRotateEnabled
  }, [autoRotateEnabled])

  const bumpThumbnailEpoch = useCallback(() => {
    setThumbnailEpoch((n) => n + 1)
  }, [])

  const t = useCallback((key, vars) => translate(locale, key, vars), [locale])

  useEffect(() => {
    trackPageView('/explore')
  }, [])

  const markerZoomBand = useMemo(() => getZoomBand(cameraAltitude), [cameraAltitude])
  const isMobileLayout = viewport.width <= 900

  const periodFilteredArtworksBase = useMemo(() => {
    if (!selectedPeriods.length) return allArtworksBase
    const selected = new Set(selectedPeriods)
    return allArtworksBase.filter((art) => selected.has(String(art.time_period || art.timePeriod || 'unknown')))
  }, [allArtworksBase, selectedPeriods])

  const allArtworks = useMemo(
    () => periodFilteredArtworksBase.map((a) => localizeArtworkDisplay(a, locale)),
    [periodFilteredArtworksBase, locale]
  )

  const artworkById = useMemo(() => new Map(allArtworks.map((art) => [String(art.id), art])), [allArtworks])

  useEffect(() => {
    writeStoredLocale(locale)
    document.documentElement.lang = locale === 'zhHant' ? 'zh-Hant' : 'en'
  }, [locale])

  const clusterI18n = useMemo(
    () => ({
      artworksCount: (n) => t('cluster.artworksCount', { count: n }),
      cityCount: (city, n) => t('cluster.cityCount', { city, count: n }),
      multipleArtists: t('cluster.multipleArtists'),
      variousYears: t('cluster.variousYears'),
      multipleMuseums: t('cluster.multipleMuseums'),
      zoomExplore: (n) => t('cluster.zoomExplore', { count: n })
    }),
    [t]
  )

  const jitteredArtworks = useMemo(() => spreadOutArtworks(allArtworks), [allArtworks])
  const visibleArtworks = useMemo(
    () => resolveLodData(jitteredArtworks, cameraAltitude, 100, clusterI18n, { showAllArtworks }),
    [jitteredArtworks, cameraAltitude, clusterI18n, showAllArtworks]
  )
  const htmlMarkerData = useMemo(
    () => resolveHtmlMarkerData(visibleArtworks, activeMarker, markerZoomBand),
    [visibleArtworks, activeMarker, markerZoomBand]
  )
  const dataReady = !dataLoading && allArtworksBase.length > 0
  const { isBootstrapping, thumbReady, thumbProgress } = useMarkerThumbnailBootstrap(
    htmlMarkerData,
    dataReady,
    { onMarkersUpdated: bumpThumbnailEpoch }
  )

  useEffect(() => {
    if (thumbReady && thumbnailEpoch === 0) {
      bumpThumbnailEpoch()
    }
  }, [thumbReady, thumbnailEpoch, bumpThumbnailEpoch])

  const datasetStats = useMemo(() => {
    const periodCounts = new Map()
    for (const art of allArtworksBase) {
      const period = String(art.time_period || art.timePeriod || 'unknown')
      periodCounts.set(period, (periodCounts.get(period) || 0) + 1)
    }
    const sortedEntries = (map, limit = 12) =>
      [...map.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
    return {
      loadedTotal: allArtworksBase.length,
      visible: periodFilteredArtworksBase.length,
      total: totalRecords > 0 ? totalRecords : allArtworksBase.length,
      periods: sortedEntries(periodCounts, 12)
    }
  }, [allArtworksBase, periodFilteredArtworksBase.length, totalRecords])

  const selectedItemForPanel = useMemo(() => {
    if (!activeMarker) return null
    if (activeMarker.isCluster) {
      const items = Array.isArray(activeMarker.clusterItems) ? activeMarker.clusterItems : []
      const clusterArtworks = items
        .map((entry) => artworkById.get(String(entry.id)) ?? entry)
        .filter(Boolean)
      return {
        isClusterPicker: true,
        clusterId: activeMarker.id,
        clusterCount: activeMarker.clusterCount ?? clusterArtworks.length,
        clusterArtworks
      }
    }
    if (activeMarker.isMuseumStack) {
      return {
        ...activeMarker,
        artworks: activeMarker.artworks
          ?.map((item) => artworkById.get(String(item.id)) ?? item)
          .filter(Boolean)
      }
    }
    return artworkById.get(String(activeMarker.id)) ?? activeMarker
  }, [activeMarker, artworkById])

  const inspectorOpen = Boolean(selectedItemForPanel && activeMarker)

  const scheduleAutoRotateResume = useCallback(() => {
    const controls = controlsRef.current
    if (!controls) return
    controls.autoRotate = false
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current)
    idleTimerRef.current = window.setTimeout(() => {
      if (!selectedItemForPanel && autoRotatePrefRef.current) controls.autoRotate = true
    }, 3200)
  }, [selectedItemForPanel])

  const pauseAutoRotate = useCallback(() => {
    const controls = controlsRef.current
    if (!controls) return
    controls.autoRotate = false
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current)
  }, [])

  const markInteracted = useCallback(() => {
    setHasInteracted(true)
  }, [])

  const buildCloudTexture = useCallback(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 512
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < 110; i += 1) {
      const x = Math.random() * canvas.width
      const y = Math.random() * canvas.height
      const radius = 20 + Math.random() * 75
      const gradient = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius)
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.16)')
      gradient.addColorStop(0.45, 'rgba(240, 240, 240, 0.08)')
      gradient.addColorStop(1, 'rgba(230, 230, 230, 0)')
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.needsUpdate = true
    return texture
  }, [])

  const onGlobeReady = useCallback(() => {
    const controls = globeRef.current?.controls?.()
    if (!controls) return
    controls.autoRotate = autoRotatePrefRef.current
    controls.autoRotateSpeed = 0.16
    controls.enablePan = false
    controlsRef.current = controls
    controls.addEventListener('start', scheduleAutoRotateResume)
    controls.addEventListener('change', scheduleAutoRotateResume)
    controls.addEventListener('end', scheduleAutoRotateResume)

    const globe = globeRef.current
    const journeyParam = new URLSearchParams(window.location.search).get('journey')
    const initialJourney = findCuratedJourney(journeyParam)
    const targetPov = initialJourney
      ? { lat: initialJourney.lat, lng: initialJourney.lng, altitude: initialJourney.altitude }
      : DEFAULT_POV

    if (initialJourney && Array.isArray(initialJourney.periods) && initialJourney.periods.length > 0) {
      setSelectedPeriods(initialJourney.periods)
    }

    globe?.pointOfView({ lat: targetPov.lat, lng: targetPov.lng, altitude: 6 }, 0)
    maybePreloadRegion(targetPov.lat, targetPov.lng, 6)
    if (visualFxRef.current.flyInTimer) window.clearTimeout(visualFxRef.current.flyInTimer)
    visualFxRef.current.flyInTimer = window.setTimeout(() => {
      globe?.pointOfView(targetPov, 2200)
      maybePreloadRegion(targetPov.lat, targetPov.lng, targetPov.altitude)
      window.setTimeout(() => {
        const pov = globeRef.current?.pointOfView?.()
        if (pov && Number.isFinite(pov.altitude)) setCameraAltitude(pov.altitude)
      }, 2300)
    }, 140)

    if (visualFxRef.current.initialized) return
    visualFxRef.current.initialized = true
    const scene = globe?.scene?.()
    const globeRadius = globe?.getGlobeRadius?.()
    if (!scene || typeof globeRadius !== 'number') return

    const cloudGeometry = new THREE.SphereGeometry(globeRadius * 1.008, 72, 72)
    const cloudMaterial = new THREE.MeshPhongMaterial({
      map: buildCloudTexture(),
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide
    })
    const cloudMesh = new THREE.Mesh(cloudGeometry, cloudMaterial)
    cloudMesh.renderOrder = 2
    scene.add(cloudMesh)

    const starCount = 1300
    const positions = new Float32Array(starCount * 3)
    const starRadius = globeRadius * 10.5
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const x = starRadius * Math.sin(phi) * Math.cos(theta)
      const y = starRadius * Math.sin(phi) * Math.sin(theta)
      const z = starRadius * Math.cos(phi)
      const offset = i * 3
      positions[offset] = x
      positions[offset + 1] = y
      positions[offset + 2] = z
    }

    const starGeometry = new THREE.BufferGeometry()
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const starMaterial = new THREE.PointsMaterial({
      color: '#eaf2ff',
      size: globeRadius * 0.0085,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    })
    const starField = new THREE.Points(starGeometry, starMaterial)
    scene.add(starField)

    const farStarCount = 700
    const farPositions = new Float32Array(farStarCount * 3)
    const farStarRadius = globeRadius * 13.5
    for (let i = 0; i < farStarCount; i += 1) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const x = farStarRadius * Math.sin(phi) * Math.cos(theta)
      const y = farStarRadius * Math.sin(phi) * Math.sin(theta)
      const z = farStarRadius * Math.cos(phi)
      const offset = i * 3
      farPositions[offset] = x
      farPositions[offset + 1] = y
      farPositions[offset + 2] = z
    }
    const starGeometryFar = new THREE.BufferGeometry()
    starGeometryFar.setAttribute('position', new THREE.BufferAttribute(farPositions, 3))
    const starMaterialFar = new THREE.PointsMaterial({
      color: '#c6dbff',
      size: globeRadius * 0.0058,
      transparent: true,
      opacity: 0.33,
      depthWrite: false
    })
    const starFieldFar = new THREE.Points(starGeometryFar, starMaterialFar)
    scene.add(starFieldFar)

    const neutralAmbient = new THREE.AmbientLight('#ffffff', 0.55)
    const sunKey = new THREE.DirectionalLight('#fffaf0', 0.85)
    sunKey.position.set(1.25, 0.85, 0.45)
    const coolFill = new THREE.DirectionalLight('#e8eeff', 0.3)
    coolFill.position.set(-0.6, 0.2, -0.85)
    globe?.lights?.([neutralAmbient, sunKey, coolFill])

    const animate = () => {
      cloudMesh.rotation.y += 0.00014
      starField.rotation.y += 0.00005
      starFieldFar.rotation.y += 0.000018
      visualFxRef.current.animationFrame = window.requestAnimationFrame(animate)
    }
    visualFxRef.current.cloudMesh = cloudMesh
    visualFxRef.current.cloudGeometry = cloudGeometry
    visualFxRef.current.cloudMaterial = cloudMaterial
    visualFxRef.current.starField = starField
    visualFxRef.current.starGeometry = starGeometry
    visualFxRef.current.starMaterial = starMaterial
    visualFxRef.current.starFieldFar = starFieldFar
    visualFxRef.current.starGeometryFar = starGeometryFar
    visualFxRef.current.starMaterialFar = starMaterialFar
    visualFxRef.current.animationFrame = window.requestAnimationFrame(animate)
  }, [buildCloudTexture, maybePreloadRegion, scheduleAutoRotateResume])

  useEffect(() => {
    const controls = controlsRef.current
    if (controls) controls.autoRotate = !selectedItemForPanel && autoRotateEnabled
  }, [selectedItemForPanel, autoRotateEnabled])

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(
    () => () => {
      if (zoomRafRef.current) window.cancelAnimationFrame(zoomRafRef.current)
      const controls = controlsRef.current
      if (controls) {
        controls.removeEventListener('start', scheduleAutoRotateResume)
        controls.removeEventListener('change', scheduleAutoRotateResume)
        controls.removeEventListener('end', scheduleAutoRotateResume)
      }
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current)
      if (clusterHintTimerRef.current) window.clearTimeout(clusterHintTimerRef.current)
      const visualFx = visualFxRef.current
      if (visualFx.flyInTimer) window.clearTimeout(visualFx.flyInTimer)
      if (visualFx.animationFrame) window.cancelAnimationFrame(visualFx.animationFrame)
      const scene = globeRef.current?.scene?.()
      if (scene && visualFx.cloudMesh) scene.remove(visualFx.cloudMesh)
      if (scene && visualFx.starField) scene.remove(visualFx.starField)
      if (scene && visualFx.starFieldFar) scene.remove(visualFx.starFieldFar)
      visualFx.cloudGeometry?.dispose()
      visualFx.cloudMaterial?.dispose()
      visualFx.starGeometry?.dispose()
      visualFx.starMaterial?.dispose()
      visualFx.starGeometryFar?.dispose()
      visualFx.starMaterialFar?.dispose()
      visualFxRef.current = {
        cloudMesh: null,
        cloudGeometry: null,
        cloudMaterial: null,
        starField: null,
        starGeometry: null,
        starMaterial: null,
        starFieldFar: null,
        starGeometryFar: null,
        starMaterialFar: null,
        animationFrame: null,
        flyInTimer: null,
        initialized: false
      }
    },
    [scheduleAutoRotateResume]
  )

  const trackMarkerTelemetry = useCallback((key) => {
    if (!import.meta.env.DEV) return
    const counters = markerTelemetryRef.current
    counters[key] = (counters[key] ?? 0) + 1
    window.__ART_MARKER_TELEMETRY__ = { ...counters }
  }, [])

  const focusOnArtwork = useCallback((art, nextAltitude = 1.1) => {
    if (typeof art?.lat !== 'number' || typeof art?.lng !== 'number') return
    globeRef.current?.pointOfView({ lat: art.lat, lng: art.lng, altitude: nextAltitude }, 950)
  }, [])

  const getZoomInAltitude = useCallback((currentAltitude) => {
    const current = Number(currentAltitude)
    if (!Number.isFinite(current)) return 1.1
    const target = Math.max(0.6, current * 0.82)
    return Math.min(current, target)
  }, [])

  const handleGlobalSearchSelect = useCallback(
    async (art) => {
      if (!art) return
      markInteracted()
      const chunkId = typeof art.chunkId === 'string' ? art.chunkId : null
      if (chunkId) {
        try {
          await loadChunksById([chunkId])
        } catch (error) {
          console.warn('Search chunk lazy-load failed:', error)
        }
      }
      const resolved = artworkById.get(String(art.id)) ?? art
      const period = String(resolved.time_period || resolved.timePeriod || 'unknown')
      if (selectedPeriods.length > 0 && !selectedPeriods.includes(period)) {
        setSelectedPeriods((prev) => [...new Set([...prev, period])])
      }
      pauseAutoRotate()
      scheduleAutoRotateResume()
      setClusterHint('')
      setActiveMarker(resolved)
      focusOnArtwork(resolved, getZoomInAltitude(cameraAltitude))
    },
    [
      artworkById,
      cameraAltitude,
      focusOnArtwork,
      getZoomInAltitude,
      loadChunksById,
      markInteracted,
      pauseAutoRotate,
      scheduleAutoRotateResume,
      selectedPeriods
    ]
  )

  const panelArtwork = useMemo(() => {
    if (!activeMarker || activeMarker.isCluster) return null
    return artworkById.get(String(activeMarker.id ?? activeMarker.artwork_id ?? '')) ?? activeMarker
  }, [activeMarker, artworkById])

  const locationQueue = useMemo(() => {
    if (!panelArtwork) return []
    return buildLocationQueue(
      activeMarker,
      selectedItemForPanel,
      artworkById,
      allArtworks,
      panelArtwork,
      locationQueueSeed
    )
  }, [panelArtwork, activeMarker, selectedItemForPanel, artworkById, allArtworks, locationQueueSeed])

  const locationIndex = useMemo(
    () => indexInPresentationQueue(locationQueue, panelArtwork),
    [locationQueue, panelArtwork]
  )

  const presentationQueue = useMemo(() => {
    if (!presentArtwork) return []
    return buildLocationQueue(
      activeMarker,
      selectedItemForPanel,
      artworkById,
      allArtworks,
      presentArtwork,
      locationQueueSeed
    )
  }, [presentArtwork, activeMarker, selectedItemForPanel, artworkById, allArtworks, locationQueueSeed])

  const syncArtUrlParam = useCallback((artId) => {
    const url = new URL(window.location.href)
    if (artId) url.searchParams.set('art', artId)
    else url.searchParams.delete('art')
    const next = url.pathname + url.search
    window.history.replaceState(null, '', next)
  }, [])

  const openPresent = useCallback(
    (art) => {
      if (!art || art.isCluster || art.isClusterPicker) return
      const resolved = artworkById.get(String(art.id ?? art.artwork_id ?? '')) ?? art
      const queue = buildLocationQueue(
        activeMarker,
        selectedItemForPanel,
        artworkById,
        allArtworks,
        resolved,
        locationQueueSeed
      )
      setPresentArtwork(resolved)
      setPresentQueueIndex(indexInPresentationQueue(queue, resolved))
      syncArtUrlParam(String(resolved.id ?? resolved.artwork_id ?? ''))
      pauseAutoRotate()
    },
    [activeMarker, artworkById, allArtworks, locationQueueSeed, pauseAutoRotate, selectedItemForPanel, syncArtUrlParam]
  )

  const navigateLocation = useCallback(
    (delta) => {
      const idx = indexInPresentationQueue(locationQueue, panelArtwork)
      const next = locationQueue[idx + delta]
      if (!next) return
      setActiveMarker(next)
      focusOnArtwork(next, getZoomInAltitude(cameraAltitude))
    },
    [cameraAltitude, focusOnArtwork, getZoomInAltitude, locationQueue, panelArtwork]
  )

  const closePresent = useCallback(() => {
    setPresentArtwork(null)
    syncArtUrlParam('')
    scheduleAutoRotateResume()
  }, [scheduleAutoRotateResume, syncArtUrlParam])

  const navigatePresent = useCallback(
    (nextIndex) => {
      const art = presentationQueue[nextIndex]
      if (!art) return
      setPresentQueueIndex(nextIndex)
      setPresentArtwork(art)
      setActiveMarker(art)
      focusOnArtwork(art, getZoomInAltitude(cameraAltitude))
      syncArtUrlParam(String(art.id ?? art.artwork_id ?? ''))
    },
    [cameraAltitude, focusOnArtwork, getZoomInAltitude, presentationQueue, syncArtUrlParam]
  )

  useEffect(() => {
    if (dataLoading || allArtworksBase.length === 0) return
    const artId = new URLSearchParams(window.location.search).get('art')
    if (!artId || deepLinkHandledRef.current) return

    const resolved = artworkById.get(artId)
    if (resolved) {
      deepLinkHandledRef.current = true
      setActiveMarker(resolved)
      focusOnArtwork(resolved, 1.1)
      openPresent(resolved)
      return
    }

    const fromSearch = searchRecords.find((row) => String(row.id) === artId)
    if (fromSearch && !deepLinkLoadStartedRef.current) {
      deepLinkLoadStartedRef.current = true
      void handleGlobalSearchSelect(fromSearch)
    }
  }, [
    allArtworksBase.length,
    artworkById,
    dataLoading,
    focusOnArtwork,
    handleGlobalSearchSelect,
    openPresent,
    searchRecords
  ])

  useEffect(() => {
    if (!activeMarker && presentArtwork) {
      setPresentArtwork(null)
      syncArtUrlParam('')
    }
  }, [activeMarker, presentArtwork, syncArtUrlParam])

  const handlePointClick = useCallback(
    (point) => {
      if (!point) return
      markInteracted()
      pauseAutoRotate()
      scheduleAutoRotateResume()
      setClusterHint('')
      setActiveMarker(point)
    },
    [markInteracted, pauseAutoRotate, scheduleAutoRotateResume]
  )

  const handleZoom = useCallback(
    ({ altitude }) => {
      pendingAltitudeRef.current = altitude
      if (zoomRafRef.current) return
      zoomRafRef.current = window.requestAnimationFrame(() => {
        setCameraAltitude(pendingAltitudeRef.current)
        const pov = globeRef.current?.pointOfView?.()
        if (pov) maybePreloadRegion(pov.lat, pov.lng, pendingAltitudeRef.current)
        zoomRafRef.current = null
      })
    },
    [maybePreloadRegion]
  )

  const handleZoomInClick = useCallback(() => {
    if (!Number.isFinite(cameraAltitude)) return
    markInteracted()
    pauseAutoRotate()
    scheduleAutoRotateResume()
    const nextAltitude = Math.max(MIN_CAMERA_ALTITUDE, cameraAltitude * ZOOM_STEP_RATIO)
    const targetAltitude = Math.min(cameraAltitude, nextAltitude)
    globeRef.current?.pointOfView({ altitude: targetAltitude }, ZOOM_BUTTON_ANIMATION_MS)
    setCameraAltitude(targetAltitude)
    const pov = globeRef.current?.pointOfView?.()
    if (pov) maybePreloadRegion(pov.lat, pov.lng, targetAltitude)
  }, [cameraAltitude, markInteracted, maybePreloadRegion, pauseAutoRotate, scheduleAutoRotateResume])

  const handleZoomOutClick = useCallback(() => {
    if (!Number.isFinite(cameraAltitude)) return
    markInteracted()
    pauseAutoRotate()
    scheduleAutoRotateResume()
    const nextAltitude = Math.min(MAX_CAMERA_ALTITUDE, cameraAltitude / ZOOM_STEP_RATIO)
    globeRef.current?.pointOfView({ altitude: nextAltitude }, ZOOM_BUTTON_ANIMATION_MS)
    setCameraAltitude(nextAltitude)
    const pov = globeRef.current?.pointOfView?.()
    if (pov) maybePreloadRegion(pov.lat, pov.lng, nextAltitude)
  }, [cameraAltitude, markInteracted, maybePreloadRegion, pauseAutoRotate, scheduleAutoRotateResume])

  const handleResetView = useCallback(() => {
    markInteracted()
    globeRef.current?.pointOfView(DEFAULT_POV, 900)
    setCameraAltitude(DEFAULT_POV.altitude)
    maybePreloadRegion(DEFAULT_POV.lat, DEFAULT_POV.lng, DEFAULT_POV.altitude)
  }, [markInteracted, maybePreloadRegion])

  const handleToggleAutoRotate = useCallback(() => {
    markInteracted()
    setAutoRotateEnabled((prev) => !prev)
  }, [markInteracted])

  const handleSelectJourney = useCallback(
    (journey) => {
      if (!journey) return
      markInteracted()
      pauseAutoRotate()
      scheduleAutoRotateResume()
      setActiveMarker(null)
      setLocationQueueSeed(null)
      setSelectedPeriods(Array.isArray(journey.periods) ? journey.periods : [])
      globeRef.current?.pointOfView(
        { lat: journey.lat, lng: journey.lng, altitude: journey.altitude },
        1200
      )
      setCameraAltitude(journey.altitude)
      maybePreloadRegion(journey.lat, journey.lng, journey.altitude)
    },
    [markInteracted, maybePreloadRegion, pauseAutoRotate, scheduleAutoRotateResume]
  )

  const commandPaletteActions = useMemo(
    () => [
      {
        id: 'reset-view',
        label: t('palette.actionResetView'),
        onRun: handleResetView
      },
      {
        id: 'clear-filters',
        label: t('palette.actionClearFilters'),
        onRun: () => setSelectedPeriods([])
      },
      {
        id: 'toggle-rotate',
        label: t('palette.actionToggleRotate'),
        onRun: handleToggleAutoRotate
      },
      {
        id: 'toggle-lang',
        label: t('palette.actionToggleLang'),
        onRun: () => setLocale((prev) => (prev === 'en' ? 'zhHant' : 'en'))
      }
    ],
    [handleResetView, handleToggleAutoRotate, t]
  )

  // Drop selection only when a single-artwork id disappears from the loaded map (e.g. chunk unload).
  useEffect(() => {
    if (!activeMarker) return
    if (activeMarker.isCluster || activeMarker.isMuseumStack) return
    const id = String(activeMarker.id ?? '')
    if (!id) return
    if (!artworkById.has(id)) setActiveMarker(null)
  }, [activeMarker, artworkById])

  const { createArtworkElement } = useMarkerFactory({
    t,
    markerZoomBand,
    handlePointClick,
    trackMarkerTelemetry,
    thumbnailEpoch
  })

  const loadingPhase = dataError
    ? null
    : dataLoading || allArtworksBase.length === 0
      ? 'data'
      : isBootstrapping
        ? 'thumbs'
        : null

  const globeWidth = !isMobileLayout && inspectorOpen ? Math.max(320, viewport.width - 408) : viewport.width

  const langToggle = (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: 2,
        borderRadius: 9,
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.09)',
        flexShrink: 0
      }}
    >
      <button
        type="button"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        aria-label={t('lang.en')}
        style={{
          height: 28,
          padding: '0 9px',
          borderRadius: 7,
          border: 'none',
          background: locale === 'en' ? 'var(--ag-accent-gold)' : 'transparent',
          color: locale === 'en' ? '#111521' : 'var(--ag-ink-secondary)',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.16s ease'
        }}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale('zhHant')}
        aria-pressed={locale === 'zhHant'}
        aria-label={t('lang.zhHant')}
        style={{
          height: 28,
          padding: '0 9px',
          borderRadius: 7,
          border: 'none',
          background: locale === 'zhHant' ? 'var(--ag-accent-gold)' : 'transparent',
          color: locale === 'zhHant' ? '#111521' : 'var(--ag-ink-secondary)',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.16s ease'
        }}
      >
        繁
      </button>
    </div>
  )

  return (
    <div className="ag-explore-root">
      {/* Unified Spatial Top HUD */}
      {isMobileLayout ? (
        <header
          className="ag-glass"
          style={{
            position: 'fixed',
            top: 'max(10px, env(safe-area-inset-top, 0px))',
            left: 'max(10px, env(safe-area-inset-left, 0px))',
            right: 'max(10px, env(safe-area-inset-right, 0px))',
            zIndex: Z_TOP_HUD,
            height: 48,
            padding: '0 8px 0 12px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'auto'
          }}
        >
          <Link
            to="/"
            className="ag-serif"
            style={{
              color: 'var(--ag-accent-gold-bright)',
              fontSize: 15,
              fontWeight: 700,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            Art Globe
          </Link>
          <SearchBar
            artworks={allArtworks}
            searchRecords={selectedPeriods.length ? null : searchRecords}
            onSelectArtwork={handleGlobalSearchSelect}
            onSelectJourney={handleSelectJourney}
            quickActions={commandPaletteActions}
            onSearchFocus={loadSearchIndexLazy}
            t={t}
          />
          {langToggle}
        </header>
      ) : (
        <>
          <header
            className="ag-glass"
            style={{
              position: 'fixed',
              top: 16,
              left: 16,
              zIndex: Z_TOP_HUD,
              height: 50,
              width: inspectorOpen
                ? 'min(440px, calc(100vw - 640px))'
                : 'min(490px, calc(100vw - 360px))',
              minWidth: 320,
              padding: '0 10px 0 16px',
              borderRadius: 15,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              pointerEvents: 'auto',
              transition: 'width 0.28s var(--ag-ease-spring)'
            }}
          >
            <Link
              to="/"
              className="ag-serif"
              style={{
                color: 'var(--ag-accent-gold-bright)',
                fontSize: 16,
                fontWeight: 700,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              Art Globe
            </Link>
            <span
              aria-hidden="true"
              style={{ width: 1, height: 18, background: 'rgba(255, 255, 255, 0.12)', flexShrink: 0 }}
            />
            <Link
              to="/about"
              style={{
                color: 'var(--ag-ink-secondary)',
                fontSize: 13,
                fontWeight: 500,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              {t('nav.about')}
            </Link>
            <SearchBar
              artworks={allArtworks}
              searchRecords={selectedPeriods.length ? null : searchRecords}
              onSelectArtwork={handleGlobalSearchSelect}
              onSelectJourney={handleSelectJourney}
              quickActions={commandPaletteActions}
              onSearchFocus={loadSearchIndexLazy}
              t={t}
            />
          </header>

          <div
            className="ag-glass"
            style={{
              position: 'fixed',
              top: 16,
              right: inspectorOpen ? 424 : 16,
              zIndex: Z_TOP_HUD,
              height: 50,
              padding: '0 10px',
              borderRadius: 15,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              pointerEvents: 'auto',
              transition: 'right 0.28s var(--ag-ease-spring)'
            }}
          >
            {langToggle}
            {isSupabaseConfigured() ? (
              <button
                type="button"
                onClick={() => navigate('/submit')}
                className="ag-btn ag-btn-gold"
                style={{ height: 32, padding: '0 12px', fontSize: 12 }}
              >
                {t('submit.cta')}
              </button>
            ) : null}
            {isSupabaseConfigured() && isAdmin ? (
              <Link
                to="/moderate"
                className="ag-btn"
                style={{ height: 32, padding: '0 10px', fontSize: 12, textDecoration: 'none' }}
              >
                {t('moderate.link')}
              </Link>
            ) : null}
            <button
              type="button"
              aria-label={t('controls.helpAria')}
              onClick={() => setForceHelpHint((prev) => !prev)}
              className="ag-btn"
              style={{ width: 32, height: 32, borderRadius: 9, fontSize: 13, fontWeight: 600 }}
            >
              ?
            </button>
          </div>
        </>
      )}

      {/* Full-Bleed WebGL 3D Globe Canvas */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: globeWidth,
          zIndex: 0,
          pointerEvents: 'auto',
          transition: 'width 0.28s var(--ag-ease-spring)'
        }}
        onMouseEnter={pauseAutoRotate}
        onMouseLeave={scheduleAutoRotateResume}
        onPointerDown={() => {
          markInteracted()
          pauseAutoRotate()
        }}
        onPointerUp={scheduleAutoRotateResume}
      >
        <Globe
          ref={globeRef}
          width={globeWidth}
          height={viewport.height}
          backgroundColor="rgba(0,0,0,0)"
          showAtmosphere={true}
          atmosphereColor="rgba(110, 168, 255, 0.42)"
          atmosphereAltitude={0.18}
          globeImageUrl={EARTH_BLUE_MARBLE_URL}
          pointsData={visibleArtworks}
          pointLat="lat"
          pointLng="lng"
          pointColor={(item) => (item.isCluster ? '#d8b36a' : '#f5f0e6')}
          pointAltitude={(item) => (item.isCluster ? 0.014 : 0.006)}
          pointRadius={(item) => (item.isCluster ? 0.18 : 0.09)}
          // react-globe.gl notes that `onPointClick` only works reliably when `pointsMerge` is disabled.
          pointsMerge={false}
          htmlElementsData={htmlMarkerData}
          htmlElement={createArtworkElement}
          onPointClick={handlePointClick}
          onZoom={handleZoom}
          onGlobeReady={onGlobeReady}
        />
      </div>

      <DataLoadingBanner
        t={t}
        phase={loadingPhase}
        loaded={loadingPhase === 'thumbs' ? thumbProgress.loaded : allArtworksBase.length}
        total={loadingPhase === 'thumbs' ? thumbProgress.total : totalRecords || allArtworksBase.length}
        error={dataError}
        isMobileLayout={isMobileLayout}
      />

      <OnboardingCoach
        t={t}
        isMobileLayout={isMobileLayout}
        inspectorOpen={inspectorOpen}
        hasInteracted={hasInteracted}
        forceOpen={forceHelpHint}
        onDismiss={() => setForceHelpHint(false)}
      />

      <GlobeZoomControls
        t={t}
        cameraAltitude={cameraAltitude}
        minAltitude={MIN_CAMERA_ALTITUDE}
        maxAltitude={MAX_CAMERA_ALTITUDE}
        onZoomIn={handleZoomInClick}
        onZoomOut={handleZoomOutClick}
        onResetView={handleResetView}
        autoRotateEnabled={autoRotateEnabled}
        onToggleAutoRotate={handleToggleAutoRotate}
        isMobileLayout={isMobileLayout}
        inspectorOpen={inspectorOpen}
        zIndex={Z_ZOOM_CONTROLS}
      />

      <PeriodFilterPanel
        t={t}
        datasetStats={datasetStats}
        selectedPeriods={selectedPeriods}
        setSelectedPeriods={setSelectedPeriods}
        showAllArtworks={showAllArtworks}
        setShowAllArtworks={setShowAllArtworks}
        isMobileLayout={isMobileLayout}
        inspectorOpen={inspectorOpen}
        zIndex={Z_STATS_PERIOD}
      />

      {inspectorOpen && (
        <ArtworkSidePanel
          key={
            activeMarker.isCluster
              ? `cluster-${activeMarker.id}`
              : String(activeMarker.id ?? activeMarker.artwork_id ?? 'panel')
          }
          item={selectedItemForPanel}
          onClose={() => {
            setLocationQueueSeed(null)
            setActiveMarker(null)
          }}
          dataReady={dataReady}
          onPresent={openPresent}
          locationQueue={locationQueue}
          locationIndex={locationIndex}
          onNavigateLocation={navigateLocation}
          presentModeOpen={Boolean(presentArtwork)}
          isMobileLayout={isMobileLayout}
          onSelectArtwork={(art) => {
            if (selectedItemForPanel?.isClusterPicker) {
              setLocationQueueSeed(selectedItemForPanel.clusterArtworks ?? null)
            }
            setActiveMarker(art)
            focusOnArtwork(art, getZoomInAltitude(cameraAltitude))
          }}
          t={t}
        />
      )}

      {presentArtwork && (
        <PresentModeOverlay
          artwork={presentArtwork}
          queue={presentationQueue}
          queueIndex={presentQueueIndex}
          onClose={closePresent}
          onNavigate={navigatePresent}
          dataReady={dataReady}
          isMobileLayout={isMobileLayout}
          t={t}
        />
      )}

      {clusterHint && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="ag-glass"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: isMobileLayout ? 96 : 112,
            transform: 'translateX(-50%)',
            zIndex: Z_CLUSTER_HINT,
            color: 'var(--ag-ink-primary)',
            borderRadius: 999,
            padding: '8px 14px',
            fontSize: 12
          }}
        >
          {clusterHint}
        </div>
      )}
    </div>
  )
}

export default App
