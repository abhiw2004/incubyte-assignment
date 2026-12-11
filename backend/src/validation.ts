import { ApiError } from "./errors.js";
import type { EventInput } from "./types.js";

function requiredText(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `${label} is required`);
  }
  return value.trim();
}

export function validateEventInput(body: Record<string, unknown>): EventInput {
  const startsAt = requiredText(body.startsAt, "Start date and time");
  if (Number.isNaN(Date.parse(startsAt))) {
    throw new ApiError(400, "Start date and time must be valid");
  }

  const ticketPrice = Number(body.ticketPrice);
  if (!Number.isFinite(ticketPrice) || ticketPrice < 0) {
    throw new ApiError(400, "Ticket price must be zero or greater");
  }

  const seatsAvailable = Number(body.seatsAvailable);
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 0) {
    throw new ApiError(400, "Seats available must be a whole number of zero or greater");
  }

  return {
    code: requiredText(body.code, "Event code").toUpperCase(),
    name: requiredText(body.name, "Name"),
    venue: requiredText(body.venue, "Venue"),
    category: requiredText(body.category, "Category").toLowerCase(),
    startsAt: new Date(startsAt).toISOString(),
    ticketPrice,
    seatsAvailable,
  };
}

export function validatePositiveInteger(value: unknown, label: string): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new ApiError(400, `${label} must be a whole number of at least 1`);
  }
  return number;
}
