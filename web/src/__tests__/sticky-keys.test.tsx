import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useRetryPayroll } from "@/hooks/queries";

jest.mock("@/lib/api", () => ({ api: jest.fn(), ApiError: class extends Error {} }));
const mockApi = api as jest.Mock;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const keyOf = (call: number) => mockApi.mock.calls[call][1].idempotent;

beforeEach(() => mockApi.mockReset());

test("a retry after a failure re-sends the SAME idempotency key; success starts a fresh one", async () => {
  const { result } = renderHook(() => useRetryPayroll(), { wrapper });
  mockApi.mockRejectedValueOnce(new Error("timeout")).mockResolvedValue({});

  await act(async () => { await result.current.mutateAsync("p1").catch(() => {}); });
  await act(async () => { await result.current.mutateAsync("p1"); });
  await waitFor(() => expect(mockApi).toHaveBeenCalledTimes(2));
  expect(keyOf(1)).toBe(keyOf(0));

  await act(async () => { await result.current.mutateAsync("p1"); });
  expect(keyOf(2)).not.toBe(keyOf(0));
});
