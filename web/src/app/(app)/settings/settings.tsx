"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { NoPermissionModal, useIsAdmin } from "@/components/staff/permission";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, InlineError, Skeleton } from "@/components/ui/card";
import { FieldError, SelectField, TextField } from "@/components/ui/field";
import { Modal, ModalIcon } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import { useLocked } from "@/hooks/onboarding";
import { useCreateUser, useResetPassword, useUpdateUser, useUsers } from "@/hooks/queries";
import { API_URL, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { type NewUserValues, newUserSchema } from "@/lib/schemas/settings";
import type { EmployerUser } from "@/lib/types";
import { useSession } from "@/stores/auth";
import { useToasts } from "@/stores/toast";

const ROLES = [
  { value: "admin", label: "Admin: can change everything" },
  { value: "viewer", label: "Viewer: can look, not change" },
  { value: "compliance", label: "Compliance: viewer plus audit reports" },
];
const roleName = (r: string) => ({ admin: "Admin", viewer: "Viewer", compliance: "Compliance" })[r] ?? r;
const msg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong on our side. Please try again.");

export function Settings() {
  const [tab, setTab] = useState<"profile" | "access">("profile");
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Your account" title="Settings" />
      <div className="rise mt-5" style={{ "--d": "60ms" } as React.CSSProperties}>
        <Tabs label="Settings sections" value={tab} onChange={setTab} tabs={[{ id: "profile", label: "Profile" }, { id: "access", label: "Manage Access" }]} />
      </div>
      <div className="mt-5">{tab === "profile" ? <Profile /> : <Access />}</div>
    </div>
  );
}

