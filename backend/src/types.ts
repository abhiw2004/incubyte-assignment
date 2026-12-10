export type Role = "admin" | "customer";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

