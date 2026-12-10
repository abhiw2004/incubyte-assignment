# Evently - Event Ticket Booking System

Evently is a full-stack event discovery and ticket booking application being developed for the Incubyte TDD assessment.

## Current milestone: project foundation and authentication

This first milestone establishes:

- a TypeScript and Express backend;
- a persistent SQLite database schema for users, events, and bookings;
- secure password hashing with Node.js `scrypt`;
- HMAC-SHA256 JWT creation and verification;
- customer registration and login endpoints;
- an authenticated profile endpoint; and
- integration tests using a fresh on-disk SQLite database per test.

Later milestones will add event management and search, transactional booking and cancellation, and the React/Tailwind frontend.

## Requirements

- Node.js 22.5 or newer
- npm 10 or newer

## Setup

```bash
npm install
copy .env.example .env
npm run dev
```

The API runs at `http://localhost:4000`.

## Commands

```bash
npm run dev
npm run build
npm test
npm run test:coverage
```

## Available endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create a customer account |
| POST | `/api/auth/login` | Public | Authenticate and receive a JWT |
| GET | `/api/auth/me` | Authenticated | Read the current user's profile |

## My AI Usage

### Tool used

I used OpenAI Codex (ChatGPT) as a coding collaborator.

### How I used it

For this milestone, I used Codex to interpret the assessment requirements, propose the four-commit delivery plan, create the TypeScript project foundation, draft the SQLite schema, implement the authentication flow, and generate integration test cases. I reviewed the resulting design through automated tests and TypeScript compilation.

### Reflection

AI shortened the setup and exploration phase and helped keep validation, persistence, security, tests, and documentation aligned. Its output still required verification: the build and test suite are treated as the source of truth, and security-sensitive behavior such as password handling, role assignment, error messages, and token validation is explicitly tested or reviewed.

Every commit containing AI-assisted work includes a `Co-authored-by` trailer. Complete, unedited AI chat exports will be added under `prompts/` before final submission.

