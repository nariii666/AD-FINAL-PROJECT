/** @jest-environment node */

const fs = require("fs");
const os = require("os");
const path = require("path");
const Database = require("better-sqlite3");
const { createImageStore } = require("./imageStorage");

describe("image storage", () => {
  let directory;
  let imageStore;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "swapora-images-"));
    imageStore = createImageStore(directory);
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  test("stores image bytes on disk and returns a URL instead of base64", () => {
    const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
    const url = imageStore.saveImage(`data:image/png;base64,${pngBytes.toString("base64")}`);
    const filename = url.replace("/uploads/", "");

    expect(url).toMatch(/^\/uploads\/[\w-]+\.png$/);
    expect(fs.readFileSync(path.join(directory, filename))).toEqual(pngBytes);
  });

  test("rejects unsupported and oversized image data", () => {
    expect(() => imageStore.saveImage("data:image/svg+xml;base64,PHN2Zz4="))
      .toThrow("Use a PNG, JPEG, WebP, or GIF image.");

    const oversizedPng = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      Buffer.alloc(700 * 1024),
    ]);
    expect(() => imageStore.saveImage(`data:image/png;base64,${oversizedPng.toString("base64")}`))
      .toThrow("Choose an image smaller than 700 KB.");
  });

  test("migrates existing base64 item images to disk", () => {
    const database = new Database(":memory:");
    database.exec("CREATE TABLE items (id INTEGER PRIMARY KEY, image TEXT)");
    database.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, avatar TEXT)");
    const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 4, 5, 6]);
    const dataUrl = `data:image/png;base64,${bytes.toString("base64")}`;
    database.prepare("INSERT INTO items (image) VALUES (?)").run(dataUrl);
    database.prepare("INSERT INTO users (avatar) VALUES (?)").run(dataUrl);

    imageStore.migrateLegacyImages(database);

    const imageUrl = database.prepare("SELECT image FROM items WHERE id = 1").get().image;
    expect(imageUrl).toMatch(/^\/uploads\//);
    expect(fs.readFileSync(path.join(directory, imageUrl.replace("/uploads/", "")))).toEqual(bytes);
    const avatarUrl = database.prepare("SELECT avatar FROM users WHERE id = 1").get().avatar;
    expect(avatarUrl).toMatch(/^\/uploads\//);
    expect(fs.readFileSync(path.join(directory, avatarUrl.replace("/uploads/", "")))).toEqual(bytes);
    database.close();
  });
});
