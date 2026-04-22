const API = import.meta.env.VITE_API_URL || 'https://cleanattr-api-1090437171824.europe-west1.run.app'

const headers = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('ca_app_jwt') || ''}`,
  'X-Client-Key': localStorage.getItem('ca_client_key') || ''
})

const req = async (method, path, body) => {
  const res = await fetch(`${API}${path}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined })
  if (res.status === 401 || res.status === 403) { localStorage.removeItem('ca_app_jwt'); localStorage.removeItem('ca_app_user'); window.location.href = '/login'; return }
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export const api = {
  login: (email, password) => req('POST', '/v1/auth/login', { email, password }),
  getMe: () => req('GET', '/v1/auth/me'),
  inviteUser: (data) => req('POST', '/v1/auth/invite', data),
  getUsers: () => req('GET', '/v1/auth/users'),
  removeUser: (id) => req('DELETE', `/v1/auth/users/${id}`),
  changePassword: (data) => req('PATCH', '/v1/auth/password', data),
  getDashboard: () => req('GET', '/v1/client/dashboard'),
  getEvents: (params = {}) => { const qs = new URLSearchParams(params).toString(); return req('GET', `/v1/client/events?${qs}`) },
  getConfig: () => req('GET', '/v1/client/config'),
  getReports: () => req('GET', '/v1/reports/available'),
  getMonthlyReport: (month) => req('GET', `/v1/reports/monthly/${month}`),
  getBilling: () => req('GET', '/v1/billing/details'),
  updateBilling: (data) => req('PATCH', '/v1/billing/details', data),
  getInvoices: () => req('GET', '/v1/billing/invoices'),
  getInvoice: (id) => req('GET', `/v1/billing/invoices/${id}`),
  getAISummary: (data) => req('POST', '/v1/client/ai-summary', data),
  setup2FA: () => req('POST', '/v1/auth/2fa/setup'),
  verify2FA: (code) => req('POST', '/v1/auth/2fa/verify', { code }),
  validateTotp: (data) => req('POST', '/v1/auth/2fa/validate', data),
  reset2FA: (userId) => req('DELETE', '/v1/auth/2fa/' + userId),
  reactivate: () => req('POST', '/v1/client/reactivate'),
  updateDomain: (domain) => req('PATCH', '/v1/client/config', { allowedDomain: domain }),
}
