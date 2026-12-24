/**
 * Lightweight pure SVG/CSS 3D-style floating innovation motifs:
 * rocket (startup growth), AIF-inspired bulb (ideas), drone (tech), and gear (engineering).
 * Zero WebGL overhead; strictly GPU-composited transforms and low opacity so foreground stays crisp.
 */
export function FloatingInnovationBg({
  tone = 'light',
  density = 'normal',
}: {
  tone?: 'hero' | 'light';
  density?: 'subtle' | 'normal';
}) {
  const isHero = tone === 'hero';
  const strokeMain = isHero ? 'rgba(255,204,0,0.42)' : 'rgba(30,80,134,0.16)';
  const strokeSecondary = isHero ? 'rgba(255,255,255,0.22)' : 'rgba(43,108,176,0.14)';
  const fillSoft = isHero ? 'rgba(255,204,0,0.14)' : 'rgba(255,204,0,0.16)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle connecting orbital lines */}
      <svg
        className="hidden sm:block absolute inset-0 w-full h-full opacity-60"
        viewBox="0 0 1200 500"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M-60 420 Q 320 120 760 280 T 1260 110"
          stroke={strokeSecondary}
          strokeWidth="1.2"
          strokeDasharray="6 8"
        />
        {density === 'normal' && (
          <path
            d="M120 40 Q 520 340 940 90 T 1260 320"
            stroke={strokeMain}
            strokeWidth="1"
            strokeDasharray="4 10"
          />
        )}
      </svg>

      {/* Floating Rocket (top-right depth accent) */}
      <div
        className={`hidden md:block absolute ${
          isHero ? 'right-[7%] top-[14%] opacity-75' : 'right-[3%] top-[12%] opacity-60'
        } aif-float-diag`}
      >
        <svg width="78" height="78" viewBox="0 0 80 80" fill="none">
          <defs>
            <linearGradient id={`rkt-${tone}`} x1="15" y1="10" x2="65" y2="70" gradientUnits="userSpaceOnUse">
              <stop stopColor={isHero ? '#FFCC00' : '#2B6CB0'} />
              <stop offset="1" stopColor={isHero ? '#FFFFFF' : '#1E5086'} />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="34" fill={fillSoft} />
          <path
            d="M40 16 C50 24 52 38 48 52 L32 52 C28 38 30 24 40 16 Z"
            fill={`url(#rkt-${tone})`}
            opacity="0.9"
          />
          <circle cx="40" cy="34" r="5" fill={isHero ? '#164473' : '#FFCC00'} />
          <path d="M32 45 L24 55 L33 52 Z" fill={isHero ? '#FFCC00' : '#1E5086'} opacity="0.85" />
          <path d="M48 45 L56 55 L47 52 Z" fill={isHero ? '#FFCC00' : '#1E5086'} opacity="0.85" />
          <path d="M36 53 L40 65 L44 53 Z" fill="#FFCC00" opacity="0.95" />
        </svg>
      </div>

      {/* Floating AIF-inspired Lightbulb (right-center/lower accent) */}
      <div
        className={`absolute ${
          isHero ? 'right-[20%] bottom-[16%] opacity-70' : 'left-[2.5%] bottom-[14%] opacity-55'
        } aif-float-y`}
      >
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <circle cx="32" cy="28" r="24" fill={fillSoft} />
          <path
            d="M32 10 C22 10 15 17 15 26 C15 33 19 37 22 41 L22 46 L42 46 L42 41 C45 37 49 33 49 26 C49 17 42 10 32 10 Z"
            stroke={isHero ? '#FFCC00' : '#1E5086'}
            strokeWidth="2.4"
            fill={isHero ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.8)'}
          />
          <circle cx="32" cy="27" r="7" fill="#FFCC00" opacity="0.85" />
          <rect x="24" y="49" width="16" height="3.5" rx="1.75" fill={isHero ? '#FFFFFF' : '#1E5086'} opacity="0.8" />
          <rect x="27" y="54.5" width="10" height="3" rx="1.5" fill={isHero ? '#FFCC00' : '#1E5086'} opacity="0.7" />
        </svg>
      </div>

      {/* Rotating Precision Gear */}
      {density === 'normal' && (
        <div
          className={`hidden lg:block absolute ${
            isHero ? 'right-[29%] top-[12%] opacity-45' : 'right-[6%] bottom-[12%] opacity-35'
          }`}
        >
          <svg
            width="68"
            height="68"
            viewBox="0 0 64 64"
            fill="none"
            className="aif-spin-slow"
          >
            <circle cx="32" cy="32" r="14" stroke={isHero ? '#FFCC00' : '#1E5086'} strokeWidth="4" />
            <circle cx="32" cy="32" r="6" fill={isHero ? '#FFFFFF' : '#FFCC00'} opacity="0.85" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <rect
                key={deg}
                x="29"
                y="7"
                width="6"
                height="9"
                rx="2"
                fill={isHero ? '#FFCC00' : '#1E5086'}
                transform={`rotate(${deg} 32 32)`}
              />
            ))}
          </svg>
        </div>
      )}

      {/* Subtle Drone silhouette */}
      {density === 'normal' && (
        <div
          className={`hidden xl:block absolute ${
            isHero ? 'right-[5%] bottom-[26%] opacity-55' : 'left-[4%] top-[12%] opacity-40'
          } aif-float-diag`}
        >
          <svg width="72" height="44" viewBox="0 0 72 44" fill="none">
            <rect x="27" y="18" width="18" height="9" rx="4.5" fill={isHero ? '#FFFFFF' : '#1E5086'} />
            <circle cx="36" cy="22.5" r="2.6" fill="#FFCC00" />
            <path d="M12 18 H28 M44 18 H60" stroke={isHero ? '#FFCC00' : '#1E5086'} strokeWidth="2.4" strokeLinecap="round" />
            <rect x="6" y="11" width="14" height="3" rx="1.5" fill={isHero ? '#FFCC00' : '#2B6CB0'} opacity="0.8" />
            <rect x="52" y="11" width="14" height="3" rx="1.5" fill={isHero ? '#FFCC00' : '#2B6CB0'} opacity="0.8" />
            <path d="M27 27 L23 36 M45 27 L49 36" stroke={isHero ? '#FFFFFF' : '#1E5086'} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {/* Soft ambient particles */}
      <span
        className={`hidden sm:block absolute w-2.5 h-2.5 rounded-full top-[22%] right-[16%] ${
          isHero ? 'bg-gold-400/50' : 'bg-royal-500/20'
        }`}
      />
      <span
        className={`hidden sm:block absolute w-2 h-2 rounded-full bottom-[28%] right-[34%] ${
          isHero ? 'bg-white/40' : 'bg-gold-400/45'
        }`}
      />
      <span
        className={`hidden sm:block absolute w-1.5 h-1.5 rounded-full top-[36%] left-[12%] ${
          isHero ? 'bg-gold-400/40' : 'bg-royal-500/20'
        }`}
      />
    </div>
  );
}
