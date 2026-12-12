import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Compass,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { ApiClient } from "./api";
import type { Booking, Event as TicketEvent, Session, User } from "./types";

type Page = "discover" | "bookings" | "admin";

const money = (value: number) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(value);

const dateParts = (value: string) => ({
  date: new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value)),
  time: new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value)),
});

const categoryStyle: Record<string, string> = {
  concert: "bg-fuchsia-100 text-fuchsia-800",
  conference: "bg-sky-100 text-sky-800",
  sports: "bg-lime-100 text-lime-800",
  theatre: "bg-amber-100 text-amber-800",
};

function loadSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem("evently-session") ?? "null") as Session | null;
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [page, setPage] = useState<Page>("discover");
  const [notice, setNotice] = useState<string | null>(null);
  const api = useMemo(() => new ApiClient(session?.token ?? null), [session]);

  const authenticate = (nextSession: Session) => {
    localStorage.setItem("evently-session", JSON.stringify(nextSession));
    setSession(nextSession);
  };
  const logout = () => {
    localStorage.removeItem("evently-session");
    setSession(null);
    setPage("discover");
  };
  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  };

  if (!session) return <AuthScreen onAuthenticated={authenticate} />;

  return (
    <div className="min-h-screen bg-[#f6f1e7] paper-grid">
      <Header user={session.user} page={page} setPage={setPage} logout={logout} />
      <main>
        {page === "discover" && <Discover api={api} flash={flash} />}
        {page === "bookings" && <MyBookings api={api} flash={flash} />}
        {page === "admin" && session.user.role === "admin" && (
          <AdminPanel api={api} flash={flash} />
        )}
      </main>
      {notice && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#16352d] px-5 py-3 text-sm font-bold text-white shadow-2xl">
          <Check size={17} />
          {notice}
        </div>
      )}
    </div>
  );
}

