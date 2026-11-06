import { useEffect } from "react";
import { act, render } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { Providers } from "@/components/providers";
import { useAuth } from "@/stores/auth";

const session = (userId: string) => ({ token: "t", orgId: "o", userId, role: "admin", mustChangePassword: false });

const grabbed: { client?: QueryClient } = {};
function Grab() {
  const qc = useQueryClient();
  useEffect(() => {
    grabbed.client = qc;
  }, [qc]);
  return null;
}

beforeEach(() => {
  useAuth.setState({ session: null });
  sessionStorage.clear();
});

test("signing out wipes cached data so the next person never sees it", () => {
  render(<Providers><Grab /></Providers>);
  act(() => useAuth.getState().signIn(session("u1")));
  grabbed.client!.setQueryData(["employees"], [{ id: 1 }]);
  act(() => useAuth.getState().signOut());
  expect(grabbed.client!.getQueryData(["employees"])).toBeUndefined();
});

test("a different person signing in does not inherit the previous add-staff draft", () => {
  render(<Providers><Grab /></Providers>);
  act(() => useAuth.getState().signIn(session("u1")));
  sessionStorage.setItem("draft:add-staff", "{}");
  act(() => useAuth.getState().signOut());
  expect(sessionStorage.getItem("draft:add-staff")).toBe("{}"); // same person may come back
  act(() => useAuth.getState().signIn(session("u2")));
  expect(sessionStorage.getItem("draft:add-staff")).toBeNull();
});
