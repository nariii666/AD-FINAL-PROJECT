require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const rateLimit = require("express-rate-limit");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must have at least 32 characters");
}


// ==========================================
// MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false
}));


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
    avatar TEXT DEFAULT ''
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

    FOREIGN KEY (requester_id) REFERENCES users(id),
    FOREIGN KEY (owner_id) REFERENCES users(id),
    FOREIGN KEY (offered_item_id) REFERENCES items(id),
    FOREIGN KEY (requested_item_id) REFERENCES items(id)
);

CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exchange_id INTEGER NOT NULL,
    reviewer_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
    comment TEXT DEFAULT '',

    FOREIGN KEY (exchange_id) REFERENCES exchange_requests(id),
    FOREIGN KEY (reviewer_id) REFERENCES users(id),
    FOREIGN KEY (user_id) REFERENCES users(id),

    UNIQUE(exchange_id, reviewer_id)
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

INSERT OR IGNORE INTO rewards (name, cost)
VALUES
    ('Eco-friendly badge', 100),
    ('Featured listing', 200),
    ('Priority visibility', 300),
    ('Premium profile badge', 500);

`);


// ==========================================
// HELPER FUNCTIONS
// ==========================================

const get = (sql, ...args) => {
    return db.prepare(sql).get(...args);
};

const all = (sql, ...args) => {
    return db.prepare(sql).all(...args);
};

const run = (sql, ...args) => {
    return db.prepare(sql).run(...args);
};

function fail(status, message) {
    throw Object.assign(new Error(message), { status });
}

function validateText(value, max = 200) {
    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > max
    ) {
        fail(400, "Invalid text field");
    }

    return value.trim();
}

function optionalText(value, max = 500) {
    if (value == null || value === "") {
        return "";
    }

    return validateText(value, max);
}

function validateId(value) {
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

function getExchange(id) {
    return get(
        "SELECT * FROM exchange_requests WHERE id = ?",
        id
    );
}

function getPoints(userId) {
    return get(`
        SELECT COALESCE(SUM(amount), 0) AS total
        FROM points_history
        WHERE user_id = ?
    `, userId).total;
}

function getCompletedExchanges(userId) {
    return get(`
        SELECT COUNT(*) AS total
        FROM exchange_requests
        WHERE status = 'completed'
        AND (requester_id = ? OR owner_id = ?)
    `, userId, userId).total;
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

        const decoded = jwt.verify(token, JWT_SECRET, {
            algorithms: ["HS256"]
        });

        req.user = get(`
            SELECT id, name, email, bio, avatar
            FROM users
            WHERE id = ?
        `, decoded.sub);

        if (!req.user) {
            return res.status(401).json({
                message: "Invalid account"
            });
        }

        next();

    } catch (error) {
        res.status(401).json({
            message: "Invalid or expired session"
        });
    }
}


// ==========================================
// 1. REGISTER
// ==========================================

app.post("/api/auth/register", (req, res) => {

    const name = validateText(req.body.name, 100);
    const email = validateText(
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

    const existingUser = get(
        "SELECT id FROM users WHERE email = ?",
        email
    );

    if (existingUser) {
        fail(409, "Email already registered");
    }

    const hashedPassword = bcrypt.hashSync(password, 12);

    const result = run(`
        INSERT INTO users (name, email, password)
        VALUES (?, ?, ?)
    `, name, email, hashedPassword);

    res.status(201).json({
        id: result.lastInsertRowid,
        message: "Registered successfully"
    });
});


// ==========================================
// 2. LOGIN
// ==========================================

app.post("/api/auth/login", (req, res) => {

    const email = validateText(
        req.body.email, 254
    ).toLowerCase();

    const password = req.body.password;

    const user = get(
        "SELECT * FROM users WHERE email = ?",
        email
    );

    if (
        !user ||
        typeof password !== "string" ||
        !bcrypt.compareSync(password, user.password)
    ) {
        fail(401, "Invalid email or password");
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
            email: user.email
        }
    });
});

app.get("/api/auth/me", authenticate, (req, res) => {
    res.json(req.user);
});


// ==========================================
// 3. HOMEPAGE, BROWSING AND FEED
// ==========================================

const publicItems = `
    SELECT items.*, users.name AS owner_name
    FROM items
    JOIN users ON items.owner_id = users.id
