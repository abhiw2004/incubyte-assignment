import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp, createUser } from "./app.js";

let testDirectory: string;
let database: DatabaseSync;
let api: ReturnType<typeof request>;

beforeEach(() => {
  testDirectory = mkdtempSync(join(tmpdir(), "evently-bookings-test-"));
  const created = createApp({
    databaseFile: join(testDirectory, "test.sqlite"),
    jwtSecret: "booking-test-secret",
  });
  database = created.database;
  api = request(created.app);
});

afterEach(() => {
  database.close();
  rmSync(testDirectory, { recursive: true, force: true });
});

async function login(email: string, password = "Password1!"): Promise<string> {
  const response = await api.post("/api/auth/login").send({ email, password });
  return response.body.token as string;
}

async function adminToken(): Promise<string> {
  createUser(database, {
    name: "Admin",
    email: "admin@example.com",
    password: "Password1!",
    role: "admin",
  });
  return login("admin@example.com");
}

async function customerToken(email: string): Promise<string> {
  createUser(database, {
    name: email.split("@")[0] ?? "Customer",
    email,
    password: "Password1!",
    role: "customer",
  });
  return login(email);
}

async function createEvent(
  token: string,
  overrides: Record<string, unknown> = {},
) {
  return api
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      code: "BOOK-100",
      name: "Booking Test Event",
      venue: "Test Arena",
      category: "concert",
      startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      ticketPrice: 499.5,
      seatsAvailable: 10,
      ...overrides,
    });
}

async function book(eventId: string, token: string, tickets: unknown) {
  return api
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });
}

describe("ticket booking", () => {
  it("creates a confirmed booking and decreases available seats", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const customer = await customerToken("customer@example.com");

    const response = await book(event.body.id, customer, 2);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      eventId: event.body.id,
      tickets: 2,
      totalPrice: 999,
      status: "confirmed",
    });
    const storedEvent = database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number };
    expect(storedEvent.seats_available).toBe(8);
  });

  it.each([0, -1, 1.5, "two"])(
    "rejects invalid ticket count %s without changing seats",
    async (tickets) => {
      const admin = await adminToken();
      const event = await createEvent(admin);
      const customer = await customerToken("customer@example.com");

      const response = await book(event.body.id, customer, tickets);

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Tickets must be a whole number of at least 1");
      const storedEvent = database.prepare("SELECT seats_available FROM events WHERE id = ?")
        .get(event.body.id) as { seats_available: number };
      expect(storedEvent.seats_available).toBe(10);
    },
  );

  it("rejects overbooking without changing seats", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const customer = await customerToken("customer@example.com");

    const response = await book(event.body.id, customer, 11);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("Only 10 seats are available");
    const storedEvent = database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number };
    expect(storedEvent.seats_available).toBe(10);
  });

  it("allows only one competing booking when capacity is insufficient for both", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin, { seatsAvailable: 3 });
    const firstCustomer = await customerToken("first@example.com");
    const secondCustomer = await customerToken("second@example.com");

    const responses = await Promise.all([
      book(event.body.id, firstCustomer, 2),
      book(event.body.id, secondCustomer, 2),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const storedEvent = database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number };
    expect(storedEvent.seats_available).toBe(1);
  });

  it("does not allow a past event to be booked", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin, {
      startsAt: new Date(Date.now() - 60_000).toISOString(),
    });
    const customer = await customerToken("customer@example.com");

    const response = await book(event.body.id, customer, 1);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("Past events cannot be booked");
  });

  it("lists only the current user's bookings and preserves the booked price", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const customer = await customerToken("customer@example.com");
    const otherCustomer = await customerToken("other@example.com");
    await book(event.body.id, customer, 2);
    await book(event.body.id, otherCustomer, 1);

    database.prepare("UPDATE events SET ticket_price = ? WHERE id = ?").run(999, event.body.id);
    const response = await api
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${customer}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      eventName: "Booking Test Event",
      eventCode: "BOOK-100",
      tickets: 2,
      totalPrice: 999,
      status: "confirmed",
    });
  });
});

describe("booking cancellation", () => {
  it("lets the owner cancel once and restores the booked seats", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const owner = await customerToken("owner@example.com");
    const booking = await book(event.body.id, owner, 3);

    const cancelled = await api
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set("Authorization", `Bearer ${owner}`);

    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toMatchObject({ id: booking.body.id, status: "cancelled" });
    expect(cancelled.body.cancelledAt).toEqual(expect.any(String));
    const storedEvent = database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number };
    expect(storedEvent.seats_available).toBe(10);

    const repeated = await api
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set("Authorization", `Bearer ${owner}`);
    expect(repeated.status).toBe(409);
    expect(repeated.body.error).toBe("Booking is already cancelled");
    expect((database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number }).seats_available).toBe(10);
  });

  it("prevents another user from cancelling a booking", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const owner = await customerToken("owner@example.com");
    const otherCustomer = await customerToken("other@example.com");
    const booking = await book(event.body.id, owner, 2);

    const response = await api
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set("Authorization", `Bearer ${otherCustomer}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("You can only cancel your own booking");
    expect((database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number }).seats_available).toBe(8);
  });

  it("prevents cancellation after the event begins", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const owner = await customerToken("owner@example.com");
    const booking = await book(event.body.id, owner, 2);
    database.prepare("UPDATE events SET starts_at = ? WHERE id = ?")
      .run(new Date(Date.now() - 60_000).toISOString(), event.body.id);

    const response = await api
      .post(`/api/bookings/${booking.body.id}/cancel`)
      .set("Authorization", `Bearer ${owner}`);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("Bookings cannot be cancelled after the event starts");
    expect((database.prepare("SELECT seats_available FROM events WHERE id = ?")
      .get(event.body.id) as { seats_available: number }).seats_available).toBe(8);
  });

  it("keeps events with booking history for auditability", async () => {
    const admin = await adminToken();
    const event = await createEvent(admin);
    const customer = await customerToken("customer@example.com");
    await book(event.body.id, customer, 1);

    const response = await api
      .delete(`/api/events/${event.body.id}`)
      .set("Authorization", `Bearer ${admin}`);

    expect(response.status).toBe(409);
    expect(response.body.error).toBe("Events with booking history cannot be deleted");
  });
});

