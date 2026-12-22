export const API_URL = import.meta.env.VITE_API_URL
  || (import.meta.env.DEV ? "http://localhost:5000" : "https://dhanmantri-backend.onrender.com");

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? "The server did not respond");
    this.status = status;
    this.body = body;
  }
}

/** JSON request; times out so a sleeping server never leaves the page hanging. */
export const request = async (path, { token, body, signal, ...options } = {}) => {
  const timeout = AbortSignal.timeout(60_000);
  const response = await fetch(`${API_URL}/api/v1${path}`, {
    ...options,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new ApiError(response.status, data);
  return data;
};
