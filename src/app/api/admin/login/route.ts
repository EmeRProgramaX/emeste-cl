import { cerrarSesion, claveConfigurada, iniciarSesion } from "@/lib/adminAuth";

export async function POST(request: Request) {
  if (!claveConfigurada()) {
    return Response.json({ error: "Falta configurar ADMIN_PASSWORD (mínimo 10 caracteres)." }, { status: 503 });
  }
  const { clave } = (await request.json().catch(() => ({}))) as { clave?: unknown };
  if (typeof clave !== "string" || !(await iniciarSesion(clave))) {
    await new Promise((ok) => setTimeout(ok, 1500)); // frena los intentos repetidos
    return Response.json({ error: "Contraseña incorrecta." }, { status: 401 });
  }
  return Response.json({ ok: true });
}

export async function DELETE() {
  await cerrarSesion();
  return Response.json({ ok: true });
}
