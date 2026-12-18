const API_ROOT = '/api/employees';

async function request(path = '', options = {}) {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error?.message || `Request failed (${response.status})`);
  }

  return response.status === 204 ? null : response.json();
}

export const employeesApi = {
  list: () => request(),
  get: (id) => request(`/${id}`),
  create: (employee) => request('', { method: 'POST', body: JSON.stringify(employee) }),
  update: (id, employee) => request(`/${id}`, { method: 'PUT', body: JSON.stringify(employee) }),
  remove: (id) => request(`/${id}`, { method: 'DELETE' }),
};
