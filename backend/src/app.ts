import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { openDatabase } from "./database.js";
import { ApiError } from "./errors.js";
import { hashPassword, signToken, verifyPassword, verifyToken } from "./security.js";
import type { AuthUser, Role } from "./types.js";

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

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const emailPattern = /^\S+@\S+\.\S+$/;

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

