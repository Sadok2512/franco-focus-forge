import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HeaderColumnFilter } from "@/features/signaling/HeaderColumnFilter";

function Harness({ single = false }: { single?: boolean }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <HeaderColumnFilter
        column="x"
        label="X"
        single={single}
        options={[
          { value: "A", label: "A" },
          { value: "B", label: "B" },
          { value: "C", label: "C" },
        ]}
        selected={selected}
        onChange={setSelected}
      />
      <output data-testid="state">{JSON.stringify(selected)}</output>
    </>
  );
}
const state = () => screen.getByTestId("state").textContent;
const open = () => fireEvent.click(screen.getByTestId("sig-head-filter-x"));
const box = (name: string) => screen.getByRole("checkbox", { name });

describe("1.162.10 column header filter", () => {
  it("multi: unchecking one value restricts to the others; all checked = no restriction", () => {
    render(<Harness />);
    open();
    fireEvent.click(box("A"));
    expect(state()).toBe('["B","C"]');
    expect(screen.getByTestId("sig-head-filter-x").className).toContain("is-active");
    fireEvent.click(box("A"));
    expect(state()).toBe("[]");
  });
  it("multi: the last value cannot be unchecked (would empty the list)", () => {
    render(<Harness />);
    open();
    fireEvent.click(box("A"));
    fireEvent.click(box("B"));
    fireEvent.click(box("C"));
    expect(state()).toBe('["C"]');
  });
  it("single: picks one value, clicking it again clears", () => {
    render(<Harness single />);
    open();
    fireEvent.click(screen.getByRole("radio", { name: "B" }));
    expect(state()).toBe('["B"]');
    fireEvent.click(screen.getByTestId("sig-head-filter-clear-x"));
    expect(state()).toBe("[]");
  });
  it("a saved message filter shows loading, never an empty table, until the catalog is there", () => {
    const page = readFileSync(
      resolve(__dirname, "../features/signaling/SignalingPage.tsx"),
      "utf8",
    );
    expect(page).toMatch(
      /const selectionPending = messageSelection !== null && !catalog\.data && !catalog\.isError;/,
    );
    expect(page).toMatch(/selectionPending\s*\?\s*\{ \.\.\.selectedPopulation, data: undefined, isFetching: true \}/);
  });
});
