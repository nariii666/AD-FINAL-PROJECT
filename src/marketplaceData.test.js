import { initialListings, readListings, writeListings } from "./marketplaceData";

afterEach(() => {
  localStorage.clear();
});

test("persists one listing source with updated comments and availability", () => {
  const listing = initialListings.find((item) => item.id === "community-1");
  const updated = {
    ...listing,
    status: "swapped",
    exchangeStatus: "swapped",
    comments: [
      ...listing.comments,
      {
        id: "new-comment",
        author: "Taylor",
        initials: "T",
        text: "Interested!",
        replies: [],
      },
    ],
  };

  expect(writeListings([updated])).toBe(true);
  expect(readListings()).toEqual([updated]);
});

test("contains the seeded marketplace and community items in the same store", () => {
  const listings = readListings();

  expect(listings.some((item) => item.id === "1" && item.name === "Knife Sets")).toBe(true);
  expect(
    listings.some(
      (item) => item.id === "community-1" && item.name === "Ceramic dinnerware set",
    ),
  ).toBe(true);
});
