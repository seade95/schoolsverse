import { cn } from "@/lib/utils";

export interface ImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Optional smaller variant (≈600px wide) used to build a responsive srcSet. */
  smSrc?: string;
  sizes?: string;
  priority?: boolean;
  wrapperClassName?: string;
}

/**
 * Responsive image with explicit dimensions (no layout shift), lazy loading below the fold
 * and a small/medium srcSet when a compact variant exists.
 */
export function Img({ src, alt, width, height, smSrc, sizes = "(max-width: 768px) 100vw, 50vw", priority = false, className, wrapperClassName, ...rest }: ImgProps) {
  return (
    <span
      className={cn("relative block overflow-hidden bg-muted", wrapperClassName)}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        srcSet={smSrc ? `${smSrc} 600w, ${src} 1200w` : undefined}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className={cn("absolute inset-0 h-full w-full object-cover", className)}
        {...rest}
      />
    </span>
  );
}
