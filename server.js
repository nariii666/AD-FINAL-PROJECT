require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from .env");
}
app.use(helmet());

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000"
}));

app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false
}));

const db = new Database("swapora.db");

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL,
        item_condition TEXT NOT NULL,
        image_url TEXT,
        status TEXT DEFAULT 'available',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exchange_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        requester_id INTEGER NOT NULL,
        receiver_id INTEGER NOT NULL,
        item_id INTEGER NOT NULL,
        offered_item_id INTEGER,
        message TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (requester_id)
        REFERENCES users(id),

        FOREIGN KEY (receiver_id)
        REFERENCES users(id),

        FOREIGN KEY (item_id)
        REFERENCES items(id),

        FOREIGN KEY (offered_item_id)
        REFERENCES items(id)
    );
`);

console.log("Database connected successfully.");

function generateToken(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: user.role
        },
        JWT_SECRET,
        { expiresIn: "7d" }
    );
}

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Authentication required."
        });
    }

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        return res.status(403).json({
            message: "Invalid or expired token."
        });
    }
}

function requireAdmin(req, res, next) {
    if (req.user.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required."
        });
    }

    next();
}

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Swapora API!",
        status: "Running",
        version: "1.0.0"
    });
});

app.get("/api/health", (req, res) => {
    res.json({
        status: "OK",
        database: "Connected"
    });
});


app.post("/api/auth/register", (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Please complete all required fields."
            });
        }

        const cleanName = String(name).trim();
        const cleanEmail = String(email).trim().toLowerCase();

        if (cleanName.length < 2 || cleanName.length > 80) {
            return res.status(400).json({
                message: "Name must be between 2 and 80 characters."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                message: "Invalid email address."
            });
        }

        if (typeof password !== "string" ||
            password.length < 8 ||
            password.length > 72) {
            return res.status(400).json({
                message: "Password must be 8–72 characters."
            });
        }

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        const hashedPassword = bcrypt.hashSync(password, 12);

        const result = db.prepare(`
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        `).run(cleanName, cleanEmail, hashedPassword);

        const user = {
            id: Number(result.lastInsertRowid),
            name: cleanName,
            email: cleanEmail,
            role: "user"
        };

        res.status(201).json({
            message: "Account created successfully!",
            user,
            token: generateToken(user)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Registration failed."
        });
    }
});

app.post("/api/auth/login", (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password ||
            typeof email !== "string" ||
            typeof password !== "string") {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(email.trim().toLowerCase());

        if (!user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({
                message: "Incorrect email or password."
            });
        }

        const safeUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        };

        res.json({
            message: "Login successful!",
            user: safeUser,
            token: generateToken(safeUser)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Login failed."
        });
    }
});

app.get("/api/auth/me", authenticateToken, (req, res) => {
    const user = db.prepare(`
        SELECT id, name, email, role, created_at
        FROM users WHERE id = ?
    `).get(req.user.id);

    if (!user) {
        return res.status(404).json({
            message: "User not found."
        });
    }

    res.json({ user });
});

app.get("/api/items", (req, res) => {
    try {
        const { search, category, condition, status } = req.query;

        let query = `
            SELECT
                items.*,
                users.name AS owner_name
            FROM items
            JOIN users ON items.user_id = users.id
            WHERE 1 = 1
        `;

        const params = [];

        if (typeof search === "string" && search.trim()) {
            query += " AND (items.title LIKE ? OR items.description LIKE ?)";
            const searchTerm = `%${search.trim()}%`;
            params.push(searchTerm, searchTerm);
        }

        if (category) {
            query += " AND items.category = ?";
            params.push(category);
        }

        if (condition) {
            query += " AND items.item_condition = ?";
            params.push(condition);
        }

        if (status) {
            query += " AND items.status = ?";
            params.push(status);
        } else {
            query += " AND items.status = 'available'";
        }

        query += " ORDER BY items.created_at DESC";

        const items = db.prepare(query).all(...params);

        res.json({
            count: items.length,
            items
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to retrieve items."
        });
    }
});

// GET SINGLE ITEM

app.get("/api/items/:id", (req, res) => {
    const item = db.prepare(`
        SELECT items.*, users.name AS owner_name
        FROM items
        JOIN users ON items.user_id = users.id
        WHERE items.id = ?
    `).get(req.params.id);

    if (!item) {
        return res.status(404).json({
            message: "Item not found."
        });
    }

    res.json({ item });
});

// ADD NEW ITEM

app.post("/api/items", authenticateToken, (req, res) => {
    try {
        const {
            title,
            description,
            category,
            item_condition,
            image_url
        } = req.body;

        if (!title || !category || !item_condition) {
            return res.status(400).json({
                message: "Title, category, and condition are required."
            });
        }

        if (
            typeof title !== "string" ||
            title.trim().length > 120 ||
            typeof category !== "string" ||
            category.trim().length > 60 ||
            typeof item_condition !== "string" ||
            !["New", "Like New", "Good", "Fair"].includes(item_condition)
        ) {
            return res.status(400).json({
                message: "Invalid item information."
            });
        }

        if (description && (
            typeof description !== "string" ||
            description.length > 2000
        )) {
            return res.status(400).json({
                message: "Description is too long."
            });
        }

        if (image_url && (
            typeof image_url !== "string" ||
            image_url.length > 2048 ||
            !/^https?:\/\/\S+$/i.test(image_url)
        )) {
            return res.status(400).json({
                message: "Image must be a valid HTTP or HTTPS URL."
            });
        }

        const result = db.prepare(`
            INSERT INTO items (
                user_id, title, description,
                category, item_condition, image_url
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            req.user.id,
            title.trim(),
            description || "",
            category.trim(),
            item_condition,
            image_url || null
        );

        res.status(201).json({
            message: "Item posted successfully!",
            itemId: Number(result.lastInsertRowid)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to post item."
        });
    }
});

