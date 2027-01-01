import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createFineDineTableRequest, getFineDineTableRequestStatus } from "../api/restaurantApi";
import { playOrderUpdateSound } from "../utils/orderNotificationSound";
import TableRequestActions from "./TableRequestActions";

jest.mock("../api/restaurantApi", () => ({
  createFineDineTableRequest: jest.fn(),
  getFineDineTableRequestStatus: jest.fn(),
}));
jest.mock("../hooks/useOrderStatusSoundUnlock", () => ({ useOrderStatusSoundUnlock: jest.fn() }));
jest.mock("../utils/orderNotificationSound", () => ({ playOrderUpdateSound: jest.fn() }));

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  sessionStorage.clear();
});

test("keeps a request pending until staff mark it done and alerts only once", async () => {
  jest.useFakeTimers();
  createFineDineTableRequest.mockResolvedValue({ request: { id: "request-1" } });
  getFineDineTableRequestStatus
    .mockRejectedValueOnce(new Error("Network unavailable"))
    .mockResolvedValueOnce("open")
    .mockResolvedValue("acked");

  const onCompleted = jest.fn();
  const panel = (
    <TableRequestActions slug="table-1" sessionId="session-1" guestId="guest-1" onCompleted={onCompleted} />
  );
  const { unmount } = render(panel);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Request water" }));
  });
  expect(screen.getByText("Pending")).toBeVisible();

  const poll = () => act(async () => jest.advanceTimersByTime(4000));
  await poll();
  await poll();
  expect(screen.getByText("Pending")).toBeVisible();
  expect(playOrderUpdateSound).not.toHaveBeenCalled();

  await poll();
  expect(screen.getByText("Completed")).toBeVisible();
  expect(onCompleted).toHaveBeenCalledWith("Completed request for water.");
  expect(playOrderUpdateSound).toHaveBeenCalledTimes(1);

  unmount();
  render(panel);
  await poll();
  expect(screen.getByText("Completed")).toBeVisible();
  expect(onCompleted).toHaveBeenCalledTimes(1);
  expect(playOrderUpdateSound).toHaveBeenCalledTimes(1);
  expect(getFineDineTableRequestStatus).toHaveBeenCalledTimes(3);
});
