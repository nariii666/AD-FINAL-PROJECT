
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const rateLimit = require("express-rate-limit");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
const CLIENT_URL =
    process.env.CLIENT_URL || "http://localhost:5173";

if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must have at least 32 characters");
}


// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors({
    origin: CLIENT_URL
}));

app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false
}));


// ==========================================
// SOCKET.IO
// ==========================================

const io = new Server(server, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    }
});


// ==========================================
// DATABASE CONNECTION
// ==========================================

const db = new Database(
    process.env.DB_FILE ||
    path.join(__dirname, "swapora.db")
);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");


// ==========================================
// DATABASE TABLES
// ==========================================

db.exec(`

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    bio TEXT DEFAULT '',
    avatar TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    condition TEXT NOT NULL,
    image TEXT DEFAULT '',
    status TEXT DEFAULT 'available',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS exchange_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requester_id INTEGER NOT NULL,
    owner_id INTEGER NOT NULL,
    offered_item_id INTEGER NOT NULL,
    requested_item_id INTEGER NOT NULL,
    status TEXT DEFAULT 'pending',
    requester_confirmed INTEGER DEFAULT 0,
    owner_confirmed INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT,

    FOREIGN KEY (requester_id) REFERENCES users(id),
    FOREIGN KEY (owner_id) REFERENCES users(id),
    FOREIGN KEY (offered_item_id) REFERENCES items(id),
    FOREIGN KEY (requested_item_id) REFERENCES items(id)
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    reference_id INTEGER,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS points_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    reason TEXT NOT NULL,
    exchange_id INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (exchange_id) REFERENCES exchange_requests(id),

    UNIQUE(user_id, exchange_id, reason)
);

CREATE TABLE IF NOT EXISTS rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    cost INTEGER NOT NULL CHECK(cost > 0)
);

CREATE TABLE IF NOT EXISTS redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    reward_id INTEGER NOT NULL,
    cost INTEGER NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (reward_id) REFERENCES rewards(id)
);

CREATE INDEX IF NOT EXISTS idx_items_status
ON items(status);

CREATE INDEX IF NOT EXISTS idx_messages_users
ON messages(sender_id, receiver_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user
ON notifications(user_id, is_read);

INSERT OR IGNORE INTO rewards (name, cost)
VALUES
    ('Eco-friendly Badge', 100),
    ('Featured Item', 200),
    ('Priority Visibility', 300),
    ('Premium Profile Badge', 500);

`);


// ==========================================
// HELPER FUNCTIONS
// ==========================================

const get = (sql, ...params) =>
    db.prepare(sql).get(...params);

const all = (sql, ...params) =>
    db.prepare(sql).all(...params);

const run = (sql, ...params) =>
    db.prepare(sql).run(...params);

function fail(status, message) {
    throw Object.assign(new Error(message), {
        status
    });
}

function text(value, max = 255) {
    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > max
    ) {
        fail(400, "Invalid text field");
    }

    return value.trim();
}

function optionalText(value, max = 1000) {
    if (value == null || value === "") {
        return "";
    }

    return text(value, max);
}

function validId(value) {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id < 1) {
        fail(400, "Invalid ID");
    }

    return id;
}

function getItem(id) {
    return get(
        "SELECT * FROM items WHERE id = ?",
        id
    );
}

function getSwap(id) {
    return get(
        "SELECT * FROM exchange_requests WHERE id = ?",
        id
    );
}

function getBalance(userId) {
    return get(`
        SELECT COALESCE(SUM(amount), 0) AS balance
        FROM points_history
        WHERE user_id = ?
    `, userId).balance;
}

function completedSwaps(userId) {
    return get(`
        SELECT COUNT(*) AS total
        FROM exchange_requests
        WHERE status = 'completed'
        AND (
            requester_id = ?
            OR owner_id = ?
        )
    `, userId, userId).total;
}

function createNotification(
    userId,
    type,
    title,
    message,
    referenceId = null
) {
    const result = run(`
        INSERT INTO notifications (
            user_id,
            type,
            title,
            message,
            reference_id
        )
        VALUES (?, ?, ?, ?, ?)
    `,
        userId,
        type,
        title,
        message,
        referenceId
    );

    return get(`
        SELECT * FROM notifications
        WHERE id = ?
    `, result.lastInsertRowid);
}

function emitNotification(notification) {
    io.to(`user:${notification.user_id}`)
        .emit("notification", notification);
}


// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================

function authenticate(req, res, next) {
    try {
        const token = req.headers.authorization
            ?.match(/^Bearer (.+)$/)?.[1];

        if (!token) {
            return res.status(401).json({
                message: "Login required"
            });
        }

        const decoded = jwt.verify(
            token,
            JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        req.user = get(`
            SELECT id, name, email, bio, avatar
            FROM users
            WHERE id = ?
        `, decoded.sub);

        if (!req.user) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        next();

    } catch (error) {
        res.status(401).json({
            message: "Invalid or expired token"
        });
    }
}


// ==========================================
// SOCKET.IO AUTHENTICATION
// ==========================================

io.use((socket, next) => {
    try {
        const token = socket.handshake.auth.token;

        const decoded = jwt.verify(
            token,
            JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        const user = get(`
            SELECT id FROM users WHERE id = ?
        `, decoded.sub);

        if (!user) {
            return next(new Error("Invalid user"));
        }

        socket.userId = user.id;
        socket.tokenExpiry = decoded.exp * 1000;

        next();

    } catch (error) {
        next(new Error("Unauthorized"));
    }
});

io.on("connection", socket => {

    socket.join(`user:${socket.userId}`);

    const expiryTimer = setTimeout(() => {
        socket.disconnect(true);
    }, Math.max(0, socket.tokenExpiry - Date.now()));

    console.log(`User ${socket.userId} connected`);

    socket.on("disconnect", () => {
        clearTimeout(expiryTimer);
        console.log(`User ${socket.userId} disconnected`);
    });
});


// ==========================================
// 1. LOGIN / REGISTER PAGE
// ==========================================

// REGISTER

app.post("/api/auth/register", (req, res) => {

    const name = text(req.body.name, 100);
    const email = text(
        req.body.email, 254
    ).toLowerCase();

    const password = req.body.password;

    if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof password !== "string" ||
        password.length < 8 ||
        Buffer.byteLength(password) > 72
    ) {
        fail(400, "Invalid email or password");
    }

    const existingUser = get(`
        SELECT id FROM users WHERE email = ?
    `, email);

    if (existingUser) {
        fail(409, "Email already registered");
    }

    const hashedPassword = bcrypt.hashSync(
        password, 12
    );

    const result = run(`
        INSERT INTO users (name, email, password)
        VALUES (?, ?, ?)
    `, name, email, hashedPassword);

    res.status(201).json({
        message: "Registration successful",
        userId: result.lastInsertRowid
    });
});


// LOGIN

app.post("/api/auth/login", (req, res) => {

    const email = text(
        req.body.email, 254
    ).toLowerCase();

    const password = req.body.password;

    const user = get(`
        SELECT * FROM users WHERE email = ?
    `, email);

    if (
        !user ||
        typeof password !== "string" ||
        !bcrypt.compareSync(password, user.password)
    ) {
        fail(401, "Incorrect email or password");
    }

    const token = jwt.sign(
        { sub: String(user.id) },
        JWT_SECRET,
        {
            algorithm: "HS256",
            expiresIn: "7d"
        }
    );

    res.json({
        message: "Login successful",
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            avatar: user.avatar
        }
    });
});


// CURRENT USER

app.get("/api/auth/me", authenticate, (req, res) => {
    res.json(req.user);
});


// ==========================================
// 2. HOMEPAGE / BROWSING
// ==========================================

const itemQuery = `
    SELECT
        items.*,
        users.name AS owner_name,
        users.avatar AS owner_avatar

    FROM items

    JOIN users
        ON items.owner_id = users.id
`;

app.get(
    ["/api/home", "/api/items"],
    (req, res) => {

        const search = optionalText(
            req.query.q, 100
        );

        const category = optionalText(
            req.query.category, 100
        );

        const items = all(`
            ${itemQuery}

            WHERE items.status = 'available'

            AND (
                items.name LIKE ?
                OR items.description LIKE ?
            )

            AND (? = '' OR items.category = ?)

            ORDER BY items.id DESC
            LIMIT 100
        `,
            `%${search}%`,
            `%${search}%`,
            category,
            category
        );

        res.json(items);
    }
);


// ==========================================
// 3. EXCHANGE
// Items that are ready to swap
// ==========================================

