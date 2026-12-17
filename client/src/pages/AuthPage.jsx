import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FormField from '../components/FormField';
import Alert from '../components/Alert';
import { validateAuth } from '../utils/validation';

const MODES = {
  login: {
    title: 'Welcome back',
    subtitle: 'Log in to see your job search pipeline.',
    submit: 'Log in',
    switchText: 'New here?',
    switchLink: { to: '/register', label: 'Create an account' },
  },
  register: {
    title: 'Create your account',
    subtitle: 'Track every application, interview and follow-up in one place.',
    submit: 'Sign up',
    switchText: 'Already have an account?',
    switchLink: { to: '/login', label: 'Log in' },
  },
};

/** One component for both login and register; they differ only in fields and copy. */
export default function AuthPage({ mode }) {
  const config = MODES[mode];
  const { login, register } = useAuth();

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => {
    setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateAuth(mode, values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      if (mode === 'register') await register(values);
      else await login({ email: values.email, password: values.password });
      // GuestRoute now sees a user and redirects to the page they wanted.
    } catch (err) {
      setErrors(err.fieldErrors?.() ?? {});
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <form className="card auth__card" onSubmit={handleSubmit} noValidate>
        <h1>{config.title}</h1>
        <p className="muted">{config.subtitle}</p>
        <Alert>{formError}</Alert>

        {mode === 'register' && (
          <FormField label="Name" name="name" value={values.name} onChange={update} error={errors.name} autoComplete="name" />
        )}
        <FormField
          label="Email"
          name="email"
          type="email"
          value={values.email}
          onChange={update}
          error={errors.email}
          autoComplete="email"
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          value={values.password}
          onChange={update}
          error={errors.password}
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          hint={mode === 'register' ? 'At least 8 characters, with a letter and a number' : undefined}
        />

        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Please wait…' : config.submit}
        </button>
        <p className="auth__switch">
          {config.switchText} <Link to={config.switchLink.to}>{config.switchLink.label}</Link>
        </p>
      </form>
    </div>
  );
}
