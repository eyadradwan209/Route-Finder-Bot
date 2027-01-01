const TOKEN_KEY = "eavg_admin_token";
export const getAdminToken = () => sessionStorage.getItem(TOKEN_KEY) || "";
export const setAdminToken = (value: string) => sessionStorage.setItem(TOKEN_KEY, value);
export const clearAdminToken = () => sessionStorage.removeItem(TOKEN_KEY);

// Attach the token only to this site's API requests, never external URLs.
const originalFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const request = input instanceof Request ? input : null;
  const url = new URL(request?.url || String(input), window.location.origin);
  if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) return originalFetch(input, init);
  const headers = new Headers(init?.headers || request?.headers);
  const token = getAdminToken();
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  return originalFetch(input, { ...init, headers });
};