app.get("/api/exchange", authenticate, (req, res) => {

    const search = optionalText(req.query.q, 100);
    const category = optionalText(
        req.query.category, 100
    );

    const items = all(`
        ${itemQuery}

        WHERE items.status = 'available'
        AND items.owner_id != ?

        AND (
            items.name LIKE ?
            OR items.description LIKE ?
        )

        AND (? = '' OR items.category = ?)

        ORDER BY items.id DESC
        LIMIT 100
    `,
        req.user.id,
        `%${search}%`,
        `%${search}%`,
        category,
        category
    );

    res.json(items);
});


// ==========================================
// 4. PROFILE
// ==========================================

// GET PROFILE

app.get("/api/profile", authenticate, (req, res) => {

    const userId = req.user.id;

    const items = all(`
        SELECT * FROM items
        WHERE owner_id = ?
        AND status != 'deleted'
        ORDER BY id DESC
    `, userId);

    res.json({
        ...req.user,
        points: getBalance(userId),
        completed: completedSwaps(userId),
        items
    });
});


// UPDATE PROFILE

app.put("/api/profile", authenticate, (req, res) => {

    const name = text(req.body.name, 100);
    const bio = optionalText(req.body.bio);
    const avatar = optionalText(
        req.body.avatar, 2000
    );

    run(`
        UPDATE users
        SET name = ?, bio = ?, avatar = ?
        WHERE id = ?
    `, name, bio, avatar, req.user.id);

    const profile = get(`
        SELECT id, name, email, bio, avatar
        FROM users
        WHERE id = ?
    `, req.user.id);

    res.json(profile);
});


// VIEW OTHER USER PROFILE

app.get("/api/profile/:id", authenticate, (req, res) => {

    const userId = validId(req.params.id);

    const user = get(`
        SELECT id, name, bio, avatar
        FROM users
        WHERE id = ?
    `, userId);

    if (!user) {
        fail(404, "User not found");
    }

    const items = all(`
        SELECT * FROM items
        WHERE owner_id = ?
        AND status = 'available'
    `, userId);

    res.json({
        ...user,
        completed: completedSwaps(userId),
        items
    });
});


// ==========================================
// 5. HISTORY TRANSACTION
// ==========================================

const swapQuery = `
    SELECT
        e.*,
        a.name AS offered_item,
        a.image AS offered_image,
        b.name AS requested_item,
        b.image AS requested_image,
        u1.name AS requester_name,
        u2.name AS owner_name

    FROM exchange_requests e

    JOIN items a
        ON a.id = e.offered_item_id

    JOIN items b
        ON b.id = e.requested_item_id

    JOIN users u1
        ON u1.id = e.requester_id

    JOIN users u2
        ON u2.id = e.owner_id
`;

app.get("/api/history", authenticate, (req, res) => {

    const history = all(`
        ${swapQuery}

        WHERE (
            e.requester_id = ?
            OR e.owner_id = ?
        )

        AND e.status IN (
            'completed',
            'rejected',
            'cancelled'
        )

        ORDER BY e.updated_at DESC, e.id DESC
    `, req.user.id, req.user.id);

    res.json(history);
});


// ==========================================
// 6. FEEDSNOFS / NOTIFICATIONS
// ==========================================

// GET NOTIFICATIONS

app.get(
    ["/api/notifications", "/api/feedsnofs"],
    authenticate,
    (req, res) => {

        const notifications = all(`
            SELECT * FROM notifications
            WHERE user_id = ?

            ORDER BY
                CASE
                    WHEN type = 'message'
                    AND is_read = 0 THEN 0
                    WHEN is_read = 0 THEN 1
                    ELSE 2
                END,
                id DESC

            LIMIT 100
        `, req.user.id);

        res.json(notifications);
    }
);


// MARK ALL NOTIFICATIONS AS READ

app.patch(
    "/api/notifications/read-all",
    authenticate,
    (req, res) => {

        run(`
            UPDATE notifications
            SET is_read = 1
            WHERE user_id = ?
        `, req.user.id);

        io.to(`user:${req.user.id}`)
            .emit("notifications_updated");

        res.json({
            message: "All notifications marked as read"
        });
    }
);


// MARK ONE NOTIFICATION AS READ

app.patch(
    "/api/notifications/:id/read",
    authenticate,
    (req, res) => {

        const result = run(`
            UPDATE notifications
            SET is_read = 1
            WHERE id = ?
            AND user_id = ?
        `,
            validId(req.params.id),
            req.user.id
        );

        if (!result.changes) {
            fail(404, "Notification not found");
        }

        io.to(`user:${req.user.id}`)
            .emit("notifications_updated");

        res.json({
            message: "Notification marked as read"
        });
    }
);