// EDIT ITEM

app.put("/api/items/:id", authenticateToken, (req, res) => {
    const item = db.prepare(
        "SELECT * FROM items WHERE id = ?"
    ).get(req.params.id);

    if (!item) {
        return res.status(404).json({
            message: "Item not found."
        });
    }

    if (item.user_id !== req.user.id) {
        return res.status(403).json({
            message: "You cannot edit someone else's item."
        });
    }

    const {
        title,
        description,
        category,
        item_condition,
        image_url
    } = req.body;

    const updated = {
        title: title ?? item.title,
        description: description ?? item.description,
        category: category ?? item.category,
        item_condition: item_condition ?? item.item_condition,
        image_url: image_url ?? item.image_url
    };

    if (
        typeof updated.title !== "string" ||
        !updated.title.trim() ||
        updated.title.length > 120 ||
        typeof updated.description !== "string" ||
        updated.description.length > 2000 ||
        typeof updated.category !== "string" ||
        !updated.category.trim() ||
        updated.category.length > 60 ||
        !["New", "Like New", "Good", "Fair"].includes(updated.item_condition) ||
        (updated.image_url !== null &&
            (typeof updated.image_url !== "string" ||
             updated.image_url.length > 2048 ||
             !/^https?:\/\/\S+$/i.test(updated.image_url)))
    ) {
        return res.status(400).json({
            message: "Invalid item information."
        });
    }

    db.prepare(`
        UPDATE items
        SET title = ?, description = ?, category = ?,
            item_condition = ?, image_url = ?
        WHERE id = ?
    `).run(
        updated.title.trim(),
        updated.description,
        updated.category.trim(),
        updated.item_condition,
        updated.image_url,
        item.id
    );

    res.json({
        message: "Item updated successfully."
    });
});

// DELETE ITEM

app.delete("/api/items/:id", authenticateToken, (req, res) => {
    const item = db.prepare(
        "SELECT * FROM items WHERE id = ?"
    ).get(req.params.id);

    if (!item) {
        return res.status(404).json({
            message: "Item not found."
        });
    }

    if (item.user_id !== req.user.id) {
        return res.status(403).json({
            message: "You cannot delete someone else's item."
        });
    }

    if (item.status === "exchanged") {
        return res.status(409).json({
            message: "An exchanged item cannot be deleted."
        });
    }

    const deleteItem = db.transaction(() => {
        db.prepare(`
            DELETE FROM exchange_requests
            WHERE item_id = ? OR offered_item_id = ?
        `).run(item.id, item.id);

        db.prepare(
            "DELETE FROM items WHERE id = ?"
        ).run(item.id);
    });

    deleteItem();

    res.json({
        message: "Item deleted successfully."
    });
});

