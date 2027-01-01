"use client";

import { SetupLink, useSetupStep } from "@/components/app/locked";
import { Button } from "@/components/ui/button";
import { Modal, ModalIcon } from "@/components/ui/modal";
import { useLocked } from "@/hooks/onboarding";
import { useSession } from "@/stores/auth";

/** True when the signed-in person is an admin (the API enforces this too). */
export function useIsAdmin() {
  const { session } = useSession();
  return session?.role === "admin";
}

/** True when the signed-in person may change things: an admin of a verified business. */
export function useCanEdit() {
  const isAdmin = useIsAdmin();
  const locked = useLocked();
  return isAdmin && !locked;
}

/** Says why an action is refused: the business is not verified yet, or the person is not an admin. */
export function NoPermissionModal({ open, onClose, action }: { open: boolean; onClose: () => void; action: string }) {
  const locked = useLocked();
  const step = useSetupStep();
  if (locked)
    return (
      <Modal open={open} onClose={onClose} icon={<ModalIcon tone="warning" />} title={step.title} description={step.body}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" onClick={onClose}>{step.cta ? "Not now" : "Done"}</Button>
          <SetupLink />
        </div>
      </Modal>
    );
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<ModalIcon tone="warning" />}
      title={`You do not have permission to ${action}`}
      description="Viewers can see staff and payroll results but cannot change anything."
    >
      <div className="rounded-lg bg-brand-soft p-3 text-sm text-ink">
        <p className="font-bold">Who can do this</p>
        <p className="mt-1 text-body">An admin can {action}. Ask an admin on your team.</p>
      </div>
      <div className="mt-5">
        <Button onClick={onClose} data-autofocus>
          Done
        </Button>
      </div>
    </Modal>
  );
}
