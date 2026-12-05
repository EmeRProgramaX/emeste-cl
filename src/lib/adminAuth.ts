import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Acceso al panel /admin: una sola contraseña (variable de entorno ADMIN_PASSWORD) y una cookie firmada.
const COOKIE = "emeste_admin";
const DURACION_S = 60 * 60 * 12;

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function firmar(expira: string, clave: string): string {
  return createHmac("sha256", clave).update(expira).digest("hex");
}

export function claveConfigurada(): boolean {
  return (process.env.ADMIN_PASSWORD ?? "").length >= 10;
}

export async function iniciarSesion(intento: string): Promise<boolean> {
  const clave = process.env.ADMIN_PASSWORD ?? "";
  if (!claveConfigurada() || !iguales(firmar("login", intento), firmar("login", clave))) return false;

  const expira = String(Date.now() + DURACION_S * 1000);
  (await cookies()).set(COOKIE, `${expira}.${firmar(expira, clave)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: DURACION_S,
  });
  return true;
}

export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function haySesion(): Promise<boolean> {
  if (!claveConfigurada()) return false;
  const [expira, firma] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!expira || !firma || Number(expira) < Date.now()) return false;
  return iguales(firma, firmar(expira, process.env.ADMIN_PASSWORD as string));
}
