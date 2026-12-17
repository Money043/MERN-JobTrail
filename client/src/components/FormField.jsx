import { useId } from 'react';

/** A labelled input/select/textarea that shows its validation error underneath. */
export default function FormField({ label, error, as: Component = 'input', children, hint, ...props }) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <Component
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...props}
      >
        {children}
      </Component>
      {hint && !error && <small className="field__hint">{hint}</small>}
      {error && (
        <small id={errorId} className="field__error">
          {error}
        </small>
      )}
    </div>
  );
}
