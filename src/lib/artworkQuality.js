const WIKIDATA_QID_RE = /^Q\d+$/i
const RAW_URI_RE = /^https?:\/\//i
const GENID_RE = /\.well-known\/genid\//i
const YEAR_IN_TEXT_RE = /\bYear:\s*(-?\d{3,4})\b/i
const NUMERIC_YEAR_RE = /(-?\d{3,4})/

/**
 * Detect raw Wikidata Q-IDs or blank-node genid URIs leaking into metadata strings.
 * @param {unknown} value
 */
export function isRawEntityIdentifier(value) {
  const s = String(value ?? '').trim()
  if (!s) return false
  return WIKIDATA_QID_RE.test(s) || RAW_URI_RE.test(s) || GENID_RE.test(s)
}

/**
 * Check if a metadata field is empty, generic "Unknown", or a raw entity identifier.
 * @param {unknown} value
 */
export function isMissingMetadata(value) {
  const s = String(value ?? '').trim()
  if (!s) return true
  if (isRawEntityIdentifier(s)) return true
  const low = s.toLowerCase()
  return (
    low === 'unknown' ||
    low === 'unknown artist' ||
    low === 'unknown medium' ||
    low === 'unknown museum' ||
    low === 'untitled' ||
    low === '不詳' ||
    low === '未知藝術家' ||
    low === '媒材未詳'
  )
}

/**
 * Sanitize an artwork title for user-facing display without mutating canonical data.
 * @param {unknown} rawTitle
 * @param {string} fallbackLabel
 */
export function sanitizeTitleDisplay(rawTitle, fallbackLabel = 'Untitled') {
  const s = String(rawTitle ?? '').trim()
  if (!s || s.toLowerCase() === 'untitled' || isRawEntityIdentifier(s)) {
    return fallbackLabel
  }
  return s
}

/**
 * Sanitize an artist name for user-facing display (hides raw Wikidata genid URIs & Q-IDs).
 * @param {unknown} rawArtist
 * @param {string} fallbackLabel
 */
export function sanitizeArtistDisplay(rawArtist, fallbackLabel = 'Unknown Artist') {
  const s = String(rawArtist ?? '').trim()
  if (!s || s.toLowerCase() === 'unknown' || s.toLowerCase() === 'unknown artist' || isRawEntityIdentifier(s)) {
    return fallbackLabel
  }
  return s
}

/**
 * Extract a reliable numeric year from artwork fields or embedded "Year: 1887" prose.
 * @param {Record<string, unknown> | null | undefined} art
 * @returns {number | null}
 */
export function extractNumericYear(art) {
  if (!art) return null
  const directCandidates = [art.displayYear, art.creation_year, art.year]
  for (const cand of directCandidates) {
    if (typeof cand === 'number' && Number.isFinite(cand) && cand >= -4000 && cand <= 2030) {
      return cand
    }
    const str = String(cand ?? '').trim()
    if (!str || isMissingMetadata(str)) continue
    const match = NUMERIC_YEAR_RE.exec(str)
    if (match) {
      const parsed = Number(match[1])
      if (Number.isFinite(parsed) && parsed >= -4000 && parsed <= 2030) return parsed
    }
  }

  const textCandidates = [art.historical_text, art.description, art.displayDescription]
  for (const text of textCandidates) {
    const match = YEAR_IN_TEXT_RE.exec(String(text ?? ''))
    if (match) {
      const parsed = Number(match[1])
      if (Number.isFinite(parsed) && parsed >= -4000 && parsed <= 2030) return parsed
    }
  }
  return null
}

/**
 * Infer a historically consistent period bucket from a numeric year.
 * @param {number} year
 */
export function inferPeriodFromYear(year) {
  if (year < 500) return 'antiquity'
  if (year < 1400) return 'middle_ages'
  if (year < 1600) return 'renaissance'
  if (year < 1780) return 'baroque'
  if (year < 1905) return 'impressionism'
  if (year < 1970) return 'modern'
  return 'contemporary'
}

const PERIOD_BOUNDS = {
  antiquity: [-5000, 600],
  middle_ages: [400, 1450],
  renaissance: [1300, 1630],
  baroque: [1580, 1810],
  impressionism: [1840, 1925],
  modern: [1880, 1985],
  contemporary: [1950, 2035]
}

/**
 * Validate `time_period` against the artwork's numeric year so obvious dataset errors
 * (e.g., an 1887 Van Gogh tagged as "antiquity") are corrected in UI presentation.
 * @param {Record<string, unknown> | null | undefined} art
 * @returns {string}
 */
export function resolveValidatedPeriod(art) {
  const rawPeriod = String(art?.time_period ?? art?.timePeriod ?? '').trim().toLowerCase()
  const year = extractNumericYear(art)

  if (year != null) {
    const bounds = PERIOD_BOUNDS[rawPeriod]
    if (bounds && year >= bounds[0] && year <= bounds[1]) {
      return rawPeriod
    }
    return inferPeriodFromYear(year)
  }

  if (rawPeriod && rawPeriod !== 'unknown' && PERIOD_BOUNDS[rawPeriod]) {
    return rawPeriod
  }
  return ''
}

/**
 * Rank artworks for user-facing lists (search dropdown, cluster grids) so titled works
 * with real artist names and remote thumbnails surface ahead of raw archive Q-IDs.
 * @param {Record<string, unknown>} art
 * @param {boolean} hasThumb
 */
export function scoreArtworkDisplayQuality(art, hasThumb = false) {
  const title = String(art?.displayTitle ?? art?.title ?? '').trim()
  const artist = String(art?.displayArtist ?? art?.artist ?? '').trim()
  const hasRealTitle = Boolean(title) && !isMissingMetadata(title)
  const hasRealArtist = Boolean(artist) && !isMissingMetadata(artist)
  return (hasThumb ? 4 : 0) + (hasRealTitle ? 2 : 0) + (hasRealArtist ? 1 : 0)
}
