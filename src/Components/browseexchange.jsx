import React, { useState } from "react";
import { Link } from "react-router-dom";
import Swap from "./swap";

const initialPosts = [
  {
    id: 1,
    owner: "Mia Santos",
    initials: "MS",
    exchangeStatus: "available",
    posted: "15 minutes ago",
    category: "Home & Kitchen",
    title: "A little upgrade for your kitchen?",
    about:
      "I’m giving my gently used ceramic dinnerware set a new home. It has four plates and bowls, is in great condition, and is ready for its next meal.",
    item: "Ceramic dinnerware set",
    condition: "Very good",
    location: "Kalibo, Aklan",
    lookingFor: ["Indoor plants", "Cookbooks", "Open to offers"],
    emoji: "🍽️",
    color: "from-rose-100 to-orange-100",
    comments: [
      { id: 1, author: "Jamie Lee", initials: "JL", text: "These are lovely! Are all four bowls included?" },
    ],
  },
  {
    id: 2,
    owner: "Noah Reyes",
    initials: "NR",
    exchangeStatus: "available",
    posted: "1 hour ago",
    category: "Books",
    title: "Help these books find a new shelf",
    about:
      "Finished reading these favorites and would love to pass them on. They’re clean, complete, and perfect for a weekend read.",
    item: "Three contemporary novels",
    condition: "Good",
    location: "New Washington, Aklan",
    lookingFor: ["Puzzles", "Board games", "Open to offers"],
    emoji: "📚",
    color: "from-sky-100 to-indigo-100",
    comments: [],
  },
  {
    id: 3,
    owner: "Ava Cruz",
    initials: "AC",
    exchangeStatus: "available",
    posted: "Yesterday",
    category: "Gardening",
    title: "Cuttings ready to grow in a new home",
    about:
      "I have a few healthy pothos cuttings from my plant. They’re easy to care for and a cheerful way to add some green to your space.",
    item: "Pothos plant cuttings",
    condition: "Healthy",
    location: "Estancia, Aklan",
    lookingFor: ["Small pots", "Herb seeds", "Open to offers"],
    emoji: "🪴",
    color: "from-emerald-100 to-lime-100",
    comments: [
      { id: 1, author: "Sam Rivera", initials: "SR", text: "I have a couple of small terracotta pots to swap!" },
      { id: 2, author: "Ava Cruz", initials: "AC", text: "That sounds perfect. Let’s work out a swap." },
    ],
  },
];

export default function ExchangeRequestPage() {
  const [posts, setPosts] = useState(initialPosts);
  const [search, setSearch] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});

  const availablePosts = posts.filter(
    (post) => post.exchangeStatus === "available",
  );
  const filteredPosts = availablePosts.filter((post) =>
    `${post.title} ${post.item} ${post.category} ${post.about}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const handleCommentChange = (postId, value) => {
    setCommentDrafts((drafts) => ({ ...drafts, [postId]: value }));
  };

  const handleCommentSubmit = (event, postId) => {
    event.preventDefault();
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;

    setPosts((currentPosts) =>
      currentPosts.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: [
                ...post.comments,
                { id: `${Date.now()}`, author: "You", initials: "YO", text },
              ],
            }
          : post,
      ),
    );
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
          <Swap />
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
                    <div className={`flex min-h-40 items-center justify-center bg-gradient-to-br ${post.color}`}>
                      <span className="text-7xl" role="img" aria-label={post.item}>{post.emoji}</span>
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
