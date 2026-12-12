# Test Report

## Scope

- Registration, login, JWT validation, and protected routes
- Customer and administrator authorization boundaries
- Event validation and unique event-code enforcement
- Upcoming-event ordering and combined search filters
- Event updates, deletion, and seat-capacity administration
- Successful booking persistence and purchase-time price calculation
- Invalid counts, overbooking, concurrent capacity contention, and past-event rejection
- Per-user booking history
- Owner-only, single-use cancellation and seat restoration
- Frontend authentication states and API client behavior

## Verification commands

```bash
npm run test:coverage
npm run build
npm audit
```

## Latest result

Verified on 12 December 2026.

| Suite | Files | Tests | Result |
| --- | ---: | ---: | --- |
| Backend integration and business rules | 3 | 32 | Passed |
| Frontend components and API client | 2 | 4 | Passed |
| Total | 5 | 36 | Passed |

### Backend coverage

| Metric | Coverage |
| --- | ---: |
| Statements | 91.53% |
| Branches | 73.64% |
| Functions | 94.73% |
| Lines | 96.88% |

The frontend API client reached 100% line coverage. Frontend component coverage is intentionally narrower because the complete customer and administrator journeys are verified through rendered application screenshots and backend integration tests rather than duplicating every server workflow in DOM mocks.

### Build and dependency checks

- Backend TypeScript compilation: passed
- Frontend TypeScript compilation: passed
- Vite production build: passed
- Production JavaScript bundle: 257.25 kB (78.20 kB gzip)
- npm dependency audit: 0 known vulnerabilities
