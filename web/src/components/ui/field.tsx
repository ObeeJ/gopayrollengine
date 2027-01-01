"use client";

import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState } from "react";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  /** Positive confirmation shown under the field, e.g. "Passwords are a match". */
  success?: string;
};

const inputBase =
  "h-12 w-full field rounded-lg border bg-white px-4 text-base text-ink placeholder:text-muted/80";

export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField(
  { label, error, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div>
      <label htmlFor={fid} className="mb-2 block text-sm font-semibold text-body">
        {label}
      </label>
      <input
        ref={ref}
        id={fid}
        aria-invalid={!!error}
        aria-describedby={error ? `${fid}-err` : undefined}
        className={`${inputBase} ${error ? "border-danger/60" : "border-line"}`}
        {...rest}
      />
      <FieldError id={`${fid}-err`} message={error} />
    </div>
  );
});

export const PasswordField = forwardRef<HTMLInputElement, FieldProps>(function PasswordField(
  { label, error, success, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={fid} className="mb-2 block text-sm font-semibold text-body">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={fid}
          type={shown ? "text" : "password"}
          aria-invalid={!!error}
          aria-describedby={error ? `${fid}-err` : undefined}
          className={`${inputBase} pr-12 ${error ? "border-danger/60" : success ? "border-brand" : "border-line"}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center text-muted hover:text-ink"
        >
          {shown ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <FieldError id={`${fid}-err`} message={error} />
      {!error && success && (
        <p role="status" className="mt-2 flex items-start gap-2 text-sm text-brand">
          <CheckCircle2 size={16} className="tick mt-0.5 shrink-0" aria-hidden="true" />
          {success}
        </p>
      )}
    </div>
  );
});

export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="shake mt-2 flex items-start gap-2 text-sm text-danger">
      <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
};

export const SelectField = forwardRef<HTMLSelectElement, SelectProps>(function SelectField(
  { label, error, options, placeholder = "Select", id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div>
      <label htmlFor={fid} className="mb-2 block text-sm font-semibold text-body">
        {label}
      </label>
      <select
        ref={ref}
        id={fid}
        aria-invalid={!!error}
        aria-describedby={error ? `${fid}-err` : undefined}
        className={`${inputBase} cursor-pointer ${error ? "border-danger/60" : "border-line"}`}
        {...rest}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <FieldError id={`${fid}-err`} message={error} />
    </div>
  );
});

/** A text box that edits naira ("250,000") — the form schema turns it into kobo. */
export const MoneyField = forwardRef<HTMLInputElement, FieldProps>(function MoneyField(props, ref) {
  return <TextField ref={ref} inputMode="decimal" autoComplete="off" {...props} />;
});

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 before:absolute before:-inset-2.5 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "bg-brand" : "bg-line"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow left-0.5 transition-transform duration-500 ease-(--spring) ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}
