# Shared Expenses App

A premium, full-stack application built for flatmates to track, split, and settle shared expenses over time, featuring an advanced CSV import engine that detects and resolves data anomalies.

## Technology Stack

* **Frontend**: React (Vite) + TypeScript + Tailwind CSS + Lucide Icons
* **Backend**: Node.js + Express + TypeScript + Prisma ORM
* **Database**: PostgreSQL (Relational Database)
* **Authentication**: JSON Web Tokens (JWT)

---

## Folder Structure

```
Company/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma   # Prisma schema file
│   │   └── schema.sql      # Database DDL script
│   ├── src/
│   │   ├── controllers/    # Express controllers (auth, group, expense, etc.)
│   │   ├── middleware/     # JWT authentication middleware
│   │   ├── routes/         # Express API routers
│   │   ├── services/       # Core business logic (balances, currencies, splits)
│   │   └── utils/          # Utilities (custom CSV parser)
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/          # React views (Dashboard, GroupDetails, Login, etc.)
│   │   ├── services/       # API integration client
│   │   └── types/          # TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
└── expenses_export.csv     # Target spreadsheet for import
```

---

## Installation & Setup

### Prerequisites
* **Node.js** (v18 or higher)
* **npm**
* **PostgreSQL** running locally or in the cloud

### 1. Database Configuration
Create a PostgreSQL database named `shared_expenses` (or similar).

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the `backend/` folder based on `.env.example`:
   ```env
   PORT=5000
   DATABASE_URL="postgresql://<username>:<password>@localhost:5432/shared_expenses?schema=public"
   JWT_SECRET="your_jwt_secret_here"
   ```
4. Generate Prisma Client:
   ```bash
   npx prisma generate
   ```
5. Apply database migrations:
   ```bash
   npx prisma db push
   ```
6. Start the backend development server:
   ```bash
   npm run dev
   ```
   The backend will run on `http://localhost:5000`.

### 3. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the frontend development server:
   ```bash
   npm run dev
   ```
   The app will run on `http://localhost:5173`. Open it in your browser.
