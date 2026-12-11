export type Role = "admin" | "customer";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

