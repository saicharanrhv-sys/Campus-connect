import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";

const readStorage = (key) => { try { return window.localStorage?.getItem(key) || ""; } catch { return ""; } };
const writeStorage = (key, value) => { try { window.localStorage?.setItem(key, value); } catch { /* storage can be disabled */ } };
const roleOf = (user) => String(user?.role || "").trim().toLowerCase();
const isClosed = (status) => ["closed", "completed", "cancelled", "canceled"].includes(String(status || "").toLowerCase());
const statusLabel = (status) => String(status || "Open").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function Icon({ children }) { return <span className="icon" aria-hidden="true">{children}</span>; }

function EventCard({ event, role, registered, busy, onRegister, onDeregister, onEdit, onClose, onDelete, onAttendees }) {
  const count = Number(event.registration_count || 0);
  const capacity = Number(event.capacity || 0);
  const remaining = Math.max(0, Number(event.available_seats ?? capacity - count));
  const percent = capacity ? Math.min(100, (count / capacity) * 100) : 0;
  const closed = isClosed(event.status);
  const artClass = `art-${(event.title || "event").toLowerCase().split("").reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4}`;

  return <article className="event-card">
    <div className={`event-art ${artClass}`} aria-hidden="true"><span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" /><span className="art-mark">{(event.title || "E").slice(0, 1).toUpperCase()}</span><span className="art-caption">CAMPUS · {statusLabel(event.status)}</span></div>
    <div className="event-content">
      <div className="event-badges"><span className="eyebrow">Campus event</span><span className={`status-pill ${closed ? "status-closed" : "status-open"}`}>{statusLabel(event.status)}</span></div>
      <h3>{event.title}</h3><p className="organizer-line">Organized by {event.organizer?.email || "Campus organizer"}</p>
      <div className="capacity-row"><strong>{count} registered</strong><span>{remaining} seats left · {capacity} total</span></div>
      <div className="capacity-track" role="progressbar" aria-label={`${event.title} capacity`} aria-valuemin="0" aria-valuemax={capacity} aria-valuenow={count}><span style={{ width: `${percent}%` }} /></div>
      <div className="card-actions">
        {role === "student" ? <>
          <button className="button button-outline" onClick={() => onAttendees(event)} type="button">Event details</button>
          {registered ? <button className="button button-soft" disabled={busy} onClick={() => onDeregister(event)} type="button">{busy ? "Saving…" : "Registered · Cancel"}</button> : <button className="button button-primary" disabled={busy || closed || remaining === 0} onClick={() => onRegister(event)} type="button">{busy ? "Saving…" : closed ? "Registration closed" : remaining === 0 ? "Full" : "Register"}</button>}
        </> : <>
          <button className="button button-outline" onClick={() => onAttendees(event)} type="button">Registered students</button><button className="button button-primary" onClick={() => onEdit(event)} type="button">Edit event</button>
          {!closed && <button className="button button-soft" onClick={() => onClose(event)} type="button">Close</button>}
          <button className="button button-danger" onClick={() => onDelete(event)} type="button">Delete</button>
        </>}
      </div>
    </div>
  </article>;
}

function Modal({ title, onClose, children, wide = false }) {
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><div className="modal-heading"><div><span className="modal-kicker">CAMPUSCONNECT</span><h2>{title}</h2></div><button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}>×</button></div>{children}</section></div>;
}

function EventForm({ event, saving, onCancel, onSave }) {
  const [title, setTitle] = useState(event?.title || "");
  const [capacity, setCapacity] = useState(event?.capacity ?? 30);
  const [status, setStatus] = useState(event?.status || "open");
  function submit(e) { e.preventDefault(); onSave({ title: title.trim(), capacity: Number(capacity), status }); }
  return <Modal title={event ? "Edit event" : "Create an event"} onClose={onCancel}><form className="event-form" onSubmit={submit}>
    <label>Event title<input autoFocus maxLength="120" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Give your event a name" /></label>
    <label>Seat capacity<input type="number" min="1" step="1" required value={capacity} onChange={(e) => setCapacity(e.target.value)} /></label>
    {event && <label>Registration status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">Open</option><option value="upcoming">Upcoming</option><option value="ongoing">Ongoing</option><option value="closed">Closed</option><option value="completed">Completed</option></select></label>}
    <p className="form-note">Event title, status and seat capacity are saved to the existing events table.</p>
    <div className="modal-actions"><button className="button button-outline" type="button" onClick={onCancel}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : event ? "Save changes" : "Create event"}</button></div>
  </form></Modal>;
}

