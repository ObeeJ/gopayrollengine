"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldError, MoneyField, SelectField, TextField } from "@/components/ui/field";
import { Modal, ModalIcon } from "@/components/ui/modal";
import { useCreateEmployee, useUpdateEmployee } from "@/hooks/queries";
import { ApiError } from "@/lib/api";
import { BANKS } from "@/lib/banks";
import { normalizeNgPhone } from "@/lib/format";
import { koboToNairaInput, parseNairaToKobo } from "@/lib/money";
import { type StaffValues, staffSchema } from "@/lib/schemas/staff";
import { staffEditSchema } from "@/lib/schemas/staff.edit";
import type { Employee } from "@/lib/types";
import { useToasts } from "@/stores/toast";
import { NoPermissionModal, useCanEdit } from "./permission";

type Values = StaffValues & { bvn: string };

const DRAFT_KEY = "draft:add-staff";
// Never keep the BVN or full account number in the browser, even briefly.
const SENSITIVE = ["bvn", "accountNumber"] as const;

function readDraft(): Partial<Values> {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

const PAY = [
  { id: "salaried", title: "Monthly Salary", hint: "Paid the same each month" },
  { id: "hourly", title: "Hourly Rate", hint: "Paid for approved timesheet hours" },
] as const;

function apiMessage(err: unknown) {
  if (err instanceof ApiError) return err.status === 0 ? err.message : err.message;
  return "Something went wrong on our side. Please try again.";
}

export function StaffForm({ employee }: { employee?: Employee }) {
  const router = useRouter();
  const canEdit = useCanEdit();
  const toast = useToasts((s) => s.push);
  const editing = !!employee;
  const [denied, setDenied] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const clearDraft = () => {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
  };
  const create = useCreateEmployee();
  const update = useUpdateEmployee(employee?.id ?? "");

  const [first, ...rest] = (employee?.name ?? "").split(" ");
  const draft = editing ? {} : readDraft();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(editing ? (staffEditSchema as never) : staffSchema),
    mode: "onTouched",
    defaultValues: {
      firstName: first ?? "",
      lastName: rest.join(" "),
      email: "",
      phone: "",
      bankCode: "",
      accountNumber: "",
      bvn: "",
      wageType: employee?.wage_type ?? "salaried",
      amount: employee ? koboToNairaInput(employee.wage_type === "hourly" ? employee.hourly_rate_kobo : employee.salary) : "",
      ...draft,
    },
  });
  const wageType = useWatch({ control, name: "wageType" });
  const all = useWatch({ control });

  // Keep a draft of the Add form so an expired session does not lose it.
  useEffect(() => {
    if (editing) return;
    try {
      const safe = Object.fromEntries(Object.entries(all).filter(([k, v]) => !SENSITIVE.includes(k as never) && v));
      if (Object.keys(safe).length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(safe));
    } catch {
      /* private mode: no draft, no harm */
    }
  }, [all, editing]);

  const submit = handleSubmit((v) => {
    if (!canEdit) return setDenied(true);
    setServerError(null);
    const kobo = parseNairaToKobo(v.amount) ?? 0;
    const name = `${v.firstName} ${v.lastName}`.trim();
    const pay = v.wageType === "hourly" ? { hourly_rate_kobo: kobo } : { salary: kobo };
    if (editing) {
      update.mutate(
        {
          name,
          wage_type: v.wageType,
          ...pay,
          ...(v.email && { email: v.email }),
          ...(v.phone && { phone: normalizeNgPhone(v.phone) ?? v.phone }),
          ...(v.bankCode && { bank_code: v.bankCode }),
          ...(v.accountNumber && { account_number: v.accountNumber }),
        },
        { onSuccess: () => setSaved(name), onError: (e) => setServerError(apiMessage(e)) },
      );
    } else {
      create.mutate(
        {
          name,
          email: v.email,
          phone: normalizeNgPhone(v.phone) ?? v.phone,
          account_number: v.accountNumber,
          bank_code: v.bankCode,
          bvn: v.bvn,
          wage_type: v.wageType,
          ...pay,
        },
        { onSuccess: () => { clearDraft(); setSaved(name); }, onError: (e) => setServerError(apiMessage(e)) },
      );
    }
  });

  const busy = create.isPending || update.isPending;
  const ph = (masked?: string) => (editing && masked ? `${masked} (leave blank to keep)` : undefined);

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-8">
        <section aria-labelledby="personal" className="space-y-4">
          <h2 id="personal" className="font-bold text-dark">Personal info</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" autoComplete="off" error={errors.firstName?.message} {...register("firstName")} />
            <TextField label="Last name" autoComplete="off" error={errors.lastName?.message} {...register("lastName")} />
          </div>
          <TextField label="Email address" type="email" autoComplete="off" placeholder={ph(employee?.email) ?? "name@company.com"} error={errors.email?.message} {...register("email")} />
          <TextField label="Phone Number" type="tel" autoComplete="off" placeholder={ph("on file") ?? "08123678973"} error={errors.phone?.message} {...register("phone")} />
        </section>

        <section aria-labelledby="bank" className="space-y-4">
          <h2 id="bank" className="font-bold text-dark">Bank &amp; Identity</h2>
          <SelectField label="Bank" options={[...BANKS]} placeholder={editing ? "Keep current bank" : "Select"} error={errors.bankCode?.message} {...register("bankCode")} />
          <TextField label="Account Number" inputMode="numeric" maxLength={10} autoComplete="off" placeholder={ph(employee?.account_number) ?? "0123456789"} error={errors.accountNumber?.message} {...register("accountNumber")} />
          {!editing && (
            <TextField label="BVN (11 digits)" inputMode="numeric" maxLength={11} autoComplete="off" placeholder="Required for Nigerian payroll" error={errors.bvn?.message} {...register("bvn")} />
          )}
        </section>

        <section aria-labelledby="pay" className="space-y-4">
          <h2 id="pay" className="font-bold text-dark">Pay</h2>
          <div role="radiogroup" aria-label="Pay type" className="grid gap-3 sm:grid-cols-2">
            {PAY.map((p) => (
              <label
                key={p.id}
                className={`cursor-pointer rounded-xl border p-4 transition-colors ${wageType === p.id ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line bg-white hover:border-brand-line"}`}
              >
                <input type="radio" value={p.id} className="sr-only" {...register("wageType")} onChange={() => setValue("wageType", p.id)} />
                <span className="block font-bold text-ink">{p.title}</span>
                <span className="block text-sm text-body">{p.hint}</span>
              </label>
            ))}
          </div>
          <MoneyField label={wageType === "salaried" ? "Monthly salary (₦)" : "Hourly rate (₦)"} placeholder="250,000" error={errors.amount?.message} {...register("amount")} />
        </section>

        {serverError && <FieldError message={serverError} />}

        <div className="flex justify-end gap-3 border-t border-line pt-5">
          <Button variant="secondary" block={false} onClick={() => router.push("/staff")}>Cancel</Button>
          <Button type="submit" block={false} loading={busy}>{editing ? "Save changes" : "Save staff member"}</Button>
        </div>
      </form>

      <NoPermissionModal open={denied} onClose={() => setDenied(false)} action={editing ? "edit staff" : "add staff"} />
      <Modal
        open={saved !== null}
        onClose={() => router.push("/staff")}
        icon={<ModalIcon tone="success" />}
        title="Staff details saved"
        description={editing ? `${saved}'s details were updated.` : `${saved} was added and can now be included in payroll.`}
      >
        <Button
          data-autofocus
          onClick={() => {
            toast(`${saved} saved`);
            router.push("/staff");
          }}
        >
          Done
        </Button>
      </Modal>
    </>
  );
}
