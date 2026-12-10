import { createContext, useContext, useEffect, useState } from "react";
import "./feeds.css";

const STORAGE_KEY = "swapora-notifications";
const NotificationContext = createContext(null);

function isValidNotification(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    (value.type === "posted" || value.type === "swapped") &&
    typeof value.itemName === "string" &&
    typeof value.seller === "string" &&
    typeof value.createdAt === "string" &&
    !Number.isNaN(Date.parse(value.createdAt))
  );
}

export function readNotifications() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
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

export function saveNotifications(notifications) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notifications));
}

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState(readNotifications);
  const [latestPostedNotification, setLatestPostedNotification] = useState(null);

  useEffect(() => {
    saveNotifications(notifications);
  }, [notifications]);

  function addNotification(type, product) {
    const notification = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      itemName: product.name,
      seller: product.seller,
      createdAt: new Date().toISOString(),
    };

    setNotifications((current) => [notification, ...current]);
    if (type === "posted") setLatestPostedNotification(notification);
  }

  return (
    <NotificationContext.Provider
      value={{ notifications, latestPostedNotification, addNotification }}
    >
      {children}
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

  return `${notification.seller} posted "${notification.itemName}" — it's now available to swap.`;
}

export default function NotificationFeed() {
  const { notifications, latestPostedNotification } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!latestPostedNotification) return undefined;

    setShowToast(true);
    const timeoutId = window.setTimeout(() => setShowToast(false), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [latestPostedNotification]);

  return (
    <>
      {showToast && latestPostedNotification && (
        <div className="market-notification-toast" role="status" aria-live="polite">
          <span aria-hidden="true">✦</span>
          <span>
            New item available: <strong>{latestPostedNotification.itemName}</strong>
          </span>
        </div>
      )}

      <div className="notification-area">
        <button
          className="notification-trigger"
          type="button"
          aria-expanded={isOpen}
          aria-controls="notification-feed"
          onClick={() => setIsOpen((open) => !open)}
        >
          <span aria-hidden="true">♧</span>
          <span>Notifications</span>
          {notifications.length > 0 && (
            <span className="notification-count" aria-label={`${notifications.length} notifications`}>
              {notifications.length}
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
                  <li className="notification-entry" key={notification.id}>
                    <span
                      className={`notification-entry-icon notification-entry-icon--${notification.type}`}
                      aria-hidden="true"
                    >
                      {notification.type === "swapped" ? "↔" : "＋"}
                    </span>
                    <div>
                      <p>{notificationMessage(notification)}</p>
                      <time dateTime={notification.createdAt}>
                        {new Date(notification.createdAt).toLocaleString()}
                      </time>
                    </div>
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