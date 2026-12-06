/** Someone sitting cross-legged, hands on the knees: the Mind icon (lucide has no meditation pose). Takes the same props as a lucide icon. */
export default function MeditationIcon({ size = 24, strokeWidth = 2, className = "", ...rest }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false" {...rest}>
      <circle cx="12" cy="4.6" r="1.9" />
      <path d="M12 8.4v5" />
      <path d="M12 9.6c-2.3 0-4 1.6-5.4 4.4" />
      <path d="M12 9.6c2.3 0 4 1.6 5.4 4.4" />
      <path d="M5.2 17.4c1.6-2.4 3.8-3.6 6.8-3.6s5.2 1.2 6.8 3.6" />
      <path d="M4.2 17.4c3.4 2.8 12.2 2.8 15.6 0" />
    </svg>
  );
}