app.post("/api/requests", authenticateToken, (req, res) => {
    try {
        const {
            item_id,
            offered_item_id,
            message
        } = req.body;

        if (!item_id) {
            return res.status(400).json({
                message: "Item ID is required."
            });
        }

        if (message && (
            typeof message !== "string" ||
            message.length > 500
        )) {
            return res.status(400).json({
                message: "Message must not exceed 500 characters."
            });
        }

        const item = db.prepare(
            "SELECT * FROM items WHERE id = ?"
        ).get(item_id);

        if (!item) {
            return res.status(404).json({
                message: "Item not found."
            });
        }

        if (item.user_id === req.user.id) {
            return res.status(400).json({
                message: "You cannot request your own item."
            });
        }

        if (item.status !== "available") {
            return res.status(409).json({
                message: "This item is no longer available."
            });
        }

        if (offered_item_id) {
            const offeredItem = db.prepare(
                "SELECT * FROM items WHERE id = ?"
            ).get(offered_item_id);

            if (
                !offeredItem ||
                offeredItem.user_id !== req.user.id ||
                offeredItem.status !== "available"
            ) {
                return res.status(400).json({
                    message: "Invalid offered item."
                });
            }
        }

        const existingRequest = db.prepare(`
            SELECT id FROM exchange_requests
            WHERE requester_id = ?
            AND item_id = ?
            AND status = 'pending'
        `).get(req.user.id, item_id);

        if (existingRequest) {
            return res.status(409).json({
                message: "You already have a pending request for this item."
            });
        }

        const result = db.prepare(`
            INSERT INTO exchange_requests (
                requester_id,
                receiver_id,
                item_id,
                offered_item_id,
                message
            )
            VALUES (?, ?, ?, ?, ?)
        `).run(
            req.user.id,
            item.user_id,
            item.id,
            offered_item_id || null,
            message || ""
        );

        res.status(201).json({
            message: "Exchange request sent!",
            requestId: Number(result.lastInsertRowid)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to send request."
        });
    }
});

app.get("/api/requests", authenticateToken, (req, res) => {
    const requests = db.prepare(`
        SELECT
            exchange_requests.*,
            items.title AS item_title,
            users.name AS requester_name
        FROM exchange_requests
        JOIN items ON exchange_requests.item_id = items.id
        JOIN users ON exchange_requests.requester_id = users.id
        WHERE exchange_requests.requester_id = ?
           OR exchange_requests.receiver_id = ?
        ORDER BY exchange_requests.created_at DESC
    `).all(req.user.id, req.user.id);

    res.json({ requests });
});

app.patch("/api/requests/:id", authenticateToken, (req, res) => {
    const { status } = req.body;

    if (!["accepted", "rejected"].includes(status)) {
        return res.status(400).json({
            message: "Status must be accepted or rejected."
        });
    }

    try {
        const updateRequest = db.transaction(() => {
            const request = db.prepare(`
                SELECT * FROM exchange_requests
                WHERE id = ?
            `).get(req.params.id);

            if (!request) {
                throw new Error("NOT_FOUND");
            }

            if (request.receiver_id !== req.user.id) {
                throw new Error("FORBIDDEN");
            }

            if (request.status !== "pending") {
                throw new Error("ALREADY_PROCESSED");
            }

            const item = db.prepare(
                "SELECT * FROM items WHERE id = ?"
            ).get(request.item_id);

            if (!item || item.status !== "available") {
                throw new Error("ITEM_UNAVAILABLE");
            }

            if (status === "accepted") {
                if (request.offered_item_id) {
                    const offeredItem = db.prepare(
                        "SELECT * FROM items WHERE id = ?"
                    ).get(request.offered_item_id);

                    if (
                        !offeredItem ||
                        offeredItem.user_id !== request.requester_id ||
                        offeredItem.status !== "available"
                    ) {
                        throw new Error("OFFER_UNAVAILABLE");
                    }

                    db.prepare(`
                        UPDATE items SET status = 'exchanged'
                        WHERE id = ?
                    `).run(request.offered_item_id);
                }

                db.prepare(`
                    UPDATE items SET status = 'exchanged'
                    WHERE id = ?
                `).run(request.item_id);

                db.prepare(`
                    UPDATE exchange_requests
                    SET status = 'rejected'
                    WHERE item_id = ?
                    AND id != ?
                    AND status = 'pending'
                `).run(request.item_id, request.id);
            }

            db.prepare(`
                UPDATE exchange_requests
                SET status = ?
                WHERE id = ?
            `).run(status, request.id);
        });

        updateRequest();

        res.json({
            message: `Request ${status} successfully!`
        });

    } catch (error) {
        const errors = {
            NOT_FOUND: [404, "Request not found."],
            FORBIDDEN: [403, "You cannot process this request."],
            ALREADY_PROCESSED: [409, "Request already processed."],
            ITEM_UNAVAILABLE: [409, "Item is no longer available."],
            OFFER_UNAVAILABLE: [409, "Offered item is no longer available."]
        };

        if (errors[error.message]) {
            const [code, message] = errors[error.message];
            return res.status(code).json({ message });
        }

        console.error(error);
        res.status(500).json({
            message: "Unable to process request."
        });
    }
});

