import seedListings from "./listings";

const STORAGE_KEY = "swapora-listings";
const feedColors = {
  peach: "from-rose-100 to-orange-100",
  sage: "from-emerald-100 to-lime-100",
  lavender: "from-violet-100 to-fuchsia-100",
};

export function resolveImageUrl(image) {
  if (typeof image !== "string" || !image.startsWith("/uploads/")) return image || "";
  const apiOrigin = (process.env.REACT_APP_API_URL || "http://localhost:3001/api")
    .replace(/\/api\/?$/, "");
  return `${apiOrigin}${image}`;
}

const communityListings = [
  {
    id: "community-1",
    owner: "Mia Santos",
    category: "Home & Kitchen",
    title: "A little upgrade for your kitchen?",
    about:
      "Gently used ceramic dinnerware set with four plates and bowls, in great condition and ready for its next meal.",
    item: "Ceramic dinnerware set",
    condition: "Very good",
    location: "Kalibo, Aklan",
    lookingFor: ["Indoor plants", "Cookbooks", "Open to offers"],
    emoji: "🍽️",
    comments: [
      {
        id: "community-1-comment-1",
        author: "Jamie Lee",
        initials: "JL",
        text: "These are lovely! Are all four bowls included?",
        replies: [],
      },
    ],
  },
  {
    id: "community-2",
    owner: "Noah Reyes",
    category: "Books",
    title: "Help these books find a new shelf",
    about:
      "Finished reading these favorites and would love to pass them on. They’re clean, complete, and perfect for a weekend read.",
    item: "Three contemporary novels",
    condition: "Good",
    location: "New Washington, Aklan",
    lookingFor: ["Puzzles", "Board games", "Open to offers"],
    emoji: "📚",
    comments: [],
  },
  {
    id: "community-3",
    owner: "Ava Cruz",
    category: "Gardening",
    title: "Cuttings ready to grow in a new home",
    about:
      "Healthy pothos cuttings, easy to care for and a cheerful way to add some green to your space.",
    item: "Pothos plant cuttings",
    condition: "Healthy",
    location: "Estancia, Aklan",
    lookingFor: ["Small pots", "Herb seeds", "Open to offers"],
    emoji: "🪴",
    comments: [
      {
        id: "community-3-comment-1",
        author: "Sam Rivera",
        initials: "SR",
        text: "I have a couple of small terracotta pots to swap!",
        replies: [],
      },
      {
        id: "community-3-comment-2",
        author: "Ava Cruz",
        initials: "AC",
        text: "That sounds perfect. Let’s work out a swap.",
        replies: [],
      },
    ],
  },
];

const marketplaceListings = [
  {
    id: "market-1",
    name: "Handmade ceramic mug",
    category: "Home & Living",
    description:
      "A one of a kind, hand-glazed mug made for slow mornings. Local pickup or delivery available.",
    owner: "Mia Santos",
    location: "Quezon City",
    emoji: "☕",
    color: "peach",
    comments: [],
  },
  {
    id: "market-2",
    name: "Everyday canvas tote",
    category: "Bags & Accessories",
    description:
      "Sturdy canvas tote with an inside pocket. Fits your daily essentials, books, and market finds.",
    owner: "Theo Garcia",
    location: "Makati City",
    emoji: "👜",
    color: "sage",
    comments: [],
  },
  {
    id: "market-3",
    name: "Golden hour plant set",
    category: "Plants & Garden",
    description:
      "Two easy-care indoor plants in handmade pots. Great for a bright desk or windowsill.",
    owner: "Nina Flores",
    location: "Pasig City",
    emoji: "🪴",
    color: "lavender",
    comments: [],
  },
];

export function normalizeListing(item) {
  const isCommunityPost = Boolean(item.item);
  const name = isCommunityPost ? item.item : item.name;
  const owner = item.owner || item.seller || item.owner_name || "Swapora member";
  const initials = owner
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return {
    ...item,
    id: String(item.id),
    ownerId: item.ownerId ?? item.owner_id ?? null,
    name,
    title: item.title || name,
    about: item.about || item.description || "",
    description: item.description || item.about || "",
    owner,
    seller: owner,
    initials: item.initials || initials,
    posted: item.posted || "Recently",
    condition: item.condition || "Good condition",
    location: item.location || "Location not provided",
    imageUrl: resolveImageUrl(item.imageUrl || item.image || ""),
    photoDescription: item.photoDescription || item.photo_description || "",
    category: item.category || "Other",
    emoji: item.emoji || "✨",
    color: item.color || "from-emerald-100 to-lime-100",
    feedColor:
      item.feedColor ||
      (typeof item.color === "string" && item.color.startsWith("from-")
        ? item.color
        : feedColors[item.color] || "from-emerald-100 to-lime-100"),
    images: Array.isArray(item.images) ? item.images : [item.emoji || "✨"],
    wantedInExchange: Array.isArray(item.wantedInExchange)
      ? item.wantedInExchange
      : Array.isArray(item.lookingFor)
        ? item.lookingFor
        : ["Open to offers"],
    lookingFor: Array.isArray(item.lookingFor)
      ? item.lookingFor
      : Array.isArray(item.wantedInExchange)
        ? item.wantedInExchange
        : ["Open to offers"],
    comments: (Array.isArray(item.comments) ? item.comments : []).map((comment) => {
      const author =
        typeof comment.author === "string" ? comment.author : "Swapora member";
      return {
        ...comment,
        id: String(comment.id),
        author,
        initials:
          comment.initials ||
          author
            .split(/\s+/)
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase(),
        replies: Array.isArray(comment.replies) ? comment.replies : [],
      };
    }),
    status: item.status || "available",
    exchangeStatus: item.status || "available",
    item: name,
  };
}

export const initialListings = [
  ...seedListings,
  ...marketplaceListings,
  ...communityListings,
].map(normalizeListing);

function isListing(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.owner === "string" &&
    (value.status === "available" || value.status === "swapped") &&
    Array.isArray(value.comments)
  );
}

export function readListings() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return initialListings;
    const records = JSON.parse(stored);
    if (!Array.isArray(records)) {
      throw new TypeError("Saved Swapora listings must be an array.");
    }
    return records.filter(isListing).map(normalizeListing);
  } catch (error) {
    console.error("Could not load Swapora listings.", error);
    return initialListings;
  }
}

export function writeListings(records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch (error) {
    console.error("Could not save Swapora listings.", error);
    return false;
  }
}
