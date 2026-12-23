"use client";

import {
  useId,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

export interface GammaSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export type GammaSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "children" | "size"
> & {
  label: string;
  options?: readonly GammaSelectOption[];
  children?: ReactNode;
  description?: string;
  /** Stacked places label above control; inline puts label beside control for compact bars. */
  layout?: "stacked" | "inline";
  size?: "sm" | "md";
};

/**
 * A Gamma-styled semantic select control with progressive-enhancement
 * customizable picker menu (appearance: base-select) and explicit label binding.
 */
export function GammaSelect({
  label,
  options,
  children,
  description,
  layout = "stacked",
  size = "md",
  disabled = false,
  id,
  className = "",
  ...selectProps
}: GammaSelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const descriptionId = `${selectId}-description`;
  const describedBy =
    [selectProps["aria-describedby"], description ? descriptionId : ""]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div
      className={`gamma-select ${className}`.trim()}
      data-layout={layout}
      data-size={size}
      data-disabled={disabled || undefined}
    >
      <label className="gamma-select__label" htmlFor={selectId}>
        {label}
      </label>
      <div className="gamma-select__field">
        <select
          {...selectProps}
          id={selectId}
          className="gamma-select__control"
          disabled={disabled}
          aria-describedby={describedBy}
        >
          {options
            ? options.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {option.label}
                </option>
              ))
            : children}
        </select>
        <span className="gamma-select__chevron" aria-hidden="true" />
      </div>
      {description && (
        <p id={descriptionId} className="gamma-select__description">
          {description}
        </p>
      )}
    </div>
  );
}
