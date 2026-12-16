/**
 * Fades a section in as it scrolls into view. Pure CSS (scroll-driven animation, see `.reveal` in
 * globals.css): no JavaScript, and in browsers without support the content simply shows.
 * Content is never hidden waiting for scripts to load.
 */
export function Reveal({ children, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return <div className={`reveal ${className}`}>{children}</div>;
}