function Profile() {
  const { session } = useSession();
  const isAdmin = useIsAdmin();
  const users = useUsers(); // admin-only on the server; others simply see less
  const me = users.data?.users.find((u) => u.id === session?.userId);
  const [health, setHealth] = useState<{ live: boolean | null; ready: boolean | null }>({ live: null, ready: null });

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${API_URL}/healthz`).then((r) => r.ok).catch(() => false),
      fetch(`${API_URL}/readyz`).then((r) => r.ok).catch(() => false),
    ]).then(([live, ready]) => {
      if (active) setHealth({ live, ready });
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-4">
      <Card>
        <dl className="space-y-5 text-sm">
          <Field k="Email" v={me?.email ?? (isAdmin && users.isPending ? "…" : "Not available to your role")} />
          <Field k="Role" v={roleName(session?.role ?? "")} />
          <Field k="Last sign-in" v={me?.last_login_at ? formatDateTime(me.last_login_at) : "—"} />
        </dl>
      </Card>

      <Card title="System connection status">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-body">Server online:</span>
            <Badge tone={health.live === null ? "neutral" : health.live ? "success" : "danger"}>
              {health.live === null ? "Checking…" : health.live ? "Online" : "Unreachable"}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-body">Database &amp; queue ready:</span>
            <Badge tone={health.ready === null ? "neutral" : health.ready ? "success" : "warning"}>
              {health.ready === null ? "Checking…" : health.ready ? "Ready" : "Degraded"}
            </Badge>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="mb-1 font-semibold text-body">{k}</dt>
      <dd className="rounded-lg border border-line bg-canvas px-4 py-3 text-ink">{v}</dd>
    </div>
  );
}

function Access() {
  const isAdmin = useIsAdmin();
  const { session } = useSession();
  const { data, isPending, isError, refetch, error } = useUsers();
  const locked = useLocked();
  const update = useUpdateUser();
  const reset = useResetPassword();
  const toast = useToasts((s) => s.push);
  const [adding, setAdding] = useState(false);
  const [secret, setSecret] = useState<{ title: string; who: string; password: string } | null>(null);
  const [confirm, setConfirm] = useState<{ user: EmployerUser; kind: "reset" | "deactivate" | "promote" } | null>(null);
  const [denied, setDenied] = useState(false);

  if (!isAdmin)
    return (
      <Card>
        <p className="font-bold text-ink">Only admins can manage access</p>
        <p className="mt-1 text-sm text-body">Ask an admin on your team to add people or change roles.</p>
      </Card>
    );
  if (isPending) return <Skeleton className="h-48 w-full" />;
  if (isError) return <InlineError message={error instanceof ApiError && error.status === 403 ? "You don't have access to the team list." : "We couldn't load your team."} onRetry={() => void refetch()} />;

  return (
    <>
      <Card title="Team">
        <ul className="-mt-1 divide-y divide-line/60">
          {data.users.map((u) => {
            const self = u.id === session?.userId;
            return (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold text-ink">{u.name || u.email}{self && <span className="ml-2 text-xs text-muted">(you)</span>}</p>
                  <p className="text-sm text-body">{u.email}</p>
                  <div className="mt-1 flex gap-2">
                    <Badge tone={u.is_active ? "success" : "neutral"}>{u.is_active ? roleName(u.role) : "Deactivated"}</Badge>
                    {u.must_change_password && <Badge tone="warning">Has not signed in yet</Badge>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`role-${u.id}`}>Role for {u.email}</label>
                  <select
                    id={`role-${u.id}`}
                    value={u.role}
                    disabled={self || update.isPending}
                    onChange={(e) => e.target.value === "admin" ? setConfirm({ user: u, kind: "promote" }) : update.mutate({ id: u.id, role: e.target.value }, { onSuccess: () => toast(`${u.email} is now ${roleName(e.target.value)}`), onError: (er) => toast(msg(er), "error") })}
                    className="h-9 cursor-pointer rounded-lg border border-line bg-white px-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{roleName(r.value)}</option>)}
                  </select>
                  <Button size="sm" block={false} variant="secondary" disabled={self} onClick={() => setConfirm({ user: u, kind: "reset" })}>Reset Password</Button>
                  {u.is_active ? (
                    <Button size="sm" block={false} variant="danger-outline" disabled={self} onClick={() => setConfirm({ user: u, kind: "deactivate" })}>Deactivate</Button>
                  ) : (
                    <Button size="sm" block={false} variant="secondary" onClick={() => update.mutate({ id: u.id, is_active: true }, { onSuccess: () => toast(`${u.email} reactivated`), onError: (er) => toast(msg(er), "error") })}>Reactivate</Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs text-muted">A reset shows a new one-time password once. Deactivation takes effect immediately.</p>
        <div className="mt-4 flex justify-end border-t border-line pt-4">
          <Button block={false} size="sm" onClick={() => (locked ? setDenied(true) : setAdding(true))}>Add team member</Button>
        </div>
      </Card>

      <AddUser open={adding} onClose={() => setAdding(false)} onCreated={(u, pw) => { setAdding(false); setSecret({ title: `${u.name || u.email} can now sign in as ${/^[aeiou]/i.test(roleName(u.role)) ? "an" : "a"} ${roleName(u.role)}`, who: u.email, password: pw }); }} />

      <Modal open={confirm !== null} onClose={() => setConfirm(null)} title={confirm?.kind === "reset" ? `Reset ${confirm.user.email}'s password?` : confirm?.kind === "promote" ? `Make ${confirm.user.email} an Admin?` : `Deactivate ${confirm?.user.email}?`} description={confirm?.kind === "reset" ? "They will be signed out and must choose a new password at their next sign-in." : confirm?.kind === "promote" ? "Admins can send payroll, change policy and manage everyone's access. Only do this for people you fully trust." : "They are signed out straight away and cannot sign in until you reactivate them."}>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button
            variant={confirm?.kind === "deactivate" ? "danger" : "primary"}
            loading={reset.isPending || update.isPending}
            onClick={() => {
              if (!confirm) return;
              const u = confirm.user;
              if (confirm.kind === "reset")
                reset.mutate(u.id, { onSuccess: (r) => { setConfirm(null); setSecret({ title: `New password for ${u.email}`, who: u.email, password: r.temporary_password }); }, onError: (e) => toast(msg(e), "error") });
              else if (confirm.kind === "promote")
                update.mutate({ id: u.id, role: "admin" }, { onSuccess: () => { setConfirm(null); toast(`${u.email} is now Admin`); }, onError: (e) => toast(msg(e), "error") });
              else update.mutate({ id: u.id, is_active: false }, { onSuccess: () => { setConfirm(null); toast(`${u.email} deactivated`); }, onError: (e) => toast(msg(e), "error") });
            }}
          >
            {confirm?.kind === "reset" ? "Reset password" : confirm?.kind === "promote" ? "Make Admin" : "Deactivate"}
          </Button>
        </div>
      </Modal>

      {/* One-time password: not dismissible by Esc/backdrop, only by the explicit button. */}
      <Modal open={secret !== null} onClose={() => setSecret(null)} dismissible={false} icon={<ModalIcon tone="success" />} title={secret?.title ?? ""} description="Give them this one-time password in person or by a private message. They will choose their own when they first sign in.">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas px-4 py-3 font-mono text-base text-ink">
          <span data-testid="temp-password">{secret?.password}</span>
          <button type="button" aria-label="Copy password" className="cursor-pointer rounded p-1 text-muted hover:bg-brand-soft hover:text-ink" onClick={() => { void navigator.clipboard?.writeText(secret?.password ?? ""); toast("Copied"); }}><Copy size={16} /></button>
        </div>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber"><strong>You will not see this again.</strong> Haytcharr never emails passwords. If it is lost, reset it from this page.</p>
        <div className="mt-5"><Button data-autofocus onClick={() => setSecret(null)}>I have copied it</Button></div>
      </Modal>
      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action="manage access" />
    </>
  );
}

function AddUser({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (u: EmployerUser, pw: string) => void }) {
  const create = useCreateUser();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<NewUserValues>({ resolver: zodResolver(newUserSchema), defaultValues: { name: "", email: "", role: "viewer" } });
  return (
    <Modal open={open} onClose={onClose} title="Add a team member" description="They get a one-time password and must choose their own at first sign-in.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) => {
          setError(null);
          create.mutate(v, { onSuccess: (r) => { reset(); onCreated(r.user, r.temporary_password); }, onError: (e) => setError(msg(e)) });
        })}
      >
        <TextField label="Name (optional)" {...register("name")} />
        <TextField label="Email address" type="email" error={errors.email?.message} {...register("email")} />
        <SelectField label="Role" options={ROLES} placeholder="Choose a role" error={errors.role?.message} {...register("role")} />
        <FieldError message={error ?? undefined} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={create.isPending}>Add person</Button>
        </div>
      </form>
    </Modal>
  );
}
