import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
}));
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
      <button
        type="button"
        onClick={() =>
          addNotification("swap_requested", item, {
            actor: "seller",
            recipient: "Mia",
            requestId: "request-1",
          })
        }
      >
        Request a swap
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
  expect(screen.getAllByText('Successfully swapped "Canvas tote".')).toHaveLength(2);

  fireEvent.click(screen.getByRole("button", { name: "Request a swap" }));
  expect(screen.getByRole("status")).toHaveTextContent("interested in swapping");
});

test("persists posted and swapped notices in browser storage", () => {
  const notifications = [
    {
      id: "posted-1",
      type: "posted",
      itemName: "Canvas tote",
      seller: "Mia",
      actor: "Mia",
      recipient: "Mia",
      requestId: null,
      createdAt: "2026-01-01T10:00:00.000Z",
      readBy: [],
      dismissedBy: [],
    },
    {
      id: "swapped-1",
      type: "swapped",
      itemName: "Ceramic mug",
      seller: "Noah",
      actor: "Noah",
      recipient: "Noah",
      requestId: null,
      createdAt: "2026-01-01T09:00:00.000Z",
      readBy: [],
      dismissedBy: [],
    },
  ];

  saveNotifications(notifications);

  expect(readNotifications()).toEqual(notifications);
});

test("keeps notifications private to the account they were delivered to", () => {
  const notice = {
    id: "request-1",
    type: "swap_requested",
    itemName: "Canvas tote",
    seller: "Mia",
    actor: "seller",
    recipient: "Mia",
    requestId: "request-1",
    createdAt: "2026-01-01T10:00:00.000Z",
    readBy: [],
    dismissedBy: [],
  };
  saveNotifications([notice], "Mia");

  render(
    <NotificationProvider username="Noah">
      <NotificationFeed />
    </NotificationProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /notifications/i }));

  expect(screen.getByText("Your updates will appear here.")).toBeInTheDocument();
  expect(screen.queryByText(/interested in swapping/)).not.toBeInTheDocument();
});
