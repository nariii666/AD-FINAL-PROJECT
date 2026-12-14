const API_URL = (process.env.REACT_APP_API_URL || "http://localhost:3001/api")
  .replace(/\/+$/, "");

export async function request(endpoint, method = "GET", body) {
  const token = localStorage.getItem("token");
  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    throw new Error("Cannot reach the Swapora server. Check that the backend is running.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) localStorage.removeItem("token");
    throw new Error(data?.message || `Request failed (${response.status}).`);
  }
  return data;
}

export const register = (details) => request("/auth/register", "POST", details);

export async function login(credentials) {
  const result = await request("/auth/login", "POST", credentials);
  localStorage.setItem("token", result.token);
  return result.user;
}

export const logout = () => localStorage.removeItem("token");
export const getCurrentUser = () => request("/auth/me");
export const getHome = (search = "", category = "") =>
  request(`/home?q=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`);
export const getItems = (search = "", category = "") =>
  request(`/items?q=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`);
export const getExchangeItems = (search = "", category = "") =>
  request(`/exchange?q=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`);
export const getItem = (id) => request(`/items/${encodeURIComponent(id)}`);
export const createItem = (item) => request("/items", "POST", item);
export const updateItem = (id, item) => request(`/items/${encodeURIComponent(id)}`, "PUT", item);
export const deleteItem = (id) => request(`/items/${encodeURIComponent(id)}`, "DELETE");
export const getItemComments = (id) => request(`/items/${encodeURIComponent(id)}/comments`);
export const addItemComment = (id, text) =>
  request(`/items/${encodeURIComponent(id)}/comments`, "POST", { text });
export const addCommentReply = (commentId, text) =>
  request(`/comments/${encodeURIComponent(commentId)}/replies`, "POST", { text });
export const deleteComment = (commentId) =>
  request(`/comments/${encodeURIComponent(commentId)}`, "DELETE");
export const getProfile = () => request("/profile");
export const getUserProfile = (id) => request(`/profile/${encodeURIComponent(id)}`);
export const rateUserProfile = (id, rating, comment) =>
  request(`/profile/${encodeURIComponent(id)}/rating`, "PUT", { rating, comment });
export const updateProfile = (profile) => request("/profile", "PUT", profile);
export const getHistory = () => request("/history");
export const getNotifications = () => request("/notifications");
export const readNotification = (id) => request(`/notifications/${id}/read`, "PATCH");
export const readAllNotifications = () => request("/notifications/read-all", "PATCH");
export const getInbox = () => request("/inbox");
export const getMessages = (userId) => request(`/messages/${encodeURIComponent(userId)}`);
export const sendMessage = (receiverId, message) =>
  request("/messages", "POST", { receiver_id: receiverId, message });
export const readMessages = (userId) =>
  request(`/messages/${encodeURIComponent(userId)}/read`, "PATCH");
export const getSwaps = () => request("/swaps");
export const getSwap = (id) => request(`/swaps/${encodeURIComponent(id)}`);
export const createExchange = (offeredItemId, requestedItemId) =>
  request("/exchanges", "POST", {
    offered_item_id: offeredItemId,
    requested_item_id: requestedItemId,
  });
export const updateSwap = (id, action) =>
  request(`/swaps/${encodeURIComponent(id)}`, "PATCH", { action });
export const getPoints = () => request("/points");
export const getPointsHistory = () => request("/points/history");
export const getRewards = () => request("/rewards");
export const redeemReward = (rewardId) =>
  request("/points/redeem", "POST", { reward_id: rewardId });
export const getRedemptions = () => request("/points/redemptions");
