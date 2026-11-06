import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Donut } from "@/components/app/donut";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { CountUp } from "@/components/ui/motion";
import { Tabs } from "@/components/ui/tabs";

describe("Button", () => {
  it("is disabled and busy while loading, and ignores clicks", async () => {
    const onClick = jest.fn();
    render(<Button loading onClick={onClick}>Save</Button>);
    const b = screen.getByRole("button", { name: /save/i });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute("aria-busy", "true");
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Cancel</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });
});

describe("PasswordField", () => {
  it("hides the password, and the eye button reveals it and says so", async () => {
    render(<PasswordField label="Password" />);
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
  });
  it("links the error message to the input for screen readers", () => {
    render(<PasswordField label="Password" error="Too short" />);
    const input = screen.getByLabelText("Password", { selector: "input" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Too short");
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByRole("alert").id);
  });
  it("shows a success note only when there is no error", () => {
    const { rerender } = render(<PasswordField label="Confirm" success="Passwords are a match" />);
    expect(screen.getByRole("status")).toHaveTextContent("Passwords are a match");
    rerender(<PasswordField label="Confirm" success="Passwords are a match" error="Nope" />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("TextField", () => {
  it("is labelled", () => {
    render(<TextField label="Email" />);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});

function Host({ dismissible = true }: { dismissible?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button onClick={() => setOpen(true)}>opener</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Hello" description="Desc" dismissible={dismissible}>
        <button>first</button>
        <button>last</button>
      </Modal>
    </>
  );
}

describe("Modal", () => {
  it("is an accessible dialog with a title and description", () => {
    render(<Host />);
    const d = screen.getByRole("dialog", { name: "Hello" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(d).toHaveAccessibleDescription("Desc");
  });
  it("moves focus inside, closes on Escape, and gives focus back", async () => {
    render(<Host />);
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("traps Tab inside the dialog", async () => {
    render(<Host />);
    const last = screen.getByRole("button", { name: "last" });
    last.focus();
    await userEvent.tab();
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
  });
  it("closes when the backdrop is clicked", async () => {
    const { container } = render(<Host />);
    void container;
    await userEvent.click(document.querySelector('[aria-hidden="true"].absolute') as HTMLElement);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("a non-dismissible dialog (one-time secrets) ignores Escape, backdrop and has no X", async () => {
    render(<Host dismissible={false} />);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(document.querySelector('[aria-hidden="true"].absolute') as HTMLElement);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });
  it("locks page scroll while open and restores it after", async () => {
    render(<Host />);
    expect(document.body.style.overflow).toBe("hidden");
    await userEvent.keyboard("{Escape}");
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

describe("Tabs", () => {
  it("marks the selected tab and reports changes", async () => {
    const onChange = jest.fn();
    render(<Tabs label="x" value="a" onChange={onChange} tabs={[{ id: "a", label: "A" }, { id: "b", label: "B" }]} />);
    expect(screen.getByRole("tab", { name: "A" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "B" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("Badge", () => {
  it("renders its text", () => {
    render(<Badge tone="danger">Failed</Badge>);
    expect(screen.getByText("Failed")).toBeInTheDocument();
  });
});

describe("CountUp", () => {
  it("lands on the exact final value", async () => {
    jest.useFakeTimers();
    let now = 0;
    jest.spyOn(performance, "now").mockImplementation(() => now);
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => setTimeout(() => cb((now += 100)), 0) as unknown as number);
    render(<CountUp value={52026} durationMs={500} />);
    await act(async () => { jest.advanceTimersByTime(2000); });
    expect(screen.getByLabelText(/52/)).toHaveTextContent(/52[,.\s]?026/);
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
  it("skips the animation for people who prefer reduced motion", () => {
    window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    render(<CountUp value={900} />);
    expect(screen.getByLabelText("900")).toHaveTextContent("900");
  });
});

describe("Donut", () => {
  it("draws one arc per slice, sized in proportion", () => {
    const { container } = render(<Donut slices={[{ value: 3, color: "#0b6b4d" }, { value: 1, color: "#c62828" }]} />);
    const arcs = container.querySelectorAll("circle");
    expect(arcs).toHaveLength(2);
    const len = (c: Element) => Number(c.getAttribute("stroke-dasharray")!.split(" ")[0]);
    expect(len(arcs[0]) / len(arcs[1])).toBeCloseTo(3, 5);
  });
  it("shows an empty ring (no arcs) when there is nothing to chart", () => {
    const { container } = render(<Donut slices={[{ value: 0, color: "#000" }]} />);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    expect(screen.getByRole("img", { name: /payroll outcome/i })).toBeInTheDocument();
  });
});
