import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { verifyToken } from "./security.js";

const jwtSecret = "integration-test-secret";
let testDirectory: string;
let database: DatabaseSync;
let api: ReturnType<typeof request>;

beforeEach(() => {
  testDirectory = mkdtempSync(join(tmpdir(), "evently-auth-test-"));
  const created = createApp({
    databaseFile: join(testDirectory, "test.sqlite"),
    jwtSecret,
  });
  database = created.database;
  api = request(created.app);
});

afterEach(() => {
  database.close();
  rmSync(testDirectory, { recursive: true, force: true });
});

const validRegistration = {
  name: "Asha Rao",
  email: "asha@example.com",
  password: "Password1!",
};

describe("authentication", () => {
  it("registers a customer and returns a signed token", async () => {
    const response = await api.post("/api/auth/register").send({
      ...validRegistration,
      email: "ASHA@example.com",
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: "Asha Rao",
      email: "asha@example.com",
      role: "customer",
    });
    expect(verifyToken(response.body.token, jwtSecret)).toMatchObject({
      email: "asha@example.com",
      role: "customer",
    });
  });

  it.each([
    [{ ...validRegistration, name: "" }, "Name is required"],
    [{ ...validRegistration, email: "not-an-email" }, "A valid email is required"],
    [{ ...validRegistration, password: "short" }, "Password must contain at least 8 characters"],
  ])("rejects invalid registration input", async (body, message) => {
    const response = await api.post("/api/auth/register").send(body);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(message);
  });

  it("rejects duplicate email addresses case-insensitively", async () => {
    await api.post("/api/auth/register").send(validRegistration);
    const response = await api.post("/api/auth/register").send({
      ...validRegistration,
      email: "ASHA@EXAMPLE.COM",
    });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/already exists/i);
  });

  it("logs in with valid credentials", async () => {
    await api.post("/api/auth/register").send(validRegistration);
    const response = await api.post("/api/auth/login").send({
      email: validRegistration.email,
      password: validRegistration.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user.email).toBe(validRegistration.email);
  });

  it("does not reveal whether the email or password was wrong", async () => {
    await api.post("/api/auth/register").send(validRegistration);
    const response = await api.post("/api/auth/login").send({
      email: validRegistration.email,
      password: "WrongPassword1!",
    });

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Email or password is incorrect");
  });

  it("protects authenticated endpoints", async () => {
    const missingToken = await api.get("/api/auth/me");
    expect(missingToken.status).toBe(401);

    const registration = await api.post("/api/auth/register").send(validRegistration);
    const profile = await api
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${registration.body.token}`);

    expect(profile.status).toBe(200);
    expect(profile.body).toMatchObject({
      name: validRegistration.name,
      email: validRegistration.email,
      role: "customer",
    });
  });
});

