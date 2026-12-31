interface Props {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * SafetyLens bespoke brand mark — "The Aperture Shield".
 * Chamfered clinical shield enclosing a 6-blade optical lens aperture,
 * fine reticle ticks, and an ember-orange prism core.
 */
export function SafetyLensLogo({ size = 32, showWordmark = false, subtitle, className = "" }: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 group ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Chamfered clinical shield */}
        <path
          d="M32 4L54 13.5V30.5C54 44.8 44.7 54.4 32 60C19.3 54.4 10 44.8 10 30.5V13.5L32 4Z"
          fill="#131211"
          stroke="var(--accent-brand)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Inner shield hairline */}
        <path
          d="M32 8.5L50 16.2V30.2C50 42.1 42.4 50.1 32 55C21.6 50.1 14 42.1 14 30.2V16.2L32 8.5Z"
          fill="none"
          stroke="rgba(250,250,250,0.16)"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Rotating 6-segment optical aperture */}
        <g
          className="origin-center transition-transform duration-500 ease-out group-hover:rotate-[30deg] motion-reduce:transition-none motion-reduce:group-hover:rotate-0"
          style={{ transformOrigin: "32px 31px" }}
        >
          <circle cx="32" cy="31" r="14" stroke="rgba(250,250,250,0.22)" strokeWidth="1.2" />
          {/* 6 lens aperture blades */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <line
              key={deg}
              x1="32"
              y1="17"
              x2="40"
              y2="25.5"
              stroke="#fafafa"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeOpacity="0.82"
              transform={`rotate(${deg} 32 31)`}
            />
          ))}
          {/* Fine reticle ticks */}
          {[0, 90, 180, 270].map((deg) => (
            <line
              key={`t-${deg}`}
              x1="32"
              y1="13"
              x2="32"
              y2="16.2"
              stroke="var(--accent-brand)"
              strokeWidth="1.6"
              strokeLinecap="round"
              transform={`rotate(${deg} 32 31)`}
            />
          ))}
        </g>

        {/* Ember-orange prism core */}
        <polygon
          points="32,23.5 38.5,27.25 38.5,34.75 32,38.5 25.5,34.75 25.5,27.25"
          fill="var(--accent-brand)"
        />
        <polygon
          points="32,26.8 35.5,28.9 35.5,33.1 32,35.2 28.5,33.1 28.5,28.9"
          fill="#fff7ed"
          fillOpacity="0.85"
        />
      </svg>

      {showWordmark && (
        <span className="leading-none text-left">
          <span className="block font-extrabold text-[var(--text-primary)] tracking-tight text-sm leading-none">
            SafetyLens
          </span>
          {subtitle && (
            <span className="block text-[9.5px] font-mono font-bold uppercase tracking-[0.14em] text-accent-ember mt-1">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
