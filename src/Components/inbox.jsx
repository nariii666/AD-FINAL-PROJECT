import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import {
  getInbox,
  getMessages,
  getUserProfile,
  readMessages,
  sendMessage as sendMessageRequest,
} from "../api";
import Sidebar from "./Sidebar";
import "./inbox.css";

function normalizeMessage(message, user, peerName) {
  return {
    id: String(message.id),
    sender: String(message.sender_id) === String(user.id)
      ? user.name
      : message.sender_name || peerName,
    senderId: String(message.sender_id),
    text: message.message,
    createdAt: message.created_at,
  };
}

export default function Inbox({ user, onLogout }) {
  const { peerId: selectedPeerId = "" } = useParams();
  const location = useLocation();
  const [conversations, setConversations] = useState([]);
  const [peerProfile, setPeerProfile] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const socketUrl = (process.env.REACT_APP_API_URL || "http://localhost:3001/api")
    .replace(/\/api\/?$/, "");

  const selectedConversation = useMemo(
    () => conversations.find((entry) => String(entry.user_id) === String(selectedPeerId)),
    [conversations, selectedPeerId],
  );
  const peerName = peerProfile?.name || selectedConversation?.name || "Member";

  const refreshInbox = useCallback(async () => {
    try {
      setConversations(await getInbox());
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  const refreshMessages = useCallback(async () => {
    if (!selectedPeerId) {
      setMessages([]);
      return;
    }
    try {
      const records = await getMessages(selectedPeerId);
      setMessages(records.map((message) => normalizeMessage(message, user, peerName)));
      await readMessages(selectedPeerId);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [peerName, selectedPeerId, user]);

  useEffect(() => {
    refreshInbox();
  }, [refreshInbox]);

  useEffect(() => {
    if (!selectedPeerId) {
      setPeerProfile(null);
      setMessages([]);
      return;
    }
    let active = true;
    getUserProfile(selectedPeerId)
      .then((profile) => {
        if (active) setPeerProfile(profile);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [selectedPeerId]);

  useEffect(() => {
    refreshMessages();
  }, [refreshMessages]);

  useEffect(() => {
    const socket = io(socketUrl, {
      auth: { token: localStorage.getItem("token") },
      reconnection: true,
    });
    socket.on("new_message", (message) => {
      if (
        selectedPeerId &&
        [String(message.sender_id), String(message.receiver_id)].includes(String(selectedPeerId))
      ) {
        refreshMessages();
      }
      refreshInbox();
    });
    socket.on("inbox_updated", refreshInbox);
    return () => socket.disconnect();
  }, [refreshInbox, refreshMessages, selectedPeerId, socketUrl]);

  async function submitMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!selectedPeerId || !text) return;
    try {
      const created = await sendMessageRequest(selectedPeerId, text);
      setMessages((current) => [...current, normalizeMessage(created, user, peerName)]);
      setDraft("");
      setError("");
      refreshInbox();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="app-layout inbox-page">
      <Sidebar active="Inbox" onLogout={onLogout} />
      <main className="inbox-content">
        <header className="inbox-header">
          <p className="inbox-eyebrow">Private conversations</p>
          <h1>Inbox</h1>
        </header>

        <div className="inbox-layout">
          <aside className="inbox-conversations" aria-label="Conversations">
            {conversations.map((conversation) => (
              <Link
                className={`inbox-conversation${String(conversation.user_id) === String(selectedPeerId) ? " is-active" : ""}`}
                to={`/inbox/${conversation.user_id}`}
                key={conversation.user_id}
              >
                <span className="inbox-avatar" aria-hidden="true">
                  {conversation.name.charAt(0).toUpperCase()}
                </span>
                <span>
                  <strong>{conversation.name}</strong>
                  <small>{conversation.last_message}</small>
                </span>
                {conversation.unread_count > 0 && (
                  <span className="notification-count" aria-label={`${conversation.unread_count} unread messages`}>
                    {conversation.unread_count}
                  </span>
                )}
              </Link>
            ))}
            {!conversations.length && <p className="inbox-empty">No conversations yet.</p>}
          </aside>

          <section className="inbox-chat" aria-label={selectedPeerId ? `Chat with ${peerName}` : "Select a conversation"}>
            {selectedPeerId ? (
              <>
                <header className="inbox-chat-header">
                  <span className="inbox-avatar" aria-hidden="true">{peerName.charAt(0).toUpperCase()}</span>
                  <div>
                    <strong>{peerName}</strong>
                    {location.state?.itemName && <small>About: {location.state.itemName}</small>}
                  </div>
                </header>
                <div className="inbox-messages" aria-live="polite">
                  {messages.map((message) => (
                    <div
                      className={`inbox-message${message.senderId === String(user.id) ? " is-own" : ""}`}
                      key={message.id}
                    >
                      <p>{message.text}</p>
                      <time dateTime={message.createdAt}>
                        {new Date(message.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </div>
                  ))}
                  {!messages.length && <p className="inbox-empty">Start the conversation with {peerName}.</p>}
                </div>
                <form className="inbox-compose" onSubmit={submitMessage}>
                  <label htmlFor="inbox-message">Message</label>
                  <div>
                    <input
                      id="inbox-message"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      placeholder={`Message ${peerName}`}
                      autoComplete="off"
                    />
                    <button type="submit" disabled={!draft.trim()}>Send</button>
                  </div>
                </form>
              </>
            ) : (
              <div className="inbox-empty inbox-select">
                <h2>Select a conversation</h2>
                <p>Choose a member to view or send a message.</p>
              </div>
            )}
          </section>
        </div>
        {error && <p className="mt-4 text-sm font-semibold text-rose-700" role="alert">{error}</p>}
      </main>
    </div>
  );
}
