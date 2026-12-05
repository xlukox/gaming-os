/**
 * The Gaming OS mark (the same drawing as next to the name in the side rail), used as the default picture of a game
 * that has no artwork of its own.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 30 30">
      <path d="M3 5h24L15 27z" fill="none" stroke="#9b6bff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M10 10h10l-5 9z" fill="#5e7bff" />
    </svg>
  );
}
