import { revalidatePath } from "next/cache";
import { haySesion } from "@/lib/adminAuth";
import {
  borrarTestimonio,
  editarTestimonio,
  esVideoPropio,
  guardarOrden,
  guardarTestimonio,
  listarTestimonios,
} from "@/lib/testimonios";

const sinSesion = () => Response.json({ error: "Sesión vencida. Vuelve a entrar." }, { status: 401 });
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function GET() {
  if (!(await haySesion())) return sinSesion();
  return Response.json({ testimonios: await listarTestimonios() });
}

export async function POST(request: Request) {
  if (!(await haySesion())) return sinSesion();
  const datos = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const nombre = texto(datos.nombre, 80);
  const video = texto(datos.video, 500);
  if (!nombre || !esVideoPropio(video)) {
    return Response.json({ error: "Faltan el nombre o el video." }, { status: 400 });
  }
  const ficha = await guardarTestimonio({
    nombre,
    video,
    negocio: texto(datos.negocio, 100),
    frase: texto(datos.frase, 220),
  });
  revalidatePath("/");
  return Response.json({ testimonio: ficha });
}

export async function PATCH(request: Request) {
  if (!(await haySesion())) return sinSesion();
  const datos = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const nombre = texto(datos.nombre, 80);
  if (!nombre) return Response.json({ error: "Falta el nombre." }, { status: 400 });
  const ficha = await editarTestimonio(texto(datos.id, 80), {
    nombre,
    negocio: texto(datos.negocio, 100),
    frase: texto(datos.frase, 220),
  });
  if (!ficha) return Response.json({ error: "No encontrado." }, { status: 404 });
  revalidatePath("/");
  return Response.json({ testimonio: ficha });
}

export async function PUT(request: Request) {
  if (!(await haySesion())) return sinSesion();
  const datos = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!Array.isArray(datos.ids) || !datos.ids.length || datos.ids.length > 100) {
    return Response.json({ error: "Orden no válido." }, { status: 400 });
  }
  const testimonios = await guardarOrden(datos.ids.map((id) => texto(id, 80)));
  revalidatePath("/");
  return Response.json({ testimonios });
}

export async function DELETE(request: Request) {
  if (!(await haySesion())) return sinSesion();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!(await borrarTestimonio(id))) return Response.json({ error: "No encontrado." }, { status: 404 });
  revalidatePath("/");
  return Response.json({ ok: true });
}
