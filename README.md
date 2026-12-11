# Evently - Event Ticket Booking System

Evently is a full-stack event discovery and ticket booking application being developed for the Incubyte TDD assessment.

## Current milestone: transactional booking lifecycle

The backend currently includes:

- a TypeScript and Express backend;
- a persistent SQLite database schema for users, events, and bookings;
- secure password hashing with Node.js `scrypt`;
- HMAC-SHA256 JWT creation and verification;
- customer registration and login endpoints;
- an authenticated profile endpoint; and
- integration tests using a fresh on-disk SQLite database per test;
- admin-only event creation, editing, deletion, and capacity management;
- upcoming-event listing and chronological ordering; and
- search by name, venue, category, date range, and price range;
- transaction-safe ticket booking with capacity checks;
- per-user booking history with price snapshots; and
- owner-only cancellation with automatic seat restoration.

The final milestone will add the React/Tailwind frontend, screenshots, and the final test report.

## Requirements

- Node.js 22.5 or newer
- npm 10 or newer

## Setup

```bash
npm install
copy .env.example .env
npm run db:seed
npm run dev
```

The API runs at `http://localhost:4000`.

## Commands

```bash
npm run dev
npm run build
npm test
npm run test:coverage
npm run db:seed
```

The seed command creates sample events and a local administrator account. Unless overridden through environment variables, use `admin@evently.dev` and `Admin123!`. Change these development credentials before deploying the application.

## Available endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create a customer account |
| POST | `/api/auth/login` | Public | Authenticate and receive a JWT |
| GET | `/api/auth/me` | Authenticated | Read the current user's profile |
| GET | `/api/events` | Authenticated | List upcoming events |
| GET | `/api/events/search` | Authenticated | Search and filter upcoming events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update an event |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/add-seats` | Admin | Increase available seats |
| POST | `/api/events/:id/book` | Authenticated | Book one or more tickets |
| GET | `/api/bookings/me` | Authenticated | List the current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel before the event begins |

Search accepts `q` or `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice` query parameters.

## Booking integrity

- Ticket counts must be positive whole numbers and cannot exceed available capacity.
- Booking and cancellation use `BEGIN IMMEDIATE` SQLite transactions so validation and seat changes succeed or fail together.
- Past events cannot be booked, and bookings cannot be cancelled after an event starts.
- Each booking stores its purchase-time total independently of later event price changes.
- Only the booking owner can cancel, cancellation can happen only once, and restored seats are returned exactly once.
- Events with booking history cannot be deleted, preserving an audit trail.

## My AI Usage

### Tool used

I used OpenAI Codex (ChatGPT) as a coding collaborator.

### How I used it

I used Codex to interpret the assessment requirements, propose the four-commit delivery plan, create the TypeScript project foundation, draft the SQLite schema, implement authentication, design the event and booking APIs, reason about transactional capacity changes and cancellation ownership, and generate integration test cases. I reviewed the resulting design through automated tests, coverage reports, and TypeScript compilation.

### Reflection

AI shortened the setup and exploration phase and helped keep validation, persistence, security, tests, and documentation aligned. Its output still required verification: the build and test suite are treated as the source of truth, and security-sensitive behavior such as password handling, role assignment, error messages, and token validation is explicitly tested or reviewed.

Every commit containing AI-assisted work includes a `Co-authored-by` trailer. Complete, unedited AI chat exports will be added under `prompts/` before final submission.