// ==========================================
// 7. INBOX / MESSAGING
// ==========================================

// GET INBOX CONVERSATIONS

app.get("/api/inbox", authenticate, (req, res) => {

    const userId = req.user.id;

    const conversations = all(`
        WITH conversation_messages AS (
            SELECT *,
                CASE
                    WHEN sender_id = ?
                    THEN receiver_id
                    ELSE sender_id
                END AS partner_id

            FROM messages
            WHERE sender_id = ?
            OR receiver_id = ?
        ),

        latest_messages AS (
            SELECT partner_id, MAX(id) AS last_id
            FROM conversation_messages
            GROUP BY partner_id
        )

        SELECT
            users.id AS user_id,
            users.name,
            users.avatar,
            m.message AS last_message,
            m.sender_id,
            m.created_at,

            (
                SELECT COUNT(*)
                FROM messages unread
                WHERE unread.sender_id = users.id
                AND unread.receiver_id = ?
                AND unread.is_read = 0
            ) AS unread_count

        FROM latest_messages latest

        JOIN messages m
            ON m.id = latest.last_id

        JOIN users
            ON users.id = latest.partner_id

        ORDER BY m.id DESC
    `, userId, userId, userId, userId);

    res.json(conversations);
});


// GET CONVERSATION

app.get(
    "/api/messages/:userId",
    authenticate,
    (req, res) => {

        const currentUser = req.user.id;
        const otherUser = validId(req.params.userId);

        const messages = all(`
            SELECT * FROM (
                SELECT
                    messages.*,
                    users.name AS sender_name

                FROM messages

                JOIN users
                    ON users.id = messages.sender_id

                WHERE (
                    sender_id = ?
                    AND receiver_id = ?
                )

                OR (
                    sender_id = ?
                    AND receiver_id = ?
                )

                ORDER BY messages.id DESC
                LIMIT 200
            )
            ORDER BY id ASC
        `,
            currentUser,
            otherUser,
            otherUser,
            currentUser
        );

        res.json(messages);
    }
);


// MARK CONVERSATION AS READ

app.patch(
    "/api/messages/:userId/read",
    authenticate,
    (req, res) => {

        const otherUser = validId(req.params.userId);

        const markRead = db.transaction(() => {

            run(`
                UPDATE messages
                SET is_read = 1
                WHERE sender_id = ?
                AND receiver_id = ?
            `, otherUser, req.user.id);

            run(`
                UPDATE notifications
                SET is_read = 1
                WHERE user_id = ?
                AND type = 'message'
                AND reference_id = ?
            `, req.user.id, otherUser);
        });

        markRead();

        io.to(`user:${req.user.id}`)
            .emit("notifications_updated");

        io.to(`user:${req.user.id}`)
            .emit("inbox_updated");

        res.json({
            message: "Conversation marked as read"
        });
    }
);


// SEND MESSAGE

app.post("/api/messages", authenticate, (req, res) => {

    const receiverId = validId(
        req.body.receiver_id
    );

    const message = text(req.body.message, 3000);

    if (receiverId === req.user.id) {
        fail(400, "You cannot message yourself");
    }

    const receiver = get(`
        SELECT id FROM users WHERE id = ?
    `, receiverId);

    if (!receiver) {
        fail(404, "Receiver not found");
    }

    const sendMessage = db.transaction(() => {

        const result = run(`
            INSERT INTO messages (
                sender_id,
                receiver_id,
                message
            )
            VALUES (?, ?, ?)
        `,
            req.user.id,
            receiverId,
            message
        );

        const newMessage = get(`
            SELECT * FROM messages
            WHERE id = ?
        `, result.lastInsertRowid);

        const notification = createNotification(
            receiverId,
            "message",
            "New Message",
            `${req.user.name}: ${message.slice(0, 150)}`,
            req.user.id
        );

        return {
            newMessage,
            notification
        };
    });

    const result = sendMessage();

    io.to(`user:${receiverId}`)
        .to(`user:${req.user.id}`)
        .emit("new_message", result.newMessage);

    emitNotification(result.notification);

    res.status(201).json(result.newMessage);
});


// ==========================================
// 8. SWAP PAGE
// Actual trading transactions
// ==========================================

