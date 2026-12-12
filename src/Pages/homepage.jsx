import { useState } from "react";
import { Link } from "react-router-dom";
import seedListings from "../listings.js";
import "./Homepage.css";

export default function SwaporaHome({
  items = seedListings,
  transactions = [],
  username = "",
  isAuthenticated = false,
  onLogout,
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All items");
  const categories = ["All items", ...new Set(items.map((item) => item.category))];

  const availableListings = items.filter((item) => item.status !== "swapped");
  const filteredListings = availableListings.filter((item) => {
    const matchesCategory =
      selectedCategory === "All items" || item.category === selectedCategory;
    const matchesSearch = `${item.name} ${item.category} ${item.location} ${item.owner} ${item.description || ""} ${(item.wantedInExchange || []).join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });
  const swappedListings = new Set(
    transactions
      .filter((transaction) => transaction.type === "swapped")
      .map((transaction) => String(transaction.itemId)),
  );

  function scrollToItems(event) {
    event.preventDefault();
    document.getElementById("browse")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main className="home-page">
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="Swapora home">Swapora.</Link>
        <nav className="home-nav" aria-label="Main navigation">
          <a href="#browse">Browse items</a>
          <a href="#how-it-works">How it works</a>
          <Link to="/community">Community feed</Link>
          <Link to="/account/history">History</Link>
          {isAuthenticated ? (
            <>
              <Link to="/marketplace">Marketplace</Link>
              <Link to="/account/profile">Profile</Link>
              <span className="home-account-name">Hi, {username}</span>
              <button className="home-logout" type="button" onClick={onLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/sign-in">Sign in</Link>
              <Link className="home-join" to="/join">Join Swapora</Link>
            </>
          )}
        </nav>
      </header>

      <section className="home-hero" aria-labelledby="welcome-heading">
        <div className="home-hero-inner">
          <p className="home-eyebrow">Small swaps, big impact!</p>
          <h1 id="welcome-heading">Good things are better when shared.</h1>
          <p>
            Join your community in reducing waste, reusing resources, and
            finding useful things a new home.
          </p>
          <form className="home-search" role="search" onSubmit={scrollToItems}>
            <label className="sr-only" htmlFor="item-search">What are you looking for?</label>
            <input
              id="item-search"
              type="search"
              placeholder="Try books, a camera, or plant pots"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button type="submit">Search items</button>
          </form>
          <div className="home-actions">
            <a className="home-primary" href="#browse">Explore items</a>
            <Link to="/marketplace">Share an item</Link>
          </div>
        </div>
      </section>

      <div className="home-content">
        <section id="browse" aria-labelledby="browse-heading">
          <div className="home-section-heading">
            <div>
              <p className="home-eyebrow">Pass it on. Find something new.</p>
              <h2 id="browse-heading">Find something useful</h2>
            </div>
            <label className="home-filter" htmlFor="category-filter">
              Filter by category
              <select
                id="category-filter"
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
          </div>

          {filteredListings.length > 0 ? (
            <ul className="home-item-grid">
              {filteredListings.map((item) => (
                <li className="home-item-card" key={item.id}>
                  <div className="home-item-art">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.photoDescription || item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span aria-hidden="true">{item.emoji}</span>
                    )}
                    {(item.status === "swapped" || swappedListings.has(String(item.id))) && (
                      <span className="home-swap-success" role="status">
                        Successfully swapped
                      </span>
                    )}
                  </div>
                  <div className="home-item-copy">
                    <p className="home-eyebrow">{item.category}</p>
                    <h3>{item.name}</h3>
                    <p>{item.condition}</p>
                    <p>Shared by {item.owner} · {item.location}</p>
                    <Link to={`/items/${item.id}`}>View item</Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">No items match your search. Try another search or category.</p>
          )}
        </section>

        <section className="home-share" id="how-it-works" aria-labelledby="how-heading">
          <p className="home-eyebrow">Good finds, close to home</p>
          <h2 id="how-heading">How Swapora works</h2>
          <ol>
            <li>Find an item you can use.</li>
            <li>Ask a question or meet the owner in the community feed.</li>
            <li>Agree on a thoughtful exchange and give something a second life.</li>
          </ol>
          <Link to="/community">Visit the community feed</Link>
        </section>
      </div>

      <footer className="home-footer">Swapora — share more, waste less.</footer>
    </main>
  );
}
