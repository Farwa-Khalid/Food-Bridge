# FoodBridge

A web app that helps restaurants, bakeries and cafeterias pass surplus food to shelters before it expires.

## How it works

1. A **donor** posts food with its type and quantity.
2. The app estimates how long the food will keep, based on its type.
3. **Recipients** within 25 km get a notification. If either side has no location saved, they are notified anyway.
4. A recipient claims the listing and picks a pickup time.
5. The donor confirms the pickup, and it is marked complete afterwards.

Listings are sorted by urgency first, then by distance. Expired food drops off the list.

| Food type | Estimated time |
| --- | --- |
| Cooked or prepared | 4 hours |
| Baked | 24 hours |
| Dairy | 36 hours |
| Packaged, canned or dry | 7 days |
| Anything else | 24 hours |

These are fixed estimates, not food safety advice.

## Built with

| Part | Tools |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, Framer Motion |
| Backend | Node.js, Express, JWT, bcrypt |
| Database | SQLite |

Built with an AI coding agent, working from a written project brief.

## Run it on your computer

You need Node.js.

**1. Get the code**

```bash
git clone https://github.com/Farwa-Khalid/Food-Bridge.git
cd Food-Bridge
```

**2. Create `server/.env`**

```
PORT=5000
JWT_SECRET=any_long_random_text
```

**3. Start the server**

```bash
cd server
npm install
npm run dev
```

The SQLite database is created the first time the server starts.

**4. Start the client in a second terminal**

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Test it

With the server running, this script goes through the whole journey from sign up to completed pickup. It adds test accounts and listings to your local database.

```bash
cd server
node test_e2e.js
```

## API

| Method | Route | What it does |
| --- | --- | --- |
| POST | `/api/auth/signup` | Create a donor or recipient account |
| POST | `/api/auth/login` | Log in |
| GET | `/api/listings` | Browse listings, with food type and distance filters |
| POST | `/api/listings` | Post food (donors only) |
| PATCH | `/api/listings/:id` | Update a listing |
| GET | `/api/claims` | Your claims |
| POST | `/api/claims` | Claim a listing (recipients only) |
| PATCH | `/api/claims/:id` | Update a claim |
| GET | `/api/notifications` | Your notifications |
| PATCH | `/api/notifications/:id/read` | Mark one as read |
| GET | `/api/stats/public` | Totals for the landing page |
| GET | `/api/stats/dashboard` | Your own totals |

## Author

Farwa Khalid: [Portfolio](https://farwa-khalid.github.io/) | [LinkedIn](https://www.linkedin.com/in/farwakhalid-dev/)
