import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { Library } from "./Library";

vi.mock("../../store/AnalysisStore", () => ({
  useAnalyses: () => ({
    analyses: [
      { id: "a", status: "published", metadata: { producer: "North", main_themes: ["Memory"] } },
      { id: "b", status: "published", metadata: { producer: "South", main_themes: ["Change"] } },
    ],
    loading: false,
  }),
}));
vi.mock("../library/SongCard", () => ({ SongCard: () => <div /> }));
vi.mock("../../lib/permissions/permissionsStore", () => ({ getCurrentRole: () => "guest" }));

afterEach(cleanup);

it("keeps selected filters and results when the filter panel closes", () => {
  render(<MemoryRouter><Library /></MemoryRouter>);

  const filters = screen.getByRole("button", { name: "Filters" });
  expect(filters.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: "Producer: North" })).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("2 analyses");

  fireEvent.click(filters);
  fireEvent.click(screen.getByRole("button", { name: "Producer: North" }));
  expect(screen.getByRole("status").textContent).toBe("1 analysis");
  fireEvent.click(screen.getByRole("button", { name: "Filters (1)" }));

  expect(filters.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: "Producer: North" })).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("1 analysis");
  fireEvent.click(screen.getByRole("button", { name: "Remove filter North" }));
  expect(screen.getByRole("status").textContent).toBe("2 analyses");
});
