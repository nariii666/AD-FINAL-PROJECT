import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./feedsnofs.css";

const STORAGE_KEY_PREFIX = "swapora-notifications-v2:";
const NotificationContext = createContext(null);

function storageKey(username) {
  return `${STORAGE_KEY_PREFIX}${encodeURIComponent(
    String(username || "seller").trim().toLowerCase(),
  )}`;
}

function isValidNotification(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    ["posted", "swapped", "swap_requested", "message"].includes(value.type) &&
    typeof value.itemName === "string" &&
    typeof value.seller === "string" &&
    typeof value.actor === "string" &&
    typeof value.recipient === "string" &&
    typeof value.createdAt === "string" &&
    !Number.isNaN(Date.parse(value.createdAt)) &&
    Array.isArray(value.readBy) &&
    Array.isArray(value.dismissedBy)
  );
}

export function readNotifications(username = "seller") {
  try {
    const stored = localStorage.getItem(storageKey(username));
    if (!stored) return [];

    const records = JSON.parse(stored);
    if (!Array.isArray(records)) {
      throw new TypeError("Saved notifications must be an array.");
    }

    const validRecords = records.filter(isValidNotification);
    if (validRecords.length !== records.length) {
      console.error("Some invalid Swapora notifications were ignored.");
    }
    return validRecords;
  } catch (error) {
    console.error("Could not load Swapora notifications.", error);
    return [];
  }
}

export function saveNotifications(notifications, username = "seller") {
  try {
    localStorage.setItem(storageKey(username), JSON.stringify(notifications));
    return true;
  } catch (error) {
    console.error("Could not save Swapora notifications.", error);
    return false;
  }
}

export function NotificationProvider({ children, username = "seller" }) {
  const [notifications, setNotifications] = useState(() => readNotifications(username));
  const [storageError, setStorageError] = useState(false);
  const [deliveryStorageError, setDeliveryStorageError] = useState(false);
  const account = username.trim().toLowerCase() || "seller";

  useEffect(() => {
    setStorageError(!saveNotifications(notifications, username));
  }, [notifications, username]);

  useEffect(() => {
    function syncNotifications(event) {
      if (event.key !== storageKey(username) || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (Array.isArray(parsed)) {
          setNotifications(parsed.filter(isValidNotification));
        }
      } catch (error) {
        console.error("Could not refresh Swapora notifications.", error);
      }
    }
    window.addEventListener("storage", syncNotifications);
    return () => window.removeEventListener("storage", syncNotifications);
  }, [username]);

  function addNotification(type, product, details = {}) {
    const notification = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      itemName: product.name || product.item,
      seller: product.seller || product.owner,
      actor: details.actor || username,
      recipient: details.recipient || username,
      requestId: details.requestId || null,
      messageText: details.messageText || "",
      createdAt: new Date().toISOString(),
      readBy: [],
      dismissedBy: [],
    };
    setNotifications((current) => [notification, ...current]);
    if (notification.recipient.toLowerCase() !== account) {
      const recipientNotifications = readNotifications(notification.recipient);
      setDeliveryStorageError(
        !saveNotifications([notification, ...recipientNotifications], notification.recipient),
      );
    }
  }

  function markRead(id) {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id
          ? {
              ...notification,
              readBy: notification.readBy.includes(account)
                ? notification.readBy
                : [...notification.readBy, account],
            }
          : notification,
      ),
    );
  }

  function clearNotifications() {
    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        dismissedBy: notification.dismissedBy.includes(account)
          ? notification.dismissedBy
          : [...notification.dismissedBy, account],
      })),
    );
  }

  const visibleNotifications = notifications.filter(
    (notification) => !notification.dismissedBy.includes(account),
  );
  const unreadCount = visibleNotifications.filter(
    (notification) => !notification.readBy.includes(account),
  ).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications: visibleNotifications,
        unreadCount,
        username,
        addNotification,
        markRead,
        clearNotifications,
      }}
    >
      {children}
      {(storageError || deliveryStorageError) && (
        <p
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg bg-rose-800 px-4 py-3 text-sm font-semibold text-white shadow-lg"
          role="alert"
        >
          Notifications could not be saved in this browser.
        </p>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider.");
  }
  return context;
}

