import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MarketplaceProvider, useMarketplace } from "./MarketplaceContext";
import { getItems, updateItem } from "./api";

jest.mock("./api", () => ({
  addCommentReply: jest.fn(),
  addItemComment: jest.fn(),
  createItem: jest.fn(),
  deleteComment: jest.fn(),
  deleteItem: jest.fn(),
  getItems: jest.fn(),
  updateItem: jest.fn(),
}));

jest.mock("socket.io-client", () => ({ io: jest.fn() }));

function ListingEditorProbe() {
  const { listings, updateListing, refreshListings } = useMarketplace();
  return (
    <div>
      <button
        type="button"
        onClick={() => updateListing("4", {
          description: "Updated description",
          image: "/uploads/new-photo.png",
          photoDescription: "Orange basketball",
        })}
      >
        Save listing
      </button>
      <button type="button" onClick={refreshListings}>Reload listings</button>
      <p>{listings[0]?.description}</p>
    </div>
  );
}

describe("listing edits", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const original = {
      id: 4,
      owner_id: 12,
      owner_name: "Mika Santos",
      name: "Basketball",
      description: "Original description",
      category: "Sports",
      condition: "Good",
      image: "/uploads/old-photo.png",
      photo_description: "Old basketball photo",
      status: "available",
      comments: [],
    };
    const updated = {
      ...original,
      description: "Updated description",
      image: "/uploads/new-photo.png",
      photo_description: "Orange basketball",
    };
    getItems.mockResolvedValueOnce([original]).mockResolvedValueOnce([updated]);
    updateItem.mockResolvedValue({
      id: 4,
      owner_id: 12,
      owner_name: "Mika Santos",
      name: "Basketball",
      description: "Updated description",
      category: "Sports",
      condition: "Good",
      image: "/uploads/new-photo.png",
      photo_description: "Orange basketball",
      status: "available",
      comments: [],
    });
  });

  test("saves the edited text, photo, and accessible photo description", async () => {
    render(
      <MarketplaceProvider>
        <ListingEditorProbe />
      </MarketplaceProvider>,
    );

    await screen.findByText("Original description");
    fireEvent.click(screen.getByRole("button", { name: "Save listing" }));

    await waitFor(() => expect(updateItem).toHaveBeenCalledWith("4", {
      name: "Basketball",
      description: "Updated description",
      category: "Sports",
      condition: "Good",
      image: "/uploads/new-photo.png",
      photoDescription: "Orange basketball",
    }));
    expect(await screen.findByText("Updated description")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reload listings" }));
    expect(await screen.findByText("Updated description")).toBeInTheDocument();
    expect(getItems).toHaveBeenCalledTimes(2);
  });
});
