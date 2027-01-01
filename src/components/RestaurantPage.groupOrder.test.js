import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  getFineDineTableContext,
  getRestaurantBySlug,
  inviteFineDineGroupGuest,
} from "../api/restaurantApi";
import { setStoredFineDineGuest } from "../utils/fineDineGuestStorage";
import RestaurantPage from "./RestaurantPage";

jest.mock("../api/restaurantApi", () => ({
  getFineDineTableContext: jest.fn(),
  getRestaurantBySlug: jest.fn(),
  inviteFineDineGroupGuest: jest.fn(),
}));
jest.mock("./support/WhatsAppChatButton", () => () => null);
jest.mock("./TableRequestActions", () => () => null);

const host = { id: "host-1", name: "Jamie", phone: "5551234", role: "host" };
const guest = { id: "guest-1", name: "Taylor", role: "guest" };
const session = { id: "session-1", hostName: host.name, guests: [host, guest] };

const openTableMenu = () => act(async () => {
  render(
    <MemoryRouter initialEntries={["/qr/test-table"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/qr/:slug" element={<RestaurantPage />} />
      </Routes>
    </MemoryRouter>
  );
});

beforeEach(() => {
  getRestaurantBySlug.mockResolvedValue({
    restaurant: { name: "Test restaurant" },
    categories: [],
    context: { isFineDining: true, tableNo: "1" },
  });
});

afterEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
});

test("introduces group ordering on the first QR visit before seating", async () => {
  getFineDineTableContext.mockResolvedValue({ session: null, requiresSeating: true });
  await openTableMenu();

  const card = within(await screen.findByRole("region", { name: "Order together" }));
  expect(card.getByText(/one shared bill/i)).toBeVisible();
  expect(card.getByText(/after seating is confirmed/i)).toBeVisible();
  expect(card.queryByRole("button", { name: /invite/i })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Request seating code" })).toBeVisible();
});

test("lets the seated host invite guests from the main menu", async () => {
  setStoredFineDineGuest("test-table", { guestId: host.id, phone: host.phone });
  getFineDineTableContext.mockResolvedValue({ session: { ...session, guests: [host] } });
  inviteFineDineGroupGuest.mockImplementation(async () => {
    getFineDineTableContext.mockResolvedValue({
      session: { ...session, guests: [host], invites: [{ email: "guest@example.test", status: "pending" }] },
    });
    return {};
  });
  await openTableMenu();

  const card = within(await screen.findByRole("region", { name: "Order together" }));
  fireEvent.click(card.getByRole("button", { name: "Invite guests" }));
  fireEvent.change(card.getByRole("textbox", { name: /guest’s email/i }), { target: { value: "guest@example.test" } });
  await act(async () => {
    fireEvent.click(card.getByRole("button", { name: "Send invite" }));
  });

  expect(await card.findByRole("status")).toHaveTextContent("Invite sent to guest@example.test.");
  expect(card.getByText("Invites pending")).toBeVisible();
  expect(inviteFineDineGroupGuest).toHaveBeenCalledWith("test-table", {
    email: "guest@example.test",
    guestPhone: host.phone,
  });
});

test("shows who manages the shared bill to an invited guest", async () => {
  setStoredFineDineGuest("test-table", { guestId: guest.id });
  getFineDineTableContext.mockResolvedValue({ session });
  await openTableMenu();

  const card = within(await screen.findByRole("region", { name: "Order together" }));
  expect(card.getByText(/Jamie manages the shared bill/i)).toBeVisible();
  expect(card.queryByRole("button", { name: /invite/i })).not.toBeInTheDocument();
});
