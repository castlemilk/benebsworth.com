import type { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger";

export type BadgeProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  children: ReactNode;
  tone?: BadgeTone;
  variant?: "soft" | "solid" | "outline";
  size?: "sm" | "md";
  /** Adds a small presence marker; the label still carries the meaning. */
  dot?: boolean;
  icon?: ReactNode;
};

/**
 * A small token-colored label for status, counts, or metadata. The text is the
 * accessible meaning; the dot and icon are decorative and never the only cue.
 */
export function Badge({
  children,
  tone = "neutral",
  variant = "soft",
  size = "md",
  dot = false,
  icon,
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      {...props}
      className={`badge ${className}`.trim()}
      data-tone={tone}
      data-variant={variant}
      data-size={size}
    >
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {icon && (
        <span className="badge-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="badge-label">{children}</span>
    </span>
  );
}