function notificationMessage(notification) {
  if (notification.type === "swapped") {
    return `Successfully swapped "${notification.itemName}".`;
  }
  if (notification.type === "swap_requested") {
    return `${notification.actor} is interested in swapping for "${notification.itemName}".`;
  }
  if (notification.type === "message") {
    return `New message from ${notification.actor}: ${notification.messageText || notification.itemName}`;
  }

  return `${notification.seller} posted "${notification.itemName}" — it's now available to swap.`;
}

export default function NotificationFeed() {
  const { notifications, unreadCount, username, markRead, clearNotifications } =
    useNotifications();
  const navigate = useNavigate();
  const triggerRef = useRef(null);
  const lastToastId = useRef(notifications[0]?.id);
  const [isOpen, setIsOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const trigger = triggerRef.current;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!notifications.length) return undefined;
    const latest = notifications[0];
    if (latest.id === lastToastId.current) return undefined;
    lastToastId.current = latest.id;
    setShowToast(true);
    const timeoutId = window.setTimeout(() => setShowToast(false), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [notifications]);

  const latestNotification = notifications[0];

  function openNotification(notification) {
    markRead(notification.id);
    if (notification.type !== "swap_requested" && notification.type !== "message") return;
    const peer =
      notification.actor.toLowerCase() ===
      username.trim().toLowerCase()
        ? notification.recipient
        : notification.actor;
    navigate(`/inbox/${encodeURIComponent(peer)}`, {
      state: {
        itemName: notification.itemName,
        requestId: notification.requestId,
        swapRequested: notification.type === "swap_requested",
        requestedBy: notification.actor,
      },
    });
    setIsOpen(false);
  }

  return (
    <>
      {showToast && latestNotification && (
        <div className="market-notification-toast" role="status" aria-live="polite">
          <span aria-hidden="true">✦</span>
          <span>{notificationMessage(latestNotification)}</span>
        </div>
      )}

      <div className="notification-area">
        <button
          className="notification-trigger"
          type="button"
          ref={triggerRef}
          aria-expanded={isOpen}
          aria-controls={isOpen ? "notification-feed" : undefined}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span aria-hidden="true">♧</span>
          <span>Notifications</span>
          {unreadCount > 0 && (
            <span className="notification-count" aria-label={`${unreadCount} unread notifications`}>
              {unreadCount}
            </span>
          )}
        </button>

        {isOpen && (
          <section
            className="notification-panel"
            id="notification-feed"
            aria-label="Notification feed"
          >
            <div className="notification-panel-heading">
              <h2>Notifications</h2>
              <button
                className="notification-clear"
                type="button"
                onClick={clearNotifications}
                disabled={!notifications.length}
              >
                Clear
              </button>
              <button
                className="notification-close"
                type="button"
                aria-label="Close notifications"
                onClick={() => setIsOpen(false)}
              >
                ×
              </button>
            </div>
            {notifications.length > 0 ? (
              <ul className="notification-list">
                {notifications.map((notification) => (
                  <li
                    className={`notification-entry${notification.readBy.includes(
                      username.trim().toLowerCase(),
                    ) ? "" : " is-unread"}`}
                    key={notification.id}
                  >
                    <span
                      className={`notification-entry-icon notification-entry-icon--${notification.type}`}
                      aria-hidden="true"
                    >
                      {notification.type === "posted"
                        ? "＋"
                        : notification.type === "message"
                          ? "✉"
                          : "↔"}
                    </span>
                    <div className="notification-entry-copy">
                      <p>{notificationMessage(notification)}</p>
                      <time dateTime={notification.createdAt}>
                        {new Date(notification.createdAt).toLocaleString()}
                      </time>
                    </div>
                    {(notification.type === "swap_requested" ||
                      notification.type === "message") && (
                      <button
                        type="button"
                        className="notification-open"
                        onClick={() => openNotification(notification)}
                      >
                        Open chat
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="notification-empty">Your updates will appear here.</p>
            )}
          </section>
        )}
      </div>
    </>
  );
}