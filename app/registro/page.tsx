import { redirect } from "next/navigation";

/** El registro con correo y contraseña se cerró: las cuentas se crean al entrar con Google. */
export default function RegisterPage() {
  redirect("/login");
}
