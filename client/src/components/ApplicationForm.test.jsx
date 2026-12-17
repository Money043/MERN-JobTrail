import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ApplicationForm from './ApplicationForm';
import { validateApplication } from '../utils/validation';
import { ApiError } from '../api/client';

const renderForm = (props) =>
  render(
    <MemoryRouter>
      <ApplicationForm submitLabel="Save" onSubmit={vi.fn()} {...props} />
    </MemoryRouter>,
  );

describe('validateApplication', () => {
  it('requires company and role and checks the URL', () => {
    const errors = validateApplication({ company: ' ', role: '', jobUrl: 'ftp://x', notes: '' });
    expect(Object.keys(errors).sort()).toEqual(['company', 'jobUrl', 'role']);
  });

  it('accepts a minimal valid application', () => {
    expect(validateApplication({ company: 'Acme', role: 'Dev', jobUrl: '', notes: '' })).toEqual({});
  });
});

describe('<ApplicationForm />', () => {
  it('shows errors and does not submit when required fields are empty', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the entered values', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    renderForm({ onSubmit });
    await userEvent.type(screen.getByLabelText('Company *'), 'Acme');
    await userEvent.type(screen.getByLabelText('Role *'), 'Intern');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'applied');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ company: 'Acme', role: 'Intern', status: 'applied' }));
  });

  it('shows field errors returned by the server', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(400, 'Validation failed', [{ field: 'role', message: 'Role is too long' }]));
    renderForm({ onSubmit });
    await userEvent.type(screen.getByLabelText('Company *'), 'Acme');
    await userEvent.type(screen.getByLabelText('Role *'), 'Intern');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Role is too long')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Validation failed');
  });

  it('pre-fills values when editing', () => {
    renderForm({ initial: { company: 'Globex', role: 'QA', status: 'offer', followUpDate: '2027-03-01T00:00:00.000Z' } });
    expect(screen.getByLabelText('Company *')).toHaveValue('Globex');
    expect(screen.getByLabelText('Status')).toHaveValue('offer');
    expect(screen.getByLabelText('Follow up on')).toHaveValue('2027-03-01');
  });
});
