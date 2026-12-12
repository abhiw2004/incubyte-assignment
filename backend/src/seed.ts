import { randomUUID } from "node:crypto";
import { createUser } from "./app.js";
import { openDatabase } from "./database.js";

try {
  process.loadEnvFile("../.env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const database = openDatabase(process.env.DATABASE_FILE ?? "./data/evently.sqlite");
const adminEmail = process.env.ADMIN_EMAIL ?? "admin@evently.dev";
const adminPassword = process.env.ADMIN_PASSWORD ?? "Admin123!";

const existingAdmin = database.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
if (!existingAdmin) {
  createUser(database, {
    name: "Evently Admin",
    email: adminEmail,
    password: adminPassword,
    role: "admin",
  });
}

const eventCount = (database.prepare("SELECT COUNT(*) AS count FROM events").get() as {
  count: number;
}).count;

if (eventCount === 0) {
  const now = new Date().toISOString();
  const events = [
    ["AURORA-26", "Aurora Music Festival", "Riverfront Arena", "concert", 14, 1299, 240],
    ["DEV-INDIA", "Dev India Summit", "Bangalore International Centre", "conference", 28, 2499, 120],
    ["FINALS-26", "City Football Finals", "National Stadium", "sports", 42, 899, 500],
  ] as const;
  const insert = database.prepare(`
    INSERT INTO events (
      id, code, name, venue, category, starts_at,
      ticket_price, seats_available, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [code, name, venue, category, days, price, seats] of events) {
    insert.run(
      randomUUID(),
      code,
      name,
      venue,
      category,
      new Date(Date.now() + days * 86_400_000).toISOString(),
      price,
      seats,
      now,
      now,
    );
  }
}

console.log(`Database seeded. Admin login: ${adminEmail}`);
database.close();