function Header({
  user,
  page,
  setPage,
  logout,
}: {
  user: User;
  page: Page;
  setPage: (page: Page) => void;
  logout: () => void;
}) {
  const nav = (target: Page, label: string) => (
    <button
      onClick={() => setPage(target)}
      className={`rounded-full px-4 py-2 text-sm font-bold transition ${
        page === target
          ? "bg-[#16352d] text-white"
          : "text-[#4e625c] hover:bg-white/70"
      }`}
    >
      {label}
    </button>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-[#16352d]/10 bg-[#f6f1e7]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
        <button onClick={() => setPage("discover")} className="flex items-center gap-2 text-[#16352d]">
          <span className="grid h-9 w-9 rotate-3 place-items-center rounded-xl bg-orange-500 text-white">
            <Ticket size={20} />
          </span>
          <span className="font-display text-2xl">Evently</span>
        </button>
        <nav className="hidden items-center gap-1 md:flex">
          {nav("discover", "Discover")}
          {nav("bookings", "My bookings")}
          {user.role === "admin" && nav("admin", "Manage events")}
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold text-[#16352d]">{user.name}</p>
            <p className="text-xs capitalize text-[#71817c]">{user.role}</p>
          </div>
          <CircleUserRound className="text-[#16352d]" />
          <button
            aria-label="Log out"
            onClick={logout}
            className="rounded-full p-2 text-[#6a7d76] hover:bg-white hover:text-orange-600"
          >
            <LogOut size={19} />
          </button>
        </div>
      </div>
      <nav className="flex justify-center gap-1 border-t border-[#16352d]/10 px-3 py-2 md:hidden">
        {nav("discover", "Discover")}
        {nav("bookings", "Bookings")}
        {user.role === "admin" && nav("admin", "Manage")}
      </nav>
    </header>
  );
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (session: Session) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const api = useMemo(() => new ApiClient(null), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      onAuthenticated(await api.request<Session>(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(data),
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to continue");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#f6f1e7] lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#132e28] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 rotate-3 place-items-center rounded-2xl bg-orange-500">
            <Ticket />
          </span>
          <span className="font-display text-3xl">Evently</span>
        </div>
        <div className="relative max-w-xl">
          <p className="mb-5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[.2em] text-orange-300">
            <Sparkles size={16} /> Your next story starts here
          </p>
          <h1 className="font-display text-7xl leading-[.98]">Moments worth showing up for.</h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-[#bad0c9]">
            Discover intimate gatherings, roaring stadiums, bright ideas, and everything in between.
            One ticket is all it takes.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-3 text-center">
          <Stat value="50+" label="Curated events" />
          <Stat value="12k" label="Happy guests" />
          <Stat value="4.9" label="Community love" />
        </div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center gap-3 text-[#16352d] lg:hidden">
            <span className="grid h-10 w-10 rotate-3 place-items-center rounded-xl bg-orange-500 text-white">
              <Ticket />
            </span>
            <span className="font-display text-3xl">Evently</span>
          </div>
          <p className="mb-2 text-sm font-extrabold uppercase tracking-[.18em] text-orange-600">
            {mode === "login" ? "Welcome back" : "Join the crowd"}
          </p>
          <h2 className="font-display text-5xl text-[#16352d]">
            {mode === "login" ? "Let’s find your seat." : "Make some memories."}
          </h2>
          <p className="mt-3 text-[#697a75]">
            {mode === "login"
              ? "Sign in to discover and book remarkable events."
              : "Create your free account in less than a minute."}
          </p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {mode === "register" && (
              <Field label="Full name" name="name" placeholder="Asha Rao" autoComplete="name" />
            )}
            <Field
              label="Email address"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
            />
            <Field
              label="Password"
              name="password"
              type="password"
              placeholder="At least 8 characters"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </p>
            )}
            <button
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 py-4 font-extrabold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:opacity-60"
            >
              {loading ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}
              <ChevronRight size={18} />
            </button>
          </form>
          <p className="mt-7 text-center text-sm text-[#697a75]">
            {mode === "login" ? "New to Evently?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
              className="font-extrabold text-[#16352d] underline decoration-orange-400 decoration-2 underline-offset-4"
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}

const Stat = ({ value, label }: { value: string; label: string }) => (
  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
    <p className="font-display text-3xl text-orange-300">{value}</p>
    <p className="mt-1 text-xs text-[#bad0c9]">{label}</p>
  </div>
);

const Field = ({
  label,
  ...props
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}) => (
  <label className="block">
    <span className="mb-2 block text-sm font-extrabold text-[#29463e]">{label}</span>
    <input
      required
      {...props}
      className="w-full rounded-2xl border border-[#16352d]/15 bg-white/70 px-4 py-3.5 outline-none transition placeholder:text-[#9aa7a3] focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
    />
  </label>
);

function Discover({ api, flash }: { api: ApiClient; flash: (message: string) => void }) {
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<TicketEvent | null>(null);

  const load = useCallback(async (query = "") => {
    setLoading(true);
    setError("");
    try {
      setEvents(await api.request<TicketEvent[]>(query ? `/events/search?${query}` : "/events"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load events");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { void load(); }, [load]);

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const entries = [...new FormData(event.currentTarget).entries()]
      .filter(([, value]) => String(value).trim()) as [string, string][];
    void load(new URLSearchParams(entries).toString());
  };

  return (
    <>
      <section className="bg-[#16352d] px-5 py-16 text-white lg:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <p className="mb-4 text-sm font-extrabold uppercase tracking-[.2em] text-orange-300">
            Handpicked for curious people
          </p>
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <h1 className="max-w-3xl font-display text-5xl leading-none sm:text-7xl">
              Go somewhere.<br /><span className="text-orange-400">Feel everything.</span>
            </h1>
            <p className="max-w-sm leading-7 text-[#bcd0ca]">
              Find your next favourite memory among gatherings happening around you.
            </p>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
        <form onSubmit={search} className="-mt-16 grid gap-3 rounded-3xl border border-[#16352d]/10 bg-white p-4 shadow-xl shadow-[#16352d]/10 md:grid-cols-2 lg:grid-cols-4">
          <label className="relative lg:col-span-2">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#81908c]" size={19} />
            <input name="q" placeholder="Search by event name" className="w-full rounded-xl bg-[#f6f1e7] py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-orange-300" />
          </label>
          <input name="venue" placeholder="Venue" className="rounded-xl bg-[#f6f1e7] px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300" />
          <select name="category" className="rounded-xl bg-[#f6f1e7] px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300">
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <input aria-label="From date" name="dateFrom" type="date" className="rounded-xl bg-[#f6f1e7] px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300" />
          <input aria-label="To date" name="dateTo" type="date" className="rounded-xl bg-[#f6f1e7] px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300" />
          <input aria-label="Minimum price" name="minPrice" type="number" min="0" placeholder="Minimum price" className="rounded-xl bg-[#f6f1e7] px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300" />
          <div className="flex gap-3">
            <input aria-label="Maximum price" name="maxPrice" type="number" min="0" placeholder="Maximum price" className="min-w-0 flex-1 rounded-xl bg-[#f6f1e7] px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300" />
            <button className="rounded-xl bg-orange-500 px-6 py-3 font-extrabold text-white hover:bg-orange-600">Explore</button>
          </div>
        </form>
        <div className="mb-7 mt-12 flex items-end justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-600">Coming up</p>
            <h2 className="mt-1 font-display text-4xl text-[#16352d]">Events worth leaving home for</h2>
          </div>
          <span className="hidden text-sm font-bold text-[#778680] sm:block">{events.length} events</span>
        </div>
        {error && <Empty title="Something went wrong" detail={error} />}
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-96 animate-pulse rounded-3xl bg-white/70" />)}
          </div>
        ) : !events.length ? (
          <Empty title="No events found" detail="Try a broader search or check back soon." />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={() => setSelected(event)} />
            ))}
          </div>
        )}
      </section>
      {selected && (
        <BookModal
          event={selected}
          api={api}
          close={() => setSelected(null)}
          booked={() => {
            setSelected(null);
            flash("Your tickets are confirmed!");
            void load();
          }}
        />
      )}
    </>
  );
}

function EventCard({ event, onBook }: { event: TicketEvent; onBook: () => void }) {
  const when = dateParts(event.startsAt);
  const unavailable = event.seatsAvailable === 0 || Date.parse(event.startsAt) <= Date.now();

  return (
    <article className="group overflow-hidden rounded-3xl border border-[#16352d]/10 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative flex h-44 items-end overflow-hidden bg-[#d9e5df] p-6">
        <div className="absolute inset-0 opacity-40 paper-grid" />
        <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-orange-400/60 blur-xl transition group-hover:scale-125" />
        <div className="absolute bottom-0 right-16 h-28 w-20 rotate-12 rounded-t-full bg-[#16352d]/80" />
        <span className={`relative rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${categoryStyle[event.category] ?? "bg-white text-[#16352d]"}`}>
          {event.category}
        </span>
        <span className="relative ml-auto rounded-lg bg-white/90 px-2 py-1 text-xs font-bold text-[#486159]">{event.code}</span>
      </div>
      <div className="p-6">
        <div className="mb-4 flex items-center gap-3 text-sm font-bold text-orange-600">
          <CalendarDays size={17} /> {when.date}
          <span className="text-[#b8c1be]">•</span>
          <Clock3 size={16} /> {when.time}
        </div>
        <h3 className="font-display text-3xl leading-tight text-[#16352d]">{event.name}</h3>
        <p className="mt-3 flex items-center gap-2 text-sm text-[#6b7b76]"><MapPin size={16} />{event.venue}</p>
        <div className="my-5 border-t border-dashed border-[#16352d]/20" />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#7b8985]">Starting at</p>
            <p className="text-xl font-extrabold text-[#16352d]">{money(event.ticketPrice)}</p>
          </div>
          <button disabled={unavailable} onClick={onBook} className="rounded-xl bg-[#16352d] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:bg-[#bdc6c3]">
            {unavailable ? "Unavailable" : "Book now"}
          </button>
        </div>
        <p className={`mt-3 text-right text-xs font-bold ${event.seatsAvailable < 10 ? "text-orange-600" : "text-[#71817c]"}`}>
          {event.seatsAvailable} seats left
        </p>
      </div>
    </article>
  );
}

function BookModal({
  event,
  api,
  close,
  booked,
}: {
  event: TicketEvent;
  api: ApiClient;
  close: () => void;
  booked: () => void;
}) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError("");
    try {
      await api.request(`/events/${event.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets }),
      });
      booked();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Booking failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal close={close}>
      <div className="p-7 sm:p-9">
        <span className="mb-4 inline-flex rounded-full bg-orange-100 p-3 text-orange-600"><Ticket /></span>
        <p className="text-xs font-extrabold uppercase tracking-[.17em] text-orange-600">Complete your booking</p>
        <h2 className="mt-2 font-display text-4xl text-[#16352d]">{event.name}</h2>
        <p className="mt-2 flex items-center gap-2 text-sm text-[#71817c]"><MapPin size={15} />{event.venue}</p>
        <div className="my-7 flex items-center justify-between rounded-2xl bg-[#f6f1e7] p-4">
          <div>
            <p className="text-xs font-bold text-[#778680]">How many tickets?</p>
            <p className="mt-1 text-sm font-extrabold text-[#16352d]">{event.seatsAvailable} available</p>
          </div>
          <div className="flex items-center gap-4">
            <button aria-label="Remove ticket" onClick={() => setTickets(Math.max(1, tickets - 1))} className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#16352d] shadow"><Minus size={16} /></button>
            <span className="w-5 text-center text-xl font-extrabold">{tickets}</span>
            <button aria-label="Add ticket" onClick={() => setTickets(Math.min(event.seatsAvailable, tickets + 1))} className="grid h-9 w-9 place-items-center rounded-full bg-[#16352d] text-white"><Plus size={16} /></button>
          </div>
        </div>
        <div className="flex items-end justify-between">
          <p className="text-sm text-[#71817c]">Total</p>
          <p className="font-display text-4xl text-[#16352d]">{money(event.ticketPrice * tickets)}</p>
        </div>
        {error && <p className="mt-4 text-sm font-bold text-red-600">{error}</p>}
        <button onClick={submit} disabled={loading} className="mt-6 w-full rounded-2xl bg-orange-500 px-5 py-4 font-extrabold text-white hover:bg-orange-600 disabled:opacity-60">
          {loading ? "Reserving…" : "Confirm booking"}
        </button>
      </div>
    </Modal>
  );
}

function MyBookings({ api, flash }: { api: ApiClient; flash: (message: string) => void }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setBookings(await api.request<Booking[]>("/bookings/me"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load bookings");
    } finally {
      setLoading(false);
    }
  }, [api]);
  useEffect(() => { void load(); }, [load]);

  const cancel = async (id: string) => {
    try {
      await api.request(`/bookings/${id}/cancel`, { method: "POST" });
      flash("Booking cancelled and seats restored");
      void load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel booking");
    }
  };

  return (
    <section className="mx-auto max-w-5xl px-5 py-12 lg:px-8">
      <p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-600">Your plans</p>
      <h1 className="mt-2 font-display text-5xl text-[#16352d]">My bookings</h1>
      <p className="mt-3 text-[#71817c]">Every good plan deserves a place to live.</p>
      {error && <p className="mt-6 rounded-xl bg-red-50 p-4 font-bold text-red-700">{error}</p>}
      <div className="mt-10 space-y-4">
        {loading ? (
          <div className="h-40 animate-pulse rounded-3xl bg-white" />
        ) : !bookings.length ? (
          <Empty title="No tickets yet" detail="Explore upcoming events and book something unforgettable." />
        ) : bookings.map((booking) => {
          const when = dateParts(booking.startsAt);
          const canCancel = booking.status === "confirmed" && Date.parse(booking.startsAt) > Date.now();
          return (
            <article key={booking.id} className={`rounded-3xl border bg-white p-6 shadow-sm sm:flex sm:items-center sm:gap-7 ${booking.status === "cancelled" ? "border-[#16352d]/10 opacity-60" : "border-orange-200"}`}>
              <div className="mb-5 grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-[#16352d] text-center text-white sm:mb-0">
                <CalendarDays size={19} className="mb-1 text-orange-300" />
                <span className="text-xs font-bold">{when.date}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${booking.status === "confirmed" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{booking.status}</span>
                  <span className="text-xs font-bold text-[#7b8985]">{booking.eventCode}</span>
                </div>
                <h2 className="mt-2 truncate font-display text-3xl text-[#16352d]">{booking.eventName}</h2>
                <p className="mt-1 text-sm text-[#71817c]">{booking.venue} · {when.time}</p>
              </div>
              <div className="mt-5 border-t border-dashed border-[#16352d]/20 pt-5 text-left sm:mt-0 sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0 sm:text-right">
                <p className="text-sm font-bold text-[#71817c]">{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</p>
                <p className="mt-1 text-xl font-extrabold text-[#16352d]">{money(booking.totalPrice)}</p>
                {canCancel && <button onClick={() => void cancel(booking.id)} className="mt-3 text-xs font-extrabold text-red-600 underline underline-offset-4">Cancel booking</button>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function AdminPanel({ api, flash }: { api: ApiClient; flash: (message: string) => void }) {
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [editing, setEditing] = useState<TicketEvent | "new" | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setEvents(await api.request<TicketEvent[]>("/events"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load events");
    }
  }, [api]);
  useEffect(() => { void load(); }, [load]);

  const remove = async (event: TicketEvent) => {
    if (!window.confirm(`Delete ${event.name}?`)) return;
    try {
      await api.request(`/events/${event.id}`, { method: "DELETE" });
      flash("Event deleted");
      void load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete event");
    }
  };
  const addSeats = async (event: TicketEvent) => {
    const value = window.prompt("How many seats would you like to add?", "10");
    if (!value) return;
    try {
      await api.request(`/events/${event.id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats: Number(value) }),
      });
      flash("Seats added");
      void load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add seats");
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.18em] text-orange-600"><ShieldCheck size={16} />Admin workspace</p>
          <h1 className="mt-2 font-display text-5xl text-[#16352d]">Manage events</h1>
        </div>
        <button onClick={() => setEditing("new")} className="flex items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 py-3 font-extrabold text-white hover:bg-orange-600"><Plus size={18} />Add event</button>
      </div>
      {error && <p className="mt-6 rounded-xl bg-red-50 p-4 font-bold text-red-700">{error}</p>}
      <div className="mt-10 overflow-hidden rounded-3xl border border-[#16352d]/10 bg-white shadow-sm">
        <div className="hidden grid-cols-[1.5fr_1fr_.7fr_.6fr_auto] gap-4 bg-[#16352d] px-6 py-4 text-xs font-extrabold uppercase tracking-wider text-[#c4d6d0] md:grid">
          <span>Event</span><span>Date & venue</span><span>Price</span><span>Seats</span><span>Actions</span>
        </div>
        {events.map((event) => (
          <div key={event.id} className="grid gap-4 border-b border-[#16352d]/10 px-6 py-5 last:border-0 md:grid-cols-[1.5fr_1fr_.7fr_.6fr_auto] md:items-center">
            <div>
              <p className="font-extrabold text-[#16352d]">{event.name}</p>
              <p className="mt-1 text-xs font-bold uppercase text-orange-600">{event.code} · {event.category}</p>
            </div>
            <div className="text-sm text-[#657771]"><p>{dateParts(event.startsAt).date}</p><p className="truncate text-xs">{event.venue}</p></div>
            <p className="font-bold text-[#16352d]">{money(event.ticketPrice)}</p>
            <p className="font-bold text-[#16352d]">{event.seatsAvailable}</p>
            <div className="flex flex-wrap gap-2">
              <SmallButton onClick={() => setEditing(event)}>Edit</SmallButton>
              <SmallButton onClick={() => void addSeats(event)}>+ Seats</SmallButton>
              <SmallButton danger onClick={() => void remove(event)}>Delete</SmallButton>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <EventEditor
          event={editing}
          api={api}
          close={() => setEditing(null)}
          saved={() => {
            setEditing(null);
            flash("Event saved");
            void load();
          }}
        />
      )}
    </section>
  );
}

function EventEditor({
  event,
  api,
  close,
  saved,
}: {
  event: TicketEvent | "new";
  api: ApiClient;
  close: () => void;
  saved: () => void;
}) {
  const current = event === "new" ? null : event;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setLoading(true);
    setError("");
    const fields = Object.fromEntries(new FormData(formEvent.currentTarget));
    const body = {
      ...fields,
      ticketPrice: Number(fields.ticketPrice),
      seatsAvailable: Number(fields.seatsAvailable),
      startsAt: new Date(String(fields.startsAt)).toISOString(),
    };
    try {
      await api.request(current ? `/events/${current.id}` : "/events", {
        method: current ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      saved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save event");
    } finally {
      setLoading(false);
    }
  };

  const localDate = current
    ? new Date(new Date(current.startsAt).getTime() - new Date().getTimezoneOffset() * 60_000)
      .toISOString().slice(0, 16)
    : "";

  return (
    <Modal close={close}>
      <form onSubmit={submit} className="max-h-[85vh] overflow-y-auto p-7 sm:p-9">
        <p className="text-xs font-extrabold uppercase tracking-[.17em] text-orange-600">{current ? "Update listing" : "New listing"}</p>
        <h2 className="mt-2 font-display text-4xl text-[#16352d]">{current ? "Edit event" : "Create an event"}</h2>
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <EditorField name="code" label="Event code" defaultValue={current?.code} />
          <EditorField name="category" label="Category" defaultValue={current?.category} />
          <div className="sm:col-span-2"><EditorField name="name" label="Event name" defaultValue={current?.name} /></div>
          <div className="sm:col-span-2"><EditorField name="venue" label="Venue" defaultValue={current?.venue} /></div>
          <EditorField name="startsAt" label="Date and time" type="datetime-local" defaultValue={localDate} />
          <EditorField name="ticketPrice" label="Ticket price" type="number" defaultValue={current?.ticketPrice} min="0" />
          <EditorField name="seatsAvailable" label="Seats available" type="number" defaultValue={current?.seatsAvailable} min="0" />
        </div>
        {error && <p className="mt-4 text-sm font-bold text-red-600">{error}</p>}
        <button disabled={loading} className="mt-6 w-full rounded-2xl bg-orange-500 p-4 font-extrabold text-white hover:bg-orange-600 disabled:opacity-60">{loading ? "Saving…" : "Save event"}</button>
      </form>
    </Modal>
  );
}

function EditorField({
  label,
  ...props
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number;
  min?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-extrabold text-[#4e625c]">{label}</span>
      <input required {...props} className="w-full rounded-xl border border-[#16352d]/15 bg-[#f6f1e7] px-3 py-2.5 outline-none focus:border-orange-400" />
    </label>
  );
}

function SmallButton({ children, danger = false, onClick }: { children: ReactNode; danger?: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`rounded-lg px-3 py-2 text-xs font-extrabold ${danger ? "bg-red-50 text-red-700 hover:bg-red-100" : "bg-[#edf2ef] text-[#29463e] hover:bg-[#dfe9e4]"}`}>{children}</button>;
}

function Modal({ children, close }: { children: ReactNode; close: () => void }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-[#0a1d18]/65 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="relative w-full max-w-xl rounded-[2rem] bg-white shadow-2xl">
        <button aria-label="Close" onClick={close} className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-full bg-[#f6f1e7] text-[#16352d]"><X size={18} /></button>
        {children}
      </div>
    </div>
  );
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-[#16352d]/20 bg-white/50 px-6 py-16 text-center">
      <Compass className="mx-auto text-orange-500" size={36} />
      <h3 className="mt-4 font-display text-3xl text-[#16352d]">{title}</h3>
      <p className="mt-2 text-[#71817c]">{detail}</p>
    </div>
  );
}
