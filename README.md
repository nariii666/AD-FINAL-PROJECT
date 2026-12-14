# Swapora

Swapora is a React marketplace for listing items and arranging exchanges with other members. The client uses Create React App and React Router; the API uses Express and SQLite.

## Run locally

1. Copy `.env.example` to `.env` and set `JWT_SECRET` to a unique secret of at least 32 characters.
2. Install dependencies with `npm install`.
3. Start the API in one terminal with `npm run server`.
4. Start the client in another terminal with `npm start`.

The API listens on port `3001` by default and the client on port `3000`. Set `REACT_APP_API_URL` in the client environment when the API runs elsewhere.

## Main pages

- `/home` — browse and search public listings
- `/community` — read item stories, comment, and request exchanges
- `/marketplace` — create and manage your listings
- `/items/:id` — view item details
- `/account/profile` — manage your profile and reviews
- `/account/swaps` — review exchange requests
- `/account/points` and `/account/history` — view rewards and transaction history
- `/sign-in` and `/join` — authenticate

## Listing photos

Listing and profile photos are stored as files instead of base64 data in SQLite. The API writes them to `src/backend/uploads` by default and serves them under `/uploads`. Set `UPLOAD_DIR` to a persistent directory in deployments so uploaded photos survive application restarts and releases. Existing supported PNG, JPEG, WebP, and GIF base64 images are migrated to files the first time the backend starts with this version.

Supported uploads are PNG, JPEG, WebP, and GIF up to 700 KB. The listing description and photo accessibility text can be edited by the listing owner.

## Checks

- `npm test -- --watchAll=false --runInBand` runs the focused listing edit and image storage tests.
- `npm run build` creates the production client build.