export default function App() {
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [role, setRole] = useState(() => readStorage("campusconnect.role") || "student");
  const [activeUserId, setActiveUserId] = useState(() => readStorage("campusconnect.user") || "");
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [view, setView] = useState("events");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("title");
  const [busyEvent, setBusyEvent] = useState("");
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [attendeeEvent, setAttendeeEvent] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [attendeesLoading, setAttendeesLoading] = useState(false);
  const [attendeeError, setAttendeeError] = useState("");
  const currentUser = users.find((user) => user.id === activeUserId) || null;
  const roleUsers = users.filter((user) => roleOf(user) === role);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError("");
    try {
      const rows = await api.users();
      setUsers(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setUsersError(err.message || "Could not load accounts.");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  useEffect(() => {
    if (!usersLoading && !roleUsers.some((user) => user.id === activeUserId)) setActiveUserId(roleUsers[0]?.id || "");
  }, [role, users, usersLoading, activeUserId]);
  useEffect(() => { writeStorage("campusconnect.role", role); if (activeUserId) writeStorage("campusconnect.user", activeUserId); }, [role, activeUserId]);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const [eventRows, registrationRows] = await Promise.all([api.events(), role === "student" && activeUserId ? api.myRegistrations(activeUserId) : Promise.resolve([])]);
      setEvents(eventRows); setRegistrations(registrationRows); setError("");
    } catch (err) { setError(err.message || "Could not load events."); }
    finally { setLoading(false); }
  }, [activeUserId, role]);

  useEffect(() => {
    refresh(); const timer = window.setInterval(() => refresh(true), 15000); const onFocus = () => refresh(true);
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [refresh]);

  const filteredEvents = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return events.filter((event) => {
      const inView = view !== "registrations" || registrations.some((item) => item.event_id === event.id || item.events?.id === event.id);
      return inView && (!needle || `${event.title} ${event.organizer?.email || ""} ${event.status}`.toLowerCase().includes(needle));
    }).sort((a, b) => sort === "capacity" ? a.available_seats - b.available_seats : a.title.localeCompare(b.title));
  }, [events, query, registrations, sort, view]);
  const registeredIds = useMemo(() => new Set(registrations.map((item) => item.event_id || item.events?.id)), [registrations]);
  const totalRegistrations = events.reduce((sum, event) => sum + Number(event.registration_count || 0), 0);
  const openEvents = events.filter((event) => !isClosed(event.status) && Number(event.available_seats) > 0).length;
  const fullEvents = events.filter((event) => Number(event.available_seats) <= 0).length;

  function flash(message) { setNotice(message); window.setTimeout(() => setNotice(""), 3500); }
  function switchRole(nextRole) { setRole(nextRole); setView(nextRole === "student" ? "events" : "manage"); }
  async function register(event) {
    if (!activeUserId) return flash("Choose a student account to register.");
    setBusyEvent(event.id);
    try { await api.register(activeUserId, event.id); await refresh(true); flash("Registration saved."); }
    catch (err) { setError(err.message); } finally { setBusyEvent(""); }
  }
  async function deregister(event) {
    if (!activeUserId) return;
    setBusyEvent(event.id);
    try { await api.deregister(activeUserId, event.id); await refresh(true); flash("Registration cancelled. The seat is available again."); }
    catch (err) { setError(err.message); } finally { setBusyEvent(""); }
  }
  async function saveEvent(fields) {
    if (!activeUserId && !editor?.id) return setError("Choose an organizer account first.");
    setSaving(true);
    try {
      if (editor?.id) await api.updateEvent(editor.id, fields); else await api.createEvent({ ...fields, organizer_id: activeUserId });
      setEditor(null); await refresh(true); flash(editor?.id ? "Event updated." : "Event created.");
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  async function closeEvent(event) {
    try { await api.updateEvent(event.id, { status: "closed" }); await refresh(true); flash("Registration closed for this event."); }
    catch (err) { setError(err.message); }
  }
  async function deleteEvent() {
    if (!deleteTarget) return;
    try { await api.deleteEvent(deleteTarget.id); setDeleteTarget(null); await refresh(true); flash("Event and its registrations deleted."); }
    catch (err) { setError(err.message); }
  }
  async function showAttendees(event) {
    setAttendeeEvent(event); setAttendees([]); setAttendeeError("");
    if (role === "student") { setAttendeesLoading(false); return; }
    setAttendeesLoading(true);
    try { setAttendees(await api.eventRegistrations(event.id)); }
    catch (err) { setAttendeeError(err.message); } finally { setAttendeesLoading(false); }
  }

  const isStudent = role === "student";
  const pageTitle = view === "registrations" ? "My registrations" : view === "manage" ? "Event management" : isStudent ? "Student event discovery" : "Campus event discovery";
  return <div className="app-shell">
    <header className="topbar">
      <a href="#home" className="brand" onClick={(e) => { e.preventDefault(); setView(isStudent ? "events" : "manage"); }}><span className="brand-mark"><Icon>✦</Icon></span><span>Campus<span className="brand-light">Connect</span></span></a>
      <nav className="top-nav" aria-label="Main navigation"><button className={view === "events" ? "nav-active" : ""} onClick={() => setView("events")} type="button">Discover Events</button>{isStudent ? <button className={view === "registrations" ? "nav-active" : ""} onClick={() => setView("registrations")} type="button">My Registrations</button> : <button className={view === "manage" ? "nav-active" : ""} onClick={() => setView("manage")} type="button">Manage Events</button>}</nav>
      <div className="identity-controls"><label className="role-control"><span>Role</span><select aria-label="Switch role" value={role} onChange={(e) => switchRole(e.target.value)}><option value="student">Student</option><option value="organizer">Organizer</option></select></label><label className="user-control"><span className="user-avatar">{currentUser?.email?.slice(0, 1).toUpperCase() || "?"}</span><select aria-label="Active user" value={activeUserId} onChange={(e) => setActiveUserId(e.target.value)}><option value="">{usersLoading ? "Loading accounts…" : roleUsers.length ? "Choose account" : `No ${role} accounts`}</option>{roleUsers.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}</select><button className="account-refresh" type="button" aria-label="Reload accounts" title="Reload accounts" disabled={usersLoading} onClick={loadUsers}>↻</button></label></div>
    </header>
    <aside className="sidebar"><div className="workspace"><span className="workspace-symbol">⌂</span><div><span>Active workspace</span><strong>{isStudent ? "Student portal" : "Organizer workspace"}</strong></div></div><div className="side-nav"><button className={view === "events" ? "side-active" : ""} type="button" onClick={() => setView("events")}><Icon>◈</Icon>Discover Events</button>{isStudent ? <button className={view === "registrations" ? "side-active" : ""} type="button" onClick={() => setView("registrations")}><Icon>▤</Icon>My Registrations</button> : <button className={view === "manage" ? "side-active" : ""} type="button" onClick={() => setView("manage")}><Icon>▦</Icon>Manage Events</button>}</div><div className="semester-card"><strong>CampusConnect</strong><span>Live event workspace</span><span className="live-dot">Updated automatically</span></div></aside>
    <main className="main-content">{usersError && <div className="error-banner" role="alert"><span>Accounts could not be loaded: {usersError}</span><button type="button" onClick={loadUsers}>Retry</button></div>}
      <div className="page-heading"><div><span className="section-kicker">CAMPUS LIFE · EVENTS</span><h1>{pageTitle}</h1><p>{view === "registrations" ? "Keep track of your campus event places." : view === "events" ? "Browse campus events and check registration availability." : "Create events, manage capacity and see who has registered."}</p></div>{role === "organizer" && <button className="button button-primary create-button" onClick={() => setEditor({})} type="button"><span>＋</span> Create event</button>}</div>
      <section className="stats-grid" aria-label="Event statistics"><div className="stat-card"><div className="stat-icon icon-lilac">▦</div><span>Total events</span><strong>{events.length}</strong><small>Across this workspace</small></div><div className="stat-card"><div className="stat-icon icon-blue">♙</div><span>Total registrations</span><strong>{totalRegistrations}</strong><small>Students enrolled across events</small></div><div className="stat-card"><div className="stat-icon icon-amber">◷</div><span>Open for registration</span><strong>{openEvents}</strong><small>Events with seats available</small></div><div className="stat-card"><div className="stat-icon icon-green">✓</div><span>At capacity</span><strong>{fullEvents}</strong><small>Events with no seats left</small></div></section>
      <section className="filters" aria-label="Filter events"><label className="search-box"><Icon>⌕</Icon><input aria-label="Search events" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events by name or organizer…" /></label><label className="sort-box"><span>Sort</span><select aria-label="Sort events" value={sort} onChange={(e) => setSort(e.target.value)}><option value="title">Event name</option><option value="capacity">Fewest seats left</option></select></label><button className="refresh-button" type="button" onClick={() => refresh()} disabled={loading}><Icon>↻</Icon><span>Refresh</span></button></section>
      {error && <div className="error-banner" role="alert"><span>{error}</span><button type="button" onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}{notice && <div className="toast" role="status">{notice}</div>}
      <div className="list-heading"><div><h2>{view === "registrations" ? "Your registered events" : view === "manage" ? "All campus events" : "Available events"}</h2><span>{loading ? "Refreshing…" : `${filteredEvents.length} ${filteredEvents.length === 1 ? "event" : "events"}`}</span></div>{!loading && <span className="updated-label"><i /> Refreshes every 15 seconds</span>}</div>
      {loading ? <div className="event-grid" aria-label="Loading events">{[1, 2, 3].map((n) => <div className="skeleton-card" key={n}><div /><span /><span /><span /></div>)}</div> : filteredEvents.length ? <div className="event-grid">{filteredEvents.map((event) => <EventCard key={event.id} event={event} role={role} registered={registeredIds.has(event.id)} busy={busyEvent === event.id} onRegister={register} onDeregister={deregister} onEdit={setEditor} onClose={closeEvent} onDelete={setDeleteTarget} onAttendees={showAttendees} />)}</div> : <section className="empty-state"><span className="empty-mark">◇</span><h3>{view === "registrations" ? "No registrations yet" : query ? "No matching events" : events.length ? "No events in this view" : "No events yet"}</h3><p>{view === "registrations" ? "When you register for an event, it will appear here." : query ? "Try another search term." : role === "organizer" ? "Create the first campus event to get started." : "Check back soon for events from your campus organizers."}</p>{role === "organizer" && !query && view !== "registrations" && <button className="button button-primary" type="button" onClick={() => setEditor({})}>Create an event</button>}</section>}
      <footer className="page-footer"><span>CampusConnect</span><span>Changes refresh across open workspaces automatically.</span></footer>
    </main>
    {editor && <EventForm event={editor.id ? editor : null} saving={saving} onCancel={() => setEditor(null)} onSave={saveEvent} />}
    {deleteTarget && <Modal title="Delete this event?" onClose={() => setDeleteTarget(null)}><p className="confirm-copy">This permanently deletes <strong>{deleteTarget.title}</strong> and all of its registrations.</p><div className="modal-actions"><button className="button button-outline" type="button" onClick={() => setDeleteTarget(null)}>Keep event</button><button className="button button-danger" type="button" onClick={deleteEvent}>Delete event</button></div></Modal>}
    {attendeeEvent && <Modal title={attendeeEvent.title} wide onClose={() => setAttendeeEvent(null)}>{role === "student" ? <div className="student-detail-panel"><div><span>Organizer</span><strong>{attendeeEvent.organizer?.email || "Campus organizer"}</strong></div><div><span>Status</span><strong>{statusLabel(attendeeEvent.status)}</strong></div><div><span>Registered</span><strong>{attendeeEvent.registration_count || 0} / {attendeeEvent.capacity}</strong></div><div><span>Seats remaining</span><strong>{attendeeEvent.available_seats ?? Math.max(0, attendeeEvent.capacity - (attendeeEvent.registration_count || 0))}</strong></div></div> : <><div className="attendee-summary"><span>Registered students</span><strong>{attendees.length}</strong><small>Capacity: {attendeeEvent.capacity}</small></div>{attendeesLoading ? <p className="modal-loading">Loading student registrations…</p> : attendeeError ? <div className="error-banner" role="alert">{attendeeError}</div> : attendees.length ? <div className="attendee-list">{attendees.map((item) => <div className="attendee-row" key={item.id}><span className="attendee-avatar">{item.users?.email?.slice(0, 1).toUpperCase() || "S"}</span><span><strong>{item.users?.email || "Student"}</strong><small>Registered {item.created_at ? new Date(item.created_at).toLocaleString() : ""}</small></span><span className="attendee-role">{item.users?.role || "Student"}</span></div>)}</div> : <div className="empty-attendees">No students have registered yet.</div>}</>}</Modal>}
  </div>;
}
