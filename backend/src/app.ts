import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { inTransaction, openDatabase } from "./database.js";
import { ApiError } from "./errors.js";
import { hashPassword, signToken, verifyPassword, verifyToken } from "./security.js";
import type { AuthUser, Role } from "./types.js";
import { validateEventInput, validatePositiveInteger } from "./validation.js";

interface AppOptions {
  databaseFile?: string;
  jwtSecret?: string;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
}

interface EventRow {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
  seats_available: number;
}

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: "confirmed" | "cancelled";
  cancelled_at: string | null;
}

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const emailPattern = /^\S+@\S+\.\S+$/;

const eventJson = (event: EventRow) => ({
  id: event.id,
  code: event.code,
  name: event.name,
  venue: event.venue,
  category: event.category,
  startsAt: event.starts_at,
  ticketPrice: event.ticket_price,
  seatsAvailable: event.seats_available,
});

export function createApp(options: AppOptions = {}) {
  const database = openDatabase(
    options.databaseFile ?? process.env.DATABASE_FILE ?? "./data/evently.sqlite",
  );
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET ?? "development-only-secret-change-me";
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "32kb" }));

  const route = (
    handler: (request: AuthenticatedRequest, response: Response) => unknown,
  ) => (
    request: AuthenticatedRequest,
    response: Response,
    next: NextFunction,
  ) => Promise.resolve(handler(request, response)).catch(next);

  const authenticate = (
    request: AuthenticatedRequest,
    _response: Response,
    next: NextFunction,
  ) => {
    const token = request.headers.authorization?.replace(/^Bearer\s+/i, "");
    const user = token ? verifyToken(token, jwtSecret) : null;
    if (!user) return next(new ApiError(401, "A valid authentication token is required"));
    request.user = user;
    next();
  };

  const requireAdmin = (
    request: AuthenticatedRequest,
    _response: Response,
    next: NextFunction,
  ) => {
    if (request.user?.role !== "admin") {
      return next(new ApiError(403, "Admin access is required"));
    }
    next();
  };

  const resourceId = (request: AuthenticatedRequest): string => {
    const id = request.params.id;
    if (typeof id !== "string" || !id) {
      throw new ApiError(400, "A valid resource ID is required");
    }
    return id;
  };

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.post("/api/auth/register", route((request, response) => {
    const name = typeof request.body.name === "string" ? request.body.name.trim() : "";
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string" ? request.body.password : "";

    if (!name) throw new ApiError(400, "Name is required");
    if (!emailPattern.test(email)) throw new ApiError(400, "A valid email is required");
    if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters");

    const id = randomUUID();
    try {
      database.prepare(`
        INSERT INTO users (id, name, email, password_hash, role, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, name, email, hashPassword(password), "customer", new Date().toISOString());
    } catch (error) {
      if (String(error).includes("UNIQUE")) {
        throw new ApiError(409, "An account with this email already exists");
      }
      throw error;
    }

    const identity: AuthUser = { id, email, role: "customer" };
    response.status(201).json({
      token: signToken(identity, jwtSecret),
      user: { ...identity, name },
    });
  }));

  app.post("/api/auth/login", route((request, response) => {
    const email = typeof request.body.email === "string"
      ? request.body.email.trim().toLowerCase()
      : "";
    const password = typeof request.body.password === "string" ? request.body.password : "";
    const user = database.prepare("SELECT * FROM users WHERE email = ?").get(email) as
      | UserRow
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new ApiError(401, "Email or password is incorrect");
    }

    const identity: AuthUser = { id: user.id, email: user.email, role: user.role };
    response.json({
      token: signToken(identity, jwtSecret),
      user: { ...identity, name: user.name },
    });
  }));

  app.get("/api/auth/me", authenticate, route((request, response) => {
    const user = database.prepare("SELECT id, name, email, role FROM users WHERE id = ?")
      .get(request.user!.id);
    if (!user) throw new ApiError(404, "User not found");
    response.json(user);
  }));

  app.get("/api/events", authenticate, route((_request, response) => {
    const events = database.prepare(`
      SELECT * FROM events
      WHERE starts_at > ?
      ORDER BY starts_at
    `).all(new Date().toISOString()) as unknown as EventRow[];

    response.json(events.map(eventJson));
  }));

  app.get("/api/events/search", authenticate, route((request, response) => {
    const clauses = ["starts_at > ?"];
    const values: Array<string | number> = [new Date().toISOString()];
    const queryText = (value: unknown) => typeof value === "string" && value.trim()
      ? value.trim()
      : undefined;

    const name = queryText(request.query.name ?? request.query.q);
    const venue = queryText(request.query.venue);
    const category = queryText(request.query.category);
    if (name) {
      clauses.push("name LIKE ?");
      values.push(`%${name}%`);
    }
    if (venue) {
      clauses.push("venue LIKE ?");
      values.push(`%${venue}%`);
    }
    if (category) {
      clauses.push("category = ?");
      values.push(category.toLowerCase());
    }

    for (const [key, operator] of [["dateFrom", ">="], ["dateTo", "<="]] as const) {
      const raw = queryText(request.query[key]);
      if (!raw) continue;
      if (Number.isNaN(Date.parse(raw))) throw new ApiError(400, `${key} must be a valid date`);
      clauses.push(`starts_at ${operator} ?`);
      values.push(new Date(raw).toISOString());
    }

    for (const [key, operator] of [["minPrice", ">="], ["maxPrice", "<="]] as const) {
      const raw = queryText(request.query[key]);
      if (!raw) continue;
      const price = Number(raw);
      if (!Number.isFinite(price) || price < 0) {
        throw new ApiError(400, `${key} must be zero or greater`);
      }
      clauses.push(`ticket_price ${operator} ?`);
      values.push(price);
    }

    const events = database.prepare(`
      SELECT * FROM events
      WHERE ${clauses.join(" AND ")}
      ORDER BY starts_at
    `).all(...values) as unknown as EventRow[];

    response.json(events.map(eventJson));
  }));

  app.post("/api/events", authenticate, requireAdmin, route((request, response) => {
    const event = validateEventInput(request.body);
    const id = randomUUID();
    const now = new Date().toISOString();

    try {
      database.prepare(`
        INSERT INTO events (
          id, code, name, venue, category, starts_at,
          ticket_price, seats_available, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        event.code,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.ticketPrice,
        event.seatsAvailable,
        now,
        now,
      );
    } catch (error) {
      if (String(error).includes("UNIQUE")) {
        throw new ApiError(409, "Event code already exists");
      }
      throw error;
    }

    response.status(201).json({ id, ...event });
  }));

  app.put("/api/events/:id", authenticate, requireAdmin, route((request, response) => {
    const id = resourceId(request);
    const event = validateEventInput(request.body);

    try {
      const result = database.prepare(`
        UPDATE events SET
          code = ?, name = ?, venue = ?, category = ?, starts_at = ?,
          ticket_price = ?, seats_available = ?, updated_at = ?
        WHERE id = ?
      `).run(
        event.code,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.ticketPrice,
        event.seatsAvailable,
        new Date().toISOString(),
        id,
      );
      if (!result.changes) throw new ApiError(404, "Event not found");
    } catch (error) {
      if (String(error).includes("UNIQUE")) {
        throw new ApiError(409, "Event code already exists");
      }
      throw error;
    }

    response.json({ id, ...event });
  }));

  app.delete("/api/events/:id", authenticate, requireAdmin, route((request, response) => {
    const id = resourceId(request);
    try {
      const result = database.prepare("DELETE FROM events WHERE id = ?").run(id);
      if (!result.changes) throw new ApiError(404, "Event not found");
    } catch (error) {
      if (String(error).includes("FOREIGN KEY")) {
        throw new ApiError(409, "Events with booking history cannot be deleted");
      }
      throw error;
    }
    response.status(204).end();
  }));

  app.post("/api/events/:id/add-seats", authenticate, requireAdmin, route((request, response) => {
    const id = resourceId(request);
    const seats = validatePositiveInteger(request.body.seats, "Seats");
    const result = database.prepare(`
      UPDATE events
      SET seats_available = seats_available + ?, updated_at = ?
      WHERE id = ?
    `).run(seats, new Date().toISOString(), id);
    if (!result.changes) throw new ApiError(404, "Event not found");

    const event = database.prepare("SELECT * FROM events WHERE id = ?").get(id) as unknown as EventRow;
    response.json(eventJson(event));
  }));

  app.post("/api/events/:id/book", authenticate, route((request, response) => {
    const eventId = resourceId(request);
    const tickets = validatePositiveInteger(request.body.tickets, "Tickets");

    const booking = inTransaction(database, () => {
      const event = database.prepare("SELECT * FROM events WHERE id = ?").get(eventId) as unknown as
        | EventRow
        | undefined;
      if (!event) throw new ApiError(404, "Event not found");
      if (Date.parse(event.starts_at) <= Date.now()) {
        throw new ApiError(409, "Past events cannot be booked");
      }
      if (tickets > event.seats_available) {
        throw new ApiError(409, `Only ${event.seats_available} seats are available`);
      }

      const id = randomUUID();
      const bookedAt = new Date().toISOString();
      const totalPrice = Number((event.ticket_price * tickets).toFixed(2));
      database.prepare(`
        UPDATE events
        SET seats_available = seats_available - ?, updated_at = ?
        WHERE id = ?
      `).run(tickets, bookedAt, event.id);
      database.prepare(`
        INSERT INTO bookings (
          id, user_id, event_id, tickets, total_price, booked_at, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        request.user!.id,
        event.id,
        tickets,
        totalPrice,
        bookedAt,
        "confirmed",
      );

      return {
        id,
        eventId: event.id,
        tickets,
        totalPrice,
        bookedAt,
        status: "confirmed" as const,
      };
    });

    response.status(201).json(booking);
  }));

  app.get("/api/bookings/me", authenticate, route((request, response) => {
    const bookings = database.prepare(`
      SELECT
        bookings.*,
        events.name AS event_name,
        events.code AS event_code,
        events.venue,
        events.starts_at
      FROM bookings
      JOIN events ON events.id = bookings.event_id
      WHERE bookings.user_id = ?
      ORDER BY bookings.booked_at DESC
    `).all(request.user!.id) as unknown as Array<BookingRow & {
      event_name: string;
      event_code: string;
      venue: string;
      starts_at: string;
    }>;

    response.json(bookings.map((booking) => ({
      id: booking.id,
      eventId: booking.event_id,
      eventName: booking.event_name,
      eventCode: booking.event_code,
      venue: booking.venue,
      startsAt: booking.starts_at,
      tickets: booking.tickets,
      totalPrice: booking.total_price,
      bookedAt: booking.booked_at,
      status: booking.status,
      cancelledAt: booking.cancelled_at,
    })));
  }));

  app.post("/api/bookings/:id/cancel", authenticate, route((request, response) => {
    const bookingId = resourceId(request);

    const cancellation = inTransaction(database, () => {
      const booking = database.prepare(`
        SELECT bookings.*, events.starts_at
        FROM bookings
        JOIN events ON events.id = bookings.event_id
        WHERE bookings.id = ?
      `).get(bookingId) as unknown as (BookingRow & { starts_at: string }) | undefined;

      if (!booking) throw new ApiError(404, "Booking not found");
      if (booking.user_id !== request.user!.id) {
        throw new ApiError(403, "You can only cancel your own booking");
      }
      if (booking.status === "cancelled") {
        throw new ApiError(409, "Booking is already cancelled");
      }
      if (Date.parse(booking.starts_at) <= Date.now()) {
        throw new ApiError(409, "Bookings cannot be cancelled after the event starts");
      }

      const cancelledAt = new Date().toISOString();
      database.prepare(`
        UPDATE bookings
        SET status = 'cancelled', cancelled_at = ?
        WHERE id = ?
      `).run(cancelledAt, booking.id);
      database.prepare(`
        UPDATE events
        SET seats_available = seats_available + ?, updated_at = ?
        WHERE id = ?
      `).run(booking.tickets, cancelledAt, booking.event_id);

      return { id: booking.id, status: "cancelled" as const, cancelledAt };
    });

    response.json(cancellation);
  }));

  app.use((_request, _response, next) => next(new ApiError(404, "Route not found")));
  app.use((
    error: unknown,
    _request: Request,
    response: Response,
    _next: NextFunction,
  ) => {
    const status = error instanceof ApiError ? error.status : 500;
    if (status === 500) console.error(error);
    response.status(status).json({
      error: error instanceof Error ? error.message : "Unexpected server error",
    });
  });

  return { app, database };
}

export function createUser(
  database: DatabaseSync,
  input: { name: string; email: string; password: string; role: Role },
): string {
  const id = randomUUID();
  database.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name,
    input.email.toLowerCase(),
    hashPassword(input.password),
    input.role,
    new Date().toISOString(),
  );
  return id;
}

