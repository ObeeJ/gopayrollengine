"use client";

import { useState } from "react";
import { NoPermissionModal, useIsAdmin } from "@/components/staff/permission";
import { Button } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { TextField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/page";
import { useEmployees, usePendingTimeEntries, useReviewTimeEntry } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { useToasts } from "@/stores/toast";

export function Timesheets() {
  const { data, isPending } = usePendingTimeEntries();
  const staff = useEmployees(1, 100);
  const review = useReviewTimeEntry();
  const isAdmin = useIsAdmin();
  const toast = useToasts((s) => s.push);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [denied, setDenied] = useState(false);
  const name = (id: string) => staff.data?.data.find((e) => e.id === id)?.name ?? "Staff member";
  const entries = data?.data ?? [];

  const act = (id: string, action: "approve" | "reject", why?: string) => {
    if (!isAdmin) return setDenied(true);
    review.mutate(
      { id, action, reason: why },
      {
        onSuccess: () => { setRejecting(null); setReason(""); toast(action === "approve" ? "Timesheet approved" : "Timesheet rejected"); },
        onError: (e) => toast(e instanceof ApiError ? e.message : "Could not save", "error"),
      },
    );
  };

  return (
    <Card title="Timesheets to review">
      {isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : entries.length === 0 ? (
        <EmptyState title="Nothing to review" body="Hourly staff submit timesheets from the worker app. Pending ones show up here." />
      ) : (
        <ul className="divide-y divide-line/60">
          {entries.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold text-ink">{name(t.employee_id)}</p>
                <p className="text-body">{new Date(t.work_date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {(t.minutes_worked / 60).toFixed(1)} h · {t.shift_type}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" block={false} variant="secondary" onClick={() => setRejecting(t.id)}>Reject</Button>
                <Button size="sm" block={false} loading={review.isPending && review.variables?.id === t.id && review.variables.action === "approve"} onClick={() => act(t.id, "approve")}>Approve</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={rejecting !== null} onClose={() => setRejecting(null)} title="Reject this timesheet?" description="The person is told why, so they can fix and resubmit.">
        <TextField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} data-autofocus />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
          <Button variant="danger" disabled={reason.trim().length < 3} onClick={() => rejecting && act(rejecting, "reject", reason.trim())}>Reject</Button>
        </div>
      </Modal>
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="review timesheets" />
    </Card>
  );
}
