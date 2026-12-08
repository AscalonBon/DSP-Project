const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:5000' : '')

let accessToken = null
let onAuthLost = null

export const setToken = (token) => {
  accessToken = token
}

// AuthContext registers a callback here so a failed silent refresh logs the user out.
export const setAuthLostHandler = (handler) => {
  onAuthLost = handler
}

async function rawFetch(path, { method = 'GET', body } = {}) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  try {
    return await fetch(`${API}${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body && (isForm ? body : JSON.stringify(body)),
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        `Cannot connect to the DermaCare API${API ? ` at ${API}` : ''}. Make sure the backend is running and try again.`,
        { cause: error },
      )
    }
    throw error
  }
}

let refreshing = null

// Uses the httpOnly refresh cookie to get a new access token. Shared between callers.
export function refreshSession() {
  refreshing ||= fetch(`${API}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Session expired')
      accessToken = data.accessToken
      return data
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function request(path, options) {
  let res = await rawFetch(path, options)
  // Access tokens last 15 minutes: on 401 try one silent refresh, then retry once.
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    try {
      await refreshSession()
      res = await rawFetch(path, options)
    } catch {
      accessToken = null
      onAuthLost?.()
    }
  }
  return res
}

export async function api(path, options = {}) {
  const res = await request(path, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new Error(data.message || 'Request failed')
    error.status = res.status
    throw error
  }
  return data
}

// For private images: fetch with the Authorization header and return an object URL.
export async function fetchBlobUrl(path) {
  const res = await request(path)
  if (!res.ok) throw new Error('Could not load image')
  return URL.createObjectURL(await res.blob())
}
