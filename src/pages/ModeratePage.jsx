import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteNav } from '../components/layout/SiteNav'
import { SiteFooter } from '../components/layout/SiteFooter'
import { useAuth } from '../context/AuthContext'
import { translate, readStoredLocale, writeStoredLocale } from '../i18n/translations'

const SHELL_BG = {
  background:
    'radial-gradient(ellipse 110% 70% at 50% 0%, #121b36 0%, #090d1c 42%, #060912 100%)'
}

export default function ModeratePage() {
  const [locale, setLocale] = useState(() => readStoredLocale())
  const t = useCallback((k, v) => translate(locale, k, v), [locale])
  const { authAvailable, user, loading, isAdmin, signInWithOAuth, supabase } = useAuth()

  const [rows, setRows] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [note, setNote] = useState('')
  const [listError, setListError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    writeStoredLocale(locale)
    document.documentElement.lang = locale === 'zhHant' ? 'zh-Hant' : 'en'
  }, [locale])

  const selected = useMemo(() => rows.find((r) => r.id === selectedId) ?? null, [rows, selectedId])

  const loadPending = useCallback(async () => {
    if (!supabase || !isAdmin) return
    setListError(null)
    const { data, error } = await supabase
      .from('artworks')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
    if (error) {
      setListError(error.message)
      setRows([])
      return
    }
    const next = data ?? []
    setRows(next)
    setSelectedId((sid) => {
      if (!sid || next.some((r) => r.id === sid)) return sid
      return null
    })
  }, [supabase, isAdmin])

  useEffect(() => {
    void loadPending()
  }, [loadPending])

  useEffect(() => {
    let alive = true
    async function signPreview() {
      if (!supabase || !selected?.pending_storage_path) {
        setPreviewUrl('')
        return
      }
      const { data, error } = await supabase.storage
        .from('submission-uploads')
        .createSignedUrl(selected.pending_storage_path, 3600)
      if (!alive) return
      if (error) setPreviewUrl('')
      else setPreviewUrl(data?.signedUrl ?? '')
    }
    void signPreview()
    return () => {
      alive = false
    }
  }, [supabase, selected?.pending_storage_path, selected?.id])

  const renderStateCard = (content) => (
    <div className="flex min-h-dvh flex-col text-[#f5f0e6]" style={SHELL_BG}>
      <SiteNav t={t} locale={locale} setLocale={setLocale} />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-5 py-12">
        <div className="w-full rounded-2xl border border-white/10 bg-[#0d111d]/90 p-6 shadow-2xl sm:p-8">
          {content}
        </div>
      </main>
      <SiteFooter t={t} />
    </div>
  )

  if (!authAvailable) {
    return renderStateCard(
      <>
        <h1 className="ag-serif mt-0 mb-3 text-2xl font-semibold text-[#f5f0e6]">{t('moderate.title')}</h1>
        <p className="text-sm text-[#bdb5a8]">{t('moderate.notConfigured')}</p>
        <Link
          to="/explore"
          className="mt-4 inline-flex h-10 items-center rounded-full bg-[#d8b36a] px-5 text-sm font-semibold text-[#0b0f1b] no-underline hover:bg-[#ecd092]"
        >
          {t('submit.backGlobe')}
        </Link>
      </>
    )
  }

  if (loading) {
    return renderStateCard(<p className="m-0 text-sm text-[#bdb5a8]">{t('moderate.loading')}</p>)
  }

  if (!user) {
    return renderStateCard(
      <>
        <h1 className="ag-serif mt-0 mb-2 text-2xl font-semibold text-[#f5f0e6]">{t('moderate.title')}</h1>
        <p className="mb-5 text-sm text-[#bdb5a8]">{t('moderate.needSignIn')}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-[#d8b36a] px-5 text-sm font-semibold text-[#0b0f1b] hover:bg-[#ecd092]"
            onClick={() => signInWithOAuth('google', '/moderate')}
          >
            {t('submit.signInGoogle')}
          </button>
          <button
            type="button"
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-white/15 bg-white/[0.04] px-5 text-sm font-medium text-[#f5f0e6] hover:border-[#d8b36a]/60"
            onClick={() => signInWithOAuth('github', '/moderate')}
          >
            {t('submit.signInGitHub')}
          </button>
        </div>
        <p className="mt-6 mb-0">
          <Link to="/explore" className="text-sm font-medium text-[#d8b36a] no-underline hover:underline">
            ← {t('submit.backGlobe')}
          </Link>
        </p>
      </>
    )
  }

  if (!isAdmin) {
    return renderStateCard(
      <>
        <h1 className="ag-serif mt-0 mb-2 text-2xl font-semibold text-[#f5f0e6]">{t('moderate.title')}</h1>
        <p className="text-sm text-[#bdb5a8]">{t('moderate.forbidden')}</p>
        <Link
          to="/explore"
          className="mt-4 inline-flex h-10 items-center rounded-full border border-white/15 bg-white/[0.04] px-5 text-sm font-medium text-[#f5f0e6] no-underline hover:border-[#d8b36a]/60"
        >
          {t('submit.backGlobe')}
        </Link>
      </>
    )
  }

  const onApprove = async () => {
    if (!selected || !supabase) return
    setActionError(null)
    setBusyId(selected.id)
    try {
      const { data, error } = await supabase.functions.invoke('approve-submission', {
        body: { artworkId: selected.id, reviewerNote: note.trim() }
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error + (data.detail ? `: ${data.detail}` : ''))
      setNote('')
      setSelectedId(null)
      await loadPending()
    } catch (e) {
      setActionError(e?.message || String(e))
    } finally {
      setBusyId(null)
    }
  }

  const onReject = async () => {
    if (!selected || !supabase) return
    setActionError(null)
    setBusyId(selected.id)
    try {
      const { error } = await supabase.rpc('reject_pending_artwork', {
        p_artwork_id: selected.id,
        p_note: note.trim() || null
      })
      if (error) throw error
      setNote('')
      setSelectedId(null)
      await loadPending()
    } catch (e) {
      setActionError(e?.message || String(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col text-[#f5f0e6]" style={SHELL_BG}>
      <SiteNav t={t} locale={locale} setLocale={setLocale} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-6 md:py-14">
        <div className="rounded-2xl border border-white/10 bg-[#0d111d]/90 p-6 shadow-2xl sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <h1 className="ag-serif m-0 text-2xl font-semibold text-[#f5f0e6]">{t('moderate.title')}</h1>
            <Link to="/explore" className="text-sm font-medium text-[#d8b36a] no-underline hover:underline">
              ← {t('submit.backGlobe')}
            </Link>
          </div>

          {listError && (
            <p role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-200">
              {listError}
            </p>
          )}

          {rows.length === 0 && !listError ? (
            <p className="text-sm text-[#bdb5a8]">{t('moderate.empty')}</p>
          ) : (
            <ul className="my-4 list-none space-y-2 p-0">
              {rows.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-left text-sm transition ${
                      selectedId === r.id
                        ? 'border-[#d8b36a] bg-[#d8b36a]/15 text-[#f5f0e6]'
                        : 'border-white/10 bg-white/[0.03] text-[#d6cfc3] hover:border-white/25'
                    }`}
                  >
                    <strong className="font-semibold text-[#f5f0e6]">{r.title}</strong> — {r.artist}
                    <span className="ml-2 text-xs text-[#8c857a]">
                      · {new Date(r.created_at).toLocaleString()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected && (
            <div className="mt-6 border-t border-white/10 pt-6">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt=""
                  className="mb-4 max-h-72 max-w-full rounded-xl border border-white/10 object-contain"
                />
              ) : (
                <p className="text-sm text-[#8c857a]">{t('moderate.noPreview')}</p>
              )}
              <p className="ag-serif my-1 text-xl font-semibold text-[#f5f0e6]">
                {selected.title} <span className="font-sans text-base font-normal text-[#d8b36a]">— {selected.artist}</span>
              </p>
              <p className="my-1 text-sm text-[#bdb5a8]">
                {selected.museum_name}, {selected.city}
                {selected.country ? `, ${selected.country}` : ''}
              </p>
              <p className="my-1 font-mono text-xs text-[#8c857a]">
                {t('moderate.coords', { lat: selected.lat, lng: selected.lng })} · {selected.time_period} ·{' '}
                {selected.year_text || '—'}
              </p>
              {selected.medium ? <p className="my-2 text-sm text-[#d6cfc3]">{selected.medium}</p> : null}
              {selected.description ? (
                <p className="my-2 text-sm leading-relaxed text-[#bdb5a8]">{selected.description}</p>
              ) : null}

              <label htmlFor="mod-note" className="mt-4 mb-1.5 block text-xs font-medium text-[#bdb5a8]">
                {t('moderate.reviewerNote')}
              </label>
              <textarea
                id="mod-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-[80px] w-full rounded-xl border border-white/12 bg-white/[0.04] p-3 text-sm text-[#f5f0e6] focus:border-[#d8b36a] focus:outline-none focus:ring-2 focus:ring-[#d8b36a]/30"
              />

              {actionError && (
                <p role="alert" className="mt-3 rounded-xl border border-red-400/30 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-200">
                  {actionError}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={onApprove}
                  className="inline-flex h-10 cursor-pointer items-center rounded-full bg-[#d8b36a] px-6 text-sm font-semibold text-[#0b0f1b] hover:bg-[#ecd092] disabled:opacity-50"
                >
                  {busyId === selected.id ? t('moderate.working') : t('moderate.approve')}
                </button>
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={onReject}
                  className="inline-flex h-10 cursor-pointer items-center rounded-full border border-red-400/40 bg-red-950/40 px-6 text-sm font-medium text-red-200 hover:bg-red-900/50 disabled:opacity-50"
                >
                  {t('moderate.reject')}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
      <SiteFooter t={t} />
    </div>
  )
}
