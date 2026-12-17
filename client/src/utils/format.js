export const STATUSES = [
  { value: 'wishlist', label: 'Wishlist' },
  { value: 'applied', label: 'Applied' },
  { value: 'interviewing', label: 'Interviewing' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export const OPEN_STATUSES = ['wishlist', 'applied', 'interviewing'];

export const statusLabel = (value) => STATUSES.find((s) => s.value === value)?.label ?? value;

/** "2027-01-10T00:00:00.000Z" -> "10 Jan 2027". Dates are stored at UTC midnight. */
export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** ISO string -> "YYYY-MM-DD" for <input type="date">. */
export const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

/** True when a follow-up date is today or in the past. */
export function isDue(value) {
  if (!value) return false;
  const today = new Date().toISOString().slice(0, 10);
  return toDateInput(value) <= today;
}
