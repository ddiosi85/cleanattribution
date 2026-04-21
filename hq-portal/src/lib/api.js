const API = import.meta.env.VITE_API_URL || 'https://cleanattr-api-1090437171824.europe-west1.run.app'

const headers = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('ca_hq_jwt') || ''}` })

const req = async (method, path, body) => {
  const res = await fetch(`${API}${path}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined })
  if (res.status === 401 || res.status === 403) { localStorage.removeItem('ca_hq_jwt'); localStorage.removeItem('ca_hq_user'); window.location.href = '/login'; return }
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export const api = {
  login: (email, password) => req('POST', '/v1/admin-auth/login', { email, password }),
  setupFirstAdmin: (data) => req('POST', '/v1/admin-auth/setup', data),
  getAdminMe: () => req('GET', '/v1/admin-auth/me'),
  getAdminUsers: () => req('GET', '/v1/admin-auth/users'),
  inviteAdminUser: (data) => req('POST', '/v1/admin-auth/invite', data),
  removeAdminUser: (id) => req('DELETE', `/v1/admin-auth/users/${id}`),
  changeAdminPassword: (data) => req('PATCH', '/v1/admin-auth/password', data),
  setupAdmin2FA: () => req('POST', '/v1/admin-auth/2fa/setup'),
  verifyAdmin2FA: (code) => req('POST', '/v1/admin-auth/2fa/verify', { code }),
  validateAdminTotp: (data) => req('POST', '/v1/admin-auth/2fa/validate', data),
  resetAdmin2FA: (userId) => req('DELETE', '/v1/admin-auth/2fa/' + userId),
  getAnalytics: () => req('GET', '/v1/admin/analytics'),
  getClients: (status) => req('GET', `/v1/admin/clients${status ? `?status=${status}` : ''}`),
  createClient: (data) => req('POST', '/v1/admin/clients', data),
  updateClient: (id, data) => req('PATCH', `/v1/admin/clients/${id}`, data),
  rotateKey: (id) => req('POST', `/v1/admin/clients/${id}/rotate-key`),
  createClientUser: (clientId, data) => req('POST', `/v1/admin/clients/${clientId}/create-user`, data),
  getClientEvents: (clientId, params = {}) => { const qs = new URLSearchParams({ ...params, clientId }).toString(); return req('GET', `/v1/admin/client-events?${qs}`) },
  getPending: () => req('GET', '/v1/admin/pending'),
  getCompany: () => req('GET', '/v1/admin/company'),
  updateCompany: (data) => req('PATCH', '/v1/admin/company', data),
  getTemplates: () => req('GET', '/v1/admin/templates'),
  updateTemplate: (id, data) => req('PATCH', `/v1/admin/templates/${id}`, data),
  getInvoices: () => req('GET', '/v1/admin/invoices'),
  generateInvoice: (clientId, monthKey) => req('POST', '/v1/admin/invoices/generate', { clientId, monthKey }),
  sendStatement: (clientId, monthKey) => req('POST', '/v1/admin/statements/send', { clientId, monthKey }),
  getDatalayerProfile: (clientId) => req('GET', `/v1/admin/clients/${clientId}/datalayer-profile`),
  saveDatalayerProfile: (clientId, data) => req('PATCH', `/v1/admin/clients/${clientId}/datalayer-profile`, data),
}
