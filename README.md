# JavaShipped — Coffee Order Manager (MERN)

Fresh coffee. Fast delivery.

```
javashipped/
  docker-compose.yml   -> MongoDB in Docker (data kept in the javashipped_mongo-data volume)
  database/            -> mongosh CRUD demo + the OLD seed script (resets data - see warning below)
  server/              -> Node.js + Express + Mongoose REST API (port 5000)
  client/              -> React + React Router frontend (port 5173)
```

## How to run on Windows (3 terminals)

Needs Node.js 18 or newer and Docker Desktop.

1. **Database** — start MongoDB. Your existing data is kept.
   ```
   cd javashipped
   docker compose up -d
   ```
   > Do **not** run `database/seed.js` on a database you want to keep: it drops the
   > drinks, customers and orders collections. On a brand-new empty database use the
   > safe seed instead: `cd server` then `npm run seed` (it only adds the six drinks
   > when the drinks collection is empty).

2. **Backend**
   ```
   cd javashipped\server
   copy .env.example .env
   npm install
   npm start
   ```
   Open `.env` once and replace `JWT_SECRET` with your own long random text.
   On start the server connects to `coffeeDB`, runs the safe data migration
   (see below) and prints `API running on port 5000`.

3. **Frontend**
   ```
   cd javashipped\client
   npm install
   npm run dev
   ```
   Open http://localhost:5173

4. **Staff login** — open http://localhost:5173/register, create a staff account,
   and you land on the Kitchen page. Next time use **Staff login**.

## Environment variables

| Where | Variable | Purpose |
|---|---|---|
| server | `MONGODB_URI` | MongoDB connection string (`mongodb://localhost:27017/coffeeDB`) |
| server | `JWT_SECRET` | Secret that signs staff login tokens |
| server | `JWT_EXPIRES_IN` | How long a login lasts (default `8h`) |
| server | `PORT` | API port (default 5000; Render sets it) |
| server | `CLIENT_ORIGIN` | Frontend origin(s) allowed by CORS, comma separated |
| server | `STAFF_REGISTRATION_CODE` | Optional. If set, registering staff requires this code |
| client | `VITE_API_URL` | Backend base URL (`client/.env.development` sets it for local use) |

Real `.env` files are git-ignored. Only `.env.example` files (placeholders) are committed.

## API

`Staff` = needs `Authorization: Bearer <token>` from the login endpoint.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | /api/health | Public | Server check |
| POST | /api/auth/register | Public | Create a staff account (password stored as a bcrypt hash) |
| POST | /api/auth/login | Public | Returns a JWT; wrong details → 401 "Invalid credentials" |
| GET | /api/auth/me | Staff | The logged-in staff member |
| GET | /api/drinks | Public | List drinks |
| GET | /api/drinks/:id | Public | One drink |
| POST | /api/drinks | Staff | Add drink |
| PUT | /api/drinks/:id | Staff | Update drink |
| DELETE | /api/drinks/:id | Staff | Delete drink |
| POST | /api/orders | Public | Place order: validates, checks + reduces stock, total = price × quantity, status "Received" |
| GET | /api/orders/customer/:mobile | Public | All orders of one customer (no addresses) |
| DELETE | /api/orders/:id | Public | Cancel (only "Received"): deletes the order, restores stock |
| GET | /api/orders | Staff | All orders (Kitchen page) |
| PATCH | /api/orders/:id/status | Staff | Received → Being Prepared → Delivered only. Body: `{ "status": "Being Prepared" }` |
| GET | /api/customers | Staff | List customers |
| GET | /api/analytics | Public | Total orders, total sales, orders per drink (MongoDB aggregation) |

`:id` for orders is the order number (for example `JS-7K2M9QXA`); the MongoDB `_id` also works.

Errors always look like `{ "message": "..." }` (plus `"errors": { field: message }` for
validation). Status codes: 400 invalid input, 401 not logged in / bad token, 403 wrong
registration code, 404 not found, 409 conflict (out of stock, wrong status change,
duplicate email), 500 unexpected.

## Collections in coffeeDB
- **drinks**: name, description, category, price, image, stock
- **customers**: name, mobile (unique), address
- **orders**: orderId (unique), customer, drink, customerName, mobile, address, drinkName, size, quantity, price, totalAmount, status, orderDate
- **staff**: name, email (unique), passwordHash, createdAt

## Data migration (automatic, non-destructive)
Orders saved by the first version of the backend used the field names `customerId`,
`drinkId` and `createdAt`. The Mongoose model uses `customer`, `drink` and `orderDate`.
Each time the server starts (or with `npm run migrate`) it copies the old values into the
new field names for any order that does not have them yet. Nothing is deleted, the old
fields stay, and running it again changes nothing. If two old orders ever shared an
order number, the earliest keeps it and the later one gets a new number (its old number
is kept in `legacyOrderId`).

## Tests
```
cd javashipped\server
npm test
```
The tests start their own temporary MongoDB (downloaded automatically the first time,
needs internet) and never touch your real data. `npm run test:replset` runs the same
tests with MongoDB transactions switched on.

## Demo tips
- Americano is seeded with stock 2 — order 3 to show "Out of stock".
- mongosh CRUD commands: see `database/crud-demo.md`.
