import { del, list, put } from "@vercel/blob";

// Cada testimonio es un video en Vercel Blob más una ficha JSON propia. Una ficha por testimonio
// evita sobrescribir una lista común (y los problemas de caché que eso trae).
const FICHAS = "testimonios/fichas/";
const ORDEN = "testimonios/orden/";
export const VIDEOS = "testimonios/videos/";

export type Testimonio = {
  id: string;
  nombre: string;
  negocio: string;
  frase: string;
  video: string;
  fecha: string;
};

export function esVideoPropio(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".public.blob.vercel-storage.com") &&
      u.pathname.startsWith(`/${VIDEOS}`)
    );
  } catch {
    return false;
  }
}

export async function listarTestimonios(): Promise<Testimonio[]> {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return [];

  const { blobs } = await list({ prefix: FICHAS, limit: 100 });
  // Primero las fichas más nuevas: si quedó una versión anterior de la misma, gana la última.
  const recientes = [...blobs].sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  const fichas = await Promise.all(
    recientes.map(async (b) => {
      const r = await fetch(b.url);
      return r.ok ? ((await r.json()) as Testimonio) : null;
    }),
  );

  const orden = await leerOrden();
  // Posición elegida en el panel; los videos nuevos (aún sin posición) van primero.
  const posicion = (t: Testimonio) => orden.indexOf(t.id);
  return fichas
    .filter((f): f is Testimonio => f !== null && esVideoPropio(f.video))
    .filter((f, i, todas) => todas.findIndex((o) => o.id === f.id) === i)
    .sort((a, b) => posicion(a) - posicion(b) || b.fecha.localeCompare(a.fecha));
}

async function leerOrden(): Promise<string[]> {
  const { blobs } = await list({ prefix: ORDEN });
  const [ultimo] = [...blobs].sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  if (!ultimo) return [];
  const r = await fetch(ultimo.url);
  const ids: unknown = r.ok ? await r.json() : [];
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
}

// Igual que las fichas: archivo nuevo en cada cambio (sin problemas de caché) y se borran los anteriores.
export async function guardarOrden(ids: string[]): Promise<Testimonio[]> {
  const { blobs: anteriores } = await list({ prefix: ORDEN });
  await put(`${ORDEN}${crypto.randomUUID()}.json`, JSON.stringify(ids), {
    access: "public",
    contentType: "application/json",
  });
  if (anteriores.length) await del(anteriores.map((b) => b.url));
  return listarTestimonios();
}

export async function guardarTestimonio(datos: Omit<Testimonio, "id" | "fecha">): Promise<Testimonio> {
  const ficha: Testimonio = { ...datos, id: crypto.randomUUID(), fecha: new Date().toISOString() };
  await put(`${FICHAS}${ficha.id}.json`, JSON.stringify(ficha), {
    access: "public",
    contentType: "application/json",
  });
  return ficha;
}

export async function borrarTestimonio(id: string): Promise<boolean> {
  const ficha = (await listarTestimonios()).find((t) => t.id === id);
  if (!ficha) return false;
  const { blobs } = await list({ prefix: `${FICHAS}${id}` });
  await del([...blobs.map((b) => b.url), ficha.video]);
  return true;
}

// Cambia los textos sin tocar el video. La ficha se guarda con un nombre nuevo (así ninguna caché
// sigue mostrando el texto anterior) y después se borra la vieja.
export async function editarTestimonio(
  id: string,
  textos: Pick<Testimonio, "nombre" | "negocio" | "frase">,
): Promise<Testimonio | null> {
  const actual = (await listarTestimonios()).find((t) => t.id === id);
  if (!actual) return null;
  const { blobs: anteriores } = await list({ prefix: `${FICHAS}${id}` });
  const ficha: Testimonio = { ...actual, ...textos };
  await put(`${FICHAS}${id}-${crypto.randomUUID()}.json`, JSON.stringify(ficha), {
    access: "public",
    contentType: "application/json",
  });
  if (anteriores.length) await del(anteriores.map((b) => b.url));
  return ficha;
}
