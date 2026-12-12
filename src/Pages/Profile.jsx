import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Sidebar from "../Components/Sidebar";
import "./Profile.css";

const DEFAULT_BIO = "Sharing useful items and good finds with my community.";
const DEFAULT_LOCATION = "Aklan, Philippines";

function profileKey(name) {
  return `swapora-profile:${encodeURIComponent(name.trim().toLowerCase())}`;
}

function readProfile(name) {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey(name)) || "null");
    if (saved && typeof saved === "object") {
      return {
        name: typeof saved.name === "string" && saved.name.trim() ? saved.name : name,
        location: typeof saved.location === "string" ? saved.location : DEFAULT_LOCATION,
        bio: typeof saved.bio === "string" ? saved.bio : DEFAULT_BIO,
      };
    }
  } catch (error) {
    console.error("Could not load Swapora profile.", error);
  }
  return { name, location: DEFAULT_LOCATION, bio: DEFAULT_BIO };
}

export default function Profile() {
  const { username } = useParams();
  const locationState = useLocation().state;
  const storedName = localStorage.getItem("swapora-user") || "seller";
  const profileName = username || storedName;
  const initialProfile = readProfile(profileName);
  const [name, setName] = useState(initialProfile.name);
  const [location, setLocation] = useState(initialProfile.location);
  const [bio, setBio] = useState(initialProfile.bio);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name, location, bio });
  const [saveError, setSaveError] = useState("");
  const isOwnProfile = profileName.toLowerCase() === storedName.toLowerCase();

  useEffect(() => {
    const profile = readProfile(profileName);
    setName(profile.name);
    setLocation(profile.location);
    setBio(profile.bio);
    setDraft(profile);
    setEditing(false);
  }, [profileName]);

  function openEditor() {
    setDraft({ name, location, bio });
    setEditing(true);
  }

  function saveProfile(event) {
    event.preventDefault();
    const nextName = draft.name.trim();
    if (!nextName) return;
    const profile = {
      name: nextName,
      location: draft.location.trim() || DEFAULT_LOCATION,
      bio: draft.bio.trim() || DEFAULT_BIO,
    };
    try {
      localStorage.setItem(profileKey(profileName), JSON.stringify(profile));
    } catch (error) {
      console.error("Could not save Swapora profile.", error);
      setSaveError("Your profile changes could not be saved in this browser.");
      return;
    }
    setName(profile.name);
    setLocation(profile.location);
    setBio(profile.bio);
    setSaveError("");
    setEditing(false);
  }

  return (
    <div className="profile-page">
      <Sidebar active="Profile" />
      <main className="profile-content">
        <header className="profile-header">
          <p className="profile-eyebrow">
            {isOwnProfile ? "Your little corner" : "Meet the member"}
          </p>
          <h1>Profile</h1>
        </header>

        <section className="profile-card" aria-label="Profile details">
          <div className="profile-avatar" aria-hidden="true">
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="profile-details">
            <h2>{name}</h2>
            <p className="profile-location">⌖ {location}</p>
            <p>{bio}</p>
          </div>
          {isOwnProfile && (
            <button type="button" className="profile-edit-button" onClick={openEditor}>
              Edit profile
            </button>
          )}
        </section>

        {!isOwnProfile && (
          <Link className="profile-marketplace-link" to={`/inbox/${encodeURIComponent(profileName)}`}>
            Message {name}
          </Link>
        )}

        {locationState?.swapRequested && (
          <section className="profile-swap-request" role="status" aria-live="polite">
            <strong>Swap request ready</strong>
            <p>
              Ask {locationState.owner || name} about <b>{locationState.itemName}</b>.
              Agree on item condition, meeting place, and handoff details before swapping.
            </p>
          </section>
        )}

        {editing && (
          <form className="profile-edit-form" onSubmit={saveProfile}>
            <h2>Edit profile</h2>
            <label>
              Name
              <input
                value={draft.name}
                onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                maxLength="50"
                required
              />
            </label>
            <label>
              Location
              <input
                value={draft.location}
                onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))}
                maxLength="80"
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

        {saveError && <p className="profile-save-error" role="alert">{saveError}</p>}

        <Link className="profile-marketplace-link" to="/marketplace">
          Go to the marketplace
        </Link>
      </main>
    </div>
  );
}