`;

app.get(
    ["/api/home", "/api/items", "/api/feed"],
    (req, res) => {

        const search = optionalText(req.query.q, 100);
        const category = optionalText(
            req.query.category, 100
        );

        const items = all(`
            ${publicItems}

            WHERE items.status = 'available'

            AND (
                items.name LIKE ?
                OR items.description LIKE ?
            )

            AND (? = '' OR items.category = ?)

            ORDER BY items.id DESC
            LIMIT 100

        `, `%${search}%`, `%${search}%`,
            category, category);

        res.json(items);
    }
);


// ==========================================
// 4. SIDEBAR / DASHBOARD
// ==========================================

app.get("/api/dashboard", authenticate, (req, res) => {

    const userId = req.user.id;

    const pendingRequests = get(`
        SELECT COUNT(*) AS total
        FROM exchange_requests
        WHERE owner_id = ?
        AND status = 'pending'
    `, userId).total;

    res.json({
        user: req.user,
        points: getPoints(userId),
        completed: getCompletedExchanges(userId),
        pending: pendingRequests
    });
});


// ==========================================
// 5. ADD ITEM
// ==========================================

function itemFields(body) {
    return [
        validateText(body.name),
        validateText(body.description, 3000),
        validateText(body.category, 100),
        validateText(body.condition, 100),
        optionalText(body.image, 2000)
    ];
}

app.post("/api/items", authenticate, (req, res) => {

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
    `, req.user.id, ...itemFields(req.body));

    res.status(201).json(
        getItem(result.lastInsertRowid)
    );
});


// ==========================================
// 6. ITEM DETAILS
// ==========================================

app.get("/api/items/:id", (req, res) => {

    const itemId = validateId(req.params.id);

    const item = get(`
        ${publicItems}
        WHERE items.id = ?
        AND items.status != 'deleted'
    `, itemId);

    if (!item) {
        fail(404, "Item not found");
    }

    const rating = get(`
        SELECT
            AVG(stars) AS average,
            COUNT(*) AS count
        FROM ratings
        WHERE user_id = ?
    `, item.owner_id);

    res.json({
        ...item,
        rating
    });
});


// ==========================================
// 7. EDIT ITEM
// Used by general modal
// ==========================================

