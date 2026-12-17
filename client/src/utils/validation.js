/**
 * Client-side checks mirroring the server's Zod schemas, so users get instant
 * feedback. The server still validates everything; these are a convenience.
 */
export function validateApplication(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required';
  if (!values.role.trim()) errors.role = 'Role is required';
  if (values.jobUrl && !/^https?:\/\/\S+\.\S+/i.test(values.jobUrl.trim())) {
    errors.jobUrl = 'Job URL must start with http:// or https://';
  }
  if (values.notes.length > 2000) errors.notes = 'Notes must be at most 2000 characters';
  return errors;
}

export function validateAuth(mode, values) {
  const errors = {};
  if (mode === 'register' && values.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(values.email)) errors.email = 'Enter a valid email address';
  if (mode === 'register') {
    if (values.password.length < 8) errors.password = 'Password must be at least 8 characters';
    else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password))
      errors.password = 'Password must contain a letter and a number';
  } else if (!values.password) {
    errors.password = 'Password is required';
  }
  return errors;
}
