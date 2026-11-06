"use client";

import { Button } from "@/components/ui/button";
import { Modal, ModalIcon } from "@/components/ui/modal";
import { useSession } from "@/stores/auth";

/** True when the signed-in person is an admin (the API enforces this too). */
export function useIsAdmin() {
  // TODO(auth): wire this back before shipping: `const { session } = useSession(); return session?.role === "admin";`
  // Everyone is treated as an admin for now so every button can be tried. The API still enforces roles.
  void useSession;
  return true;
}

export function NoPermissionModal({ open, onClose, action }: { open: boolean; onClose: () => void; action: string }) {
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
