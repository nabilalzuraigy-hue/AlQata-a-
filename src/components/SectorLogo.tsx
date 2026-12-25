import { useId } from 'react';

interface SectorLogoProps {
  size?: number;
  className?: string;
}

/**
 * Exact circular emblem beside "القطاع للطاقة الشمسية" from the attached image:
 * white-glass circle, pure rising golden sun with soft rays (NO star),
 * tilted blue photovoltaic solar panel grid, and sweeping navy/blue swoosh.
 * Zero person images or icons.
 */
export function SectorLogo({ size = 48, className = '' }: SectorLogoProps) {
  const uid = useId().replace(/:/g, '');
  const glassBgId = `sl-bg-${uid}`;
  const sunGlowId = `sl-sun-glow-${uid}`;
  const sunCoreId = `sl-sun-core-${uid}`;
  const panelId = `sl-panel-${uid}`;
  const swooshMainId = `sl-swoosh-main-${uid}`;
  const swooshLightId = `sl-swoosh-light-${uid}`;
  const ringId = `sl-ring-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-[0_3px_8px_rgba(13,71,161,0.16)] ${className}`}
      aria-label="شعار القطاع للطاقة الشمسية"
    >
      <defs>
        <radialGradient id={glassBgId} cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#F4F8FF" />
          <stop offset="100%" stopColor="#E1EEFC" />
        </radialGradient>

        <radialGradient id={sunGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
          <stop offset="48%" stopColor="#FACC15" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={sunCoreId} cx="46%" cy="38%" r="58%">
          <stop offset="0%" stopColor="#FEFCE8" />
          <stop offset="42%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#EAB308" />
        </radialGradient>

        <linearGradient id={panelId} x1="18" y1="36" x2="72" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D63D8" />
          <stop offset="52%" stopColor="#0D47A1" />
          <stop offset="100%" stopColor="#071B44" />
        </linearGradient>

        <linearGradient id={swooshMainId} x1="10" y1="52" x2="86" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0A3A8A" />
          <stop offset="45%" stopColor="#0D47A1" />
          <stop offset="100%" stopColor="#051330" />
        </linearGradient>

        <linearGradient id={swooshLightId} x1="14" y1="58" x2="80" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0D47A1" />
        </linearGradient>

        <linearGradient id={ringId} x1="12" y1="10" x2="84" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#BFDBFE" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
      </defs>

      {/* Luminous frosted white circle badge */}
      <circle cx="48" cy="48" r="44" fill={`url(#${glassBgId})`} stroke={`url(#${ringId})`} strokeWidth="2.4" />

      {/* Soft golden ambient halo around the rising sun */}
      <circle cx="54" cy="34" r="24" fill={`url(#${sunGlowId})`} />

      {/* Crisp soft golden sun rays (NO star) */}
      <g stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" opacity="0.88">
        <line x1="54" y1="12" x2="54" y2="17" />
        <line x1="45" y1="14" x2="47" y2="18.5" />
        <line x1="63" y1="14" x2="61" y2="18.5" />
        <line x1="37" y1="20" x2="40.5" y2="23" />
        <line x1="71" y1="20" x2="67.5" y2="23" />
        <line x1="76" y1="29" x2="71.5" y2="30" />
        <line x1="77" y1="38" x2="72" y2="38" />
      </g>

      {/* Pure Rising Golden Sun (NO star inside) */}
      <circle cx="54" cy="34" r="13.5" fill={`url(#${sunCoreId})`} />

      {/* Tilted blue photovoltaic solar panel grid */}
      <path
        d="M19 42.5L56.5 34.5L74.5 60.5L36.5 69.5L19 42.5Z"
        fill={`url(#${panelId})`}
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Subtle diagonal glass reflection sheen on panel */}
      <path
        d="M22.5 44L41 40L32.5 66.5L30 67L22.5 44Z"
        fill="#FFFFFF"
        opacity="0.16"
      />

      {/* Horizontal white solar cell dividers */}
      <line x1="24.8" y1="51.5" x2="62.5" y2="43.1" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.95" />
      <line x1="30.6" y1="60.5" x2="68.5" y2="51.8" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.95" />

      {/* Vertical white solar cell dividers */}
      <line x1="28.4" y1="40.5" x2="46" y2="67.2" stroke="#FFFFFF" strokeWidth="1.35" opacity="0.95" />
      <line x1="37.8" y1="38.5" x2="55.5" y2="65" stroke="#FFFFFF" strokeWidth="1.35" opacity="0.95" />
      <line x1="47.2" y1="36.5" x2="65" y2="62.8" stroke="#FFFFFF" strokeWidth="1.35" opacity="0.95" />

      {/* Dynamic sweeping navy & sky-blue crescent swoosh */}
      <path
        d="M13 43.5C16.5 66.5 38 78.5 63.5 73.5C74.5 71.3 82.5 64 86.5 54C82.5 68 71 78.8 53 81.2C29.5 84.3 12 69 13 43.5Z"
        fill={`url(#${swooshMainId})`}
      />
      <path
        d="M13 48.5C19 67.5 38.5 76.5 61 72C68.5 70.5 75 67 80 61.5C73.5 70 63.5 75 50.5 76C30 77.5 16 66 13 48.5Z"
        fill={`url(#${swooshLightId})`}
        opacity="0.72"
      />
      <path
        d="M15 41.5C13.8 47 14 53 15.6 58.5"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Top inner soft white highlight arc */}
      <path
        d="M19 29C26 14 42 7.5 58 9.5"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}
