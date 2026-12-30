// ==================== 即時提示音、桌面通知與分頁標題閃爍工具 ====================

const SOUND_PREF_KEY = 'tx_consult_sound_enabled';
let sharedAudioCtx: AudioContext | null = null;
let titleFlashTimer: ReturnType<typeof setInterval> | null = null;
let originalDocTitle: string | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

export function getSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function unlockNotifyAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Plays a gentle synthesized chime using Web Audio API (no external audio files needed).
 * - 'message': warm two-tone ding-dong (C6 -> E6)
 * - 'booking': brighter three-tone chime (G5 -> B5 -> D6)
 */
export function playNotifyChime(kind: 'message' | 'booking' = 'message', force = false): void {
  if (!force && !getSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = kind === 'booking' ? [783.99, 987.77, 1174.66] : [1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.38);
    });
  } catch {
    // ignore autoplay restriction errors
  }
}

export function getBrowserNotifPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotifPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string, tag = 'tx-consult'): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, {
      body,
      tag,
      silent: false,
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      n.close();
    };
  } catch {
    // ignore notification errors on unsupported mobile contexts
  }
}

export function flashPageTitle(alertPrefix: string): void {
  if (typeof document === 'undefined') return;
  if (originalDocTitle === null) {
    originalDocTitle = document.title || '天心仙姑八字';
  }
  if (titleFlashTimer) clearInterval(titleFlashTimer);
  let toggle = true;
  document.title = `${alertPrefix} ${originalDocTitle}`;
  titleFlashTimer = setInterval(() => {
    toggle = !toggle;
    document.title = toggle ? `${alertPrefix} ${originalDocTitle}` : originalDocTitle || '天心仙姑八字';
  }, 1200);
}

export function clearPageTitleFlash(): void {
  if (titleFlashTimer) {
    clearInterval(titleFlashTimer);
    titleFlashTimer = null;
  }
  if (typeof document !== 'undefined' && originalDocTitle !== null) {
    document.title = originalDocTitle;
    originalDocTitle = null;
  }
}
