/**
 * A person sitting cross-legged, hands on the knees, as a solid figure (lucide has no meditation pose).
 * Takes the same size / className props as a lucide icon and follows the text colour.
 */
export default function MeditationIcon({ size = 24, className = "", ...rest }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" focusable="false" {...rest}>
      {/* head */}
      <circle cx="12" cy="4.4" r="2.5" />
      {/* shoulders and torso */}
      <path d="M8.4 9.6c0-1.2 1.6-1.8 3.6-1.8s3.6.6 3.6 1.8l.4 5.6H8z" />
      {/* arms out to the knees */}
      <path d="M8.7 10.2 6.2 14.3l-1.7.9M15.3 10.2l2.5 4.1 1.7.9" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      {/* crossed legs, with the gap between them cut out */}
      <path fillRule="evenodd" d="M2.8 18.4c0-2.3 4-3.8 9.2-3.8s9.2 1.5 9.2 3.8c0 1.7-3.3 3-9.2 3s-9.2-1.3-9.2-3zM9.2 19.2c1.7.8 4.3 1 6.6.5-2 1.3-5 1.1-6.6-.5z" />
    </svg>
  );
}
