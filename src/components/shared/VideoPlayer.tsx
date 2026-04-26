"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import { cn, formatDuration } from "@/lib/utils";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  SkipBack,
  SkipForward,
  Settings,
  Loader2,
} from "lucide-react";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  title?: string;
  onProgress?: (watchPct: number) => void;
  onComplete?: () => void;
  className?: string;
}

export function VideoPlayer({
  src,
  poster,
  title,
  onProgress,
  onComplete,
  className,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [completed, setCompleted] = useState(false);
  const hideControlsTimer = useRef<NodeJS.Timeout | null>(null);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  // ── Controls visibility auto-hide ──
  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    hideControlsTimer.current = setTimeout(() => {
      if (playing) setControlsVisible(false);
    }, 2800);
  }, [playing]);

  useEffect(() => {
    return () => { if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current); };
  }, []);

  // ── Playback ──
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); }
    else          { v.pause(); setPlaying(false); }
    showControls();
  }, [showControls]);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !muted;
    setMuted(!muted);
  }, [muted]);

  const seek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    const bar = progressRef.current;
    if (!v || !bar) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    v.currentTime = ratio * v.duration;
  }, []);

  const skip = useCallback((secs: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + secs));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen();
      setFullscreen(true);
    } else {
      await document.exitFullscreen();
      setFullscreen(false);
    }
  }, []);

  // ── Video events ──
  function handleTimeUpdate() {
    const v = videoRef.current;
    if (!v) return;
    setCurrentTime(v.currentTime);
    const pct = (v.currentTime / v.duration) * 100;
    onProgress?.(Math.round(pct));
    if (pct >= 95 && !completed) {
      setCompleted(true);
      onComplete?.();
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative bg-black rounded-2xl overflow-hidden group select-none",
        "shadow-[0_20px_60px_rgba(0,0,0,0.6)]",
        className
      )}
      onMouseMove={showControls}
      onMouseLeave={() => playing && setControlsVisible(false)}
    >
      {/* Video element */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        className="w-full aspect-video bg-black"
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          setLoading(false);
        }}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onClick={togglePlay}
      />

      {/* Loading spinner */}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
          <Loader2 className="w-10 h-10 text-white animate-spin" />
        </div>
      )}

      {/* Big play button overlay */}
      {!playing && !loading && (
        <div className="absolute inset-0 flex items-center justify-center" onClick={togglePlay}>
          <div className="w-16 h-16 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center
            border border-white/20 hover:bg-white/25 transition-all cursor-pointer shadow-lg">
            <Play className="w-7 h-7 text-white fill-white ml-1" />
          </div>
        </div>
      )}

      {/* Controls bar */}
      <div
        className={cn(
          "absolute bottom-0 left-0 right-0 transition-all duration-300",
          controlsVisible || !playing ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        )}
        style={{
          background: "linear-gradient(transparent, rgba(0,0,0,0.85) 100%)",
          padding: "32px 16px 16px",
        }}
      >
        {/* Title */}
        {title && (
          <p className="text-white text-xs font-medium mb-3 truncate opacity-80">{title}</p>
        )}

        {/* Progress bar */}
        <div
          ref={progressRef}
          className="h-1.5 bg-white/20 rounded-full cursor-pointer mb-3 group/bar hover:h-2.5 transition-all"
          onClick={seek}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#6c63ff] to-[#00d4ff] relative"
            style={{ width: `${progress}%` }}
          >
            <div className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white
              shadow-lg opacity-0 group-hover/bar:opacity-100 transition-opacity" />
          </div>
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-3">
          {/* Skip back */}
          <button onClick={() => skip(-10)} className="text-white/70 hover:text-white transition-colors p-1">
            <SkipBack className="w-4 h-4" />
          </button>

          {/* Play/pause */}
          <button onClick={togglePlay} className="text-white p-1 hover:scale-110 transition-transform">
            {playing
              ? <Pause className="w-5 h-5 fill-white" />
              : <Play className="w-5 h-5 fill-white ml-0.5" />
            }
          </button>

          {/* Skip forward */}
          <button onClick={() => skip(10)} className="text-white/70 hover:text-white transition-colors p-1">
            <SkipForward className="w-4 h-4" />
          </button>

          {/* Time display */}
          <span className="text-white/70 text-xs font-mono ml-1">
            {formatDuration(Math.floor(currentTime))} / {formatDuration(Math.floor(duration))}
          </span>

          <div className="flex-1" />

          {/* Volume */}
          <div className="flex items-center gap-2 group/vol">
            <button onClick={toggleMute} className="text-white/70 hover:text-white transition-colors p-1">
              {muted || volume === 0
                ? <VolumeX className="w-4 h-4" />
                : <Volume2 className="w-4 h-4" />
              }
            </button>
            <input
              type="range"
              min={0} max={1} step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setVolume(v);
                if (videoRef.current) videoRef.current.volume = v;
                if (v > 0) setMuted(false);
              }}
              className="w-0 group-hover/vol:w-16 overflow-hidden transition-all duration-200 accent-[#6c63ff]"
            />
          </div>

          {/* Fullscreen */}
          <button onClick={toggleFullscreen} className="text-white/70 hover:text-white transition-colors p-1">
            {fullscreen
              ? <Minimize className="w-4 h-4" />
              : <Maximize className="w-4 h-4" />
            }
          </button>
        </div>
      </div>
    </div>
  );
}
