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
  testDirectory = mkdtempSync(join(tmpdir(), "evently-events-test-"));
  const created = createApp({
    databaseFile: join(testDirectory, "test.sqlite"),
    jwtSecret: "event-test-secret",
  });
  database = created.database;
  api = request(created.app);
});

afterEach(() => {
  database.close();
  rmSync(testDirectory, { recursive: true, force: true });
});

async function adminToken(): Promise<string> {
  createUser(database, {
    name: "Admin User",
    email: "admin@example.com",
    password: "Password1!",
    role: "admin",
  });
  const response = await api.post("/api/auth/login").send({
    email: "admin@example.com",
    password: "Password1!",
  });
  return response.body.token as string;
}

async function customerToken(): Promise<string> {
  const response = await api.post("/api/auth/register").send({
    name: "Customer",
    email: "customer@example.com",
    password: "Password1!",
  });
  return response.body.token as string;
}

const validEvent = (overrides: Record<string, unknown> = {}) => ({
  code: "IDEAS-100",
  name: "Night of Ideas",
  venue: "Town Hall",
  category: "conference",
  startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  ticketPrice: 499.5,
  seatsAvailable: 100,
  ...overrides,
});

async function createEvent(token: string, overrides: Record<string, unknown> = {}) {
  return api
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send(validEvent(overrides));
}

describe("event administration", () => {
  it("requires authentication and admin access to create events", async () => {
    expect((await api.post("/api/events").send(validEvent())).status).toBe(401);

    const customer = await customerToken();
    const forbidden = await createEvent(customer);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error).toBe("Admin access is required");
  });

  it("allows an admin to create an event", async () => {
    const response = await createEvent(await adminToken());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      code: "IDEAS-100",
      name: "Night of Ideas",
      category: "conference",
      ticketPrice: 499.5,
      seatsAvailable: 100,
    });
    expect(response.body.id).toEqual(expect.any(String));
  });

  it.each([
    [{ code: "" }, "Event code is required"],
    [{ startsAt: "not-a-date" }, "Start date and time must be valid"],
    [{ ticketPrice: -1 }, "Ticket price must be zero or greater"],
    [{ seatsAvailable: 1.5 }, "Seats available must be a whole number of zero or greater"],
  ])("validates event input", async (overrides, error) => {
    const response = await createEvent(await adminToken(), overrides);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(error);
  });

  it("enforces case-insensitive unique event codes on create and update", async () => {
    const token = await adminToken();
    const first = await createEvent(token);
    expect(first.status).toBe(201);

    const duplicate = await createEvent(token, { code: "ideas-100", name: "Another Event" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toBe("Event code already exists");

    const second = await createEvent(token, { code: "IDEAS-200" });
    const update = await api
      .put(`/api/events/${second.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send(validEvent({ code: "IDEAS-100" }));
    expect(update.status).toBe(409);
  });

  it("lists only upcoming events in chronological order", async () => {
    const token = await adminToken();
    await createEvent(token, {
      code: "LATER",
      name: "Later Event",
      startsAt: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    });
    await createEvent(token, {
      code: "SOONER",
      name: "Sooner Event",
      startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
    });
    await createEvent(token, {
      code: "PAST",
      name: "Past Event",
      startsAt: new Date(Date.now() - 86_400_000).toISOString(),
    });

    const response = await api
      .get("/api/events")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual(["SOONER", "LATER"]);
  });

  it("searches by name, venue, category, date range, and price range", async () => {
    const token = await adminToken();
    const targetDate = new Date(Date.now() + 10 * 86_400_000);
    await createEvent(token, {
      code: "MUSIC-1",
      name: "Open Air Sessions",
      venue: "Lalbagh Garden",
      category: "concert",
      startsAt: targetDate.toISOString(),
      ticketPrice: 1200,
    });
    await createEvent(token, { code: "OTHER-1", name: "Tech Meetup", ticketPrice: 300 });

    const dateFrom = new Date(targetDate.getTime() - 86_400_000).toISOString();
    const dateTo = new Date(targetDate.getTime() + 86_400_000).toISOString();
    const response = await api
      .get("/api/events/search")
      .query({
        name: "Air",
        venue: "Lalbagh",
        category: "concert",
        dateFrom,
        dateTo,
        minPrice: 1000,
        maxPrice: 1500,
      })
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].code).toBe("MUSIC-1");
  });

  it("updates event details and adds seats", async () => {
    const token = await adminToken();
    const created = await createEvent(token);

    const update = await api
      .put(`/api/events/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send(validEvent({ name: "Updated Ideas", seatsAvailable: 80 }));
    expect(update.status).toBe(200);
    expect(update.body).toMatchObject({ name: "Updated Ideas", seatsAvailable: 80 });

    const added = await api
      .post(`/api/events/${created.body.id}/add-seats`)
      .set("Authorization", `Bearer ${token}`)
      .send({ seats: 20 });
    expect(added.status).toBe(200);
    expect(added.body.seatsAvailable).toBe(100);

    const invalid = await api
      .post(`/api/events/${created.body.id}/add-seats`)
      .set("Authorization", `Bearer ${token}`)
      .send({ seats: 0 });
    expect(invalid.status).toBe(400);
  });

  it("deletes an event", async () => {
    const token = await adminToken();
    const created = await createEvent(token);

    const deleted = await api
      .delete(`/api/events/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(deleted.status).toBe(204);

    const missing = await api
      .delete(`/api/events/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(missing.status).toBe(404);
  });
});

