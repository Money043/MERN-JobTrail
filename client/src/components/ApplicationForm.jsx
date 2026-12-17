import { useState } from 'react';
import { Link } from 'react-router-dom';
import FormField from './FormField';
import Alert from './Alert';
import { STATUSES, toDateInput } from '../utils/format';
import { validateApplication } from '../utils/validation';

const EMPTY = {
  company: '',
  role: '',
  status: 'wishlist',
  location: '',
  jobUrl: '',
  salary: '',
  appliedDate: '',
  followUpDate: '',
  notes: '',
};

function toFormValues(application) {
  if (!application) return EMPTY;
  return {
    ...EMPTY,
    ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, application[k] ?? ''])),
    appliedDate: toDateInput(application.appliedDate),
    followUpDate: toDateInput(application.followUpDate),
  };
}

/**
 * Shared by the "new" and "edit" pages. `onSubmit` receives the form values and
 * may throw an ApiError, whose field errors are shown next to the inputs.
 */
export default function ApplicationForm({ initial, onSubmit, submitLabel }) {
  const [values, setValues] = useState(() => toFormValues(initial));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const clientErrors = validateApplication(values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(err.fieldErrors?.() ?? {});
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  const field = (name) => ({ name, value: values[name], onChange: update, error: errors[name] });

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <Alert>{formError}</Alert>

      <div className="form__grid">
        <FormField label="Company *" {...field('company')} autoFocus maxLength={100} />
        <FormField label="Role *" {...field('role')} maxLength={100} />
        <FormField label="Status" as="select" {...field('status')}>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </FormField>
        <FormField label="Location" {...field('location')} placeholder="e.g. Remote, Hyderabad" maxLength={100} />
        <FormField label="Job posting URL" {...field('jobUrl')} type="url" placeholder="https://" />
        <FormField label="Salary / stipend" {...field('salary')} maxLength={50} />
        <FormField
          label="Applied on"
          {...field('appliedDate')}
          type="date"
          hint="Filled in automatically when status becomes Applied"
        />
        <FormField label="Follow up on" {...field('followUpDate')} type="date" />
      </div>

      <FormField
        label="Notes"
        as="textarea"
        rows={5}
        {...field('notes')}
        placeholder="Contacts, interview rounds, questions asked…"
        hint={`${values.notes.length}/2000`}
      />

      <div className="form__actions">
        <Link to="/" className="btn btn--ghost">
          Cancel
        </Link>
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
