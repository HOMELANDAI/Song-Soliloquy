import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeProvider } from "../../theme/ThemeProvider";
import { SignOn } from "./SignOn";

afterEach(cleanup);

it("uses the editable email for recovery and waits for acknowledgement", async () => {
  const requestPasswordReset = vi.fn().mockResolvedValue(undefined);
  render(<ThemeProvider><SignOn signIn={vi.fn()} continueAsGuest={vi.fn()} requestPasswordReset={requestPasswordReset} /></ThemeProvider>);
  const email = screen.getByLabelText("Email address") as HTMLInputElement;
  expect(email.value).toBe("");
  fireEvent.change(email, { target: { value: "changed@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
  await screen.findByRole("heading", { name: "Check your email" });
  expect(requestPasswordReset).toHaveBeenCalledOnce();
  expect(requestPasswordReset).toHaveBeenCalledWith("changed@example.test");
});

it("supports password visibility and guest entry without credentials", () => {
  const guest = vi.fn().mockResolvedValue(undefined);
  render(<ThemeProvider><SignOn signIn={vi.fn()} continueAsGuest={guest} requestPasswordReset={vi.fn()} /></ThemeProvider>);
  const password = screen.getByLabelText("Password");
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(password.getAttribute("type")).toBe("text");
  fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password.getAttribute("type")).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Continue as Guest" }));
  expect(guest).toHaveBeenCalledOnce();
});
