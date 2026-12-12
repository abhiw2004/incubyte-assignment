import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => cleanup());

  it("shows the sign-in experience to signed-out visitors", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: /let’s find your seat/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^sign in$/i })).toBeTruthy();
  });

  it("switches between login and registration forms", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /create an account/i }));

    expect(screen.getByRole("heading", { name: /make some memories/i })).toBeTruthy();
    expect(screen.getByLabelText(/full name/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^create account$/i })).toBeTruthy();
  });
});
