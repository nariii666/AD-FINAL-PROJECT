import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  addCommentReply as createCommentReply,
  addItemComment,
  createItem,
  deleteComment as removeComment,
  deleteItem,
  getItems,
  updateItem as saveItem,
} from "./api";
import { normalizeListing } from "./marketplaceData";
import { io } from "socket.io-client";

const MarketplaceContext = createContext(null);

export function MarketplaceProvider({ children, user }) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshListings = useCallback(async () => {
    setLoading(true);
    try {
      const records = await getItems();
      setListings(records.map(normalizeListing));
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshListings();
  }, [refreshListings]);

  useEffect(() => {
    if (!user) return undefined;
    const socketUrl = (process.env.REACT_APP_API_URL || "http://localhost:3001/api")
      .replace(/\/api\/?$/, "");
    const socket = io(socketUrl, {
      auth: { token: localStorage.getItem("token") },
      reconnection: true,
    });
    socket.on("new_item", refreshListings);
    socket.on("item_updated", refreshListings);
    socket.on("item_deleted", refreshListings);
    return () => socket.disconnect();
  }, [refreshListings, user]);

  const value = useMemo(
    () => ({
      listings,
      loading,
      error,
      refreshListings,
      async addListing(listing) {
        const created = normalizeListing(await createItem({
          name: listing.name,
          description: listing.description,
          category: listing.category,
          condition: listing.condition || "Good",
          image: listing.imageUrl,
          photoDescription: listing.photoDescription,
        }));
        setListings((current) => [created, ...current]);
        return created;
      },
      async updateListing(listingId, changes) {
        const existing = listings.find((listing) => listing.id === String(listingId));
        if (!existing) throw new Error("Listing not found.");
        const saved = normalizeListing(await saveItem(listingId, {
          name: existing.name,
          description: changes.description ?? existing.description,
          category: existing.category,
          condition: existing.condition || "Good",
          image: changes.image ?? existing.imageUrl,
          photoDescription: changes.photoDescription ?? existing.photoDescription ?? "",
        }));
        setListings((current) =>
          current.map((listing) =>
            listing.id === String(listingId) ? saved : listing,
          ),
        );
        return saved;
      },
      async addComment(listingId, comment) {
        const created = await addItemComment(listingId, comment.text);
        const normalized = {
          ...created,
          id: String(created.id),
          author: created.author || created.author_name || "Swapora member",
          initials: (created.author || created.author_name || "SM")
            .split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
          replies: [],
        };
        setListings((current) =>
          current.map((listing) =>
            listing.id === String(listingId)
              ? { ...listing, comments: [...listing.comments, normalized] }
              : listing,
          ),
        );
      },
      async deleteListing(listingId) {
        await deleteItem(listingId);
        setListings((current) =>
          current.filter((listing) => listing.id !== String(listingId)),
        );
      },
      async deleteComment(listingId, commentId) {
        await removeComment(commentId);
        setListings((current) =>
          current.map((listing) =>
            listing.id !== String(listingId)
              ? listing
              : {
                  ...listing,
                  comments: listing.comments.filter(
                    (comment) => comment.id !== String(commentId),
                  ),
                },
          ),
        );
      },
      async deleteReply(listingId, commentId, replyId) {
        await removeComment(replyId);
        setListings((current) =>
          current.map((listing) =>
            listing.id !== String(listingId)
              ? listing
              : {
                  ...listing,
                  comments: listing.comments.map((comment) =>
                    comment.id !== String(commentId)
                      ? comment
                      : {
                          ...comment,
                          replies: (comment.replies || []).filter(
                            (reply) => reply.id !== String(replyId),
                          ),
                        },
                  ),
                },
          ),
        );
      },
      async addReply(listingId, commentId, reply) {
        const created = await createCommentReply(commentId, reply.text);
        const normalized = {
          ...created,
          id: String(created.id),
          author: created.author || created.author_name || "Swapora member",
        };
        setListings((current) =>
          current.map((listing) =>
            listing.id !== String(listingId)
              ? listing
              : {
                  ...listing,
                  comments: listing.comments.map((comment) =>
                    comment.id !== String(commentId)
                      ? comment
                      : { ...comment, replies: [...(comment.replies || []), normalized] },
                  ),
                },
          ),
        );
      },
    }),
    [error, listings, loading, refreshListings],
  );

  return (
    <MarketplaceContext.Provider value={value}>
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const context = useContext(MarketplaceContext);
  if (!context) {
    throw new Error("useMarketplace must be used within a MarketplaceProvider.");
  }
  return context;
}
