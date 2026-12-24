const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts a validated 11-character YouTube video ID from standard YouTube URLs:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://music.youtube.com/watch?v=VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
  let candidate = '';

  if (host === 'youtu.be') {
    candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v') || '';
    } else {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        candidate = parts[1];
      }
    }
  }

  return YT_ID_RE.test(candidate) ? candidate : null;
}

/**
 * Parses a timestamp string or number into whole seconds (0..36000).
 * Accepts:
 * - plain seconds: "85", 85
 * - mm:ss or hh:mm:ss: "1:25", "01:02:03"
 * - YouTube style: "1m25s", "45s"
 */
export function parseStartTimeSeconds(input: string | number | null | undefined): number {
  if (input === null || input === undefined) return 0;
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) return 0;
    return Math.min(36000, Math.floor(input));
  }

  const s = String(input).trim().toLowerCase();
  if (!s) return 0;

  if (/^\d+$/.test(s)) {
    return Math.min(36000, Math.max(0, parseInt(s, 10)));
  }

  // mm:ss or hh:mm:ss
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) {
    const parts = s.split(':').map((p) => parseInt(p, 10));
    if (parts.length === 2) {
      return Math.min(36000, parts[0] * 60 + parts[1]);
    }
    if (parts.length === 3) {
      return Math.min(36000, parts[0] * 3600 + parts[1] * 60 + parts[2]);
    }
  }

  // YouTube h/m/s format e.g. 1m25s or 90s
  const hmsMatch = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
    const h = parseInt(hmsMatch[1] || '0', 10);
    const m = parseInt(hmsMatch[2] || '0', 10);
    const sec = parseInt(hmsMatch[3] || '0', 10);
    return Math.min(36000, h * 3600 + m * 60 + sec);
  }

  return 0;
}

/**
 * Extracts ?t= or ?start= seconds from a YouTube URL if present.
 */
export function extractYouTubeStartSeconds(rawUrl: string): number {
  try {
    const parsed = new URL((rawUrl || '').trim());
    const t = parsed.searchParams.get('t') || parsed.searchParams.get('start');
    return t ? parseStartTimeSeconds(t) : 0;
  } catch {
    return 0;
  }
}

export function formatStartTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function buildYouTubeEmbedUrl(videoId: string, startSeconds = 0, autoplay = true): string {
  const params = new URLSearchParams({
    start: String(Math.max(0, Math.floor(startSeconds || 0))),
    autoplay: autoplay ? '1' : '0',
    rel: '0',
    playsinline: '1',
  });
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}