app.get(
    ["/api/swaps", "/api/exchanges"],
    authenticate,
    (req, res) => {

        const swaps = all(`
            ${swapQuery}

            WHERE (
                e.requester_id = ?
                OR e.owner_id = ?
            )

            AND e.status IN (
                'pending',
                'accepted'
            )

            ORDER BY e.id DESC
        `, req.user.id, req.user.id);

        res.json(swaps);
    }
);


// GET SPECIFIC SWAP

app.get("/api/swaps/:id", authenticate, (req, res) => {

    const swap = get(`
        ${swapQuery}
        WHERE e.id = ?
        AND (
            e.requester_id = ?
            OR e.owner_id = ?
        )
    `,
        validId(req.params.id),
        req.user.id,
        req.user.id
    );

    if (!swap) {
        fail(404, "Swap not found");
    }

    res.json(swap);
});


// UPDATE SWAP STATUS

app.patch(
    ["/api/swaps/:id", "/api/exchanges/:id"],
    authenticate,
    (req, res) => {

        const swapId = validId(req.params.id);
        const action = req.body.action;
        const userId = req.user.id;

        const updateSwap = db.transaction(() => {

            const swap = getSwap(swapId);
            const notifications = [];

            if (
                !swap ||
                ![
                    swap.requester_id,
                    swap.owner_id
                ].includes(userId)
            ) {
                fail(404, "Swap not found");
            }

            const partnerId =
                userId === swap.requester_id
                    ? swap.owner_id
                    : swap.requester_id;


            // ACCEPT SWAP

            if (
                action === "accept" &&
                swap.status === "pending" &&
                userId === swap.owner_id
            ) {

                const offered = getItem(
                    swap.offered_item_id
                );

                const requested = getItem(
                    swap.requested_item_id
                );

                if (
                    !offered ||
                    !requested ||
                    offered.status !== "available" ||
                    requested.status !== "available"
                ) {
                    fail(409, "Items are unavailable");
                }

                run(`
                    UPDATE items
                    SET status = 'reserved'
                    WHERE id IN (?, ?)
                `,
                    swap.offered_item_id,
                    swap.requested_item_id
                );

                run(`
                    UPDATE exchange_requests
                    SET status = 'accepted',
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `, swapId);

                // Cancel competing offers

                const competing = all(`
                    SELECT * FROM exchange_requests
                    WHERE id != ?
                    AND status = 'pending'
                    AND (
                        offered_item_id IN (?, ?)
                        OR requested_item_id IN (?, ?)
                    )
                `,
                    swapId,
                    swap.offered_item_id,
                    swap.requested_item_id,
                    swap.offered_item_id,
                    swap.requested_item_id
                );

                for (const other of competing) {

                    run(`
                        UPDATE exchange_requests
                        SET status = 'cancelled',
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `, other.id);

                    for (const participant of [
                        other.requester_id,
                        other.owner_id
                    ]) {
                        notifications.push(
                            createNotification(
                                participant,
                                "swap",
                                "Offer Cancelled",
                                "An item is no longer available.",
                                other.id
                            )
                        );
                    }
                }

                notifications.push(
                    createNotification(
                        partnerId,
                        "swap",
                        "Exchange Accepted",
                        `${req.user.name} accepted your offer.`,
                        swapId
                    )
                );
            }


            // REJECT SWAP

            else if (
                action === "reject" &&
                swap.status === "pending" &&
                userId === swap.owner_id
            ) {

                run(`
                    UPDATE exchange_requests
                    SET status = 'rejected',
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `, swapId);

                notifications.push(
                    createNotification(
                        partnerId,
                        "swap",
                        "Exchange Rejected",
                        "Your exchange offer was rejected.",
                        swapId
                    )
                );
            }


            // CANCEL SWAP

            else if (
                action === "cancel" &&
                (
                    (
                        swap.status === "pending" &&
                        userId === swap.requester_id
                    )
                    ||
                    (
                        swap.status === "accepted" &&
                        !swap.requester_confirmed &&
                        !swap.owner_confirmed
                    )
                )
            ) {

                if (swap.status === "accepted") {

                    run(`
                        UPDATE items
                        SET status = 'available'
                        WHERE id IN (?, ?)
                    `,
                        swap.offered_item_id,
                        swap.requested_item_id
                    );
                }

                run(`
                    UPDATE exchange_requests
                    SET status = 'cancelled',
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `, swapId);

                notifications.push(
                    createNotification(
                        partnerId,
                        "swap",
                        "Exchange Cancelled",
                        "The exchange was cancelled.",
                        swapId
                    )
                );
            }


            // CONFIRM SWAP

            else if (
                action === "confirm" &&
                swap.status === "accepted"
            ) {

                const alreadyConfirmed =
                    userId === swap.requester_id
                        ? swap.requester_confirmed
                        : swap.owner_confirmed;

                if (alreadyConfirmed) {
                    fail(409, "You already confirmed");
                }

                if (userId === swap.requester_id) {

                    run(`
                        UPDATE exchange_requests
                        SET requester_confirmed = 1,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `, swapId);

                } else {

                    run(`
                        UPDATE exchange_requests
                        SET owner_confirmed = 1,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `, swapId);
                }

                const updated = getSwap(swapId);


                // BOTH USERS CONFIRMED

                if (
                    updated.requester_confirmed &&
                    updated.owner_confirmed
                ) {

                    run(`
                        UPDATE exchange_requests
                        SET status = 'completed',
                            updated_at = CURRENT_TIMESTAMP,
                            completed_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `, swapId);

                    run(`
                        UPDATE items
                        SET status = 'swapped'
                        WHERE id IN (?, ?)
                    `,
                        swap.offered_item_id,
                        swap.requested_item_id
                    );


                    // AWARD POINTS

                    for (const participant of [
                        swap.requester_id,
                        swap.owner_id
                    ]) {

                        let earned = 20;

                        run(`
                            INSERT INTO points_history (
                                user_id,
                                amount,
                                reason,
                                exchange_id
                            )
                            VALUES (?, ?, ?, ?)
                        `,
                            participant,
                            20,
                            "Completed swap",
                            swapId
                        );


                        // BONUS EVERY FIVE SWAPS

                        if (
                            completedSwaps(participant)
                            % 5 === 0
                        ) {

                            run(`
                                INSERT INTO points_history (
                                    user_id,
                                    amount,
                                    reason,
                                    exchange_id
                                )
                                VALUES (?, ?, ?, ?)
                            `,
                                participant,
                                50,
                                "Milestone bonus",
                                swapId
                            );

                            earned += 50;
                        }

                        notifications.push(
                            createNotification(
                                participant,
                                "points",
                                "Swap Completed",
                                `You earned ${earned} points!`,
                                swapId
                            )
                        );
                    }

                } else {

                    notifications.push(
                        createNotification(
                            partnerId,
                            "swap",
                            "Swap Confirmation",
                            `${req.user.name} confirmed the swap.`,
                            swapId
                        )
                    );
                }

            } else {
                fail(409, "Invalid swap action");
            }

            return {
                swap: getSwap(swapId),
                notifications
            };
        });

        const result = updateSwap();

        for (const notification of result.notifications) {
            emitNotification(notification);
        }

        io.to(`user:${result.swap.requester_id}`)
            .to(`user:${result.swap.owner_id}`)
            .emit("swap_updated", result.swap);

        res.json(result.swap);
    }
);


