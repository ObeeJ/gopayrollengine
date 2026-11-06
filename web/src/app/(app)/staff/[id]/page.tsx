import { StaffDetail } from "./staff-detail";

export const instant = false;

export default async function StaffDetailPage({ params }: PageProps<"/staff/[id]">) {
  const { id } = await params;
  return <StaffDetail id={id} />;
}
