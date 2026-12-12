import React from 'react';

interface ScenicBackdropProps {
  variant?: 'meadow' | 'peach' | 'onboarding';
  darkMode?: boolean;
}

export const ScenicBackdrop: React.FC<ScenicBackdropProps> = ({
  variant = 'meadow',
  darkMode = false,
}) => {
  const isPeach = variant === 'peach';
  const isOnboarding = variant === 'onboarding';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Top gradient sky */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          darkMode
            ? isPeach
              ? 'bg-gradient-to-b from-[#231F2C] via-[#13202A] to-[#0B151D]'
              : 'bg-gradient-to-b from-[#0C1D27] via-[#112733] to-[#0B151D]'
            : isPeach
              ? 'bg-gradient-to-b from-[#F5D4B3] via-[#F9E7D3] to-[#F7F6F2]'
              : isOnboarding
                ? 'bg-gradient-to-b from-[#D4EEDF] via-[#EBF7F0] to-[#F7F6F2]'
                : 'bg-gradient-to-b from-[#D7EFE1] via-[#EAF6EE] to-[#F7F6F2]'
        }`}
      />

      {/* Twinkling stars in dark mode */}
      {darkMode && (
        <svg
          className="absolute inset-x-0 top-0 h-64 w-full opacity-55"
          viewBox="0 0 400 260"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <circle cx="46" cy="44" r="1.3" fill="#E2E8F0" />
          <circle cx="118" cy="28" r="1" fill="#CBD5E1" />
          <circle cx="174" cy="64" r="1.4" fill="#FDE68A" opacity="0.8" />
          <circle cx="240" cy="34" r="1" fill="#E2E8F0" />
          <circle cx="310" cy="58" r="1.5" fill="#E2E8F0" />
          <circle cx="356" cy="36" r="1" fill="#CBD5E1" />
          <circle cx="78" cy="96" r="1" fill="#E2E8F0" />
          <circle cx="282" cy="108" r="1.2" fill="#FDE68A" opacity="0.7" />
        </svg>
      )}

      {/* Landscape SVG: rolling hills, winding path, sun/moon & little trees */}
      <svg
        className={`absolute inset-x-0 w-full ${
          isOnboarding ? 'top-14 h-72' : 'bottom-0 top-24 h-[calc(100%-6rem)]'
        }`}
        viewBox="0 0 400 500"
        fill="none"
        preserveAspectRatio="none"
      >
        {/* Warm sun / moon orb */}
        <circle
          cx="316"
          cy={isOnboarding ? '145' : '118'}
          r={isOnboarding ? '32' : '28'}
          fill={darkMode ? '#FBBF24' : '#F8D468'}
          opacity={darkMode ? '0.24' : '0.88'}
        />

        {/* Back sage/forest hill */}
        <path
          d="M0 155 C95 110, 210 140, 400 112 L400 500 L0 500 Z"
          fill={
            darkMode
              ? isPeach
                ? '#1C2935'
                : '#15303A'
              : isPeach
                ? '#BDD9BF'
                : '#B3DFC0'
          }
          opacity={isOnboarding ? '0.9' : '0.85'}
        />

        {/* Mid meadow hill */}
        <path
          d="M0 205 C115 170, 260 220, 400 175 L400 500 L0 500 Z"
          fill={
            darkMode
              ? '#112933'
              : isPeach
                ? '#95C49F'
                : '#87CA9B'
          }
          opacity={isOnboarding ? '0.75' : '0.9'}
        />

        {/* Foreground hill */}
        {!isOnboarding && (
          <path
            d="M0 320 C120 275, 290 315, 400 280 L400 500 L0 500 Z"
            fill={darkMode ? '#0E222A' : '#73BC89'}
            opacity="0.92"
          />
        )}

        {/* Winding cream path */}
        {!isOnboarding && (
          <path
            d="M215 190 C190 250, 245 310, 198 400 C175 445, 190 480, 195 500 L242 500 C235 470, 222 440, 240 398 C275 315, 222 250, 232 190 Z"
            fill={darkMode ? '#1B3842' : '#EFEAD9'}
            opacity={darkMode ? '0.65' : '0.88'}
          />
        )}

        {/* Stylized small trees */}
        <g opacity={darkMode ? '0.55' : '0.85'}>
          <circle cx="48" cy="148" r="10" fill={darkMode ? '#1B434E' : '#4C9A67'} />
          <circle cx="62" cy="153" r="7" fill={darkMode ? '#1B434E' : '#3E8857'} />
          <circle cx="352" cy="116" r="9" fill={darkMode ? '#1B434E' : '#4C9A67'} />
          <circle cx="366" cy="121" r="6" fill={darkMode ? '#1B434E' : '#3E8857'} />
          {!isOnboarding && (
            <>
              <circle cx="34" cy="306" r="12" fill={darkMode ? '#183C46' : '#3E8857'} />
              <circle cx="356" cy="288" r="11" fill={darkMode ? '#183C46' : '#4C9A67'} />
            </>
          )}
        </g>
      </svg>

      {/* Onboarding soft white fade on lower half */}
      {isOnboarding && (
        <div
          className={`absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t ${
            darkMode
              ? 'from-[#0B151D] via-[#0B151D]/95 to-transparent'
              : 'from-[#F7F6F2] via-[#F7F6F2]/96 to-transparent'
          }`}
        />
      )}
    </div>
  );
};
