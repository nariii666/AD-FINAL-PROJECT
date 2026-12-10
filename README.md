# Swapora

Swapora is a React single-page app built with Create React App, React Router, and Tailwind CSS.

## Run locally

From the `swapora` directory:

```sh
npm install
npm start
```

Create a production build with `npm run build`.

## Pages

- `/` — browse and search shared items
- `/community` — item news feed and comments
- `/marketplace` — create listings, comment, and reply
- `/items/:id` — item details
- `/account/profile` — community profiles and reviews
- `/account/points` — rewards and points history
- `/account/history` — items recorded as bought or swapped in the last 7 days
- `/sign-in` and `/join` — demo sign-in and registration

Listings, comments, and reviews are sample client-side data and are not saved to a server. Item transaction history is persisted in browser local storage. Demo sign-in stores only the username in local storage; it does not authenticate users.