// ==========================================
// 9. ITEM DETAILS
// ==========================================

app.get("/api/items/:id", (req, res) => {

    const item = get(`
        ${itemQuery}
        WHERE items.id = ?
        AND items.status != 'deleted'
    `, validId(req.params.id));

    if (!item) {
        fail(404, "Item not found");
    }

    res.json(item);
});


// ==========================================
// 10. SIDEBAR
// ==========================================

app.get(
    ["/api/sidebar", "/api/dashboard"],
    authenticate,
    (req, res) => {

        const userId = req.user.id;

        const unreadMessages = get(`
            SELECT COUNT(*) AS total
            FROM messages
            WHERE receiver_id = ?
            AND is_read = 0
        `, userId).total;

        const unreadNotifications = get(`
            SELECT COUNT(*) AS total
            FROM notifications
            WHERE user_id = ?
            AND is_read = 0
        `, userId).total;

        const pendingSwaps = get(`
            SELECT COUNT(*) AS total
            FROM exchange_requests
            WHERE owner_id = ?
            AND status = 'pending'
        `, userId).total;

        res.json({
            user: req.user,
            points: getBalance(userId),
            completed: completedSwaps(userId),
            unread_messages: unreadMessages,
            unread_notifications: unreadNotifications,
            pending_swaps: pendingSwaps,
            pending: pendingSwaps
        });
    }
);


// ==========================================
// 11. POINT SYSTEM
// ==========================================

// GET POINTS

