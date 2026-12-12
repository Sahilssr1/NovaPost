/** Decorative rangoli mandala (currentColor). */
export function Mandala({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden fill="currentColor">
      {Array.from({ length: 16 }).map((_, i) => (
        <path key={`a${i}`} d="M100 100 C 92 70, 92 40, 100 8 C 108 40, 108 70, 100 100 Z" transform={`rotate(${i * 22.5} 100 100)`} />
      ))}
      {Array.from({ length: 12 }).map((_, i) => (
        <circle key={`b${i}`} cx="100" cy="34" r="5" transform={`rotate(${i * 30 + 15} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="18" />
      <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2 6" />
    </svg>
  );
}
