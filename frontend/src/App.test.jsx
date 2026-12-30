import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App.jsx";
import { api } from "./api.js";

vi.mock("./api.js", () => ({
  api: {
    users: vi.fn(), events: vi.fn(), myRegistrations: vi.fn(), eventRegistrations: vi.fn(),
    register: vi.fn(), deregister: vi.fn(), createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn(),
  },
}));

const student = { id: "student-1", email: "alex@student.edu", role: "student" };
const organizer = { id: "organizer-1", email: "events@campus.edu", role: "organizer" };
const event = { id: "event-1", title: "Innovation Night", organizer_id: organizer.id, organizer, capacity: 4, status: "open", registration_count: 1, available_seats: 3 };
const registration = { id: "registration-1", user_id: student.id, event_id: event.id, created_at: "2026-12-29T12:00:00Z", events: event };

beforeEach(() => {
  api.users.mockResolvedValue([student, organizer]);
  api.events.mockResolvedValue([event]);
  api.myRegistrations.mockResolvedValue([]);
  api.eventRegistrations.mockResolvedValue([{ ...registration, users: student }]);
  api.register.mockResolvedValue({ registration });
  api.deregister.mockResolvedValue({ registration });
  api.createEvent.mockResolvedValue({ ...event, id: "event-2" });
  api.updateEvent.mockResolvedValue(event);
  api.deleteEvent.mockResolvedValue({ deleted: true });
});
afterEach(() => cleanup());

async function chooseRole(user, role) {
  await user.selectOptions(screen.getByLabelText("Switch role"), role);
  if (role === "organizer") await waitFor(() => expect(screen.getByLabelText("Active user")).toHaveValue(organizer.id));
  else await waitFor(() => expect(screen.getByLabelText("Active user")).toHaveValue(student.id));
}

async function chooseOrganizer(user) {
  render(<App />);
  await screen.findByRole("heading", { name: "Innovation Night" });
  await chooseRole(user, "organizer");
}

describe("CampusConnect workflows", () => {
  it("browses live events and submits a student registration", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Innovation Night" });
    await chooseRole(user, "student");
    expect(screen.getByText("3 seats left · 4 total")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Register" }));
    await waitFor(() => expect(api.register).toHaveBeenCalledWith(student.id, event.id));
    expect(await screen.findByRole("status")).toHaveTextContent("Registration saved");
  });

  it("shows a student's registrations and lets them deregister", async () => {
    const user = userEvent.setup();
    api.myRegistrations.mockResolvedValue([registration]);
    render(<App />);
    await chooseRole(user, "student");
    await user.click(screen.getAllByRole("button", { name: "My Registrations" })[0]);
    expect(await screen.findByRole("heading", { name: "Innovation Night" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Registered · Cancel" }));
    await waitFor(() => expect(api.deregister).toHaveBeenCalledWith(student.id, event.id));
  });

  it("lets organizers create an event using their selected database user", async () => {
    const user = userEvent.setup();
    await chooseOrganizer(user);
    await user.click(screen.getByRole("button", { name: /Create event/ }));
    await user.type(screen.getByLabelText("Event title"), "Robotics showcase");
    await user.clear(screen.getByLabelText("Seat capacity"));
    await user.type(screen.getByLabelText("Seat capacity"), "28");
    await user.click(screen.getByRole("button", { name: "Create event" }));
    await waitFor(() => expect(api.createEvent).toHaveBeenCalledWith({ title: "Robotics showcase", capacity: 28, status: "open", organizer_id: organizer.id }));
  });

  it("lets organizers edit, close and delete an event", async () => {
    const user = userEvent.setup();
    await chooseOrganizer(user);
    await user.click(screen.getByRole("button", { name: "Edit event" }));
    await user.clear(screen.getByLabelText("Event title"));
    await user.type(screen.getByLabelText("Event title"), "Updated Innovation Night");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(api.updateEvent).toHaveBeenCalledWith(event.id, expect.objectContaining({ title: "Updated Innovation Night" })));
    await user.click(screen.getByRole("button", { name: "Close", exact: true }));
    await waitFor(() => expect(api.updateEvent).toHaveBeenCalledWith(event.id, { status: "closed" }));
    await user.click(screen.getByRole("button", { name: "Delete", exact: true }));
    await user.click(screen.getByRole("button", { name: "Delete event" }));
    await waitFor(() => expect(api.deleteEvent).toHaveBeenCalledWith(event.id));
  });

  it("shows registered student details to an organizer", async () => {
    const user = userEvent.setup();
    await chooseOrganizer(user);
    await user.click(screen.getByRole("button", { name: "Registered students" }));
    expect(await screen.findByRole("dialog", { name: event.title })).toBeInTheDocument();
    expect(await screen.findByText(student.email)).toBeInTheDocument();
    expect(api.eventRegistrations).toHaveBeenCalledWith(event.id);
  });

  it("shows student event details without exposing the attendee list", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Innovation Night" });
    await chooseRole(user, "student");
    await user.click(screen.getByRole("button", { name: "Event details" }));
    expect(await screen.findByRole("dialog", { name: event.title })).toBeInTheDocument();
    expect(screen.getByText("Seats remaining")).toBeInTheDocument();
    expect(api.eventRegistrations).not.toHaveBeenCalled();
  });

  it("blocks registration buttons for full and closed events", async () => {
    const user = userEvent.setup();
    api.events.mockResolvedValue([
      { ...event, id: "full-event", title: "Full event", capacity: 1, registration_count: 1, available_seats: 0 },
      { ...event, id: "closed-event", title: "Closed event", status: "closed" },
    ]);
    render(<App />);
    await chooseRole(user, "student");
    expect(await screen.findByRole("button", { name: "Full" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Registration closed" })).toBeDisabled();
  });

  it("keeps account selection available and retries a failed account load", async () => {
    const user = userEvent.setup();
    api.users.mockRejectedValueOnce(new Error("Users request failed"));
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Users request failed");
    expect(screen.getByLabelText("Active user")).not.toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Reload accounts" }));
    await waitFor(() => expect(screen.getByLabelText("Active user")).toHaveValue(student.id));
  });

  it("opens the event discovery view from organizer management", async () => {
    const user = userEvent.setup();
    await chooseOrganizer(user);
    expect(screen.getByRole("heading", { name: "Event management" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Discover Events" })[0]);
    expect(screen.getByRole("heading", { name: "Campus event discovery" })).toBeInTheDocument();
  });});