app.get("/api/dashboard", authenticateToken, (req, res) => {
    const userId = req.user.id;

    const myItems = db.prepare(`
        SELECT * FROM items
        WHERE user_id = ?
        ORDER BY created_at DESC
    `).all(userId);

    const incomingRequests = db.prepare(`
        SELECT
            exchange_requests.*,
            items.title AS item_title,
            users.name AS requester_name
        FROM exchange_requests
        JOIN items ON exchange_requests.item_id = items.id
        JOIN users ON exchange_requests.requester_id = users.id
        WHERE exchange_requests.receiver_id = ?
        ORDER BY exchange_requests.created_at DESC
    `).all(userId);

    const outgoingRequests = db.prepare(`
        SELECT
            exchange_requests.*,
            items.title AS item_title,
            users.name AS receiver_name
        FROM exchange_requests
        JOIN items ON exchange_requests.item_id = items.id
        JOIN users ON exchange_requests.receiver_id = users.id
        WHERE exchange_requests.requester_id = ?
        ORDER BY exchange_requests.created_at DESC
    `).all(userId);

    res.json({
        myItems,
        incomingRequests,
        outgoingRequests,
        statistics: {
            totalItems: myItems.length,
            availableItems: myItems.filter(
                item => item.status === "available"
            ).length,
            pendingIncoming: incomingRequests.filter(
                request => request.status === "pending"
            ).length,
            pendingOutgoing: outgoingRequests.filter(
                request => request.status === "pending"
            ).length
        }
    });
});

app.get(
    "/api/admin/users",
    authenticateToken,
    requireAdmin,
    (req, res) => {
        const users = db.prepare(`
            SELECT id, name, email, role, created_at
            FROM users
            ORDER BY created_at DESC
        `).all();

        res.json({ users });
    }
);

app.get(
    "/api/admin/statistics",
    authenticateToken,
    requireAdmin,
    (req, res) => {
        const users = db.prepare(
            "SELECT COUNT(*) AS total FROM users"
        ).get();

        const items = db.prepare(
            "SELECT COUNT(*) AS total FROM items"
        ).get();

        const available = db.prepare(`
            SELECT COUNT(*) AS total
            FROM items WHERE status = 'available'
        `).get();

        const requests = db.prepare(
            "SELECT COUNT(*) AS total FROM exchange_requests"
        ).get();

        const exchanged = db.prepare(`
            SELECT COUNT(*) AS total
            FROM items WHERE status = 'exchanged'
        `).get();

        res.json({
            totalUsers: users.total,
            totalItems: items.total,
            availableItems: available.total,
            totalRequests: requests.total,
            exchangedItems: exchanged.total
        });
    }
);

app.use((req, res) => {
    res.status(404).json({
        message: "API endpoint not found."
    });
});

app.use((err, req, res, next) => {
    console.error(err);

    res.status(500).json({
        message: "Internal server error."
    });
});

const server = app.listen(PORT, () => {
    console.log("----------------------------------");
    console.log("       SWAPORA BACKEND API        ");
    console.log("----------------------------------");
    console.log(`Server running: http://localhost:${PORT}`);
    console.log(`API endpoint: http://localhost:${PORT}/api`);
    console.log("Database: SQLite");
    console.log("Status: Online");
    console.log("----------------------------------");
});

function shutdown() {
    server.close(() => {
        db.close();
        process.exit(0);
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
