import { useEffect, useRef, useState } from 'react';

export const AIF_VIDEO_PATH = '/assets/aistudio/WhatsApp_Video_2026-12-23_at_2.41.38_PM__1__0df59bac.mp4';
export const AIF_LOGO_PATH = '/assets/aistudio/be9bb1d9-e65a-4f4c-864d-b34320ef7799_87bd4a26.jpg';

interface LoadingScreenProps {
  isReady: boolean;
  onStartReveal: () => void;
  onFadeComplete: () => void;
}

const REVEAL_DURATION_MS = 700;

/**
 * Full-screen white intro loader that plays the final AGNI logo animation video once
 * on initial website load, waits for the animation sequence to finish (or falls back
 * cleanly to the static logo if video playback fails or reduced motion is preferred),
 * and smoothly crossfades into the homepage header.
 */
export function LoadingScreen({ isReady, onStartReveal, onFadeComplete }: LoadingScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const revealTriggeredRef = useRef(false);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [videoReadyToShow, setVideoReadyToShow] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [fading, setFading] = useState(false);

  // Sync reduced-motion media preference dynamically.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    setPrefersReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Lock background page scroll while the intro screen is active.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // Ensure muted autoplay starts cleanly; fall back to static logo if blocked.
  useEffect(() => {
    if (prefersReducedMotion || videoFailed) return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setVideoFailed(true);
      });
    }
  }, [prefersReducedMotion, videoFailed]);

  // Safety guard solely for unreachable/broken streams that never decode a first frame.
  useEffect(() => {
    if (prefersReducedMotion || videoFailed || videoReadyToShow || videoEnded) return;
    const timer = window.setTimeout(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        setVideoFailed(true);
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion, videoFailed, videoReadyToShow, videoEnded]);

  // Begin crossfade ONLY when essential app resources are ready AND either:
  // - the intro video has played to completion, OR
  // - reduced motion is enabled, OR
  // - the video failed/was blocked and fell back to the static logo.
  useEffect(() => {
    if (!isReady || revealTriggeredRef.current) return;
    if (videoEnded || videoFailed || prefersReducedMotion) {
      revealTriggeredRef.current = true;
      setFading(true);
      onStartReveal();
    }
  }, [isReady, videoEnded, videoFailed, prefersReducedMotion, onStartReveal]);

  // Unmount loading screen smoothly after CSS fade-out finishes.
  useEffect(() => {
    if (!fading) return;
    const timer = window.setTimeout(() => {
      onFadeComplete();
    }, REVEAL_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [fading, onFadeComplete]);

  const showStaticFallback = videoFailed || prefersReducedMotion;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Agni Incubation Foundation"
      className={`fixed inset-0 z-[200] flex items-center justify-center bg-white transition-opacity duration-700 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {!showStaticFallback ? (
        <video
          ref={videoRef}
          src={AIF_VIDEO_PATH}
          autoPlay
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          controlsList="nodownload noplaybackrate noremoteplayback"
          onLoadedData={() => setVideoReadyToShow(true)}
          onCanPlay={() => setVideoReadyToShow(true)}
          onEnded={() => setVideoEnded(true)}
          onError={() => setVideoFailed(true)}
          className={`w-full h-full max-w-full max-h-full object-contain bg-white select-none transition-opacity duration-200 ${
            videoReadyToShow ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : (
        <div className="flex items-center justify-center px-6">
          <img
            src={AIF_LOGO_PATH}
            alt="Agni Incubation Foundation"
            referrerPolicy="no-referrer"
            className="w-64 sm:w-80 h-auto object-contain mix-blend-multiply"
          />
        </div>
      )}
    </div>
  );
}
