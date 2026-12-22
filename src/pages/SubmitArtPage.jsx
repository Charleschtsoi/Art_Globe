import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteNav } from '../components/layout/SiteNav'
import { SiteFooter } from '../components/layout/SiteFooter'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'
import { translate, readStoredLocale, writeStoredLocale, periodLabel } from '../i18n/translations'
import { PERIOD_KEYS } from '../constants/periods'
import { geocodeLocationQuery } from '../services/nominatimGeocode'

const MAX_FILE_BYTES = 8 * 1024 * 1024
const ALLOWED_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif'])

const FIELD_INPUT_CLASS =
  'w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-[#f5f0e6] placeholder-[#8c857a] transition focus:border-[#d8b36a] focus:outline-none focus:ring-2 focus:ring-[#d8b36a]/30'
const FIELD_LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-[#bdb5a8]'

function makeFingerprint(title, artist, museum, lat, lng, uniqueKey) {
  const latN = Number(lat)
  const lngN = Number(lng)
  return [
    String(title).trim().toLowerCase(),
    String(artist).trim().toLowerCase(),
    String(museum).trim().toLowerCase(),
    Number.isFinite(latN) ? latN.toFixed(4) : 'na',
    Number.isFinite(lngN) ? lngN.toFixed(4) : 'na',
    uniqueKey
  ].join('::')
}

function validateAndBuildFiles(fileList) {
  const out = []
  for (const f of fileList) {
    if (f.size > MAX_FILE_BYTES) return { error: 'size', file: f.name }
    const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
    if (!ALLOWED_EXT.has(ext)) return { error: 'type', file: f.name }
    out.push(f)
  }
  return { files: out }
}

export default function SubmitArtPage() {
  const [locale, setLocale] = useState(() => readStoredLocale())
  const t = useCallback((k, v) => translate(locale, k, v), [locale])
  const fileInputRef = useRef(null)
  const [dragActive, setDragActive] = useState(false)

  const [files, setFiles] = useState([])
  const [previewUrls, setPreviewUrls] = useState([])

  const [locationLabel, setLocationLabel] = useState('')
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [museumName, setMuseumName] = useState('')
  const [timePeriod, setTimePeriod] = useState('modern')
  const [yearText, setYearText] = useState('')
  const [medium, setMedium] = useState('')
  const [description, setDescription] = useState('')

  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    writeStoredLocale(locale)
    document.documentElement.lang = locale === 'zhHant' ? 'zh-Hant' : 'en'
  }, [locale])

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviewUrls(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])

  const addFilesFromList = (list) => {
    const arr = Array.from(list || []).filter(Boolean)
    const { files: next, error, file } = validateAndBuildFiles(arr)
    if (error === 'size') {
      setMessage({ type: 'err', text: t('submit.fileTooLargeNamed', { name: file }) })
      return
    }
    if (error === 'type') {
      setMessage({ type: 'err', text: t('submit.fileTypeNamed', { name: file }) })
      return
    }
    setMessage(null)
    setSuccessMessage(null)
    setFiles((prev) => [...prev, ...next])
  }

  const removeFileAt = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  const resetAll = () => {
    setFiles([])
    if (fileInputRef.current) fileInputRef.current.value = ''
    setLocationLabel('')
    setTitle('')
    setArtist('')
    setMuseumName('')
    setTimePeriod('modern')
    setYearText('')
    setMedium('')
    setDescription('')
  }

  const shellBg = {
    background:
      'radial-gradient(ellipse 110% 70% at 50% 0%, #121b36 0%, #090d1c 42%, #060912 100%)'
  }

  if (!isSupabaseConfigured() || !supabase) {
    return (
      <div className="flex min-h-dvh flex-col text-[#f5f0e6]" style={shellBg}>
        <SiteNav t={t} locale={locale} setLocale={setLocale} />
        <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-5 py-12">
          <div className="w-full rounded-2xl border border-white/10 bg-[#0d111d]/90 p-6 shadow-2xl">
            <h1 className="ag-serif mt-0 mb-3 text-2xl font-semibold text-[#f5f0e6]">
              {t('submit.title')}
            </h1>
            <p className="mt-0 text-sm leading-relaxed text-[#bdb5a8]">{t('submit.notConfigured')}</p>
            <Link
              to="/explore"
              className="mt-4 inline-flex h-10 items-center rounded-full bg-[#d8b36a] px-5 text-sm font-semibold text-[#0b0f1b] no-underline transition hover:bg-[#ecd092]"
            >
              {t('submit.backGlobe')}
            </Link>
          </div>
        </main>
        <SiteFooter t={t} />
      </div>
    )
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setMessage(null)
    setSuccessMessage(null)

    if (!title.trim() || !artist.trim() || !museumName.trim() || !locationLabel.trim()) {
      setMessage({ type: 'err', text: t('submit.requiredFieldsFrictionless') })
      return
    }
    if (files.length === 0) {
      setMessage({ type: 'err', text: t('submit.requireOneImage') })
      return
    }

    setBusy(true)
    try {
      let geo
      try {
        geo = await geocodeLocationQuery(locationLabel.trim())
      } catch (geoErr) {
        if (String(geoErr?.message) === 'location_not_found' || String(geoErr) === 'location_not_found') {
          setMessage({ type: 'err', text: t('submit.geocodeError') })
          setBusy(false)
          return
        }
        throw geoErr
      }

      const { lat, lng, city, country } = geo

      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
        const safeExt = ALLOWED_EXT.has(ext) ? (ext === 'jpeg' ? 'jpg' : ext) : 'jpg'
        const objectId = crypto.randomUUID()
        const rowId = crypto.randomUUID()
        const storagePath = `submissions/anonymous/${objectId}.${safeExt}`

        const { error: upErr } = await supabase.storage.from('submission-uploads').upload(storagePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || `image/${safeExt === 'jpg' ? 'jpeg' : safeExt}`
        })
        if (upErr) throw upErr

        const fp = makeFingerprint(title.trim(), artist.trim(), museumName.trim(), lat, lng, rowId)

        const { error: insErr } = await supabase.from('artworks').insert({
          id: rowId,
          source_id: `pending-${rowId}`,
          title: title.trim(),
          artist: artist.trim(),
          museum_name: museumName.trim(),
          city: city || locationLabel.trim(),
          country: country || '',
          lat,
          lng,
          time_period: timePeriod,
          source: 'user_submission',
          medium: medium.trim(),
          year_text: yearText.trim(),
          image_url: '',
          canonical_fingerprint: fp,
          confidence: null,
          description: description.trim(),
          status: 'pending',
          pending_storage_path: storagePath
        })
        if (insErr) throw insErr
      }

      setSuccessMessage(t('submit.thanksBody'))
      resetAll()
    } catch (err) {
      setMessage({ type: 'err', text: err?.message || String(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col text-[#f5f0e6]" style={shellBg}>
      <SiteNav t={t} locale={locale} setLocale={setLocale} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:px-6 md:py-14">
        <div className="rounded-2xl border border-white/10 bg-[#0d111d]/90 p-6 shadow-2xl sm:p-8">
          <div
            className="mb-6 flex gap-3 rounded-xl border border-[#d8b36a]/30 bg-[#d8b36a]/10 px-4 py-3 text-sm text-[#ecd092]"
            role="status"
          >
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-[#d8b36a]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" />
            </svg>
            <p className="m-0 leading-relaxed">{t('submit.curatorBanner')}</p>
          </div>

          {successMessage ? (
            <div
              role="status"
              className="mb-6 rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100"
            >
              {successMessage}
            </div>
          ) : null}

          <h1 className="ag-serif mt-0 mb-6 text-2xl font-semibold text-[#f5f0e6] sm:text-3xl">
            {t('submit.title')}
          </h1>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="submit-location" className={FIELD_LABEL_CLASS}>
                {t('submit.fieldLocation')}
              </label>
              <input
                id="submit-location"
                className={FIELD_INPUT_CLASS}
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder={t('submit.fieldLocationPlaceholder')}
                required
              />
            </div>

            <div>
              <p className={FIELD_LABEL_CLASS}>{t('submit.imagesLabel')}</p>
              <div
                role="presentation"
                onDragEnter={(ev) => {
                  ev.preventDefault()
                  setDragActive(true)
                }}
                onDragOver={(ev) => {
                  ev.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={(ev) => {
                  ev.preventDefault()
                  if (!ev.currentTarget.contains(ev.relatedTarget)) setDragActive(false)
                }}
                onDrop={(ev) => {
                  ev.preventDefault()
                  setDragActive(false)
                  addFilesFromList(ev.dataTransfer?.files)
                }}
                className={`rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
                  dragActive
                    ? 'border-[#d8b36a] bg-[#d8b36a]/10'
                    : 'border-white/15 bg-white/[0.02] hover:border-white/25'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  id="submit-files-input"
                  onChange={(e) => {
                    addFilesFromList(e.target.files)
                    e.target.value = ''
                  }}
                />
                <label htmlFor="submit-files-input" className="cursor-pointer text-sm text-[#f5f0e6]">
                  {t('submit.dropHint')}{' '}
                  <span className="font-semibold text-[#ecd092] underline">{t('submit.browseFiles')}</span>
                </label>
                <p className="mt-1.5 mb-0 text-xs text-[#8c857a]">{t('submit.imagesFormats')}</p>
              </div>
            </div>

            {previewUrls.length > 0 ? (
              <div className="flex flex-wrap gap-2.5 pt-1">
                {files.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="relative">
                    <img
                      src={previewUrls[idx]}
                      alt=""
                      className="h-20 w-20 rounded-xl border border-white/15 object-cover"
                    />
                    <button
                      type="button"
                      aria-label={t('submit.removeImage')}
                      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-[#0d111d] text-xs text-[#f5f0e6] transition hover:border-[#d8b36a]"
                      onClick={() => removeFileAt(idx)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="submit-title" className={FIELD_LABEL_CLASS}>
                  {t('submit.fieldTitle')}
                </label>
                <input
                  id="submit-title"
                  className={FIELD_INPUT_CLASS}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="submit-artist" className={FIELD_LABEL_CLASS}>
                  {t('submit.fieldArtist')}
                </label>
                <input
                  id="submit-artist"
                  className={FIELD_INPUT_CLASS}
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="submit-museum" className={FIELD_LABEL_CLASS}>
                  {t('submit.fieldMuseum')}
                </label>
                <input
                  id="submit-museum"
                  className={FIELD_INPUT_CLASS}
                  value={museumName}
                  onChange={(e) => setMuseumName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="submit-period" className={FIELD_LABEL_CLASS}>
                  {t('submit.fieldPeriod')}
                </label>
                <select
                  id="submit-period"
                  className={`${FIELD_INPUT_CLASS} bg-[#111625]`}
                  value={timePeriod}
                  onChange={(e) => setTimePeriod(e.target.value)}
                >
                  {PERIOD_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {periodLabel(locale, k)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="submit-year" className={FIELD_LABEL_CLASS}>
                  {t('submit.fieldYear')}
                </label>
                <input
                  id="submit-year"
                  className={FIELD_INPUT_CLASS}
                  value={yearText}
                  onChange={(e) => setYearText(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="submit-medium" className={FIELD_LABEL_CLASS}>
                  {t('submit.fieldMedium')}
                </label>
                <input
                  id="submit-medium"
                  className={FIELD_INPUT_CLASS}
                  value={medium}
                  onChange={(e) => setMedium(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="submit-desc" className={FIELD_LABEL_CLASS}>
                {t('submit.fieldDescription')}
              </label>
              <textarea
                id="submit-desc"
                className={`${FIELD_INPUT_CLASS} min-h-[96px] resize-y`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {message?.type === 'err' && (
              <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-200">
                {message.text}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-[#d8b36a] px-6 text-sm font-semibold text-[#0b0f1b] transition hover:bg-[#ecd092] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? t('submit.submitting') : t('submit.submit')}
              </button>
              <Link
                to="/explore"
                className="inline-flex h-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] px-6 text-sm font-medium text-[#f5f0e6] no-underline transition hover:border-[#d8b36a]/60"
              >
                {t('submit.cancel')}
              </Link>
            </div>
          </form>
        </div>
      </main>
      <SiteFooter t={t} />
    </div>
  )
}
