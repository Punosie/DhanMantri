import { useId } from "react";

/** A coin-like D, split by a rising price line that draws an M. */
export default function Logo({ size = 32 }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <mask id={id}>
        <rect width="48" height="48" fill="#fff" />
        <path className="logo-line" pathLength="1" d="M2 36.500 15 19l8 9L46 2.500" fill="none" stroke="#000" strokeWidth="5.500" />
      </mask>
      <path mask={`url(#${id})`} fill="var(--brand)" d="M4 4h18a20 20 0 0 1 0 40H4z" />
    </svg>
  );
}
