import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAllEmployees } from "@/hooks/queries";

jest.mock("@/lib/api", () => ({ api: jest.fn(), ApiError: class extends Error {} }));
const mockApi = api as jest.Mock;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const people = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `e${from + i}` }));

test("loads every page, so a company with 250 staff is fully counted", async () => {
  mockApi.mockImplementation((path: string) => {
    const page = Number(/page=(\d+)/.exec(path)![1]);
    return Promise.resolve({ data: people(page < 3 ? 100 : 50, (page - 1) * 100), total: 250 });
  });
  const { result } = renderHook(() => useAllEmployees(), { wrapper });
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.data!.data).toHaveLength(250);
  expect(mockApi).toHaveBeenCalledTimes(3);
});

test("stops on an empty page instead of looping forever", async () => {
  mockApi.mockReset().mockResolvedValue({ data: [], total: 999 });
  const { result } = renderHook(() => useAllEmployees(), { wrapper });
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(mockApi).toHaveBeenCalledTimes(1);
});
