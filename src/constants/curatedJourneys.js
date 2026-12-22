/**
 * Curated geographic & historical journeys for guided entry from the Landing Page
 * and instant teleportation from the Explore Command Palette (⌘K).
 */
export const CURATED_JOURNEYS = [
  {
    id: 'paris-impressionism',
    lat: 48.8606,
    lng: 2.3376,
    altitude: 0.78,
    periods: ['impressionism'],
    coordsLabel: '48.86°N · 2.34°E',
    accent: '#d8b36a',
    titleKey: 'journey.paris.title',
    subtitleKey: 'journey.paris.subtitle',
    regionKey: 'journey.paris.region',
    eraKey: 'period.impressionism'
  },
  {
    id: 'italian-renaissance',
    lat: 43.7696,
    lng: 11.2558,
    altitude: 0.88,
    periods: ['renaissance'],
    coordsLabel: '43.77°N · 11.26°E',
    accent: '#cfa064',
    titleKey: 'journey.italy.title',
    subtitleKey: 'journey.italy.subtitle',
    regionKey: 'journey.italy.region',
    eraKey: 'period.renaissance'
  },
  {
    id: 'dutch-golden-age',
    lat: 52.3676,
    lng: 4.9041,
    altitude: 0.85,
    periods: ['baroque'],
    coordsLabel: '52.37°N · 4.90°E',
    accent: '#c7a46c',
    titleKey: 'journey.dutch.title',
    subtitleKey: 'journey.dutch.subtitle',
    regionKey: 'journey.dutch.region',
    eraKey: 'period.baroque'
  },
  {
    id: 'east-asian-heritage',
    lat: 35.7154,
    lng: 139.7758,
    altitude: 1.25,
    periods: [],
    coordsLabel: '35.72°N · 139.78°E',
    accent: '#d9bc82',
    titleKey: 'journey.eastAsia.title',
    subtitleKey: 'journey.eastAsia.subtitle',
    regionKey: 'journey.eastAsia.region',
    eraKey: 'period.all'
  },
  {
    id: 'modern-new-york',
    lat: 40.7614,
    lng: -73.9776,
    altitude: 0.85,
    periods: ['modern'],
    coordsLabel: '40.76°N · 73.98°W',
    accent: '#d4b47c',
    titleKey: 'journey.newYork.title',
    subtitleKey: 'journey.newYork.subtitle',
    regionKey: 'journey.newYork.region',
    eraKey: 'period.modern'
  },
  {
    id: 'ancient-mediterranean',
    lat: 37.9838,
    lng: 23.7275,
    altitude: 1.32,
    periods: ['antiquity'],
    coordsLabel: '37.98°N · 23.73°E',
    accent: '#c4a678',
    titleKey: 'journey.mediterranean.title',
    subtitleKey: 'journey.mediterranean.subtitle',
    regionKey: 'journey.mediterranean.region',
    eraKey: 'period.antiquity'
  }
]

export function findCuratedJourney(id) {
  if (!id) return null
  return CURATED_JOURNEYS.find((j) => j.id === id) ?? null
}
