import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { normalizeListing, readListings, writeListings } from "./marketplaceData";

const MarketplaceContext = createContext(null);

export function MarketplaceProvider({ children }) {
  const [listings, setListings] = useState(readListings);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    setStorageError(!writeListings(listings));
  }, [listings]);

  useEffect(() => {
    function syncListings(event) {
      if (event.key !== "swapora-listings" && event.key !== null) return;
      setListings(readListings());
    }
    window.addEventListener("storage", syncListings);
    return () => window.removeEventListener("storage", syncListings);
  }, []);

  const value = useMemo(
    () => ({
      listings,
      addListing(listing) {
        setListings((current) => [normalizeListing(listing), ...current]);
      },
      updateListing(listingId, update) {
        setListings((current) =>
          current.map((listing) =>
            listing.id === String(listingId) ? update(listing) : listing,
          ),
        );
      },
      addComment(listingId, comment) {
        setListings((current) =>
          current.map((listing) =>
            listing.id === String(listingId)
              ? { ...listing, comments: [...listing.comments, comment] }
              : listing,
          ),
        );
      },
      addReply(listingId, commentId, reply) {
        setListings((current) =>
          current.map((listing) =>
            listing.id !== String(listingId)
              ? listing
              : {
                  ...listing,
                  comments: listing.comments.map((comment) =>
                    comment.id !== String(commentId)
                      ? comment
                      : { ...comment, replies: [...(comment.replies || []), reply] },
                  ),
                },
          ),
        );
      },
      storageError,
    }),
    [listings, storageError],
  );

  return (
    <MarketplaceContext.Provider value={value}>
      {children}
      {storageError && (
        <p
          className="fixed bottom-4 left-4 z-50 max-w-sm rounded-lg bg-rose-800 px-4 py-3 text-sm font-semibold text-white shadow-lg"
          role="alert"
        >
          Changes could not be saved in this browser. Check available storage and try again.
        </p>
      )}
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
