import React from 'react';

export type OverclockLogoVariant = 'full' | 'symbol' | 'mono' | 'compact';
export type OverclockLogoTone = 'brand' | 'theme' | 'mono';

export interface OverclockLogoProps {
  /**
   * - `full`: Aerodynamic OC symbol + custom OVERCLOCK wordmark
   * - `symbol`: Standalone geometric OC emblem (Sidebar, badges, headers)
   * - `mono`: Single-color `currentColor` symbol (optional wordmark via `showWordmark`)
   * - `compact`: Bold small-size optimized silhouette (16px–24px)
   */
  variant?: OverclockLogoVariant;
  /**
   * - `brand`: Official OVERCLOCK palette (Racing Red #E5252A, Telemetry Cyan #00D5E8, theme-adaptive Titanium frame)
   * - `theme`: Follows active constructor theme (`--accent`, `--accent2`, `--text`)
   * - `mono`: Pure `currentColor` monochrome
   */
  tone?: OverclockLogoTone;
  /** Height in pixels of the symbol mark. Defaults to 28. */
  size?: number;
  /** Optional subtitle micro-tag on `full` variant (e.g. "TELEMETRY OS"). */
  showTagline?: boolean;
  className?: string;
}

/**
 * Definitive OVERCLOCK Brand Logo & Aerodynamic Telemetry Emblem.
 *
 * Pure, minimal geometric SVG (4 primitives, zero filters/masks) designed for:
 * - Instant recognition at 16px–512px
 * - Full-color, theme-harmonized, and monochrome contexts
 * - Light and dark backgrounds without overwriting constructor theme palettes
 */
export const OverclockLogo = React.memo(function OverclockLogo({
  variant = 'symbol',
  tone = 'brand',
  size = 28,
  showTagline = false,
  className = '',
}: OverclockLogoProps) {
  const effectiveTone: OverclockLogoTone = variant === 'mono' ? 'mono' : tone;
  const isCompact = variant === 'compact' || size <= 20;

  const frameColor =
    effectiveTone === 'mono' ? 'currentColor' : 'var(--text, #E9EDF2)';
  const redlineColor =
    effectiveTone === 'mono'
      ? 'currentColor'
      : effectiveTone === 'theme'
        ? 'var(--accent, #E5252A)'
        : '#E5252A';
  const telemetryColor =
    effectiveTone === 'mono'
      ? 'currentColor'
      : effectiveTone === 'theme'
        ? 'var(--accent2, #00D5E8)'
        : '#00D5E8';

  const symbolSvg = isCompact ? (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 block"
    >
      {/* Bold chamfered aerodynamic O-chassis optimized for 16px-24px legibility */}
      <path
        d="M21 10H52L46 20H25.5L18.5 32L24 44H46L52 54H20L8 32L21 10Z"
        fill={frameColor}
      />
      {/* Racing Red overclock apex chevron */}
      <path
        d="M34 25H56L49 36H34L38 30.5L34 25Z"
        fill={redlineColor}
      />
      {/* Telemetry datum bar */}
      <path
        d="M45 40H55L52.5 45H42.5L45 40Z"
        fill={telemetryColor}
        opacity={effectiveTone === 'mono' ? 0.65 : 1}
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 block"
    >
      {/* Outer aerodynamic chamfered O-circuit with intake/exhaust telemetry split */}
      <path
        d="M21.5 9H53L47.8 18H25.8L17.5 32L24.5 46H47.8L53 55H20.5L7.5 32L21.5 9Z"
        fill={frameColor}
      />
      {/* Inner precision C-telemetry rail */}
      <path
        d="M28.2 22H42.5L39.6 27H30.8L27.4 32L30.8 37H39.6L42.5 42H28.2L22 32L28.2 22Z"
        fill={frameColor}
        opacity={effectiveTone === 'mono' ? 0.55 : 0.34}
      />
      {/* High-contrast Racing Red forward-swept redline needle / apex cut */}
      <path
        d="M33.5 27.5H57L51.5 36.5H33.5L37.2 32L33.5 27.5Z"
        fill={redlineColor}
      />
      {/* Telemetry Cyan upper-apex datum tick */}
      <path
        d="M46.5 19.5H55.5L52.8 24H43.8L46.5 19.5Z"
        fill={telemetryColor}
        opacity={effectiveTone === 'mono' ? 0.72 : 1}
      />
    </svg>
  );

  if (variant !== 'full') {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        data-testid={`overclock-logo-${variant}`}
      >
        {symbolSvg}
      </span>
    );
  }

  const wordmarkFontSize = Math.max(14, Math.round(size * 0.78));

  return (
    <span
      className={`inline-flex items-center gap-2.5 leading-none select-none ${className}`}
      data-testid="overclock-logo-full"
    >
      {symbolSvg}
      <span className="flex flex-col justify-center">
        <span
          className="font-hud font-extrabold uppercase tracking-[0.14em] leading-none inline-flex items-baseline"
          style={{ fontSize: wordmarkFontSize }}
        >
          <span style={{ color: frameColor }}>OVER</span>
          <span style={{ color: redlineColor }}>CLOCK</span>
        </span>
        {showTagline && (
          <span
            className="font-mono-oc text-[8px] font-semibold uppercase tracking-[0.26em] mt-1 leading-none"
            style={{
              color:
                effectiveTone === 'mono' ? 'currentColor' : 'var(--text3, #A9B3C0)',
              opacity: effectiveTone === 'mono' ? 0.7 : 1,
            }}
          >
            TELEMETRY COCKPIT
          </span>
        )}
      </span>
    </span>
  );
});
