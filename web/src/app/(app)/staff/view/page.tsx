import { Suspense } from "react";
import { StaffDetail } from "./staff-detail";

// The id is in the query (?id=…), not the path: the site is built as plain
// files, and there cannot be one file per staff member.
export default function StaffDetailPage() {
  return (
    <Suspense>
      <StaffDetail />
    </Suspense>
  );
}
