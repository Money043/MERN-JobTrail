import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import { applicationsApi } from '../api/applications';

vi.mock('../api/applications', () => ({
  applicationsApi: {
    list: vi.fn(),
    stats: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

const application = (overrides) => ({
  location: '',
  jobUrl: '',
  appliedDate: null,
  followUpDate: null,
  notes: '',
  status: 'applied',
  ...overrides,
});

const LIST = {
  items: [
    application({ id: 'a1', company: 'Acme', role: 'Dev' }),
    application({ id: 'g1', company: 'Globex', role: 'QA' }),
  ],
  pagination: { page: 1, limit: 10, total: 2, pages: 1 },
};

const STATS = {
  total: 2,
  byStatus: { wishlist: 0, applied: 2, interviewing: 0, offer: 0, rejected: 0, withdrawn: 0 },
  followUpsDue: 0,
};

beforeEach(() => {
  vi.resetAllMocks();
  applicationsApi.list.mockResolvedValue(LIST);
  applicationsApi.stats.mockResolvedValue(STATS);
  applicationsApi.remove.mockResolvedValue(undefined);
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );

/** The <li> for a company, found via its edit link. */
const rowFor = async (company) => (await screen.findByRole('link', { name: company })).closest('li');

const openDeleteFor = async (company) => {
  const row = await rowFor(company);
  await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
  return screen.getByRole('dialog', { name: 'Delete application?' });
};

describe('<DashboardPage /> delete flow', () => {
  it('asks for confirmation naming the application, and Cancel backs out without deleting', async () => {
    renderPage();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const dialog = await openDeleteFor('Acme');
    expect(dialog).toHaveTextContent('Delete your application to Acme? This cannot be undone.');
    expect(within(dialog).queryByText('Globex')).not.toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByText('Delete application?')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(applicationsApi.remove).not.toHaveBeenCalled();
    // Both rows are still listed.
    expect(screen.getByRole('link', { name: 'Acme' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Globex' })).toBeInTheDocument();
  });

  it('deletes the chosen application when confirmed, then reloads the list', async () => {
    renderPage();
    const dialog = await openDeleteFor('Acme');
    const listCallsBefore = applicationsApi.list.mock.calls.length;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(applicationsApi.remove).toHaveBeenCalledTimes(1);
    expect(applicationsApi.remove).toHaveBeenCalledWith('a1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(applicationsApi.list.mock.calls.length).toBeGreaterThan(listCallsBefore));
  });
});
