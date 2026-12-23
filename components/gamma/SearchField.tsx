"use client";

import {
  useCallback,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type Ref,
} from "react";

export type SearchFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange" | "children"
> & {
  label: string;
  description?: string;
  error?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  /** Optional ref forwarded to the underlying native search input. */
  inputRef?: Ref<HTMLInputElement>;
};

/** A labelled native search input that composes inside the consumer's form. */
export function SearchField({
  label,
  description,
  error,
  value,
  defaultValue = "",
  onChange,
  onSearch,
  disabled = false,
  readOnly = false,
  id,
  className = "",
  onKeyDown,
  inputRef: externalRef,
  ...inputProps
}: SearchFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const internalRef = useRef<HTMLInputElement>(null);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const query = value ?? internalValue;
  const messageId = `${inputId}-message`;

  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      internalRef.current = node;
      if (typeof externalRef === "function") externalRef(node);
      else if (externalRef && "current" in externalRef) externalRef.current = node;
    },
    [externalRef],
  );

  function update(next: string) {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  }

  function submit() {
    if (!disabled && internalRef.current?.reportValidity()) onSearch?.(query);
  }

  return (
    <div
      className={`search-field ${className}`.trim()}
      data-disabled={disabled}
      data-error={Boolean(error)}
    >
      <label htmlFor={inputId}>{label}</label>
      <div className="search-field-control">
        <span className="search-field-icon" aria-hidden="true" />
        <input
          autoComplete="off"
          {...inputProps}
          ref={setRefs}
          id={inputId}
          type="search"
          value={query}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error ? true : inputProps["aria-invalid"]}
          aria-describedby={
            [
              inputProps["aria-describedby"],
              error || description ? messageId : "",
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
          onChange={(event) => update(event.currentTarget.value)}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (
              !event.defaultPrevented &&
              event.key === "Enter" &&
              !event.nativeEvent.isComposing &&
              onSearch
            ) {
              event.preventDefault();
              submit();
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="search-field-clear"
            aria-label={`Clear ${label.toLowerCase()}`}
            disabled={disabled || readOnly}
            onClick={() => {
              update("");
              internalRef.current?.focus();
            }}
          >
            <span className="search-field-clear-icon" aria-hidden="true" />
          </button>
        )}
        {onSearch && (
          <button
            type="button"
            className="search-field-submit"
            disabled={disabled}
            onClick={submit}
          >
            Search
          </button>
        )}
      </div>
      {(error || description) && (
        <p
          id={messageId}
          className="search-field-message"
          role={error ? "status" : undefined}
        >
          {error || description}
        </p>
      )}
    </div>
  );
}
