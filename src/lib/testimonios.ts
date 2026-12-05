import { del, list, put } from "@vercel/blob";

// Cada testimonio es un video en Vercel Blob más una ficha JSON propia. Una ficha por testimonio
// evita sobrescribir una lista común (y los problemas de caché que eso trae).
const FICHAS = "testimonios/fichas/";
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
  const fichas = await Promise.all(
    blobs.map(async (b) => {
      const r = await fetch(b.url);
      return r.ok ? ((await r.json()) as Testimonio) : null;
    }),
  );

  return fichas
    .filter((f): f is Testimonio => f !== null && esVideoPropio(f.video))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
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
  const { blobs } = await list({ prefix: `${FICHAS}${id}.json` });
  await del([...blobs.map((b) => b.url), ficha.video]);
  return true;
}
