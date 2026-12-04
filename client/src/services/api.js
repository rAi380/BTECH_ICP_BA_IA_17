const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || 'http://localhost:5000/api/v1';

const TOKEN_STORAGE_KEY = 'ps17_auth_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiClientError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR' } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function request(endpoint, { method = 'GET', body, auth = true } = {}) {
  const headers = {
    'Content-Type': 'application/json'
  };

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiClientError(
      'Unable to reach the server. Please ensure the backend is running on ' + API_BASE_URL,
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || (payload && payload.success === false)) {
    const errorCode = payload?.error?.code || 'REQUEST_FAILED';
    const errorMessage =
      payload?.error?.message || `Request failed with status ${response.status}`;

    if (response.status === 401 && auth && getStoredToken()) {
      setStoredToken(null);
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler();
      }
    }

    throw new ApiClientError(errorMessage, {
      status: response.status,
      code: errorCode
    });
  }

  return payload;
}

export const authApi = {
  register: (data) => request('/auth/register', { method: 'POST', body: data, auth: false }),
  login: (data) => request('/auth/login', { method: 'POST', body: data, auth: false }),
  logout: () => request('/auth/logout', { method: 'POST', auth: false }),
  getMe: () => request('/auth/me', { method: 'GET', auth: true })
};

export const buildsApi = {
  create: (data) => request('/builds', { method: 'POST', body: data, auth: true }),
  getMine: ({ page = 1, limit = 9 } = {}) =>
    request(`/builds/mine?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`, {
      method: 'GET',
      auth: true
    }),
  getById: (id) => request(`/builds/${encodeURIComponent(id)}`, { method: 'GET', auth: true }),
  update: (id, data) =>
    request(`/builds/${encodeURIComponent(id)}`, { method: 'PATCH', body: data, auth: true }),
  duplicate: (id) => request(`/builds/${encodeURIComponent(id)}/duplicate`, { method: 'POST', auth: true }),
  remove: (id) => request(`/builds/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })
};

export const generatorApi = {
  getModules: () => request('/modules', { method: 'GET', auth: false }),
  resolve: (blueprint) => request('/resolve', { method: 'POST', body: blueprint, auth: false }),
  generateZip: async (blueprint, fallbackFilename = 'ecommerce-store.zip') => {
    const token = getStoredToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify(blueprint)
    });

    if (!response.ok) {
      let errPayload = null;
      try {
        errPayload = await response.json();
      } catch {
        errPayload = null;
      }
      throw new ApiClientError(
        errPayload?.error?.message || `Generation failed with status ${response.status}`,
        { status: response.status, code: errPayload?.error?.code || 'GENERATE_FAILED' }
      );
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || fallbackFilename;

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);

    return { filename, sizeBytes: blob.size };
  }
};

export { API_BASE_URL };
