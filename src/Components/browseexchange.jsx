import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMarketplace } from "../MarketplaceContext";

export default function ExchangeRequestPage({ onSwapRequest, username = "You" }) {
  const { listings, addComment } = useMarketplace();
  const [search, setSearch] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});

  const availablePosts = listings.filter((post) => post.status === "available");
  const filteredPosts = availablePosts.filter((post) =>
    `${post.title} ${post.item} ${post.category} ${post.about}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const handleCommentChange = (postId, value) => {
    setCommentDrafts((drafts) => ({ ...drafts, [postId]: value }));
  };

  const handleCommentSubmit = (event, postId) => {
    event.preventDefault();
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;

    addComment(postId, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      author: username,
      initials: username
        .split(/\s+/)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      text,
      replies: [],
    });
    setCommentDrafts((drafts) => ({ ...drafts, [postId]: "" }));
  };

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="text-2xl font-extrabold tracking-tight text-emerald-800">
            Swapora<span className="text-emerald-500">.</span>
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium text-slate-600" aria-label="Main navigation">
            <Link className="hidden hover:text-emerald-700 sm:inline" to="/">Browse items</Link>
            <a className="text-emerald-700" href="#feed" aria-current="page">Community feed</a>
            <Link className="hidden hover:text-emerald-700 sm:inline" to="/marketplace">Marketplace</Link>
            <Link className="hidden hover:text-emerald-700 sm:inline" to="/account/profile">Profile</Link>
            <Link className="hidden hover:text-emerald-700 sm:inline" to="/account/history">History</Link>
            <Link className="hidden hover:text-emerald-700 sm:inline" to="/inbox">Inbox</Link>
          </nav>
          <a
            href="#feed"
            className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            Explore feed
          </a>
        </div>
      </header>

      <section className="bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto] md:items-center md:py-16">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-emerald-200">The Swapora community</p>
            <h1 className="text-3xl font-bold leading-tight sm:text-5xl">Good things are better when shared.</h1>
            <p className="mt-4 max-w-xl text-emerald-50 sm:text-lg">
              Discover items your neighbors are sharing, learn a little about each one, and start a conversation.
            </p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
            <p className="text-3xl font-bold">{availablePosts.length}</p>
            <p className="mt-1 text-sm text-emerald-100">community stories to explore</p>
            <a href="#feed" className="mt-4 inline-block text-sm font-semibold underline underline-offset-4">
              Explore the feed
            </a>
          </div>
        </div>
      </section>

      <div id="feed" className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_290px] lg:py-10">
        <section aria-labelledby="feed-heading">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-700">From your community</p>
              <h2 id="feed-heading" className="mt-1 text-2xl font-bold text-slate-900">Latest item stories</h2>
            </div>
            <label className="block sm:w-64">
              <span className="sr-only">Search the feed</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search items or stories"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
          </div>

          <div className="space-y-6">
            {filteredPosts.map((post) => (
              <article key={post.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-3 px-5 pt-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                    {post.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{post.owner}</p>
                    <p className="text-xs text-slate-500">{post.posted} <span aria-hidden="true">·</span> {post.location}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {post.category}
                  </span>
                </div>

                <div className="px-5 pb-5 pt-4">
                  <h3 className="text-xl font-bold text-slate-900">{post.title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{post.about}</p>

                  <div className="mt-5 grid overflow-hidden rounded-xl border border-slate-200 sm:grid-cols-[180px_1fr]">
                    <div className={`flex min-h-40 items-center justify-center bg-gradient-to-br ${post.feedColor}`}>
                      {post.imageUrl ? (
                        <img
                          src={post.imageUrl}
                          alt={post.photoDescription || post.item}
                          className="h-full min-h-40 w-full object-cover"
                        />
                      ) : (
                        <span className="text-7xl" role="img" aria-label={post.item}>{post.emoji}</span>
                      )}
                    </div>
                    <div className="p-4 sm:p-5">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Item being shared</p>
                      <h4 className="mt-1 text-lg font-bold text-slate-900">{post.item}</h4>
                      <p className="mt-1 text-sm text-slate-500">Condition: {post.condition}</p>
                      <div className="mt-4">
                        <p className="text-xs font-semibold text-slate-600">Hoping to swap for</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {post.lookingFor.map((offer) => (
                            <span key={offer} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                              {offer}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onSwapRequest?.({
                          name: post.item,
                          seller: post.owner,
                        })
                      }
                      className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                      aria-label={`Chat with ${post.owner} about swapping ${post.item}`}
                      disabled={
                        !onSwapRequest ||
                        post.owner.trim().toLowerCase() === username.trim().toLowerCase()
                      }
                    >
                      {post.owner.trim().toLowerCase() === username.trim().toLowerCase()
                        ? "Your listing"
                        : "Available for swap"}
                    </button>
                  </div>

                  <section className="mt-5 border-t border-slate-100 pt-4" aria-label={`Comments on ${post.item}`}>
                    <h4 className="text-sm font-bold text-slate-900">
                      Conversation <span className="font-normal text-slate-500">({post.comments.length})</span>
                    </h4>

                    {post.comments.length > 0 && (
                      <ul className="mt-3 space-y-3">
                        {post.comments.map((comment) => (
                          <li key={comment.id} className="flex gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                              {comment.initials}
                            </span>
                            <div className="rounded-xl bg-slate-50 px-3 py-2">
                              <p className="text-xs font-semibold text-slate-800">{comment.author}</p>
                              <p className="mt-0.5 text-sm text-slate-600">{comment.text}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <form onSubmit={(event) => handleCommentSubmit(event, post.id)} className="mt-4 flex gap-2">
                      <label className="sr-only" htmlFor={`comment-${post.id}`}>Write a comment about {post.item}</label>
                      <input
                        id={`comment-${post.id}`}
                        type="text"
                        value={commentDrafts[post.id] || ""}
                        onChange={(event) => handleCommentChange(post.id, event.target.value)}
                        placeholder="Ask a question or leave a comment..."
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                      />
                      <button
                        type="submit"
                        disabled={!(commentDrafts[post.id] || "").trim()}
                        className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Comment
                      </button>
                    </form>
                  </section>
                </div>
              </article>
            ))}

            {filteredPosts.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <p className="text-lg font-semibold text-slate-800">No stories found</p>
                <p className="mt-1 text-sm text-slate-500">Try another search to find a shared item.</p>
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-xl" aria-hidden="true">💬</div>
            <h2 className="font-bold text-slate-900">Start a conversation</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every item has a comment box. Ask the owner a question or suggest an item you’d like to swap.
            </p>
          </section>

          <section className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-100">
            <h2 className="font-bold text-amber-950">Swap thoughtfully</h2>
            <p className="mt-2 text-sm leading-relaxed text-amber-900/80">
              Ask questions in the comments, agree on the details with the owner, and meet in a public place.
            </p>
          </section>
        </aside>
      </div>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        Swapora — share more, waste less.
      </footer>
    </main>
  );
}
