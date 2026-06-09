import { LoginForm } from "@/components/admin/LoginForm"
import { getAdminEmail } from "@/lib/admin-auth"

export default function LoginPage() {
  return <LoginForm defaultEmail={getAdminEmail()} />
}
