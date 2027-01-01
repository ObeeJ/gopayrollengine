import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MainLink } from "@/components/ui/button";
import { SayIt } from "@/components/ui/say-it";
import { Switch } from "@/components/ui/field";
import { DataTable } from "@/components/ui/data-table";
import { Money } from "@/components/ui/money";
import { Meter } from "@/components/ui/stat";
import { Tabs } from "@/components/ui/tabs";

const TABS = [{ id: "a", label: "First" }, { id: "b", label: "Second" }, { id: "c", label: "Third" }];

function Demo() {
  const [tab, setTab] = useState("a");
  return <Tabs label="Demo" tabs={TABS} value={tab} onChange={setTab} />;
}

test("the tab marker moves to the tab that was pressed", () => {
  const { container } = render(<Demo />);
  const marker = container.querySelector<HTMLElement>("[data-marker]")!;
  expect(marker.style.getPropertyValue("--x")).toBe("0%");
  fireEvent.click(screen.getByRole("tab", { name: "Third" }));
  expect(screen.getByRole("tab", { name: "Third" })).toHaveAttribute("aria-selected", "true");
  expect(marker.style.getPropertyValue("--x")).toBe("200%");
});

test("the switch still reports its new state", () => {
  const onChange = jest.fn();
  render(<Switch label="Early pay" checked={false} onChange={onChange} />);
  fireEvent.click(screen.getByRole("switch", { name: "Early pay" }));
  expect(onChange).toHaveBeenCalledWith(true);
});

test("the main link keeps its name and address", () => {
  render(<MainLink href="/start">Set up my business</MainLink>);
  expect(screen.getByRole("link", { name: "Set up my business" })).toHaveAttribute("href", "/start");
});

test("the name button plays the recording, and says how to say it if sound fails", async () => {
  const play = jest.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(new Error("blocked"));
  jest.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  render(<SayIt />);
  fireEvent.click(screen.getByRole("button", { name: "Hear how to say haytcharr" }));
  expect(play).toHaveBeenCalledTimes(1);
  expect(await screen.findByText(/Say it like the letters H R/)).toBeInTheDocument();
});

test("the shared table names every value, so a phone card makes sense on its own", () => {
  const rows = [{ id: "1", name: "Ada", pay: 25_000_050, note: "" }];
  render(
    <DataTable
      label="Staff"
      rows={rows}
      keyOf={(r) => r.id}
      columns={[
        { head: "Name", phone: "title", cell: (r) => r.name },
        { head: "Pay", cell: (r) => <Money kobo={r.pay} /> },
        { head: "Note", cell: (r) => r.note },
      ]}
    />,
  );
  const cells = within(screen.getByRole("table", { name: "Staff" })).getAllByRole("cell");
  expect(cells.map((c) => c.getAttribute("data-head"))).toEqual(["Name", "Pay", "Note"]);
  expect(cells[1]).toHaveTextContent("₦250,000.50");
  expect(cells[2]).toHaveAttribute("data-empty"); // left out on phones
});

test("the progress bar tells screen readers how far along it is, and copes with an empty payroll", () => {
  const { rerender } = render(<Meter label="People paid" value={3} max={4} />);
  expect(screen.getByRole("progressbar", { name: "People paid" })).toHaveAttribute("aria-valuenow", "75");
  rerender(<Meter label="People paid" value={0} max={0} />);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
});
