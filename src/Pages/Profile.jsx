import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getProfile, getUserProfile, rateUserProfile, updateProfile } from "../api";
import Sidebar from "../Components/Sidebar";
import RatingSystem from "../Components/ratingsystem";
import "./Profile.css";

const EMPTY_PROFILE = { name: "", bio: "", avatar: "", items: [], completed: 0 };

export default function Profile({ user, onUserUpdate, onLogout }) {
  const { userId } = useParams();
  const profileId = userId || String(user.id);
  const isOwnProfile = String(profileId) === String(user.id);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [draft, setDraft] = useState({ name: "", bio: "" });
  const [editing, setEditing] = useState(false);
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
        setProfile({ ...EMPTY_PROFILE, ...result });
        setDraft({ name: result.name || "", bio: result.bio || "" });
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
    try {
      const saved = await updateProfile({
        name: draft.name.trim(),
        bio: draft.bio.trim(),
        avatar: profile.avatar || "",
      });
      setProfile((current) => ({ ...current, ...saved }));
      if (isOwnProfile) onUserUpdate?.({ ...user, ...saved });
      setEditing(false);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="app-layout profile-page">
      <Sidebar active="Profile" onLogout={onLogout} />
      <main className="profile-content">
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
                {(profile.name || "?").charAt(0).toUpperCase()}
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
                  onClick={() => setEditing(true)}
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
                  <button type="submit">Save changes</button>
                </div>
              </form>
            )}

            {profile.items?.length > 0 && (
              <section className="profile-card" aria-label="Member listings">
                <h2>Items shared</h2>
                <ul>
                  {profile.items.map((item) => (
                    <li key={item.id}>
                      <Link to={`/items/${item.id}`}>{item.name}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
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
