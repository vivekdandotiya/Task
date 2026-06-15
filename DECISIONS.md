# Architectural & Engineering Decisions

This document outlines key technical decisions made during the development of the Shared Expenses App, listing alternatives considered and the reasoning behind each choice.

## 1. Monorepo Repository Structure
* **Decision**: Configured the project as a monorepo with `frontend/` (Vite + React) and `backend/` (Express + Node) in a single repository.
* **Alternatives Considered**: Multi-repo split (separate repositories for client and server).
* **Reasoning**: A monorepo makes local development, shared documentation, and end-to-end integration testing significantly faster. It aligns the commits of backend endpoints with the corresponding frontend UI changes.

## 2. Relational Database & ORM (PostgreSQL + Prisma)
* **Decision**: Used PostgreSQL as the relational database and Prisma v7 as the Object-Relational Mapper (ORM).
* **Alternatives Considered**: MongoDB (NoSQL), TypeORM, raw SQL queries.
* **Reasoning**: Shared expenses require transactional consistency (ACID) to ensure balances, splits, and settlements are always balanced to 0. PostgreSQL's relational capabilities are ideal for modeling users, groups, and joint participants. Prisma v7 provides excellent type safety and automatically syncs types with our TypeScript codebase.
* **Note on Prisma v7**: Prisma v7 introduced a datasource config separation where URLs are moved out of the `schema.prisma` file and loaded dynamically from `prisma.config.ts`. We conformed to this style to support modern setups.

## 3. CSV Ingestion Architecture (Analyze -> Review -> Commit)
* **Decision**: Implemented a two-stage import flow. When a user uploads a CSV:
  1. The server parses and runs anomaly detection, returning a report of warnings and corrections.
  2. The frontend displays this report to the user, allowing them to review, approve/reject row exclusions, and map names.
  3. The user clicks "Commit" to write the approved, cleaned transactions to the database.
* **Alternatives Considered**: Immediate automatic commit (single-click import that auto-corrects and commits silently).
* **Reasoning**: Meera's explicit requirement ("Clean up the duplicates — but I want to approve anything the app deletes or changes") dictates user-in-the-loop validation. Staging the import prevents corrupting the database with unwanted duplicate entries or misidentified settlements.

## 4. Custom CSV Parser
* **Decision**: Coded a native character-by-character CSV parser instead of importing external packages like `papaparse` or `csv-parser`.
* **Alternatives Considered**: Using standard npm CSV packages.
* **Reasoning**: The assignment requested a custom CSV parser and specified we must parse it exactly as provided. Writing a custom parser gives us complete control over cleaning whitespace, stripping nested quotes, and parsing custom details without introducing dependency bloating.

## 5. Debt Simplification (Cash Flow Minimization)
* **Decision**: Implemented a greedy matching algorithm. The engine aggregates net balances of all group members, isolates debtors and creditors, sorts them by magnitude, and matches them to create direct, simplified transactions.
* **Alternatives Considered**: Keeping a direct ledger (Aisha pays Rohan because of expense X, Rohan pays Priya because of expense Y).
* **Reasoning**: Aisha's requirement ("I just want one number per person. Who pays whom, how much, done") dictates simplified cash flows. The greedy algorithm reduces the total number of transactions to at most \(N-1\) (where \(N\) is the number of members), making settlements extremely easy for users.

## 6. Soft-Deleting Group Membership
* **Decision**: Kept membership historical by using `joinedAt` and `leftAt` timestamps in `GroupMember` instead of deleting rows when a member leaves.
* **Alternatives Considered**: Deleting the group member row and setting a flag on transactions.
* **Reasoning**: Hard-deleting records violates foreign key integrity and breaks past balance calculations. By using `leftAt`, we preserve the audit trail and satisfy Sam's requirement: "I moved in mid-April. Why would March electricity affect my balance?" The engine checks if the expense date falls within the member's active interval.
