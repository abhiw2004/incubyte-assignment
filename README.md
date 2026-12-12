# Evently - Event Ticket Booking System

Evently is a full-stack event discovery and ticket booking application built for the Incubyte TDD assessment. Customers can register, discover and filter upcoming events, book tickets, review their booking history, and cancel eligible bookings. Administrators can create, edit, delete, and increase capacity for events.

![Evently sign-in screen](docs/screenshots/sign-in.png)

![Evently event discovery](docs/screenshots/discover.png)

## Highlights

- JWT-based registration and login with scrypt password hashing
- Role-based admin access without trusting client-provided roles
- Persistent SQLite database using Node's built-in `node:sqlite` driver
- Transaction-safe booking and cancellation to keep capacity accurate
- Search by event name, venue, category, date range, and price range
- Responsive React and Tailwind SPA for customer and admin workflows
- Integration tests covering authentication, permissions, event-code uniqueness, booking, overbooking, past events, cancellation, and seat restoration

## Technology

| Area | Choice |
| --- | --- |
| API | Node.js 22, TypeScript, Express 5 |
| Database | SQLite (persistent file with WAL mode) |
| Frontend | React 19, Vite, Tailwind CSS |
| Testing | Vitest, Supertest, Testing Library |
| Authentication | HMAC-SHA256 JWT and scrypt password hashes |

## Local setup

Requirements: Node.js 22.5 or newer and npm 10 or newer.

```bash
git clone https://github.com/abhiw2004/incubyte-assignment.git
cd incubyte-assignment
npm install
copy .env.example .env
npm run db:seed
npm run dev
```

The frontend runs at `http://localhost:5173` and the API at `http://localhost:4000`.

The seed command creates sample events and this local administrator:

- Email: `admin@evently.dev`
- Password: `Admin123!`

Change the seeded password and `JWT_SECRET` before using the application outside local development. Both workspaces load the root `.env` file.

## Commands

```bash
npm run dev             # Run API and frontend together
npm run build           # Type-check and create production builds
npm test                # Run all tests once
npm run test:coverage   # Produce coverage reports
npm run db:seed         # Create the demo admin and sample events
```

Production-style startup:

```bash
npm run build
npm start -w backend
npm run preview -w frontend
```

## API reference

All routes except registration, login, and health require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create a customer account |
| POST | `/api/auth/login` | Public | Authenticate and receive a JWT |
| GET | `/api/auth/me` | Authenticated | Read the current user's profile |
| GET | `/api/events` | Authenticated | List upcoming events |
| GET | `/api/events/search` | Authenticated | Filter upcoming events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Replace event details |
| DELETE | `/api/events/:id` | Admin | Delete an event without booking history |
| POST | `/api/events/:id/add-seats` | Admin | Increase event capacity |
| POST | `/api/events/:id/book` | Authenticated | Book one or more tickets |
| GET | `/api/bookings/me` | Authenticated | List the current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel before the event begins |

Search parameters are `q` (or `name`), `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice`.

## Business rules and data integrity

- Event codes are case-insensitively unique at the database layer.
- Ticket and seat counts must be whole numbers in their allowed ranges.
- Booking and cancellation use `BEGIN IMMEDIATE` transactions, so validation and capacity changes succeed or fail together.
- Past events cannot be booked, and bookings cannot be cancelled once an event begins.
- A booking stores the ticket-price total at purchase time, independently of later event edits.
- Cancellation is owner-only and single-use, marks the record as cancelled, and restores seats exactly once.
- Events with booking history are retained to preserve auditability.

## Project structure

```text
backend/
  src/app.ts              Express routes and application services
  src/database.ts         SQLite schema and transaction helper
  src/security.ts         Password hashing and JWT implementation
  src/*.test.ts           API integration and business-rule tests
frontend/
  src/App.tsx             Responsive SPA screens and workflows
  src/api.ts              API client
  src/*.test.tsx          Frontend component tests
docs/screenshots/         Final UI evidence
prompts/                  Original AI session exports
```

## Testing approach

Backend behavior is tested through the HTTP boundary using a separate on-disk SQLite database for each test. This exercises routing, authentication, validation, persistence, authorization, and transactions together. The frontend suite checks the signed-out experience, authentication-mode switching, API authentication headers, and error propagation.

See [TEST_REPORT.md](TEST_REPORT.md) for the latest verified results and coverage.

## My AI Usage

### Tools used

I used OpenAI Codex (ChatGPT) as a coding collaborator throughout this assessment.

### How I used AI

- Interpreted the assessment PDF and divided the work into four coherent milestones.
- Designed the monorepo, SQLite schema, REST endpoints, authentication flow, and responsive interface.
- Drafted the API, frontend, integration tests, and project documentation.
- Reasoned about transactional capacity changes, cancellation ownership, unique event codes, and historical booking prices.
- Used automated build, test, coverage, and dependency-audit feedback to identify and correct issues.

### Reflection

AI accelerated the move from specification to a working vertical slice and helped keep backend rules, persistence behavior, frontend states, tests, and documentation aligned. The most valuable use was rapid exploration and edge-case generation, not accepting output without review. Builds, tests, visual inspection, and dependency auditing were treated as the source of truth. Security boundaries, transactional behavior, accessibility, and user experience still required explicit human judgment.

Every AI-assisted commit contains a `Co-authored-by` trailer. The `prompts/` directory is reserved for complete, unedited exports of every AI session used on this assessment.

## Submission checklist

- [x] Fresh repository with a four-commit development narrative
- [x] Backend API and persistent database
- [x] React and Tailwind SPA
- [x] Automated backend and frontend tests
- [x] Test report and application screenshots
- [x] Setup, architecture, and AI-usage documentation
- [ ] Complete unedited Codex chat export added by the repository owner under `prompts/`
- [ ] Final public repository URL submitted
