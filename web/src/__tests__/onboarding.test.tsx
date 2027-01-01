import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { Locked, SetupBanner } from "@/components/app/locked";
import { NoPermissionModal, useCanEdit } from "@/components/staff/permission";
import { onboardingSchema, signUpSchema } from "@/lib/schemas/onboarding";
import { useAuth } from "@/stores/auth";

const answer = (status: number, body: unknown) => {
  global.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }) as unknown as typeof fetch;
};
const as = (role: string) => useAuth.setState({ session: { token: "t", orgId: "o", userId: "u", role, mustChangePassword: false } });
const show = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

function Probe() {
  return <p>{useCanEdit() ? "can edit" : "cannot edit"}</p>;
}
const page = (
  <>
    <SetupBanner />
    <Probe />
    <Locked title="Early pay" points={["For ₦0"]}>secret figures</Locked>
    <NoPermissionModal open onClose={() => {}} action="run payroll" />
  </>
);

test("an unverified business sees the lock and the way out, not the feature", async () => {
  as("admin");
  answer(200, { status: "unverified", business_name: "Mama Put" });
  show(page);
  expect(await screen.findByRole("heading", { name: "Early pay" })).toBeInTheDocument();
  expect(screen.queryByText("secret figures")).not.toBeInTheDocument();
  expect(screen.getByText("cannot edit")).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Finish set-up" })[0]).toHaveAttribute("href", "/onboarding");
  expect(screen.queryByText(/do not have permission/)).not.toBeInTheDocument();
});

test("a viewer is sent to their admin, not to a form they cannot send", async () => {
  as("viewer");
  answer(200, { status: "unverified", business_name: "Mama Put" });
  show(page);
  expect((await screen.findAllByText(/An admin on your team needs to finish it/)).length).toBeGreaterThan(0);
  expect(screen.queryByRole("link", { name: "Finish set-up" })).not.toBeInTheDocument();
});

test.each([
  ["verified", 200, { status: "verified", business_name: "Old" }],
  ["status cannot be loaded (the server still decides)", 500, { error: "internal error" }],
])("nothing is hidden when %s", async (_name, code, body) => {
  as("admin");
  answer(code, body);
  show(page);
  expect(await screen.findByText("secret figures")).toBeInTheDocument();
  expect(screen.getByText("can edit")).toBeInTheDocument();
  expect(screen.queryByLabelText("Business set-up")).not.toBeInTheDocument();
});

test("a failing status check is asked once, not for ever", async () => {
  as("admin");
  answer(500, { error: "internal error" });
  show(<Locked title="Early pay" points={[]}><Probe /></Locked>);
  await screen.findByText("can edit");
  await new Promise((r) => setTimeout(r, 300));
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("set-up rules match the server", () => {
  const ok = { legalName: "Mama Put", registrationType: "company", registrationNumber: "rc 123-4567", address: "12 Allen Avenue", ownerName: "Ada Bello", ownerPhone: "08012345678" };
  expect(onboardingSchema.safeParse(ok).success).toBe(true);
  expect(onboardingSchema.safeParse({ ...ok, registrationNumber: "" }).success).toBe(false);
  expect(onboardingSchema.safeParse({ ...ok, registrationType: "not_registered", registrationNumber: "" }).success).toBe(true);
  expect(onboardingSchema.safeParse({ ...ok, registrationType: "verified" }).success).toBe(false);
  expect(signUpSchema.safeParse({ businessName: "Shop", email: "a@b.ng", password: "short" }).success).toBe(false);
});

test("a business being checked is told if its email still needs confirming", async () => {
  as("admin");
  answer(200, { status: "pending", business_name: "Mama Put", email: "a@b.ng", email_confirmed: false });
  show(<SetupBanner />);
  expect(await screen.findByRole("link", { name: "Confirm my email" })).toHaveAttribute("href", "/onboarding");
});
