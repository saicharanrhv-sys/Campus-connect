const defaultApiBase = import.meta.env.DEV ? "http://localhost:5000" : "";
const API_BASE = (import.meta.env.VITE_API_BASE_URL || defaultApiBase).replace(/\/$/, "");

async function request(path, options = {}) {
  let response;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
    });
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The API request timed out. Try again.");
    throw new Error("Could not reach the CampusConnect API. Check that the backend is running.");
  } finally {
    window.clearTimeout(timeoutId);
  }

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status})`);
  }
  return payload;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  users: () => request("/api/users"),
  events: () => request("/api/events"),
  myRegistrations: (userId) => request(`/api/me/registrations?user_id=${encodeURIComponent(userId)}`),
  eventRegistrations: (eventId) => request(`/api/events/${encodeURIComponent(eventId)}/registrations`),
  register: (userId, eventId) => request("/api/registrations", json("POST", { user_id: userId, event_id: eventId })),
  deregister: (userId, eventId) => request("/api/registrations", json("DELETE", { user_id: userId, event_id: eventId })),
  createEvent: (event) => request("/api/events", json("POST", event)),
  updateEvent: (eventId, changes) => request(`/api/events/${encodeURIComponent(eventId)}`, json("PATCH", changes)),
  deleteEvent: (eventId) => request(`/api/events/${encodeURIComponent(eventId)}`, { method: "DELETE" }),
};
