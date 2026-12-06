/**
 * A person sitting cross-legged, hands resting on the knees, as a solid figure (lucide has no meditation pose).
 * Takes the same size / className props as a lucide icon and follows the text colour.
 */
export default function MeditationIcon({ size = 24, className = "", ...rest }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" focusable="false" {...rest}>
      {/* head */}
      <circle cx="12" cy="4" r="2.6" />
      {/* torso, narrower at the waist */}
      <path d="M8.9 8.4C10.9 7.5 13.1 7.5 15.1 8.4c.6.3.9.9.9 1.6l-.5 5.1H8.5L8 10c0-.7.3-1.3.9-1.6z" />
      {/* arms: out from the shoulders, down to the hands on the knees */}
      <path d="M8.6 9.4C6.9 10.9 5.9 12.8 5 15.2M15.4 9.4c1.7 1.5 2.7 3.4 3.6 5.8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="4.7" cy="15.6" r="1.5" />
      <circle cx="19.3" cy="15.6" r="1.5" />
      {/* crossed legs: one wide oval, with the gap where the shins cross cut out */}
      <path fillRule="evenodd" d="M2.2 18.7c0-2 4.4-3.3 9.8-3.3s9.8 1.3 9.8 3.3c0 1.9-4.2 3.2-9.8 3.2s-9.8-1.3-9.8-3.2zM7.8 19.1c2.6 1.1 5.9 1.2 8.4.1-2.3 1.5-6.1 1.5-8.4-.1z" />
    </svg>
  );
}
