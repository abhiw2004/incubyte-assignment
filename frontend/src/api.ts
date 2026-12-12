const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

export class ApiClient {
  constructor(private readonly token: string | null) {}

  async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        ...options.headers,
      },
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: "Request failed" })) as {
        error?: string;
      };
      throw new Error(body.error ?? "Request failed");
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }
}
