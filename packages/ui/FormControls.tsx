// packages/ui/FormControls.tsx
import React, { useId } from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';

interface BaseFieldProps {
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  id?: string;
}

const FieldErrorLine: React.FC<{ id?: string; error: string }> = ({ id, error }) => (
  <p
    id={id}
    role="alert"
    className="flex items-start gap-1.5 text-xs text-red-700 leading-snug pt-0.5"
  >
    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
    <span>{error}</span>
  </p>
);

const controlRingBase =
  'w-full rounded-xl border bg-white text-slate-950 placeholder:text-slate-400 transition-[border-color,box-shadow,background-color] duration-150 ease-out';

const controlValidState =
  'border-slate-200/95 hover:border-slate-300 focus:border-[var(--brand-color)] focus:ring-3 focus:ring-[var(--brand-color-ring)]';

const controlErrorState =
  'border-red-400 bg-red-50/25 focus:border-red-600 focus:ring-3 focus:ring-red-500/15';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {}

export const Input: React.FC<InputProps> = ({
  label,
  hint,
  error,
  required,
  id,
  className = '',
  ...rest
}) => {
  const autoId = useId();
  const inputId = id ?? `field-${autoId}`;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`${controlRingBase} min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-base sm:text-sm disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed ${
          error ? controlErrorState : controlValidState
        } ${className}`}
        {...rest}
      />
      {error ? (
        <FieldErrorLine id={`${inputId}-error`} error={error} />
      ) : hint ? (
        <p className="text-xs text-slate-500 leading-relaxed">{hint}</p>
      ) : null}
    </div>
  );
};

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {
  options: { value: string; label: string }[];
}

export const Select: React.FC<SelectProps> = ({
  label,
  hint,
  error,
  required,
  id,
  options,
  className = '',
  ...rest
}) => {
  const autoId = useId();
  const selectId = id ?? `select-${autoId}`;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-slate-800">
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${selectId}-error` : undefined}
          className={`${controlRingBase} appearance-none min-h-[44px] sm:min-h-[40px] pl-3.5 pr-9 py-2 text-base sm:text-sm cursor-pointer disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed ${
            error ? controlErrorState : controlValidState
          } ${className}`}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
        />
      </div>
      {error ? (
        <FieldErrorLine id={`${selectId}-error`} error={error} />
      ) : hint ? (
        <p className="text-xs text-slate-500 leading-relaxed">{hint}</p>
      ) : null}
    </div>
  );
};

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

export const Textarea: React.FC<TextareaProps> = ({
  label,
  hint,
  error,
  required,
  id,
  className = '',
  rows = 3,
  ...rest
}) => {
  const autoId = useId();
  const fieldId = id ?? `textarea-${autoId}`;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-slate-800">
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </label>
      )}
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        className={`${controlRingBase} px-3.5 py-2.5 text-base sm:text-sm disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed ${
          error ? controlErrorState : controlValidState
        } ${className}`}
        {...rest}
      />
      {error ? (
        <FieldErrorLine id={`${fieldId}-error`} error={error} />
      ) : hint ? (
        <p className="text-xs text-slate-500 leading-relaxed">{hint}</p>
      ) : null}
    </div>
  );
};

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({ label, className = '', id, ...rest }) => {
  const autoId = useId();
  const cid = id ?? `cb-${autoId}`;
  return (
    <label
      htmlFor={cid}
      className="inline-flex items-center gap-2.5 min-h-[44px] sm:min-h-[32px] cursor-pointer select-none"
    >
      <input
        id={cid}
        type="checkbox"
        className={`h-5 w-5 sm:h-4 sm:w-4 rounded-md border-slate-300 accent-[var(--brand-color)] cursor-pointer shrink-0 ${className}`}
        {...rest}
      />
      {label && <span className="text-sm text-slate-700 leading-snug">{label}</span>}
    </label>
  );
};
