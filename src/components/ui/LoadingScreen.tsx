import { useEffect, useState } from 'react';

export const AIF_VIDEO_PATH = '/assets/aistudio/WhatsApp_Video_2026-12-23_at_2.41.38_PM_0df59bac.mp4';
export const AIF_LOGO_PATH = '/assets/aistudio/35a48d84-a91b-4f5f-87e9-2e582e202608_87bd4a26.jpg';

interface LoadingScreenProps {
  isReady: boolean;
  onFadeComplete: () => void;
}

/**
 * Full-screen AIF video loader tied strictly to real application readiness.
 * - Uses the exact uploaded video without modifying its animation.
 * - No fixed timer and no Skip Intro button.
 * - Smoothly fades out when essential resources are ready.
 * - Falls back cleanly to logo + spinner if video fails to load.
 */
export function LoadingScreen({ isReady, onFadeComplete }: LoadingScreenProps) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoPlayedOnce, setVideoPlayedOnce] = useState(false);
  const [fading, setFading] = useState(false);

  // Fade out strictly once essential app resources are ready.
  // If the video is actively playing normally, allow smooth fade-out as soon as resources finish.
  useEffect(() => {
    if (!isReady || fading) return;
    if (videoFailed || videoPlayedOnce || document.readyState === 'complete') {
      setFading(true);
    }
  }, [isReady, videoFailed, videoPlayedOnce, fading]);

  useEffect(() => {
    if (!fading) return;
    const handle = window.setTimeout(() => {
      onFadeComplete();
    }, 520);
    return () => window.clearTimeout(handle);
  }, [fading, onFadeComplete]);

  return (
    <div
      role="status"
      aria-label="Loading Agni Incubation Foundation"
      className={`fixed inset-0 z-[200] flex items-center justify-center bg-white transition-opacity duration-500 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {!videoFailed ? (
        <video
          src={AIF_VIDEO_PATH}
          autoPlay
          muted
          playsInline
          preload="auto"
          onEnded={() => setVideoPlayedOnce(true)}
          onError={() => setVideoFailed(true)}
          className="w-full h-full max-w-5xl max-h-screen object-contain"
        />
      ) : (
        <div className="flex flex-col items-center gap-6 px-6 text-center">
          <img
            src={AIF_LOGO_PATH}
            alt="Agni Incubation Foundation"
            referrerPolicy="no-referrer"
            className="w-64 h-auto object-contain"
          />
          <div className="w-8 h-8 rounded-full border-2 border-navy-900/15 border-t-royal-600 animate-spin" />
        </div>
      )}
    </div>
  );
}
