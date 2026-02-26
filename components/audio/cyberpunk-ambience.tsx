"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const TRACK_SRC = "/audio/spacewave-ambient-synth-music.mp3";

type CyberpunkAmbienceProps = {
  className?: string;
};

export function CyberpunkAmbience({ className }: CyberpunkAmbienceProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeFrameRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const [on, setOn] = useState(false);

  const fadeVolume = useCallback((target: number, durationMs: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeFrameRef.current !== null) {
      cancelAnimationFrame(fadeFrameRef.current);
      fadeFrameRef.current = null;
    }

    const clampedTarget = Math.min(1, Math.max(0, target));

    const startVolume = audio.volume;
    const delta = clampedTarget - startVolume;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      const nextVolume = startVolume + delta * progress;
      audio.volume = Math.min(1, Math.max(0, nextVolume));

      if (progress < 1) {
        fadeFrameRef.current = requestAnimationFrame(tick);
      } else {
        fadeFrameRef.current = null;
      }
    };

    fadeFrameRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    const audio = new Audio(TRACK_SRC);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;
    audioRef.current = audio;

    const startAudio = async () => {
      try {
        await audio.play();
        fadeVolume(0.38, 700);
        setOn(true);
      } catch {
        // Autoplay can be blocked until the first user interaction.
      }
    };

    const handleFirstInteraction = () => {
      if (!audio.paused) return;
      void startAudio();
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("touchstart", handleFirstInteraction);
    };

    void startAudio();
    window.addEventListener("pointerdown", handleFirstInteraction, { passive: true });
    window.addEventListener("keydown", handleFirstInteraction);
    window.addEventListener("touchstart", handleFirstInteraction, { passive: true });

    return () => {
      if (fadeFrameRef.current !== null) {
        cancelAnimationFrame(fadeFrameRef.current);
        fadeFrameRef.current = null;
      }
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("touchstart", handleFirstInteraction);
      audio.pause();
      audioRef.current = null;
    };
  }, [fadeVolume]);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (on) {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
      }
      fadeVolume(0, 300);
      pauseTimerRef.current = window.setTimeout(() => {
        audio.pause();
        pauseTimerRef.current = null;
      }, 320);
      setOn(false);
      return;
    }

    try {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      await audio.play();
      fadeVolume(0.38, 700);
      setOn(true);
    } catch {
      // Browser blocked autoplay without user gesture.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "border border-electric/60 bg-black/70 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-electric backdrop-blur",
        className
      )}
    >
      Ambience: {on ? "On" : "Off"}
    </button>
  );
}

