import { PageHeader } from "@/components/ui/page";
import { StaffForm } from "@/components/staff/staff-form";

export const instant = false;

export default function NewStaffPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="New team member" title="Staff" subtitle="Add a staff member. They will be included in the next payroll." />
      <div className="mt-6 rounded-2xl border border-line/70 bg-white p-6 shadow-sm">
        <StaffForm />
      </div>
    </div>
  );
}
