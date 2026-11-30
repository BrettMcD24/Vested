// The VESTED wordmark from the deck: Playfair caps, gold V.
export function Wordmark({ className = "text-2xl", light = true }: { className?: string; light?: boolean }) {
  return (
    <span className={`font-display tracking-[0.22em] ${light ? "text-cream" : "text-burgundy"} ${className}`}>
      <span className="text-gold-light">V</span>ESTED
    </span>
  );
}
