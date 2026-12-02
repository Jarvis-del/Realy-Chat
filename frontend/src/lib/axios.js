import axios from "axios";

export const axiosInstance = axios.create({
  baseURL: import.meta.env.MODE === "development" ? "http://localhost:3000/api" : "/api",
  withCredentials: true,
});

// auth endpoints that must never trigger a token refresh when they return 401
const NO_REFRESH_URLS = ["/auth/login", "/auth/signup", "/auth/refresh", "/auth/logout"];

let refreshPromise = null;
let onAuthFailure = () => {};

// the auth store registers a callback here (avoids a circular import) that is
// called when the session can no longer be refreshed and the user must log in again
export const setAuthFailureHandler = (handler) => {
  onAuthFailure = handler;
};

export const notifyAuthFailure = () => onAuthFailure();

// asks the server for a new access token (the refresh token travels in an
// httpOnly cookie). Concurrent callers share one in-flight request so we never
// rotate the refresh token twice at the same time.
export const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = axiosInstance.post("/auth/refresh").finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const url = original?.url || "";

    const shouldRefresh =
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !NO_REFRESH_URLS.some((path) => url.includes(path));

    if (!shouldRefresh) return Promise.reject(error);

    original._retry = true;

    try {
      await refreshAccessToken();
    } catch {
      // refresh token missing/expired/revoked: the session is over
      onAuthFailure();
      return Promise.reject(error);
    }

    // retry the original request, now with a fresh access token cookie
    return axiosInstance(original);
  }
);
