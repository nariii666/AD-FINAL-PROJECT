import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
jest.mock("react-router-dom", () => ({
  Link: function Link({ to, children, ...props }) {
    return require("react").createElement("a", { href: to, ...props }, children);
  },
  useLocation: () => ({
    state: {
      swapRequested: true,
      itemName: "Ceramic mug",
      requestId: "request-1",
      requestedBy: "seller",
    },
  }),
  useNavigate: () => jest.fn(),
  useParams: () => ({ username: "Mia" }),
}));

import Inbox from "./inbox";
import { NotificationProvider, readNotifications } from "./feeds";

afterEach(() => {
  localStorage.clear();
});

test("opens an item conversation, sends a proposal, and notifies the other account", async () => {
  localStorage.setItem("swapora-user", "seller");
  render(
    <NotificationProvider username="seller">
      <Inbox />
    </NotificationProvider>,
  );

  expect(
    await screen.findByText('seller is interested in swapping for "Ceramic mug".'),
  ).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Message Mia"), {
    target: { value: "Is the mug still available?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(screen.getByText("Is the mug still available?")).toBeInTheDocument();
  await waitFor(() => {
    expect(readNotifications("Mia").some((notice) => notice.type === "message")).toBe(true);
  });

  fireEvent.click(screen.getAllByText("Propose a swap")[0]);
  fireEvent.change(screen.getByLabelText("Item you offer"), {
    target: { value: "Canvas tote" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send swap proposal" }));
  expect(screen.getByText(/offer Canvas tote for Ceramic mug/)).toBeInTheDocument();
});
