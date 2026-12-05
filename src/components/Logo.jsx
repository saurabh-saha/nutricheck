/** The NutriCheck mark: a leaf with a check on a blue tile. Decorative (the name sits beside it). */
export default function Logo({ size = 36, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nc-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#4f46e5" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#nc-logo-bg)" />
      {/* leaf */}
      <path d="M11 24.5C11 15.5 17.5 10 29 10c0 11-5.5 18-14.5 18-1.2 0-2.3-.2-3.5-.6z" fill="#ffffff" fillOpacity=".95" />
      {/* check */}
      <path d="M15.5 21.5l3.4 3.4 6.6-7.4" fill="none" stroke="#2563eb" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
