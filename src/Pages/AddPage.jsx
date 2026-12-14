import { useState } from "react";
import { useMarketplace } from "../MarketplaceContext";
import Sidebar from "../Components/Sidebar";
import "./addpage.css";

const supportedImageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export default function AddPage({
  username = "seller",
  userId,
  onLogout,
  onSwapRequest,
  onItemPosted,
}) {
  const {
    listings: products,
    addListing,
    updateListing,
    addComment: addListingComment,
    addReply: addListingReply,
    deleteListing,
    deleteComment,
    deleteReply,
  } = useMarketplace();
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [componentError, setComponentError] = useState("");
  const [editingListingId, setEditingListingId] = useState(null);
  const [editDescription, setEditDescription] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editPhotoDescription, setEditPhotoDescription] = useState("");
  const [editPhotoError, setEditPhotoError] = useState("");

  function isOwnedByCurrentUser(record) {
    const ownsById =
      userId != null &&
      record.user_id != null &&
      String(record.user_id) === String(userId);
    const ownsByName =
      typeof record.author === "string" &&
      record.author.trim().toLowerCase() === username.trim().toLowerCase();
    return ownsById || ownsByName;
  }

  function updateDraft(setter, key, value) {
    setter((current) => ({ ...current, [key]: value }));
  }

  async function addComment(productId, event) {
    event.preventDefault();
    const text = commentDrafts[productId]?.trim();
    if (!text) return;
    try {
      await addListingComment(productId, { author: username, text });
      updateDraft(setCommentDrafts, productId, "");
      setComponentError("");
    } catch (error) {
      setComponentError(error.message);
    }
  }

  async function addReply(productId, commentId, event) {
    event.preventDefault();
    const key = `${productId}-${commentId}`;
    const text = replyDrafts[key]?.trim();
    if (!text) return;
    try {
      await addListingReply(productId, commentId, { author: username, text });
      updateDraft(setReplyDrafts, key, "");
      setComponentError("");
    } catch (error) {
      setComponentError(error.message);
    }
  }

  async function removeListing(productId) {
    if (!window.confirm("Delete this post? This action cannot be undone.")) return;
    try {
      await deleteListing(productId);
      setComponentError("");
    } catch (error) {
      setComponentError(error.message);
    }
  }

  function beginEdit(product) {
    setEditingListingId(product.id);
    setEditDescription(product.description || "");
    setEditImage(product.imageUrl || "");
    setEditPhotoDescription(product.photoDescription || "");
    setEditPhotoError("");
    setComponentError("");
  }

  function handleEditPhotoChange(event) {
    const file = event.target.files?.[0];
    setEditPhotoError("");
    if (!file) return;
    if (!supportedImageTypes.includes(file.type)) {
      setEditPhotoError("Choose a PNG, JPEG, WebP, or GIF image.");
      event.target.value = "";
      return;
    }
    if (file.size > 700 * 1024) {
      setEditPhotoError("Choose an image smaller than 700 KB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setEditImage(String(reader.result || ""));
    reader.onerror = () => setEditPhotoError("The selected image could not be read.");
    reader.readAsDataURL(file);
  }

  async function saveListingEdit(event, product) {
    event.preventDefault();
    try {
      await updateListing(product.id, {
        description: editDescription.trim(),
        image: editImage,
        photoDescription: editPhotoDescription.trim(),
      });
      setEditingListingId(null);
      setComponentError("");
    } catch (error) {
      setComponentError(error.message);
    }
  }

  async function removeComment(productId, commentId) {
    if (!window.confirm("Delete this comment? This action cannot be undone.")) return;
    try {
      await deleteComment(productId, commentId);
      setComponentError("");
    } catch (error) {
      setComponentError(error.message);
    }
  }

  async function removeReply(productId, commentId, replyId) {
    if (!window.confirm("Delete this reply? This action cannot be undone.")) return;
    try {
      await deleteReply(productId, commentId, replyId);
      setComponentError("");
    } catch (error) {
      setComponentError(error.message);
    }
  }

  async function createProduct(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get("product-name") || "").trim();
    if (!name) return;
    const product = {
      name,
      category: String(form.get("product-category") || "Other"),
      description:
        String(form.get("product-description") || "").trim() ||
        "Message the seller for more details.",
      owner: username,
      seller: username,
      location: "Philippines",
      emoji: "✨",
      color: "peach",
      imageUrl: photoPreview,
      photoDescription: String(form.get("photo-description") || "").trim(),
      comments: [],
    };
    try {
      await addListing(product);
      onItemPosted?.();
      formElement.reset();
      setPhotoPreview("");
      setPhotoError("");
      setComponentError("");
      setShowForm(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setComponentError(error.message);
    }
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    setPhotoError("");
    if (!file) {
      setPhotoPreview("");
      return;
    }
    if (!supportedImageTypes.includes(file.type)) {
      setPhotoError("Choose a PNG, JPEG, WebP, or GIF image.");
      event.target.value = "";
      return;
    }
    if (file.size > 700 * 1024) {
      setPhotoError("Choose an image smaller than 700 KB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ""));
    reader.onerror = () => setPhotoError("The selected image could not be read.");
    reader.readAsDataURL(file);
  }

  const visibleProducts = products.filter((product) =>
    `${product.name} ${product.category} ${product.seller} ${product.location}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <div className="app-layout">
      <Sidebar active="Marketplace" onLogout={onLogout} />
      <main className="marketplace">
      <section className="market-hero" id="top">
        <div className="hero-copy">
          <h1>
            Little finds.
            <br />
            <em>Big local love.</em>
          </h1>
          <p>
            Discover things made, grown, and loved by people in your community.
          </p>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span className="hero-sun">☼</span>
          <span className="hero-flower">✿</span>
          <span className="hero-leaf">❋</span>
        </div>
        <div className="hero-note">
          <span>✦</span> Shop small, shop happy
        </div>
      </section>

      <section className="feed-wrap" aria-label="Product marketplace">
        <div className="feed-heading">
          <div>
            <span className="eyebrow">THE COMMUNITY BOARD</span>
            <h2>Fresh from your neighbors</h2>
          </div>
          <button
            className="primary-button"
            onClick={() => setShowForm((visible) => !visible)}
          >
            <span>＋</span> {showForm ? "Close form" : "Share a product"}
          </button>
        </div>

        {showForm && (
          <form className="new-product form-panel" onSubmit={createProduct}>
            <div className="form-heading">
              <div>
                <h3>What are you sharing?</h3>
                <p>Your name will appear publicly on this listing.</p>
              </div>
              <span className="form-sparkle">✳</span>
            </div>
            <div className="form-grid">
              <label>
                Product name
                <input
                  name="product-name"
                  placeholder="e.g. Sunday sourdough loaf"
                  maxLength="70"
                  required
                />
              </label>
              <label>
                Category
                <select name="product-category">
                  <option>Handmade</option>
                  <option>Home & Living</option>
                  <option>Food & Drink</option>
                  <option>Clothing</option>
                  <option>Bags & Accessories</option>
                  <option>Plants & Garden</option>
                  <option>Other</option>
                </select>
              </label>
              <div className="photo-field">
                <label htmlFor="product-photo">
                  Product photo <span>(optional)</span>
                </label>
                <input
                  id="product-photo"
                  name="product-photo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handlePhotoChange}
                />
                {photoError && <p className="photo-error" role="alert">{photoError}</p>}
                <label htmlFor="photo-description">
                  Photo description{" "}
                  <span>(helps people using screen readers)</span>
                </label>
                <input
                  id="photo-description"
                  name="photo-description"
                  type="text"
                  maxLength="120"
                  placeholder="Describe what the photo shows, e.g. Blue ceramic mug with hand-painted flowers"
                />
                {photoPreview && (
                  <img
                    className="photo-preview"
                    src={photoPreview}
                    alt="Preview of the selected product"
                  />
                )}
              </div>
              <label className="wide-field">
                A little about it
                <textarea
                  name="product-description"
                  rows="3"
                  maxLength="240"
                  placeholder="What makes it special? Add pickup or delivery details, too."
                />
              </label>
            </div>
            <button className="primary-button submit-product" type="submit">
              Post to the community <span>↗</span>
            </button>
            {componentError && <p className="photo-error" role="alert">{componentError}</p>}
          </form>
        )}

        {!showForm && (
          <>
            <div className="feed-tools">
              <label className="search-box">
                <span>⌕</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Find something lovely..."
                  aria-label="Search products"
                />
                <kbd>⌘ K</kbd>
              </label>
              <span className="result-count">
                {visibleProducts.length}{" "}
                {visibleProducts.length === 1 ? "find" : "finds"} to explore
              </span>
            </div>

            <div className="product-feed">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className={`product-art ${product.color}`}>
                    {product.imageUrl && (
                      <img
                        className="product-photo"
                        src={product.imageUrl}
                        alt={product.photoDescription || product.name}
                      />
                    )}
                    <span className="product-category">{product.category}</span>
                    {!product.imageUrl && (
                      <span className="product-emoji" aria-hidden="true">
                        {product.emoji}
                      </span>
                    )}
                    <span className="art-sparkle">✳</span>
                  </div>
                  <div className="product-body">
                    <div className="product-topline">
                      <span className="seller-avatar">
                        {product.seller.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <strong>{product.seller}</strong>
                        <span className="seller-location">
                          ⌖ {product.location}
                        </span>
                      </div>
                      <span className="public-label">PUBLIC</span>
                      {isOwnedByCurrentUser({
                        user_id: product.ownerId,
                        author: product.owner,
                      }) && (
                        <button
                          className="edit-button post-delete"
                          type="button"
                          onClick={() => beginEdit(product)}
                          aria-label={`Edit ${product.name}`}
                        >
                          Edit
                        </button>
                      )}
                      {isOwnedByCurrentUser({
                        user_id: product.ownerId,
                        author: product.owner,
                      }) && (
                        <button
                          className="delete-button post-delete"
                          type="button"
                          onClick={() => removeListing(product.id)}
                          aria-label={`Delete ${product.name}`}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                    <div className="product-title-row">
                      <h3>{product.name}</h3>
                      <button
                        className="available-for-swap"
                        type="button"
                        onClick={() => onSwapRequest?.(product)}
                        aria-label={`Request to swap ${product.name} with ${product.seller}`}
                        disabled={
                          !onSwapRequest ||
                          product.status !== "available" ||
                          product.owner.trim().toLowerCase() === username.trim().toLowerCase()
                        }
                      >
                        {product.status !== "available"
                          ? "Swapped"
                          : product.owner.trim().toLowerCase() === username.trim().toLowerCase()
                            ? "Your listing"
                            : "Available for swap"}
                      </button>
                    </div>
                    <p className="product-description">{product.description}</p>
                    {editingListingId === product.id && (
                      <form className="form-panel listing-edit-form" onSubmit={(event) => saveListingEdit(event, product)}>
                        <h4>Edit your listing</h4>
                        <label htmlFor={`edit-description-${product.id}`}>Description</label>
                        <textarea
                          id={`edit-description-${product.id}`}
                          value={editDescription}
                          onChange={(event) => setEditDescription(event.target.value)}
                          rows="3"
                          maxLength="3000"
                          required
                        />
                        <label htmlFor={`edit-photo-${product.id}`}>Replace photo <span>(optional)</span></label>
                        <input
                          id={`edit-photo-${product.id}`}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleEditPhotoChange}
                        />
                        {editPhotoError && <p className="photo-error" role="alert">{editPhotoError}</p>}
                        <label htmlFor={`edit-photo-description-${product.id}`}>Photo description <span>(optional)</span></label>
                        <input
                          id={`edit-photo-description-${product.id}`}
                          type="text"
                          value={editPhotoDescription}
                          onChange={(event) => setEditPhotoDescription(event.target.value)}
                          maxLength="120"
                        />
                        {editImage && (
                          <div>
                            <img className="photo-preview" src={editImage} alt={`Preview of ${product.name}`} />
                            <button type="button" className="delete-button" onClick={() => setEditImage("")}>Remove photo</button>
                          </div>
                        )}
                        <div className="edit-actions">
                          <button className="primary-button" type="submit">Save changes</button>
                          <button className="delete-button" type="button" onClick={() => setEditingListingId(null)}>Cancel</button>
                        </div>
                      </form>
                    )}
                    <div className="card-footer">
                      <span>
                        ♡ <b>{product.comments.length}</b>{" "}
                        {product.comments.length === 1 ? "comment" : "comments"}
                      </span>
                      <span className="local-tag">✦ Local seller</span>
                    </div>
                    {product.status !== "available" && (
                      <p className="transaction-recorded" role="status">
                        This listing is no longer available.
                      </p>
                    )}
                    <div className="comments-area">
                      {product.comments.map((comment) => {
                        const replyKey = `${product.id}-${comment.id}`;
                        return (
                          <div className="comment" key={comment.id}>
                            <div className="comment-line">
                              <span className="comment-avatar">
                                {comment.author.charAt(0).toUpperCase()}
                              </span>
                              <p>
                                <strong>{comment.author}</strong> {comment.text}
                              </p>
                              {isOwnedByCurrentUser(comment) && (
                                <button
                                  className="delete-button comment-delete"
                                  type="button"
                                  onClick={() => removeComment(product.id, comment.id)}
                                  aria-label={`Delete comment by ${comment.author}`}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                            {comment.replies.map((reply) => (
                              <div className="reply-line" key={reply.id}>
                                <span className="reply-stem" />
                                <span className="comment-avatar reply-avatar">
                                  {reply.author.charAt(0).toUpperCase()}
                                </span>
                                <p>
                                  <strong>{reply.author}</strong> {reply.text}
                                </p>
                                {isOwnedByCurrentUser(reply) && (
                                  <button
                                    className="delete-button reply-delete"
                                    type="button"
                                    onClick={() => removeReply(product.id, comment.id, reply.id)}
                                    aria-label={`Delete reply by ${reply.author}`}
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            ))}
                            <form
                              className="reply-form"
                              onSubmit={(event) =>
                                addReply(product.id, comment.id, event)
                              }
                            >
                              <input
                                value={replyDrafts[replyKey] || ""}
                                onChange={(event) =>
                                  updateDraft(
                                    setReplyDrafts,
                                    replyKey,
                                    event.target.value,
                                  )
                                }
                                placeholder="Write a reply..."
                                aria-label={`Reply to ${comment.author}`}
                              />
                              <button
                                type="submit"
                                disabled={!replyDrafts[replyKey]?.trim()}
                              >
                                Reply
                              </button>
                            </form>
                          </div>
                        );
                      })}
                      <form
                        className="comment-form"
                        onSubmit={(event) => addComment(product.id, event)}
                      >
                        <span className="comment-avatar current-avatar">
                          {username.charAt(0).toUpperCase()}
                        </span>
                        <input
                          value={commentDrafts[product.id] || ""}
                          onChange={(event) =>
                            updateDraft(
                              setCommentDrafts,
                              product.id,
                              event.target.value,
                            )
                          }
                          placeholder="Ask a question or leave a kind note..."
                          aria-label={`Comment on ${product.name}`}
                        />
                        <button
                          type="submit"
                          aria-label="Post comment"
                          disabled={!commentDrafts[product.id]?.trim()}
                        >
                          ↗
                        </button>
                      </form>
                    </div>
                  </div>
                </article>
              ))}
              {visibleProducts.length === 0 && (
                <div className="empty-state">
                  <span>☁</span>
                  <h3>No finds just yet</h3>
                  <p>Try another search, or share the first product.</p>
                </div>
              )}
            </div>
            {componentError && <p className="photo-error" role="alert">{componentError}</p>}
            <p className="feed-end">
              <span>✿</span> That's all for now. Keep supporting your community.
            </p>
          </>
        )}
      </section>
      <footer className="market-footer">
        <span>✳ SWAPORA</span>
        <span>Made for the makers next door.</span>
      </footer>
      </main>
    </div>
  );
}
