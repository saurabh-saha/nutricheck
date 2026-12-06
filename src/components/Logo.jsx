/** The NutriCheck mark: a bold check with a leaf sprouting from it, on a blue tile. Decorative (the name sits beside it). */
export default function Logo({ size = 40, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nc-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#nc-logo-bg)" />
      {/* the check */}
      <path d="M10.5 22.5l6.2 6.2L26 17" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {/* the leaf growing from its tip */}
      <path d="M26 17c0-5.2 3.3-8.6 8.6-8.8.3 5.3-3 8.9-8.6 8.8z" fill="#86efac" />
      <path d="M26.4 16.6c1.8-2.6 3.8-4.3 6.2-5.4" fill="none" stroke="#166534" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
