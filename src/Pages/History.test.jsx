import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
jest.mock("react-router-dom", () => ({
  Link: function Link({ to, children, ...props }) {
    return require("react").createElement("a", { href: to, ...props }, children);
  },
}));
import History from "./History";

test("shows all transactions by default and filters to the selected date range", () => {
  const now = Date.now();
  const transactions = [
    {
      id: "recent",
      itemId: "1",
      itemName: "Recent tote",
      seller: "Mia",
      type: "swapped",
      completedAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "older",
      itemId: "2",
      itemName: "Older books",
      seller: "Noah",
      type: "swapped",
      completedAt: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];

  render(
    <History transactions={transactions} />,
  );

  expect(screen.getByText("Recent tote")).toBeInTheDocument();
  expect(screen.getByText("Older books")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Past 7 days" }));
  expect(screen.getByText("Recent tote")).toBeInTheDocument();
  expect(screen.queryByText("Older books")).not.toBeInTheDocument();
});