app.get("/api/points", authenticate, (req, res) => {

    res.json({
        balance: getBalance(req.user.id),
        completed: completedSwaps(req.user.id)
    });
});


// POINT HISTORY

app.get(
    "/api/points/history",
    authenticate,
    (req, res) => {

        const history = all(`
            SELECT * FROM points_history
            WHERE user_id = ?
            ORDER BY id DESC
        `, req.user.id);

        res.json(history);
    }
);


// AVAILABLE REWARDS

app.get("/api/rewards", (req, res) => {

    res.json(all(`
        SELECT * FROM rewards
        ORDER BY cost ASC
    `));
});


// REDEEM POINTS

app.post(
    "/api/points/redeem",
    authenticate,
    (req, res) => {

        const rewardId = validId(req.body.reward_id);

        const redeem = db.transaction(() => {

            const reward = get(`
                SELECT * FROM rewards
                WHERE id = ?
            `, rewardId);

            if (!reward) {
                fail(404, "Reward not found");
            }

            if (getBalance(req.user.id) < reward.cost) {
                fail(409, "Insufficient points");
            }

            const result = run(`
                INSERT INTO redemptions (
                    user_id,
                    reward_id,
                    cost
                )
                VALUES (?, ?, ?)
            `,
                req.user.id,
                rewardId,
                reward.cost
            );

            run(`
                INSERT INTO points_history (
                    user_id,
                    amount,
                    reason
                )
                VALUES (?, ?, ?)
            `,
                req.user.id,
                -reward.cost,
                `Redemption #${result.lastInsertRowid}`
            );

            const notification = createNotification(
                req.user.id,
                "reward",
                "Reward Redeemed",
                `Redemption requested for ${reward.name}.`,
                Number(result.lastInsertRowid)
            );

            return {
                message: "Reward redemption submitted",
                redemption_id: result.lastInsertRowid,
                balance: getBalance(req.user.id),
                status: "pending",
                notification
            };
        });

        const result = redeem();

        emitNotification(result.notification);

        res.status(201).json(result);
    }
);


// REDEMPTION HISTORY

app.get(
    "/api/points/redemptions",
    authenticate,
    (req, res) => {

        const redemptions = all(`
            SELECT
                redemptions.*,
                rewards.name

            FROM redemptions

            JOIN rewards
                ON rewards.id = redemptions.reward_id

            WHERE redemptions.user_id = ?

            ORDER BY redemptions.id DESC
        `, req.user.id);

        res.json(redemptions);
    }
);


// ==========================================
// 12. ADD ITEM PAGE
// ==========================================

function itemFields(body) {
    return [
        text(body.name, 200),
        text(body.description, 3000),
        text(body.category, 100),
        text(body.condition, 100),
        optionalText(body.image, 2000)
    ];
}


// POST NEW ITEM

app.post("/api/items", authenticate, (req, res) => {

    const fields = itemFields(req.body);

    const createItem = db.transaction(() => {

        const result = run(`
            INSERT INTO items (
                owner_id,
                name,
                description,
                category,
                condition,
                image
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `, req.user.id, ...fields);

        const item = getItem(result.lastInsertRowid);

        // Notify other registered users

        const users = all(`
            SELECT id FROM users WHERE id != ?
        `, req.user.id);

        const notifications = [];

        for (const user of users) {

            notifications.push(
                createNotification(
                    user.id,
                    "new_item",
                    "New Item Posted",
                    `${req.user.name} posted ${item.name}.`,
                    item.id
                )
            );
        }

        return {
            item,
            notifications
        };
    });

    const result = createItem();

    for (const notification of result.notifications) {
        emitNotification(notification);
    }

    io.emit("new_item", result.item);

    res.status(201).json(result.item);
});


// ==========================================
// 13. EXCHANGE ITEM
// Submit an exchange offer
// ==========================================

