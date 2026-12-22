import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'art-globe-onboarding-done'

function readDismissedInitial() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function OnboardingCoach({
  t,
  isMobileLayout = false,
  inspectorOpen = false,
  hasInteracted = false,
  forceOpen = false,
  onDismiss
}) {
  const [dismissed, setDismissed] = useState(readDismissedInitial)
  const visible = forceOpen || !dismissed

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* ignore */
    }
    setDismissed(true)
    onDismiss?.()
  }, [onDismiss])

  useEffect(() => {
    if (!visible || forceOpen || !hasInteracted) return undefined
    const timer = window.setTimeout(() => {
      dismiss()
    }, 900)
    return () => window.clearTimeout(timer)
  }, [visible, forceOpen, hasInteracted, dismiss])

  if (!visible || inspectorOpen) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="ag-glass"
      style={{
        position: 'fixed',
        left: '50%',
        top: isMobileLayout ? 'auto' : 76,
        bottom: isMobileLayout ? 'max(22px, env(safe-area-inset-bottom, 0px))' : 'auto',
        transform: 'translateX(-50%)',
        zIndex: 10025,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 12px 8px 14px',
        borderRadius: 999,
        maxWidth: 'calc(100vw - 88px)',
        color: 'var(--ag-ink-primary)',
        pointerEvents: 'auto',
        animation: 'agFadeUp 0.28s var(--ag-ease-spring)'
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: 'var(--ag-accent-gold)',
          flexShrink: 0
        }}
      />
      <span style={{ fontSize: 12, color: 'var(--ag-ink-primary)', lineHeight: 1.35 }}>
        {isMobileLayout ? t('onboarding.gestureHintMobile') : t('onboarding.gestureHint')}
      </span>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('onboarding.done')}
        style={{
          border: 'none',
          background: 'rgba(255, 255, 255, 0.08)',
          color: 'var(--ag-ink-secondary)',
          borderRadius: 999,
          width: 24,
          height: 24,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 13,
          cursor: 'pointer',
          flexShrink: 0
        }}
      >
        ×
      </button>
    </div>
  )
}
