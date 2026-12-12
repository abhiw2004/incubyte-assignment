import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClient } from "./api";

afterEach(() => vi.restoreAllMocks());

describe("ApiClient", () => {
  it("adds the bearer token and returns JSON", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({ status: "ok" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));

    const result = await new ApiClient("token-123").request<{ status: string }>("/health");

    expect(result).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/health",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-123" }),
      }),
    );
  });

  it("surfaces API error messages", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(
      JSON.stringify({ error: "Email or password is incorrect" }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    ));

    await expect(new ApiClient(null).request("/auth/login")).rejects.toThrow(
      "Email or password is incorrect",
    );
  });
});