app.post("/api/exchanges", authenticate, (req, res) => {

    const offeredId = validId(
        req.body.offered_item_id
    );

    const requestedId = validId(
        req.body.requested_item_id
    );

    const createExchange = db.transaction(() => {

        const offered = getItem(offeredId);
        const requested = getItem(requestedId);

        if (!offered || !requested) {
            fail(404, "Item not found");
        }

        if (offered.owner_id !== req.user.id) {
            fail(403, "You do not own the offered item");
        }

        if (requested.owner_id === req.user.id) {
            fail(400, "You cannot exchange your own item");
        }

        if (
            offered.status !== "available" ||
            requested.status !== "available"
        ) {
            fail(409, "Items are unavailable");
        }

        const existing = get(`
            SELECT id
            FROM exchange_requests
            WHERE offered_item_id = ?
            AND requested_item_id = ?
            AND status = 'pending'
        `, offeredId, requestedId);

        if (existing) {
            fail(409, "Exchange request already exists");
        }

        const result = run(`
            INSERT INTO exchange_requests (
                requester_id,
                owner_id,
                offered_item_id,
                requested_item_id
            )
            VALUES (?, ?, ?, ?)
        `,
            req.user.id,
            requested.owner_id,
            offeredId,
            requestedId
        );

        const exchange = getSwap(result.lastInsertRowid);

        const notification = createNotification(
            requested.owner_id,
            "exchange",
            "New Exchange Request",
            `${req.user.name} offered ${offered.name} for ${requested.name}.`,
            exchange.id
        );

        return {
            exchange,
            notification
        };
    });

    const result = createExchange();

    emitNotification(result.notification);

    io.to(`user:${result.exchange.owner_id}`)
        .emit("new_exchange", result.exchange);

    res.status(201).json(result.exchange);
});


// ==========================================
// 14. GENERAL MODAL ACTIONS
// Edit item, delete item and confirmations
// ==========================================

// EDIT ITEM

app.put("/api/items/:id", authenticate, (req, res) => {

    const itemId = validId(req.params.id);
    const item = getItem(itemId);

    if (!item || item.owner_id !== req.user.id) {
        fail(404, "Item not found");
    }

    if (item.status !== "available") {
        fail(409, "Item cannot be edited");
    }

    run(`
        UPDATE items
        SET
            name = ?,
            description = ?,
            category = ?,
            condition = ?,
            image = ?
        WHERE id = ?
    `, ...itemFields(req.body), itemId);

    const updatedItem = getItem(itemId);

    io.emit("item_updated", updatedItem);

    res.json(updatedItem);
});


// DELETE ITEM

app.delete(
    "/api/items/:id",
    authenticate,
    (req, res) => {

        const itemId = validId(req.params.id);

        const deleteItem = db.transaction(() => {

            const item = getItem(itemId);

            if (
                !item ||
                item.owner_id !== req.user.id
            ) {
                fail(404, "Item not found");
            }

            if (item.status !== "available") {
                fail(409, "Item cannot be deleted");
            }

            run(`
                UPDATE items
                SET status = 'deleted'
                WHERE id = ?
            `, itemId);

            const affected = all(`
                SELECT * FROM exchange_requests
                WHERE status = 'pending'
                AND (
                    offered_item_id = ?
                    OR requested_item_id = ?
                )
            `, itemId, itemId);

            const notifications = [];

            for (const swap of affected) {

                run(`
                    UPDATE exchange_requests
                    SET status = 'cancelled',
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `, swap.id);

                for (const participant of [
                    swap.requester_id,
                    swap.owner_id
                ]) {

                    notifications.push(
                        createNotification(
                            participant,
                            "swap",
                            "Exchange Cancelled",
                            "An exchange item was deleted.",
                            swap.id
                        )
                    );
                }
            }

            return notifications;
        });

        const notifications = deleteItem();

        for (const notification of notifications) {
            emitNotification(notification);
        }

        io.emit("item_deleted", {
            id: itemId
        });

        res.json({
            message: "Item deleted successfully"
        });
    }
);


// ==========================================
// SERVER STATUS
// ==========================================

app.get("/", (req, res) => {

    res.json({
        message: "SWAPORA Backend is running",
        status: "online"
    });
});


// ==========================================
// INVALID ROUTE
// ==========================================

app.use((req, res) => {

    res.status(404).json({
        message: "Route not found"
    });
});


// ==========================================
// ERROR HANDLING
// ==========================================

app.use((err, req, res, next) => {

    const status = err.status || 500;

    if (status >= 500) {
        console.error(err);
    }

    res.status(status).json({
        message: status >= 500
            ? "Internal server error"
            : err.message
    });
});


// ==========================================
// START SERVER
// ==========================================

server.listen(PORT, () => {

    console.log("==================================");
    console.log("SWAPORA Backend is running");
    console.log(`Server: http://localhost:${PORT}`);
    console.log("Database: SQLite");
    console.log("Socket.IO: Enabled");
    console.log("==================================");

});
