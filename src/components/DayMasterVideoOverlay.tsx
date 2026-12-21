import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { DayMasterVideoInfo } from '../lib/dayMasterVideos';

interface DayMasterVideoOverlayProps {
  videoInfo: DayMasterVideoInfo;
  ownerName: string;
  isSample?: boolean;
  onFinish: () => void;
}

export const DayMasterVideoOverlay: React.FC<DayMasterVideoOverlayProps> = ({
  videoInfo,
  ownerName,
  isSample = false,
  onFinish,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const finishedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  const triggerFinish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFadingOut(true);
    setTimeout(() => {
      onFinish();
    }, 280);
  };

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    // Attempt unmuted playback first (usually allowed since user just tapped "點擊掀開終身命盤")
    vid.muted = false;
    vid.currentTime = 0;

    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback: mobile browser blocked unmuted autoplay -> play muted and show sound toggle
        vid.muted = true;
        setMuted(true);
        const mutedPromise = vid.play();
        if (mutedPromise && typeof mutedPromise.catch === 'function') {
          mutedPromise.catch(() => {
            setNeedsTapToPlay(true);
          });
        }
      });
    }
  }, [videoInfo.src]);

  const handleToggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !muted;
    vid.muted = nextMuted;
    setMuted(nextMuted);
    if (vid.paused) {
      void vid.play().catch(() => {});
    }
  };

  const handleManualPlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = false;
    setMuted(false);
    setNeedsTapToPlay(false);
    void vid.play().catch(() => {
      triggerFinish();
    });
  };

  return (
    <div
      className={`min-h-screen w-full max-w-[430px] mx-auto bg-black relative flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Full-bleed 9:16 Day Master Element Video */}
      <video
        ref={videoRef}
        src={videoInfo.src}
        playsInline
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) {
            setProgress(Math.min(100, (el.currentTime / el.duration) * 100));
          }
        }}
        onEnded={triggerFinish}
        onError={triggerFinish}
        className="w-full h-screen object-cover"
      />

      {/* Subtle top & bottom readability gradients */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

      {/* Top Controls: Mute toggle (left) + Skip button (right) */}
      <div className="absolute top-5 left-4 right-4 z-20 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? '開啟聲音' : '靜音'}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-xs font-bold text-white hover:bg-black/75 transition"
        >
          {muted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-amber-300" /> 點此開聲
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#F3D57C]" /> 聲音開啟
            </>
          )}
        </button>

        <button
          type="button"
          onClick={triggerFinish}
          className="px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-[#D4AF37]/45 text-xs font-bold text-[#F3D57C] hover:bg-black/80 transition"
        >
          跳過 ▸
        </button>
      </div>

      {/* Tap-to-play fallback (only if browser blocked even muted autoplay) */}
      {needsTapToPlay && (
        <button
          type="button"
          onClick={handleManualPlay}
          className="absolute z-30 px-6 py-3 rounded-full bg-gradient-to-r from-[#C81E3A] to-[#9E142C] border border-[#D4AF37]/60 text-white text-sm font-black shadow-2xl"
        >
          ▶ 點擊播放 {videoInfo.label} 啟封影片
        </button>
      )}

      {/* Bottom Caption & Progress Bar */}
      <div className="absolute bottom-6 left-5 right-5 z-20 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-widest text-[#F3D57C]">
              ✦ {videoInfo.label}・命盤啟封中
            </p>
            <p className="font-serif-tc text-sm font-bold text-white truncate">
              {ownerName}
              {isSample ? '（範例命盤）' : ' 的終身命盤'}
            </p>
          </div>
          <span
            className="w-8 h-8 rounded-full border border-white/25 bg-black/55 flex items-center justify-center font-serif-tc text-sm font-black shrink-0"
            style={{ color: videoInfo.accentColor }}
          >
            {videoInfo.stem}
          </span>
        </div>

        <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#C81E3A] to-[#F3D57C] transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
