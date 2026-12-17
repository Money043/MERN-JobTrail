import { request } from './client';

export const applicationsApi = {
  list(params = {}, signal) {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== '' && value != null),
    ).toString();
    return request(`/applications${query ? `?${query}` : ''}`, { signal });
  },
  stats: (signal) => request('/applications/stats', { signal }),
  get: (id, signal) => request(`/applications/${id}`, { signal }),
  create: (data) => request('/applications', { method: 'POST', body: data }),
  update: (id, data) => request(`/applications/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
};
