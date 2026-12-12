export type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "customer";
};

export type Event = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
};

export type Booking = {
  id: string;
  eventId: string;
  eventName: string;
  eventCode: string;
  venue: string;
  startsAt: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: "confirmed" | "cancelled";
  cancelledAt: string | null;
};

export type Session = { token: string; user: User };
