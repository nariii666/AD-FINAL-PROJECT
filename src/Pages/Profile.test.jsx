import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Profile from "./Profile";
import { getProfile, updateProfile } from "../api";

jest.mock("react-router-dom", () => ({
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
  useParams: () => ({}),
}));

jest.mock("../api", () => ({
  getProfile: jest.fn(),
  getUserProfile: jest.fn(),
  rateUserProfile: jest.fn(),
  updateProfile: jest.fn(),
}));

jest.mock("../Components/Sidebar", () => () => null);

test("shows a member's listing photo, description, commenters, and replies", async () => {
  getProfile.mockResolvedValue({
    id: 15,
    name: "Gabbi",
    bio: "Sharing good finds.",
    items: [{
      id: 27,
      name: "Blue backpack",
      category: "Bags",
      description: "A clean backpack with lots of room.",
      image: "https://cdn.example.test/backpack.png",
      photo_description: "Blue backpack viewed from the front",
      status: "available",
      comments: [{
        id: 8,
        author: "Alex Trader",
        text: "Could I swap for a book?",
        replies: [{ id: 9, author: "Gabbi", text: "Yes, message me." }],
      }],
    }],
  });

  render(<Profile user={{ id: 15, name: "Gabbi" }} />);

  expect(await screen.findByRole("img", { name: "Blue backpack viewed from the front" }))
    .toHaveAttribute("src", "https://cdn.example.test/backpack.png");
  expect(screen.getByText("A clean backpack with lots of room.")).toBeInTheDocument();
  expect(screen.getByText("Alex Trader")).toBeInTheDocument();
  expect(screen.getByText("Could I swap for a book?")).toBeInTheDocument();
  expect(screen.getByText("Yes, message me.")).toBeInTheDocument();
});

test("lets a member upload and save a profile picture", async () => {
  getProfile.mockResolvedValue({ id: 15, name: "Gabbi", bio: "Sharing good finds.", avatar: "", items: [] });
  updateProfile.mockResolvedValue({
    id: 15,
    name: "Gabbi",
    bio: "Sharing good finds.",
    avatar: "/uploads/gabbi.png",
  });

  const { container } = render(<Profile user={{ id: 15, name: "Gabbi" }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Change your profile picture" }));
  fireEvent.change(screen.getByLabelText("Choose a profile picture"), {
    target: {
      files: [new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "gabbi.png", { type: "image/png" })],
    },
  });

  expect(await screen.findByAltText("Preview of your profile")).toHaveAttribute("src", expect.stringContaining("data:image/png;base64,"));
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({
    name: "Gabbi",
    bio: "Sharing good finds.",
    avatar: expect.stringContaining("data:image/png;base64,"),
  })));
  await waitFor(() => expect(container.querySelector(".profile-avatar img"))
    .toHaveAttribute("src", expect.stringContaining("/uploads/gabbi.png")));
});
