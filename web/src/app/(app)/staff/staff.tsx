"use client";

import { Plus, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ImportCsvModal } from "@/components/staff/import-csv-modal";
import { NoPermissionModal, useIsAdmin } from "@/components/staff/permission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { SelectField } from "@/components/ui/field";
import { PageHeader, EmptyState } from "@/components/ui/page";
import { useEmployees } from "@/hooks/queries";
import { bankName } from "@/lib/banks";
import { formatNaira } from "@/lib/money";
import type { Employee } from "@/lib/types";

const PER_PAGE = [10, 25, 50];

export const payLabel = (e: Employee) =>
  e.wage_type === "hourly" ? `${formatNaira(e.hourly_rate_kobo)} / hour` : `${formatNaira(e.salary)} / month`;

export function Staff() {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  const { data, isPending, isError, refetch } = useEmployees(1, 100);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(10);
  const [denied, setDenied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const needle = q.trim().toLowerCase();
    return all.filter(
      (e) =>
        (!group || e.wage_type === group) &&
        (!needle || e.name.toLowerCase().includes(needle) || e.email.toLowerCase().includes(needle)),
    );
  }, [data, q, group]);

  const pages = Math.max(1, Math.ceil(rows.length / per));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * per, current * per);

  return (
    <div>
      <PageHeader
        eyebrow="Your team"
        title="Staff"
        subtitle="Add your workers one by one, or upload your Excel list in seconds."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" block={false} size="sm" onClick={() => (isAdmin ? setImportOpen(true) : setDenied(true))}>
              <Upload size={15} aria-hidden="true" /> Upload CSV
            </Button>
            <Button block={false} size="sm" onClick={() => (isAdmin ? router.push("/staff/new") : setDenied(true))}>
              <Plus size={16} aria-hidden="true" /> Add Staff
            </Button>
          </div>
        }
      />

      <div className="rise mt-5 grid max-w-xl gap-3 sm:grid-cols-[1fr_180px]" style={{ "--d": "60ms" } as React.CSSProperties}>
        <div>
          <label htmlFor="staff-search" className="mb-2 block text-sm font-semibold text-body">Search for staff</label>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="staff-search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Name or email"
              className="h-11 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm"
            />
          </div>
        </div>
        <SelectField
          label="Group"
          value={group}
          onChange={(e) => {
            setGroup(e.target.value);
            setPage(1);
          }}
          options={[
            { value: "salaried", label: "Monthly salary" },
            { value: "hourly", label: "Hourly" },
          ]}
          placeholder="All"
        />
      </div>

      {isError && (
        <div className="mt-5">
          <InlineError message="We couldn't load your staff." onRetry={() => void refetch()} />
        </div>
      )}

      <Card className="rise mt-5 !p-0" >
        {isPending ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            title={data?.data.length ? "No one matches that search" : "No staff yet"}
            body={data?.data.length ? "Try a different name or clear the filter." : "Add your first staff member to start running payroll."}
            action={!data?.data.length && <Button block={false} size="sm" onClick={() => (isAdmin ? router.push("/staff/new") : setDenied(true))}>Add Staff</Button>}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line/70 bg-brand-soft/50 text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Bank account</th>
                    <th className="px-4 py-3 font-semibold">Pay</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {shown.map((e) => (
                    <tr key={e.id} className="hover:bg-brand-soft/40">
                      <td className="px-6 py-4 font-semibold text-ink">
                        <Link href={`/staff/${e.id}`} className="hover:underline">{e.name}</Link>
                      </td>
                      <td className="px-4 py-4 text-body">{e.email}</td>
                      <td className="px-4 py-4 text-body">{bankName(e.bank_code)} · {e.account_number}</td>
                      <td className="px-4 py-4 text-body">{payLabel(e)}</td>
                      <td className="px-6 py-4"><Badge tone={e.is_active ? "success" : "neutral"}>{e.is_active ? "Active" : "Terminated"}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line/60 md:hidden">
              {shown.map((e) => (
                <li key={e.id}>
                  <Link href={`/staff/${e.id}`} className="block px-5 py-4 hover:bg-brand-soft/40">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{e.name}</span>
                      <Badge tone={e.is_active ? "success" : "neutral"}>{e.is_active ? "Active" : "Terminated"}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-body">{payLabel(e)} · {bankName(e.bank_code)} {e.account_number}</p>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-4 py-3 text-sm text-body">
              <Button variant="secondary" size="sm" block={false} disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</Button>
              <span>Page {current} of {pages}</span>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2">
                  <span className="sr-only">Rows per page</span>
                  <select value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }} className="h-9 cursor-pointer rounded-lg border border-line bg-white px-2">
                    {PER_PAGE.map((n) => <option key={n} value={n}>{n} per page</option>)}
                  </select>
                </label>
                <Button variant="secondary" size="sm" block={false} disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {data && data.total > data.data.length && (
        <p className="mt-3 text-sm text-muted">Showing the first {data.data.length} of {data.total} staff. Search covers these.</p>
      )}
      <ImportCsvModal open={importOpen} onClose={() => setImportOpen(false)} />
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="add staff" />
    </div>
  );
}
