# ShieldLife Premium Collection System (PCS)

**Task ID:** `WD-LIC-003` (Insurance & Finance Internship)  
A complete full-stack **Premium Collection System** built with **React (Vite)**, **Node.js / Express**, **Mongoose**, **MongoDB** (with zero-install `mongodb-memory-server` fallback), **JWT**, **bcrypt**, and **Chart.js**.

---

## Features

### Core Modules (All 10 Pages)
1. **Login / Register** — Role selection (`Admin`, `Cashier`, `Agent`), JWT authentication, bcrypt password hashing, quick Demo Login buttons.
2. **Dashboard** — Daily collections, monthly collections, pending/overdue dues, active policies, collection rate, **Chart.js** trend line, payment method doughnut, plan distribution bar chart, recent payments, and upcoming dues with quick reminders.
3. **Policy Holders** — Full CRUD (RBAC-enforced), search & multi-filter, policy detail modal with installment progress and payment history, CSV export.
4. **Premium Payment** — Single payment form (auto-populates pending installment, grace late-fee & GST calculation, instant official receipt) **+ Bulk Payment Entry** tab (interactive grid, CSV template download, CSV import).
5. **Installment Tracking** — Per-policy completion progress bars and complete installment schedule viewer.
6. **Due Dates & Grace Periods** — Bucketed tabs (All, Due This Week, Grace Period, Overdue, Upcoming), 15-day (Monthly) / 30-day (Q/H/Y) grace period tracking, late fee preview, **single & bulk simulated Email/SMS reminders**.
7. **Receipts** — Official ShieldLife-branded receipts with preview modal, **browser printing** (`@media print`), and **PDF download** (`jspdf`).
8. **Payment History** — Paginated ledger with search, method/status/date filters, summary totals strip, **Void/Refund** (Admin only), CSV & PDF exports.
9. **Reconciliation** — Auto-reconciliation runner, manual bank statement entry, discrepancy detection (`Amount Mismatch`, `Missing in Bank`, `Missing in System`, `Duplicate Entry`, `Cheque Bounce`), resolution workflow, and CSV/PDF reports.
10. **Reports** — Interactive **Collection**, **Due / Aging**, and **Reconciliation** reports with Chart.js visualizations and **CSV / PDF exports**.

### Bonus Features Included
- **PDF & CSV Export** across Policy Holders, Payment History, Due Dates, Receipts, Reconciliation, and Reports
- **Simulated Email & SMS Notifications** persisted in MongoDB (accessible from the top-bar notification drawer)
- **Dark Mode** toggle (persisted in `localStorage`, adapts Chart.js visuals)
- **Receipt Printing** (`@media print` official layout)
- **Bulk Payment Entry** with CSV template download & file upload
- **Interactive Analytics Charts** (Chart.js Line, Bar, Doughnut)

---

## Project Structure

```
PCS/
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── config/        # db.js (MONGO_URI or mongodb-memory-server), seed.js
│       ├── controllers/   # REST API controllers for all modules
│       ├── middleware/    # JWT auth, authorize(...roles), validation, error handler
│       ├── models/        # User, PolicyHolder, Installment, Payment, Reconciliation, Notification
│       ├── routes/        # Express route definitions with validators & RBAC
│       └── utils/         # Grace period, late fee, GST, number generators
├── frontend/
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── api/           # Authenticated fetch client
│       ├── components/    # Layout, Modal, ReceiptModal, StatusBadge, StatCard, etc.
│       ├── context/       # AuthContext, ThemeContext, ToastContext
│       ├── pages/         # All 11 routes (Login, Register + 9 workspace pages)
│       ├── styles/        # Design system CSS (#059669, #FFFFFF, #D1FAE5 + Dark Mode)
│       └── utils/         # INR formatting, dates, CSV & jsPDF export helpers
├── .env.example
├── .gitignore
└── README.md
```

---

## Demo Logins (Seeded Automatically)

| Role    | Email                   | Password      | Permissions Summary |
|---------|-------------------------|---------------|---------------------|
| Admin   | `admin@pcs-lic.com`     | `Admin@123`   | Full access: CRUD, delete policies, collect/bulk payments, void/refund, reconciliation, all reports |
| Cashier | `cashier@pcs-lic.com`   | `Cashier@123` | View all policies, single & bulk payments, receipts, reminders, reconciliation, all reports |
| Agent   | `agent@pcs-lic.com`     | `Agent@123`   | Assigned policyholders only (12 of 18 seeded), reminders, tracking, own payment history & reports |

> A second agent (`agent2@pcs-lic.com` / `Agent@123`) owns the remaining 6 policyholders to demonstrate backend RBAC scoping.

---

## Quick Start (Zero MongoDB Install Required)

### 1. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend (in a second terminal or next command)
cd ../frontend
npm install
```

### 2. Configure Environment (Optional)

Copy `.env.example` to `backend/.env` if you want to customize settings.  
- If `MONGO_URI` is **empty or omitted**, the backend automatically launches **mongodb-memory-server** and seeds **18 realistic policy holders**, **installments**, **historical payments**, **reconciliation discrepancies**, and **simulated notifications**.
- If `MONGO_URI` **is provided**, it connects to your MongoDB instance and seeds idempotently if empty.

### 3. Run Both Servers

**Terminal 1 — Backend API (`http://localhost:5000/api`)**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend App (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser and click any quick demo login button (`Admin`, `Cashier`, or `Agent`) to explore!

---

## API Overview

| Prefix | Highlights |
|--------|------------|
| `/api/auth` | `POST /register`, `POST /login`, `GET /me`, `GET /agents` |
| `/api/dashboard` | `GET /stats` (KPIs, 14-day & 6-month trends, breakdowns) |
| `/api/policy-holders` | Full CRUD (`GET`, `GET /:id`, `POST`, `PUT /:id`, `DELETE /:id`) |
| `/api/payments` | `GET /`, `POST /` (single), `POST /bulk`, `PATCH /:id/void` (Admin) |
| `/api/installments` | `GET /`, `GET /policy/:policyHolderId/pending` |
| `/api/due-dates` | `GET /`, `POST /remind`, `POST /remind-bulk` |
| `/api/receipts` | `GET /`, `GET /:id` |
| `/api/reconciliations` | `GET /`, `POST /run`, `POST /manual`, `PATCH /:id/resolve` |
| `/api/reports` | `GET /collection`, `GET /due`, `GET /reconciliation` |
| `/api/notifications` | `GET /`, `PATCH /:id/read` |
