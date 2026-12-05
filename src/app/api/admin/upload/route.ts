import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { haySesion } from "@/lib/adminAuth";
import { VIDEOS } from "@/lib/testimonios";

// Entrega un permiso temporal para que el navegador suba el video directo a Vercel Blob
// (así no choca con el límite de 4,5 MB de las funciones de Vercel).
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const respuesta = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!(await haySesion())) throw new Error("Sesión vencida. Vuelve a entrar.");
        if (!pathname.startsWith(VIDEOS)) throw new Error("Ruta no permitida.");
        return {
          allowedContentTypes: ["video/mp4", "video/quicktime", "video/webm"],
          maximumSizeInBytes: 200 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(respuesta);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
