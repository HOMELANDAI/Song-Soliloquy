import type { ReactNode } from "react";
import { cn } from "../ui/utils";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  className?: string;
  right?: ReactNode;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  className,
  right,
}: SectionHeadingProps) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div>
        {eyebrow && (
          <div className="mb-2 flex items-center gap-2">
            <span className="h-px w-6 bg-gold/60" />
            <span className="font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">
              {eyebrow}
            </span>
          </div>
        )}
        <h2 className="font-display text-3xl leading-tight text-offwhite md:text-4xl">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-sm text-smoke">{subtitle}</p>
        )}
      </div>
      {right}
    </div>
  );
}
