import { redirect } from "next/navigation";

export default function Home() {
  // TODO(auth): wire this back before shipping: send signed-out visitors to /sign-in.
  redirect("/overview");
}
