import React, { useEffect, useRef, useState } from 'react';
import { Music, Play, Square, Volume2 } from 'lucide-react';
import { buildYouTubeEmbedUrl, extractYouTubeVideoId, formatStartTime } from '../lib/youtube';

export interface WalkupSlot {
  batting_order?: number;
  player_id: number;
  display_name: string;
  jersey_number?: string;
  role?: string;
  walkup_song_url?: string;
  walkup_song_start?: number;
}

interface Props {
  slots: WalkupSlot[];
  title?: string;
}

export default function WalkupSoundboard({ slots, title = 'Walk-Up Song Soundboard' }: Props) {
  const [activePlayerId, setActivePlayerId] = useState<number | null>(null);
  const [playNonce, setPlayNonce] = useState(0);
  const [autoStopSec, setAutoStopSec] = useState<number>(20); // 0 = off, 15, 20, 30
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const playableSlots = slots.map((s) => ({
    ...s,
    videoId: extractYouTubeVideoId(s.walkup_song_url || ''),
    startSec: Math.max(0, Math.floor(Number(s.walkup_song_start) || 0)),
  }));

  const songsConfigured = playableSlots.filter((s) => Boolean(s.videoId)).length;
  const activeSlot = playableSlots.find((s) => s.player_id === activePlayerId && s.videoId) || null;

  const stopPlayback = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setActivePlayerId(null);
    setRemainingSec(null);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const triggerWalkup = (playerId: number) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setActivePlayerId(playerId);
    setPlayNonce((n) => n + 1);

    if (autoStopSec > 0) {
      setRemainingSec(autoStopSec);
      let left = autoStopSec;
      timerRef.current = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          stopPlayback();
        } else {
          setRemainingSec(left);
        }
      }, 1000);
    } else {
      setRemainingSec(null);
    }
  };

  if (slots.length === 0) return null;

  return (
    <div className="print:hidden bg-white rounded-xl shadow-sm border border-neutral-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="club-heading text-xl font-bold flex items-center gap-2" style={{ color: 'var(--club-primary)' }}>
            <Music size={19} /> {title}
          </h2>
          <p className="text-xs text-neutral-500">
            Tap any batter to trigger their YouTube walk-up song ({songsConfigured}/{slots.length} set). Players can set theirs in{' '}
            <a href="/profile" className="underline font-semibold" style={{ color: 'var(--club-primary)' }}>
              My Profile
            </a>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[11px] font-bold uppercase text-neutral-500 flex items-center gap-1.5">
            Auto-Stop:
            <select
              value={autoStopSec}
              onChange={(e) => setAutoStopSec(Number(e.target.value))}
              className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs font-semibold text-neutral-800"
            >
              <option value={15}>15s</option>
              <option value={20}>20s</option>
              <option value={30}>30s</option>
              <option value={0}>Off</option>
            </select>
          </label>
          {activeSlot && (
            <button
              type="button"
              onClick={stopPlayback}
              className="touch-target px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-red-700 shadow-sm"
            >
              <Square size={14} fill="currentColor" /> Stop
              {remainingSec !== null ? ` (${remainingSec}s)` : ''}
            </button>
          )}
        </div>
      </div>

      {activeSlot && activeSlot.videoId && (
        <div
          className="rounded-xl border-2 p-3 bg-neutral-950 text-white space-y-2.5"
          style={{ borderColor: 'var(--club-accent)' }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Volume2 size={16} style={{ color: 'var(--club-accent)' }} />
              <span>
                Now Playing: <span style={{ color: 'var(--club-accent)' }}>{activeSlot.display_name}</span>
                {activeSlot.startSec > 0 ? ` (from ${formatStartTime(activeSlot.startSec)})` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={stopPlayback}
              className="px-2.5 py-1 rounded bg-red-600 text-white font-bold hover:bg-red-700"
            >
              Stop
            </button>
          </div>
          <div className="aspect-video max-h-48 w-full overflow-hidden rounded-lg bg-black">
            <iframe
              key={`${activeSlot.player_id}-${playNonce}`}
              src={buildYouTubeEmbedUrl(activeSlot.videoId, activeSlot.startSec, true)}
              title={`Walk-up song for ${activeSlot.display_name}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {playableSlots.map((slot, idx) => {
          const hasSong = Boolean(slot.videoId);
          const isPlaying = activeSlot?.player_id === slot.player_id;
          const orderNum = slot.role === 'bench' ? 'SUB' : `${idx + 1}.`;

          return (
            <button
              key={`${slot.player_id}-${idx}`}
              type="button"
              disabled={!hasSong}
              onClick={() => (isPlaying ? stopPlayback() : triggerWalkup(slot.player_id))}
              className={`touch-target text-left rounded-xl border-2 p-3 transition flex flex-col justify-between gap-1.5 ${
                isPlaying
                  ? 'bg-emerald-800 text-white border-amber-400 shadow-md'
                  : hasSong
                    ? 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100 text-neutral-900'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-400 cursor-not-allowed'
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className={`text-[11px] font-mono font-bold ${isPlaying ? 'text-amber-300' : 'text-neutral-400'}`}>
                  {orderNum}
                </span>
                {hasSong && (
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      isPlaying ? 'bg-red-600 text-white' : 'bg-emerald-700 text-white'
                    }`}
                  >
                    {isPlaying ? <Square size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
                  </span>
                )}
              </div>
              <div className="font-bold text-sm leading-tight truncate">
                {slot.display_name}
                {slot.jersey_number ? ` #${slot.jersey_number}` : ''}
              </div>
              <div className={`text-[10px] font-semibold ${isPlaying ? 'text-emerald-100' : 'text-neutral-500'}`}>
                {isPlaying
                  ? remainingSec !== null
                    ? `Playing (${remainingSec}s left)`
                    : 'Playing...'
                  : hasSong
                    ? slot.startSec > 0
                      ? `Starts at ${formatStartTime(slot.startSec)}`
                      : 'Starts at 0:00'
                    : 'No walk-up song'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
