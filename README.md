<div align="center">

# RetailSpace

**A multi-tenant platform for running a retail business from one dashboard: point of sale, inventory across stores with stockout forecasting, purchasing, customer loyalty, finances and staff, with every organisation's data kept separate and sensitive actions permission-checked on the server.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![NextAuth](https://img.shields.io/badge/NextAuth.js-4-7C3AED)

[Features](#features) · [Architecture](#architecture) · [Access control](#role-based-access-control) · [Data model](#data-model) · [Run locally](#run-locally)

</div>

## Features

| Area | What it does |
| --- | --- |
| **Dashboard** | KPI cards, a sales volume chart, a recent-activity feed and a downloadable operations report |
| **Point of sale** | Checkout runs in one database transaction: it checks stock for every item, decrements inventory and snapshots each item's cost price so historical margins stay correct. Supports coupons and loyalty points |
| **Inventory** | Products tracked per location (storefronts, warehouses) with low-stock thresholds |
| **Stockout forecasting** | 30-day sales velocity → days until stockout → a reorder suggestion that accounts for supplier lead time ([formula below](#how-the-reorder-suggestion-works)) |
| **Purchasing** | Purchase orders to suppliers (draft → sent → partially received → completed, or cancelled), with goods receipts recorded against each order |
| **Transfers** | Stock moves between locations through an approval workflow: requested → approved → in transit → received |
| **Stock takes** | Count sessions that compare expected with counted quantities and record the variance |
| **Returns** | Refunds, with optional restocking into a chosen location |
| **Customers & loyalty** | Customer profiles and visit history. Customers earn 1 point per $10 spent, each point is worth $0.10 off, and tiers run Bronze → Silver (100 points) → Gold (500) → Platinum (1,000) |
| **Financials** | Expenses by category, revenue, cost of goods sold, profit and margins |
| **Reports** | On-demand operations reports and scheduled report emails sent through Resend |
| **Staff** | Shift calendar, attendance records (clock-in and clock-out) and staff management |
| **Security** | Email one-time-code sign-up, Cloudflare Turnstile on login and sign-up, bcrypt passwords, middleware-protected routes, server-side permission checks and an activity log |
| **Installable** | Progressive Web App manifest and service worker |

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React 19 · Tailwind v4 · shadcn/Base UI · Recharts"] -->|"server actions"| SA["Next.js 16 App Router<br/>src/actions/*"]
    B -->|"login / sign-up"| AU["NextAuth credentials<br/>+ email OTP + Turnstile"]
    MW["proxy.ts middleware<br/>redirects signed-out users"] -.-> SA
    SA --> PERM{"verifyActionPermission()<br/>on sensitive actions"}
    PERM -->|allowed| ORM["Prisma ORM<br/>every query scoped to<br/>the session's organizationId"]
    ORM --> DB[("SQLite")]
    SA --> LOG["Activity log"]
    CRON["/api/cron/send-reports"] --> RS["Resend email"]
    AU --> RS
```

**Multi-tenancy.** `Organization` is the root of the data model. Signing up creates a new organisation with its first user, and server actions read the `organizationId` from the signed-in session, never from the request, before querying.

**Authorisation lives on the server.** Hiding a button is not security. Sensitive server actions (inventory changes, transfer approvals, refunds, user management, financials and settings) call `verifyActionPermission()` before they touch the database, and every other action requires a signed-in session.

## Role-based access control

| Permission | Super admin | Admin | Store manager | Inventory manager | Accountant | Cashier |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Manage inventory | ✓ | ✓ | ✓ | ✓ | | |
| Approve transfers | ✓ | ✓ | ✓ | ✓ | | |
| Process refunds | ✓ | ✓ | ✓ | | | |
| Manage users | ✓ | ✓ | ✓ | | | |
| View financials | ✓ | ✓ | ✓ | | ✓ | |
| Configure settings | ✓ | ✓ | ✓ | | | |

Defined in [`src/lib/permissions.ts`](src/lib/permissions.ts).

## How the reorder suggestion works

From [`src/actions/forecasting.ts`](src/actions/forecasting.ts):

```
average daily sales  = units sold in the last 30 days ÷ days of sales history (1 to 30)
days until stockout  = stock across all locations ÷ average daily sales
reorder when         stock ≤ minimum threshold, or days until stockout ≤ supplier lead time + 5
reorder quantity     = max(minimum threshold − stock, 30 days of supply), rounded up to the next 10
```

The supplier comes from the product's most recent purchase order, falling back to a default supplier. Lead time defaults to 7 days when none is recorded.

## Data model

30 Prisma models in total. The core relationships are below; purchase-order lines, goods receipts, transfers, stock counts, returns, loyalty transactions, coupons, expenses and scheduled reports hang off the same `Organization` root.

```mermaid
erDiagram
    Organization ||--o{ User : employs
    Organization ||--o{ InventoryLocation : operates
    Organization ||--o{ Product : sells
    Organization ||--o{ Sale : records
    Organization ||--o{ Customer : serves
    Organization ||--o{ Supplier : "buys from"
    User ||--o{ Shift : works
    InventoryLocation ||--o{ InventoryItem : holds
    Product ||--o{ InventoryItem : "stocked as"
    Product ||--o{ SaleItem : "sold in"
    Sale ||--|{ SaleItem : contains
    Customer ||--o| LoyaltyAccount : has
    Supplier ||--o{ PurchaseOrder : fulfils
```

## Run locally

Requires Node 20+.

```bash
git clone https://github.com/adithyag11/RetailSpace.git && cd RetailSpace
npm install
```

Create a `.env` file:

```bash
NEXTAUTH_SECRET="any-long-random-string"
NEXTAUTH_URL="http://localhost:3000"
RESEND_API_KEY="re_..."                    # sign-up codes and scheduled report emails
NEXT_PUBLIC_TURNSTILE_SITE_KEY="..."       # optional locally: falls back to Cloudflare's test key
TURNSTILE_SECRET_KEY="..."                 # Cloudflare's test secret works for local sign-ups
```

Then create the database, load demo data and start the app:

```bash
npx prisma db push
npx prisma db seed
npm run dev                                 # http://localhost:3000
```

Sign in as `admin@workhorse.local` with password `admin123`. The seed also creates a store manager and a warehouse user, suppliers, products, customers with loyalty accounts and sample sales.

<details>
<summary><b>Project structure</b></summary>

```
src/
  actions/        server actions: sale, product, purchaseOrder, transfer, stockTake, returns,
                  forecasting, customer, coupon, expense, financials, reporting, shift, user, audit
  app/(auth)/     login, register
  app/(dashboard)/ dashboard, inventory, sales, customers, financials, reports, staff, settings
  app/api/        NextAuth, sign-up + OTP verification, scheduled-report cron, user settings
  components/     dashboard, inventory tabs, sales workspace, CRM, financials, staff, ui primitives
  lib/            auth, permissions (RBAC), audit, prisma client, resend
  proxy.ts        route protection
prisma/           schema.prisma (30 models), seed.ts
public/           PWA manifest, service worker
roadmap.md        the V2 roadmap
```

</details>

## Roadmap

[`roadmap.md`](roadmap.md) plans nine phases. The first four are built: procurement and stock control, CRM and loyalty, financial management and reporting. Role-based access control and the installable app shell are also in place. Next:

- an AI business assistant and natural-language reports
- barcode and QR scanning
- automated alerts (low stock, shift reminders, supplier follow-ups)
- an offline sales mode
- background job processing

## Author

**Adithya Girish**, B.Tech Computer Science (AI/ML), SRM Institute of Science and Technology

[LinkedIn](https://linkedin.com/in/adithya-girish-372109337) · [Portfolio](https://adithyagirishportfolio.vercel.app) · [Email](mailto:adithyagirish52@gmail.com)
