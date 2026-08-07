# Project Report: Retail Manager System

A comprehensive overview of the **Retail Manager** codebase—a high-performance, multi-tenant retail management system built with Next.js 16 (App Router), React 19, Tailwind CSS v4, and Prisma ORM.

---

## 1. Executive Summary & Core Concept

**Retail Manager** (code-named *Workhorse*) is a robust multi-tenant Software-as-a-Service (SaaS) application designed to streamline retail operations. It provides organizations with a centralized hub to manage:
*   **Multi-Tenancy:** Separation of organizational data (`Organization` as root).
*   **Inventory Tracking:** Stock quantities across various physical locations (e.g., storefronts vs. warehouses).
*   **Employee Shifts & Scheduling:** Tracking staff hours, scheduling shifts, and clock-in/out flows.
*   **Sales & Transactions:** Recording checkout details, totals, and customer receipts.
*   **Audit Logging:** Maintaining operational logs of crucial user actions.

---

## 2. Technology Stack

The application employs a modern and highly optimized technology stack:

| Technology Component | Selection & Version | Purpose |
| :--- | :--- | :--- |
| **Framework** | **Next.js 16.2.4** | Server Components, routing, API endpoints, and server actions. |
| **Frontend Library** | **React 19.2.4** | Responsive component architecture. |
| **Styling Engine** | **Tailwind CSS v4.0.0** | Utility-first styling with modern design variables. |
| **Database ORM** | **Prisma ORM 5.22.0** | Type-safe schema definition and client querying. |
| **Database Provider** | **MySQL (Prod) / SQLite (Dev)** | Relational data persistence with strict foreign key relations. |
| **Authentication** | **NextAuth.js 4.24.14** | Secure session handling, authorization, and multi-tenant scoping. |
| **UI Components** | **Base UI & Shadcn v4** | Highly accessible, unstyled/styled primitive components. |
| **Icons & Media** | **Lucide React 1.14.0** | Modern SVG vector icons. |
| **Charts & Analytics** | **Recharts 3.8.1** | Rolling sales trend lines and statistical visualizations. |
| **Email Deliverability** | **Resend 6.12.2** | Automated email dispatch (e.g., OTP codes, receipt notifications). |
| **Security Verification** | **React Turnstile 1.5.2** | Cloudflare Turnstile integration to secure public-facing forms. |

---

## 3. Directory & File Structure

The project conforms to the standard Next.js directory convention with the source code encapsulated inside `/src`:

```
retail-manager/
├── prisma/
│   ├── dev.db                  # Local development database
│   ├── schema.prisma           # Prisma data models & database config
│   └── seed.ts                 # Database seeding script for test datasets
├── src/
│   ├── actions/                # Next.js Server Actions (Product, Sale, Shift operations)
│   │   ├── product.ts
│   │   ├── sale.ts
│   │   └── shift.ts
│   ├── app/                    # Next.js App Router (Routing and Views)
│   │   ├── (auth)/             # Authentication views (Login & Register)
│   │   │   ├── layout.tsx
│   │   │   ├── login/
│   │   │   └── register/
│   │   ├── (dashboard)/        # Main Application Interface (Authenticated dashboard)
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx        # Workhorse Dashboard page with sales analytics
│   │   │   ├── inventory/      # Product & Inventory management views
│   │   │   ├── sales/          # Transaction history & Point of Sale (POS)
│   │   │   ├── settings/       # Organization & Account setup
│   │   │   └── staff/          # Staff shifts & attendance records
│   │   ├── api/                # REST API endpoints & Auth routes
│   │   ├── layout.tsx          # Root HTML layout (fonts, meta tags)
│   │   └── globals.css         # Global stylesheets and Tailwind declarations
│   ├── components/             # Reusable UI & business logic components
│   │   ├── dashboard/          # Analytics charts, feeds, and activity summaries
│   │   ├── ui/                 # Atomic UI primitives (Buttons, inputs, dialogs)
│   │   └── ...
│   ├── lib/                    # Shared utilities, Prisma, and Resend client setups
│   │   ├── auth.ts             # Auth Options and session setup
│   │   ├── prisma.ts           # Prisma client instantiation singleton
│   │   ├── resend.ts           # Resend email API helper
│   │   └── utils.ts            # Helper utilities (cn class merger)
│   └── proxy.ts                # Next.js Proxy/Middleware for Route Authentication
├── .env                        # Environment configurations
├── package.json                # Project dependencies and script declarations
└── tsconfig.json               # TypeScript Compiler specifications
```

