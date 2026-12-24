import { UtensilsCrossed } from "lucide-react";

/** Photo with a calm placeholder when there is none (no Pexels key yet, or the photo failed). */
export function RecipeImage({ src, alt, className = "", priority }: { src?: string | null; alt: string; className?: string; priority?: boolean }) {
  if (!src) {
    return (
      <div role="img" aria-label={alt} className={`grid place-items-center bg-surface text-control ${className}`}>
        <UtensilsCrossed size={32} aria-hidden />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`object-cover bg-surface ${className}`} />;
}
