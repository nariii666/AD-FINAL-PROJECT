
const API_URL =
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api";

async function request(endpoint, method = "GET", body) {

    const token = localStorage.getItem("token");

    const response = await fetch(`${API_URL}${endpoint}`, {
        method,

        headers: {
            "Content-Type": "application/json",

            ...(token && {
                Authorization: `Bearer ${token}`
            })
        },

        ...(body !== undefined && {
            body: JSON.stringify(body)
        })
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.message || "Request failed"
        );
    }

    return data;
}


// LOGIN / REGISTER

export const register = (data) =>
    request("/auth/register", "POST", data);

export async function login(data) {

    const result = await request(
        "/auth/login", "POST", data
    );

    localStorage.setItem("token", result.token);

    return result;
}

export const logout = () =>
    localStorage.removeItem("token");

export const getCurrentUser = () =>
    request("/auth/me");


// HOMEPAGE / BROWSING

export const getHome = () =>
    request("/home");

export const getItems = (search = "", category = "") =>
    request(
        `/items?q=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`
    );


// EXCHANGE

export const getExchangeItems = (search = "") =>
    request(
        `/exchange?q=${encodeURIComponent(search)}`
    );


// PROFILE

export const getProfile = () =>
    request("/profile");

export const updateProfile = (data) =>
    request("/profile", "PUT", data);

export const getUserProfile = (id) =>
    request(`/profile/${id}`);


// TRANSACTION HISTORY

export const getHistory = () =>
    request("/history");


// FEEDSNOFS

export const getNotifications = () =>
    request("/feedsnofs");

export const readNotification = (id) =>
    request(`/notifications/${id}/read`, "PATCH");

export const readAllNotifications = () =>
    request("/notifications/read-all", "PATCH");


// INBOX

export const getInbox = () =>
    request("/inbox");

export const getMessages = (userId) =>
    request(`/messages/${userId}`);

export const sendMessage = (receiverId, message) =>
    request("/messages", "POST", {
        receiver_id: receiverId,
        message
    });

export const readMessages = (userId) =>
    request(`/messages/${userId}/read`, "PATCH");


// SWAP

export const getSwaps = () =>
    request("/swaps");

export const getSwap = (id) =>
    request(`/swaps/${id}`);

export const updateSwap = (id, action) =>
    request(`/swaps/${id}`, "PATCH", {
        action
    });


// ITEM DETAILS

export const getItemDetails = (id) =>
    request(`/items/${id}`);


// SIDEBAR

export const getSidebar = () =>
    request("/sidebar");


// POINT SYSTEM

export const getPoints = () =>
    request("/points");

export const getPointsHistory = () =>
    request("/points/history");

export const getRewards = () =>
    request("/rewards");

export const redeemReward = (rewardId) =>
    request("/points/redeem", "POST", {
        reward_id: rewardId
    });

export const getRedemptions = () =>
    request("/points/redemptions");


// ADD ITEM

export const addItem = (data) =>
    request("/items", "POST", data);


// EXCHANGE ITEM

export const createExchange = (
    offeredItemId,
    requestedItemId
) =>
    request("/exchanges", "POST", {
        offered_item_id: offeredItemId,
        requested_item_id: requestedItemId
    });


// GENERAL MODAL ACTIONS

export const updateItem = (id, data) =>
    request(`/items/${id}`, "PUT", data);

export const deleteItem = (id) =>
    request(`/items/${id}`, "DELETE");
