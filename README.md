# High-Concurrency Inventory Reservation System

A real-time inventory reservation system built with **Next.js App Router (TypeScript)**, **Tailwind CSS**, and **Prisma ORM**, backed by **PostgreSQL** row-level transactional locking.

This application solves the classic "oversell" problem in e-commerce, ensuring that when multiple users concurrently attempt to reserve the last unit of stock, exactly one succeeds, and others receive a `409 Conflict` error.

---

## Technical Architecture

### 1. Concurrency Safety (Row-Level Locking)
To ensure concurrency safety when reserving the last stock unit, the system utilizes PostgreSQL row locking:
* **The Lock**: Inside an interactive database transaction (`prisma.$transaction`), we execute a raw SQL query:
  ```sql
  SELECT * FROM "Inventory"
  WHERE "productId" = $1 AND "warehouseId" = $2
  FOR UPDATE;
  ```
* **How It Works**:
  1. The `FOR UPDATE` clause instructs PostgreSQL to acquire an exclusive row-level write lock on the unique `Inventory` row matching the requested product and warehouse.
  2. Any concurrent transactions attempting to read (using `FOR UPDATE`) or write to this same inventory row are blocked and queued.
  3. Once the transaction acquires the lock, it queries the database for all currently active holds (both `CONFIRMED` sales and unexpired `PENDING` holds).
  4. It calculates the remaining available stock: `Available = Physical Stock - Reserved Holds`.
  5. If `Available >= Requested Quantity`, it writes a new `PENDING` reservation and commits, releasing the lock.
  6. If stock is insufficient, it throws an error (rolling back the transaction) and instantly releases the lock, allowing the next queued request to proceed.

### 2. Expiry Mechanism (10-Minute Hold)
To prevent inventory from being locked indefinitely by abandoned carts:
* **Pending Holds**: When a reservation is created, its status is set to `PENDING` with an `expiresAt` timestamp set to exactly **10 minutes** in the future.
* **Auto-Release Cleanup**: The API exposes a `/api/reservations/clean` endpoint that runs:
  ```typescript
  prisma.reservation.updateMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    data: { status: 'RELEASED' }
  });
  ```
  This is executed:
  1. Inline during stock calculations (whenever a user visits the catalog or places a hold) to ensure that stock displays are immediately consistent.
  2. Periodically (can be hooked to a server cron job or Vercel Cron).
* **Checkout Enforcement**: When a user clicks "Confirm Purchase", the endpoint starts a transaction, locks the inventory row, retrieves the reservation, and validates the time. If the reservation has expired, the status is changed to `RELEASED`, the transaction rolls back, and a `410 Gone` HTTP error is returned.

---

## Project Structure

```
inventory-reservation-system/
├── app/
│   ├── page.tsx                 # Product catalog dashboard
│   ├── checkout/
│   │   └── [id]/
│   │       └── page.tsx         # Checkout details page
│   └── api/
│       ├── products/
│       │   └── route.ts         # GET: List products & inventory details
│       ├── warehouses/
│       │   └── route.ts         # GET: List warehouses
│       └── reservations/
│           ├── route.ts         # POST: Create reservation (concurrency-safe)
│           ├── clean/
│           │   └── route.ts     # POST: Release all expired holds
│           └── [id]/
│               ├── confirm/
│               │   └── route.ts # POST: Confirm purchase (410 handling)
│               └── release/
│                   └── route.ts # POST: Explicit cancellation
├── components/
│   ├── ProductList.tsx          # Real-time catalog with polling
│   └── CheckoutTimer.tsx        # Checkout countdown and actions
├── lib/
│   ├── db.ts                    # Prisma Client singleton
│   ├── reservation.ts           # Centralized core reservation service
│   └── types.ts                 # Type definitions
├── prisma/
│   ├── schema.prisma            # Models (Product, Warehouse, Inventory, Reservation)
│   └── seed.ts                  # Database seeder
├── scratch/
│   └── concurrency_test.ts      # Automated concurrency test runner
├── docker-compose.yml           # Local PostgreSQL service
├── .env.example                 # Example env parameters
└── package.json                 # Scripts and dependencies
```

---

## Setup & Running Guide

### Prerequisites
* **Node.js**: v18+ (tested on v24)
* **NPM**: v9+ (tested on v11)
* **Docker Desktop** (for running local PostgreSQL)

### 1. Database Setup
1. Start your Docker daemon.
2. Spin up the local PostgreSQL container:
   ```bash
   docker compose up -d
   ```
3. Copy environment settings:
   ```bash
   cp .env.example .env
   ```

### 2. Install Dependencies & Initialize DB
1. Install project dependencies:
   ```bash
   npm install
   ```
2. Run database migrations:
   ```bash
   npx prisma migrate dev --name init
   ```
3. Seed the database with mock catalog and inventory:
   ```bash
   npm run seed
   ```

### 3. Run Development Server
1. Launch the Next.js development server:
   ```bash
   npm run dev
   ```
2. Open your browser and navigate to [http://localhost:3000](http://localhost:3000).

---

## Concurrency Verification Test

To verify that the locking mechanism works correctly under high concurrency:
1. Ensure the server is running (`npm run dev`).
2. Make sure the database is reset and seeded so that the **Ergonomic Optical Mouse** at **East Coast Hub** has exactly **1 unit of stock**:
   ```bash
   npm run seed
   ```
3. Execute the automated concurrency test:
   ```bash
   npm run test:concurrency
   ```
This script will fire **5 concurrent requests** at the exact same instant to reserve the last remaining mouse.
**Expected Result**:
* Exactly **1 request** receives a `201 Created` status and secures the reservation.
* The remaining **4 requests** receive a `409 Conflict` status (with message "out of stock").
* The test script prints `TEST PASSED`.

---

## Architectural Trade-offs

| Design Choice | Pros | Cons |
| :--- | :--- | :--- |
| **Row locking (`FOR UPDATE`)** | Guarantees absolute consistency; prevents overselling even under high concurrency; standard RDBMS capability. | Blocks database connection threads; can lead to contention and database bottlenecks if a single product has extremely high hot-spot demand. |
| **Prisma Raw SQL Transactions** | Allows database-level row locks which standard Prisma client methods (`update`, `findUnique`) do not expose. | Breaks provider abstraction (Prisma schema cannot run standard migrations on SQLite, as SQLite does not support `FOR UPDATE`). |
| **Dynamic Poll Client Updating** | Simple, robust, updates inventory counts on screen automatically without page loads. | Generates HTTP traffic; for large catalogs, a WebSocket / Server-Sent Events (SSE) connection would scale better. |
| **No Physical Stock Mutation on Hold** | Simplifies cancellation and cleanup; physical stock changes are only committed upon final confirm order. | Calculating available stock requires summing active reservations, adding slight query overhead compared to tracking available stock on the inventory row. |