---

## 4. Database Schema Deep Dive

The database architecture leverages Prisma. Here is an overview of the relational models defined in `schema.prisma`:

```mermaid
erDiagram
    Organization ||--o{ User : "has"
    Organization ||--o{ Product : "owns"
    Organization ||--o{ InventoryLocation : "manages"
    Organization ||--o{ Supplier : "associates"
    Organization ||--o{ Shift : "schedules"
    Organization ||--o{ AttendanceLog : "tracks"
    Organization ||--o{ ActivityLog : "audits"
    Organization ||--o{ Sale : "records"

    User ||--o{ Shift : "assigned"
    User ||--o{ AttendanceLog : "clocks"
    User ||--o{ ActivityLog : "logs"

    Product ||--o{ InventoryItem : "located_at"
    InventoryLocation ||--o{ InventoryItem : "holds"

    Sale ||--o{ SaleItem : "includes"
    Product ||--o{ SaleItem : "sold_via"
```

### Model Summaries:
1.  **`Organization`**: The root of the tenancy. Every record must be linked back to an organization for complete tenant isolation.
2.  **`User`**: System operators with defined roles (e.g., `CASHIER`, `ADMIN`).
3.  **`Shift`**: Time blocks allocated to users for task scheduling, supporting states like `SCHEDULED`, `COMPLETED`, or `CANCELLED`.
4.  **`AttendanceLog`**: Precise tracking of user clock-ins and clock-outs, including calculations of total operational hours.
5.  **`Product`**: Retail items cataloged by SKU (unique within each organization), price, and a threshold for minimum required stock alerts.
6.  **`InventoryLocation`**: Physical spaces where stock is stored (e.g., `WAREHOUSE` or `STOREFRONT`).
7.  **`InventoryItem`**: A junction table that maps products to locations with their respective in-stock quantities.
8.  **`Supplier`**: Contact information and typical lead times for supply chain inventory replenishment.
9.  **`ActivityLog`**: System audit trail capturing historical records of actions (e.g., `"Clocked in"`, `"Received shipment"`).
10. **`Sale`**: Checkout transaction containing customer details and the transaction total.
11. **`SaleItem`**: Individual line items of a sale detailing unit price and quantity.
12. **`VerificationToken`**: OTP management data used during safe user sign-up flows.

---

## 5. Architectural Highlight: Route Protection Proxy

In compliance with Next.js v16+ patterns, route protection and request routing are handled by the `proxy.ts` file (which replaces the deprecated `middleware.ts` convention). 

It intercepts requests to check session credentials, redirecting unauthenticated users to `/login` for any protected page:
```typescript
import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: [
    // Matches all dashboard, settings, sales, and staff routes
    "/((?!api/auth|login|register|_next/static|_next/image|favicon.ico).*)",
  ],
};
```

---

## 6. How to Run and Initialize the Project

Follow these steps to set up and run the codebase locally:

1.  **Clone & Install Dependencies:**
    ```bash
    npm install
    ```
2.  **Environment Variables Setup:**
    Create a `.env` file in the root directory and define the following variables:
    ```env
    DATABASE_URL="mysql://username:password@localhost:3306/retail_manager"
    NEXTAUTH_SECRET="your-next-auth-secret-key"
    NEXTAUTH_URL="http://localhost:3000"
    RESEND_API_KEY="re_..."
    ```
3.  **Database Migration & Schema Sync:**
    Synchronize the schema with your database:
    ```bash
    npx prisma db push
    ```
4.  **Database Seeding:**
    Populate the database with sample locations, products, and user accounts:
    ```bash
    npx prisma db seed
    ```
5.  **Run Development Server:**
    ```bash
    npm run dev
    ```
    Open [http://localhost:3000](http://localhost:3000) to view the system.

---

## 7. System Roadmap

The system is slated for future enhancements as outlined in the [roadmap.md](file:///Users/adithya/Desktop/retail-manager/roadmap.md). The roadmap is structured into 9 key phases focusing on:
* **Core Retail Enhancements** (Purchase Orders, Forecasting, Multi-Store Transfers, Audits, Returns)
* **Customer Growth & CRM** (Loyalty rewards, segmentations)
* **Financial Management** (Expense tracking, margin analytics)
* **AI Features** (Business Assistant, Natural Language Reporting)
* **Technical Improvements** (Background processing via BullMQ/Redis, Event-driven architecture)