app.put("/api/items/:id", authenticate, (req, res) => {

    const item = getItem(
        validateId(req.params.id)
    );

    if (!item || item.owner_id !== req.user.id) {
        fail(404, "Item not found");
    }

    if (item.status !== "available") {
        fail(409, "Item is unavailable");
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
    `, ...itemFields(req.body), item.id);

    res.json(getItem(item.id));
});


// ==========================================
// 8. DELETE ITEM
// Used by general modal
// ==========================================

app.delete("/api/items/:id", authenticate, (req, res) => {

    const deleteItem = db.transaction(() => {

        const item = getItem(
            validateId(req.params.id)
        );

        if (!item || item.owner_id !== req.user.id) {
            fail(404, "Item not found");
        }

        if (item.status !== "available") {
            fail(409, "Item is unavailable");
        }

        run(`
            UPDATE items
            SET status = 'deleted'
            WHERE id = ?
        `, item.id);

        run(`
            UPDATE exchange_requests
            SET status = 'cancelled'
            WHERE status = 'pending'
            AND (
                offered_item_id = ?
                OR requested_item_id = ?
            )
        `, item.id, item.id);
    });

    deleteItem();

    res.json({
        message: "Item deleted successfully"
    });
});


// ==========================================
// 9. EXCHANGE ITEM
// ==========================================

app.post("/api/exchanges", authenticate, (req, res) => {

    const createExchange = db.transaction(() => {

        const offeredItem = getItem(
            validateId(req.body.offered_item_id)
        );

        const requestedItem = getItem(
            validateId(req.body.requested_item_id)
        );

        if (
            !offeredItem ||
            !requestedItem ||
            offeredItem.status !== "available" ||
            requestedItem.status !== "available" ||
            offeredItem.owner_id !== req.user.id ||
            requestedItem.owner_id === req.user.id
        ) {
            fail(400, "Invalid exchange items");
        }

        const existingRequest = get(`
            SELECT id
            FROM exchange_requests
            WHERE status = 'pending'
            AND offered_item_id = ?
            AND requested_item_id = ?
        `, offeredItem.id, requestedItem.id);

        if (existingRequest) {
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
            requestedItem.owner_id,
            offeredItem.id,
            requestedItem.id
        );

        return result.lastInsertRowid;
    });

    const exchangeId = createExchange();

    res.status(201).json(
        getExchange(exchangeId)
    );
});


// ==========================================
// 10. SWAP PAGE
// Incoming and outgoing exchange requests
// ==========================================

app.get("/api/exchanges", authenticate, (req, res) => {

    const exchanges = all(`
        SELECT
            e.*,
            a.name AS offered_item,
            b.name AS requested_item

        FROM exchange_requests e

        JOIN items a
            ON a.id = e.offered_item_id

        JOIN items b
            ON b.id = e.requested_item_id

        WHERE e.requester_id = ?
        OR e.owner_id = ?

        ORDER BY e.id DESC

    `, req.user.id, req.user.id);

    res.json(exchanges);
});


// ==========================================
// 11. UPDATE EXCHANGE STATUS
// Accept, reject, cancel and confirm
// ==========================================

app.patch(
    "/api/exchanges/:id",
    authenticate,
    (req, res) => {

        const updateExchange = db.transaction(() => {

            const exchange = getExchange(
                validateId(req.params.id)
            );

            const userId = req.user.id;
            const action = req.body.action;

            if (
                !exchange ||
                ![
                    exchange.requester_id,
                    exchange.owner_id
                ].includes(userId)
            ) {
                fail(404, "Exchange not found");
            }


            // ACCEPT EXCHANGE

            if (
                action === "accept" &&
                exchange.status === "pending" &&
                userId === exchange.owner_id
            ) {

                const offeredItem = getItem(
                    exchange.offered_item_id
                );

                const requestedItem = getItem(
                    exchange.requested_item_id
                );

                if (
                    offeredItem.status !== "available" ||
                    requestedItem.status !== "available"
                ) {
                    fail(409, "Items are unavailable");
                }

                run(`
                    UPDATE items
                    SET status = 'reserved'
                    WHERE id IN (?, ?)
                `,
                    exchange.offered_item_id,
                    exchange.requested_item_id
                );

                run(`
                    UPDATE exchange_requests
                    SET status = 'accepted'
                    WHERE id = ?
                `, exchange.id);

                // Cancel competing requests

                run(`
                    UPDATE exchange_requests
                    SET status = 'cancelled'
                    WHERE id != ?
                    AND status = 'pending'
                    AND (
                        offered_item_id IN (?, ?)
                        OR requested_item_id IN (?, ?)
                    )
                `,
                    exchange.id,
                    exchange.offered_item_id,
                    exchange.requested_item_id,
                    exchange.offered_item_id,
                    exchange.requested_item_id
                );
            }


            // REJECT EXCHANGE

            else if (
                action === "reject" &&
                exchange.status === "pending" &&
                userId === exchange.owner_id
            ) {

                run(`
                    UPDATE exchange_requests
                    SET status = 'rejected'
                    WHERE id = ?
                `, exchange.id);
            }


            // CANCEL EXCHANGE

            else if (
                action === "cancel" &&
                exchange.status === "pending" &&
                userId === exchange.requester_id
            ) {

                run(`
                    UPDATE exchange_requests
                    SET status = 'cancelled'
                    WHERE id = ?
                `, exchange.id);
            }


            // CONFIRM EXCHANGE

            else if (
                action === "confirm" &&
                exchange.status === "accepted"
            ) {

                if (userId === exchange.requester_id) {

                    run(`
                        UPDATE exchange_requests
                        SET requester_confirmed = 1
                        WHERE id = ?
                    `, exchange.id);

                } else {

                    run(`
                        UPDATE exchange_requests
                        SET owner_confirmed = 1
                        WHERE id = ?
                    `, exchange.id);
                }

                const updatedExchange = getExchange(
                    exchange.id
                );


                // BOTH USERS CONFIRMED

                if (
                    updatedExchange.requester_confirmed &&
                    updatedExchange.owner_confirmed
                ) {

                    run(`
                        UPDATE exchange_requests
                        SET status = 'completed'
                        WHERE id = ?
                    `, exchange.id);

                    run(`
                        UPDATE items
                        SET status = 'swapped'
                        WHERE id IN (?, ?)
                    `,
                        exchange.offered_item_id,
                        exchange.requested_item_id
                    );


                    // AWARD POINTS TO BOTH USERS

                    const participants = [
                        exchange.requester_id,
                        exchange.owner_id
                    ];

                    for (const participant of participants) {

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
                            "exchange",
                            exchange.id
                        );


                        // BONUS EVERY 5 COMPLETED SWAPS

                        if (
                            getCompletedExchanges(participant)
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
                                "milestone",
                                exchange.id
                            );
                        }
                    }
                }

            } else {
                fail(409, "Exchange action not allowed");
            }

            return getExchange(exchange.id);
        });

        res.json(updateExchange());
    }
);


// ==========================================
// 12. PROFILE
// ==========================================

app.get("/api/profile", authenticate, (req, res) => {

    const userId = req.user.id;

    const items = all(`
        SELECT *
        FROM items
        WHERE owner_id = ?
        AND status != 'deleted'
    `, userId);

    res.json({
        ...req.user,
        points: getPoints(userId),
        completed: getCompletedExchanges(userId),
        items
    });
});


// ==========================================
// 13. EDIT PROFILE
// ==========================================

app.put("/api/profile", authenticate, (req, res) => {

    const name = validateText(req.body.name, 100);
    const bio = optionalText(req.body.bio, 1000);
    const avatar = optionalText(req.body.avatar, 2000);

    run(`
        UPDATE users
        SET name = ?, bio = ?, avatar = ?
        WHERE id = ?
    `, name, bio, avatar, req.user.id);

    const updatedUser = get(`
        SELECT id, name, email, bio, avatar
        FROM users
        WHERE id = ?
    `, req.user.id);

    res.json(updatedUser);
});


// ==========================================
// 14. RATING SYSTEM
// ==========================================

app.post("/api/ratings", authenticate, (req, res) => {

    const exchangeId = validateId(
        req.body.exchange_id
    );

    const stars = Number(req.body.stars);

    const comment = optionalText(
        req.body.comment, 1000
    );

    const exchange = getExchange(exchangeId);
    const userId = req.user.id;

    if (
        !exchange ||
        exchange.status !== "completed" ||
        ![
            exchange.requester_id,
            exchange.owner_id
        ].includes(userId)
    ) {
        fail(403, "Completed exchange required");
    }

    if (
        !Number.isInteger(stars) ||
        stars < 1 ||
        stars > 5
    ) {
        fail(400, "Rating must be between 1 and 5");
    }

    const existingRating = get(`
        SELECT id
        FROM ratings
        WHERE exchange_id = ?
        AND reviewer_id = ?
    `, exchangeId, userId);

    if (existingRating) {
        fail(409, "You already rated this exchange");
    }

    const ratedUserId =
        userId === exchange.owner_id
            ? exchange.requester_id
            : exchange.owner_id;

    run(`
        INSERT INTO ratings (
            exchange_id,
            reviewer_id,
            user_id,
            stars,
            comment
        )
        VALUES (?, ?, ?, ?, ?)
    `,
        exchangeId,
        userId,
        ratedUserId,
        stars,
        comment
    );

    res.status(201).json({
        message: "Rating submitted successfully"
    });
});


// ==========================================
// 15. VIEW USER RATINGS
// ==========================================

app.get("/api/ratings/:userId", (req, res) => {

    const userId = validateId(req.params.userId);

    const summary = get(`
        SELECT
            AVG(stars) AS average,
            COUNT(*) AS count
        FROM ratings
        WHERE user_id = ?
    `, userId);

    const reviews = all(`
        SELECT
            ratings.stars,
            ratings.comment,
            users.name AS reviewer

        FROM ratings

        JOIN users
            ON users.id = ratings.reviewer_id

        WHERE ratings.user_id = ?

    `, userId);

    res.json({
        ...summary,
        reviews
    });
});


// ==========================================
// 16. POINTING SYSTEM
// ==========================================

app.get("/api/points", authenticate, (req, res) => {

    res.json({
        balance: getPoints(req.user.id),
        completed: getCompletedExchanges(req.user.id)
    });
});


// ==========================================
// 17. POINTS HISTORY
// ==========================================

app.get(
    "/api/points/history",
    authenticate,
    (req, res) => {

        const history = all(`
            SELECT *
            FROM points_history
            WHERE user_id = ?
            ORDER BY id DESC
        `, req.user.id);

        res.json(history);
    }
);


// ==========================================
// 18. AVAILABLE REWARDS
// ==========================================

app.get("/api/rewards", (req, res) => {

    const rewards = all(`
        SELECT *
        FROM rewards
        ORDER BY cost ASC
    `);

    res.json(rewards);
});


// ==========================================
// 19. REDEEM POINTS
// ==========================================

app.post(
    "/api/points/redeem",
    authenticate,
    (req, res) => {

        const redeemReward = db.transaction(() => {

            const userId = req.user.id;

            const rewardId = validateId(
                req.body.reward_id
            );

            const reward = get(`
                SELECT *
                FROM rewards
                WHERE id = ?
            `, rewardId);

            if (!reward) {
                fail(404, "Reward not found");
            }

            if (getPoints(userId) < reward.cost) {
                fail(409, "Insufficient points");
            }

            const result = run(`
                INSERT INTO redemptions (
                    user_id,
                    reward_id,
                    cost
                )
                VALUES (?, ?, ?)
            `, userId, rewardId, reward.cost);


            // DEDUCT REDEEMED POINTS

            run(`
                INSERT INTO points_history (
                    user_id,
                    amount,
                    reason
                )
                VALUES (?, ?, ?)
            `,
                userId,
                -reward.cost,
                `redemption:${result.lastInsertRowid}`
            );

            return {
                redemption_id: result.lastInsertRowid,
                balance: getPoints(userId),
                status: "pending"
            };
        });

        res.status(201).json(redeemReward());
    }
);


// ==========================================
// 20. REDEMPTION HISTORY
// ==========================================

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
// SERVER STATUS
// ==========================================

app.get("/", (req, res) => {

    res.json({
        message: "SWAPORA backend running"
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

    if (!err.status) {
        console.error(err);
    }

    res.status(err.status || 500).json({
        message: err.status
            ? err.message
            : "Internal server error"
    });
});


// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {

    console.log(
        `SWAPORA running at http://localhost:${PORT}`
    );

});
