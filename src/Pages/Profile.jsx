import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getProfile, getUserProfile, rateUserProfile, updateProfile } from "../api";
import Sidebar from "../Components/Sidebar";
import RatingSystem from "../Components/ratingsystem";
import { normalizeListing, resolveImageUrl } from "../marketplaceData";
import "./Profile.css";

const EMPTY_PROFILE = { name: "", bio: "", avatar: "", items: [], completed: 0 };
const supportedImageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export default function Profile({ user, onUserUpdate, onLogout }) {
  const { userId } = useParams();
  const profileId = userId || String(user.id);
  const isOwnProfile = String(profileId) === String(user.id);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [draft, setDraft] = useState({ name: "", bio: "" });
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profilePhotoError, setProfilePhotoError] = useState("");
  const profilePhotoInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ratingError, setRatingError] = useState("");
  const [ratingDraft, setRatingDraft] = useState(0);
  const [reviewDraft, setReviewDraft] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    (isOwnProfile ? getProfile() : getUserProfile(profileId))
      .then((result) => {
        if (!active) return;
        setProfile({
          ...EMPTY_PROFILE,
          ...result,
          avatar: resolveImageUrl(result.avatar || ""),
          items: (result.items || []).map(normalizeListing),
        });
        setDraft({ name: result.name || "", bio: result.bio || "", avatar: resolveImageUrl(result.avatar || "") });
        setError("");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOwnProfile, profileId]);

  async function saveProfile(event) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const saved = await updateProfile({
        name: draft.name.trim(),
        bio: draft.bio.trim(),
        avatar: draft.avatar || "",
      });
      const savedProfile = { ...saved, avatar: resolveImageUrl(saved.avatar || "") };
      setProfile((current) => ({ ...current, ...savedProfile }));
      if (isOwnProfile) onUserUpdate?.({ ...user, ...savedProfile });
      setEditing(false);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingProfile(false);
    }
  }

  function beginProfileEdit() {
    setDraft({
      name: profile.name || "",
      bio: profile.bio || "",
      avatar: profile.avatar || "",
    });
    setProfilePhotoError("");
    setEditing(true);
  }

  function changeProfilePhoto() {
    if (!editing) beginProfileEdit();
    profilePhotoInputRef.current?.click();
  }

  function handleProfilePhotoChange(event) {
    const file = event.target.files?.[0];
    setProfilePhotoError("");
    if (!file) return;
    if (!supportedImageTypes.includes(file.type)) {
      setProfilePhotoError("Choose a PNG, JPEG, WebP, or GIF image.");
      event.target.value = "";
      return;
    }
    if (file.size > 700 * 1024) {
      setProfilePhotoError("Choose an image smaller than 700 KB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDraft((current) => ({ ...current, avatar: String(reader.result || "") }));
    reader.onerror = () => setProfilePhotoError("The selected image could not be read.");
    reader.readAsDataURL(file);
  }

  return (
    <div className="app-layout profile-page">
      <Sidebar active="Profile" onLogout={onLogout} />
      <main className="profile-content">
        {isOwnProfile && (
          <input
            ref={profilePhotoInputRef}
            className="profile-photo-picker"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            aria-label="Choose a profile picture"
            onChange={handleProfilePhotoChange}
          />
        )}
        <header className="profile-header">
          <p className="profile-eyebrow">{isOwnProfile ? "Your little corner" : "Meet the member"}</p>
          <h1>Profile</h1>
        </header>

        {loading ? (
          <p role="status">Loading profile…</p>
        ) : error && !profile.id ? (
          <p className="profile-save-error" role="alert">{error}</p>
        ) : (
          <>
            <section className="profile-card" aria-label="Profile details">
              <div className="profile-avatar" aria-hidden="true">
                {profile.avatar ? <img src={profile.avatar} alt="" /> : (profile.name || "?").charAt(0).toUpperCase()}
              </div>
              <div className="profile-details">
                <h2>{profile.name}</h2>
                <p className="profile-location">Member of the Swapora community</p>
                <p>{profile.bio || "Sharing useful items and good finds with my community."}</p>
                <div className="profile-rating">
                  <RatingSystem
                    value={isOwnProfile ? profile.average_rating || 0 : ratingDraft || profile.my_rating || 0}
                    interactive={!isOwnProfile}
                    onChange={setRatingDraft}
                    label="member rating"
                  />
                  <span>{profile.average_rating || 0} / 5 · {profile.rating_count || 0} ratings</span>
                </div>
                {!isOwnProfile && (
                  <form className="profile-review-form" onSubmit={async (event) => {
                    event.preventDefault();
                    if (!ratingDraft) {
                      setRatingError("Choose a star rating first.");
                      return;
                    }
                    try {
                      const updated = await rateUserProfile(profileId, ratingDraft, reviewDraft);
                      setProfile((current) => ({ ...current, ...updated }));
                      setRatingDraft(0);
                      setReviewDraft("");
                      setRatingError("");
                    } catch (requestError) {
                      setRatingError(requestError.message);
                    }
                  }}>
                    <label htmlFor="profile-review">Leave a rating comment</label>
                    <textarea id="profile-review" value={reviewDraft} maxLength="500" rows="3"
                      onChange={(event) => setReviewDraft(event.target.value)}
                      placeholder="Share a few words about your experience..." />
                    <button type="submit" disabled={!ratingDraft}>Save rating</button>
                  </form>
                )}
                <div className="profile-rating-breakdown" aria-label="Rating distribution">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = profile.rating_distribution?.[star] || 0;
                    const percent = profile.rating_count ? Math.round(count * 100 / profile.rating_count) : 0;
                    return <div className="rating-breakdown-row" key={star}>
                      <span>{star} star</span>
                      <span className="rating-percent-track"><span style={{ width: `${percent}%` }} /></span>
                      <span>{percent}%</span>
                    </div>;
                  })}
                </div>
                {profile.reviews?.length > 0 && (
                  <div className="profile-reviews" aria-label="Rating comments">
                    <h3>Comments</h3>
                    {profile.reviews.map((review) => <article key={review.id}>
                      <strong>{review.rater_name}</strong>
                      <RatingSystem value={review.rating} label="review rating" />
                      {review.comment && <p>{review.comment}</p>}
                    </article>)}
                  </div>
                )}
                {ratingError && <p className="profile-save-error" role="alert">{ratingError}</p>}
              </div>
              {isOwnProfile && (
                <button
                  type="button"
                  className="profile-edit-button"
                  onClick={beginProfileEdit}
                >
                  Edit profile
                </button>
              )}
            </section>

            {!isOwnProfile && (
              <Link className="profile-marketplace-link" to={`/inbox/${profile.id}`}>
                Message {profile.name}
              </Link>
            )}

            {editing && (
              <form className="profile-edit-form" onSubmit={saveProfile}>
                <h2>Edit profile</h2>
                <button className="profile-choose-photo" type="button" onClick={() => profilePhotoInputRef.current?.click()}>
                  Choose a picture
                </button>
                {profilePhotoError && <p className="profile-save-error" role="alert">{profilePhotoError}</p>}
                {draft.avatar && (
                  <div className="profile-photo-preview-wrap">
                    <img className="profile-photo-preview" src={draft.avatar} alt="Preview of your profile" />
                    <button type="button" onClick={() => setDraft((current) => ({ ...current, avatar: "" }))}>
                      Remove picture
                    </button>
                  </div>
                )}
                <label>
                  Name
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                    maxLength="100"
                    required
                  />
                </label>
                <label>
                  Bio
                  <textarea
                    value={draft.bio}
                    onChange={(event) => setDraft((current) => ({ ...current, bio: event.target.value }))}
                    maxLength="240"
                    rows="4"
                  />
                </label>
                <div className="profile-form-actions">
                  <button type="button" onClick={() => setEditing(false)}>Cancel</button>
                  <button type="submit" disabled={savingProfile}>{savingProfile ? "Saving…" : "Save changes"}</button>
                </div>
              </form>
            )}

            <section className="profile-items-section" aria-labelledby="profile-items-heading">
              <h2 id="profile-items-heading">Items shared</h2>
              {profile.items?.length > 0 ? (
                <div className="profile-item-list">
                  {profile.items.map((item) => (
                    <article className="profile-item-card" key={item.id}>
                      <Link className="profile-item-photo" to={`/items/${item.id}`} aria-label={`View ${item.name}`}>
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.photoDescription || item.name} />
                        ) : (
                          <span role="img" aria-label={item.name}>{item.emoji}</span>
                        )}
                      </Link>
                      <div className="profile-item-content">
                        <div className="profile-item-heading">
                          <h3><Link to={`/items/${item.id}`}>{item.name}</Link></h3>
                          <span>{item.category}</span>
                        </div>
                        <p className="profile-item-description">{item.description}</p>
                        <section className="profile-item-comments" aria-label={`Comments on ${item.name}`}>
                          <h4>Comments ({item.comments.length})</h4>
                          {item.comments.length ? (
                            <ul>
                              {item.comments.map((comment) => (
                                <li key={comment.id}>
                                  <p><strong>{comment.author}</strong> {comment.text}</p>
                                  {comment.replies?.length > 0 && (
                                    <ul className="profile-comment-replies">
                                      {comment.replies.map((reply) => (
                                        <li key={reply.id}><strong>{reply.author}</strong> {reply.text}</li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="profile-no-comments">No one has commented on this post yet.</p>
                          )}
                        </section>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="profile-no-items">
                  {isOwnProfile ? "You haven't shared any items yet." : "This member hasn't shared any available items yet."}
                </p>
              )}
            </section>
          </>
        )}
        {error && profile.id && <p className="profile-save-error" role="alert">{error}</p>}
        <Link className="profile-marketplace-link" to="/marketplace">
          Go to the marketplace
        </Link>
      </main>
    </div>
  );
}
