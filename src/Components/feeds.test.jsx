import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import NotificationFeed, {
  NotificationProvider,
  readNotifications,
  saveNotifications,
  useNotifications,
} from "./feeds";

afterEach(() => {
  jest.useRealTimers();
  localStorage.clear();
});

function NotificationFeedHarness() {
  const { addNotification } = useNotifications();
  const item = { id: "1", name: "Canvas tote", seller: "Mia" };

  return (
    <>
      <button type="button" onClick={() => addNotification("posted", item)}>
        Post an item
      </button>
      <button type="button" onClick={() => addNotification("swapped", item)}>
        Complete a swap
      </button>
      <NotificationFeed />
    </>
  );
}

test("shows the posted-item toast for five seconds and lists stored notices", () => {
  jest.useFakeTimers();
  render(
    <NotificationProvider>
      <NotificationFeedHarness />
    </NotificationProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Post an item" }));
  expect(screen.getByRole("status")).toHaveTextContent("Canvas tote");
  act(() => jest.advanceTimersByTime(4999));
  expect(screen.getByRole("status")).toBeInTheDocument();
  act(() => jest.advanceTimersByTime(1));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Complete a swap" }));
  fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
  expect(screen.getByText(/posted "Canvas tote"/)).toBeInTheDocument();
  expect(screen.getByText('Successfully swapped "Canvas tote".')).toBeInTheDocument();
});

test("persists posted and swapped notices in browser storage", () => {
  const notifications = [
    {
      id: "posted-1",
      type: "posted",
      itemName: "Canvas tote",
      seller: "Mia",
      createdAt: "2026-01-01T10:00:00.000Z",
    },
    {
      id: "swapped-1",
      type: "swapped",
      itemName: "Ceramic mug",
      seller: "Noah",
      createdAt: "2026-01-01T09:00:00.000Z",
    },
  ];

  saveNotifications(notifications);

  expect(readNotifications()).toEqual(notifications);
});
