const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const imageTypes = {
  png: { extension: "png", matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  jpeg: { extension: "jpg", matches: (bytes) => bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 },
  webp: { extension: "webp", matches: (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
  gif: { extension: "gif", matches: (bytes) => ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6)) },
};

function createImageStore(directory, maxBytes = 700 * 1024) {
  fs.mkdirSync(directory, { recursive: true });

  function saveImage(image) {
    if (image == null || image === "") return "";
    if (typeof image !== "string") throw new Error("Image must be a string.");

    const match = image.match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!match) {
      if (image.startsWith("data:")) {
        throw new Error("Use a PNG, JPEG, WebP, or GIF image.");
      }
      if (image.length > 2048) throw new Error("Image URL is too long.");
      try {
        const existingUrl = new URL(image);
        if (existingUrl.pathname.startsWith("/uploads/")) return existingUrl.pathname;
      } catch (error) {
        // Relative paths and empty optional values do not need URL parsing.
      }
      return image;
    }

    const type = match[1].toLowerCase();
    const payload = match[2];
    const bytes = Buffer.from(payload, "base64");
    if (
      !bytes.length ||
      bytes.length > maxBytes ||
      bytes.toString("base64").replace(/=+$/, "") !== payload.replace(/=+$/, "")
    ) {
      throw new Error(`Choose an image smaller than ${Math.floor(maxBytes / 1024)} KB.`);
    }
    if (!imageTypes[type].matches(bytes)) throw new Error("The selected file is not a valid image.");

    const filename = `${crypto.randomUUID()}.${imageTypes[type].extension}`;
    fs.writeFileSync(path.join(directory, filename), bytes, { flag: "wx" });
    return `/uploads/${filename}`;
  }

  function migrateLegacyImages(database) {
    const migrations = [
      {
        label: "item",
        rows: database.prepare("SELECT id, image AS value FROM items WHERE image LIKE 'data:image/%'").all(),
        update: database.prepare("UPDATE items SET image = ? WHERE id = ?"),
      },
      {
        label: "profile",
        rows: database.prepare("SELECT id, avatar AS value FROM users WHERE avatar LIKE 'data:image/%'").all(),
        update: database.prepare("UPDATE users SET avatar = ? WHERE id = ?"),
      },
    ];
    for (const migration of migrations) {
      for (const row of migration.rows) {
        try {
          migration.update.run(saveImage(row.value), row.id);
        } catch (error) {
          console.warn(`Could not migrate image for ${migration.label} ${row.id}: ${error.message}`);
        }
      }
    }
  }

  return { saveImage, migrateLegacyImages };
}

module.exports = { createImageStore };
