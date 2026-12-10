import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
jest.mock("react-router-dom", () => ({
  Link: function Link({ to, children, ...props }) {
    return require("react").createElement("a", { href: to, ...props }, children);
  },
}));
import SwaporaHome from "./homepage";

test("keeps the signed-in account visible on the browse page", () => {
  const onLogout = jest.fn();

  render(
    <SwaporaHome
      username="Mia"
      isAuthenticated
      onLogout={onLogout}
    />,
  );

  expect(screen.getByText("Hi, Mia")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Marketplace" })).toHaveAttribute(
    "href",
    "/marketplace",
  );
  expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Log out" }));
  expect(onLogout).toHaveBeenCalledTimes(1);
});
