"use client";

import { upload } from "@vercel/blob/client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Testimonio } from "@/lib/testimonios";
import estilos from "./admin.module.css";

const MAX_MB = 200;

async function pedir(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error ?? "Algo falló. Inténtalo de nuevo.");
  return datos;
}

export function AdminClient({ dentro }: { dentro: boolean }) {
  const [sesion, setSesion] = useState(dentro);
  const [lista, setLista] = useState<Testimonio[]>([]);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState("");

  const cargar = useCallback(async () => {
    try {
      setLista((await pedir("/api/admin/testimonios")).testimonios);
    } catch (e) {
      setAviso((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!sesion) return;
    pedir("/api/admin/testimonios")
      .then((d) => setLista(d.testimonios))
      .catch((e: Error) => setAviso(e.message));
  }, [sesion]);

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clave = new FormData(e.currentTarget).get("clave");
    setOcupado(true);
    setAviso("");
    try {
      await pedir("/api/admin/login", { method: "POST", body: JSON.stringify({ clave }) });
      setSesion(true);
    } catch (err) {
      setAviso((err as Error).message);
    }
    setOcupado(false);
  }

  async function salir() {
    await fetch("/api/admin/login", { method: "DELETE" });
    setSesion(false);
    setLista([]);
    setAviso("");
  }

  async function publicar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const archivo = datos.get("video") as File;
    if (archivo.size > MAX_MB * 1024 * 1024) {
      setAviso(`El video pesa más de ${MAX_MB} MB. Comprímelo o envíatelo por WhatsApp y sube esa copia.`);
      return;
    }
    setOcupado(true);
    setAviso("Subiendo video… no cierres esta página.");
    try {
      const extension = archivo.name.split(".").pop()?.toLowerCase() ?? "mp4";
      const subido = await upload(`testimonios/videos/testimonio.${extension}`, archivo, {
        access: "public",
        handleUploadUrl: "/api/admin/upload",
        multipart: true,
        onUploadProgress: ({ percentage }) => setAviso(`Subiendo video… ${Math.round(percentage)} %`),
      });
      await pedir("/api/admin/testimonios", {
        method: "POST",
        body: JSON.stringify({
          nombre: datos.get("nombre"),
          negocio: datos.get("negocio"),
          frase: datos.get("frase"),
          video: subido.url,
        }),
      });
      formulario.reset();
      setAviso("✅ Testimonio publicado. Ya aparece en la portada (si no lo ves, recarga la página).");
      await cargar();
    } catch (err) {
      setAviso((err as Error).message);
    }
    setOcupado(false);
  }

  async function guardarCambios(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setOcupado(true);
    setAviso("Guardando cambios…");
    try {
      const { testimonio } = await pedir("/api/admin/testimonios", {
        method: "PATCH",
        body: JSON.stringify({
          id,
          nombre: datos.get("nombre"),
          negocio: datos.get("negocio"),
          frase: datos.get("frase"),
        }),
      });
      setLista((actual) => actual.map((t) => (t.id === id ? testimonio : t)));
      setEditando("");
      setAviso("✅ Cambios guardados. Ya se ven en la portada (si no, recarga la página).");
    } catch (err) {
      setAviso((err as Error).message);
    }
    setOcupado(false);
  }

  async function mover(id: string, destino: number) {
    const ids = lista.map((t) => t.id).filter((otro) => otro !== id);
    ids.splice(destino, 0, id);
    setOcupado(true);
    setAviso("Guardando el orden…");
    try {
      setLista((await pedir("/api/admin/testimonios", { method: "PUT", body: JSON.stringify({ ids }) })).testimonios);
      setAviso("✅ Orden guardado. Así se ven en la portada (si no, recarga la página).");
    } catch (err) {
      setAviso((err as Error).message);
    }
    setOcupado(false);
  }

  async function borrar(t: Testimonio) {
    if (!window.confirm(`¿Quitar el testimonio de ${t.nombre}? El video se borra definitivamente.`)) return;
    setOcupado(true);
    try {
      await pedir(`/api/admin/testimonios?id=${t.id}`, { method: "DELETE" });
      setAviso("Testimonio eliminado.");
      await cargar();
    } catch (err) {
      setAviso((err as Error).message);
    }
    setOcupado(false);
  }

  return (
    <main className={estilos.fondo}>
      <div className={estilos.caja}>
        <div className={estilos.fila}>
          <h1>Testimonios en video</h1>
          {sesion && (
            <button type="button" className={estilos.secundario} onClick={salir} disabled={ocupado}>
              Salir
            </button>
          )}
        </div>

        {!sesion ? (
          <form className={estilos.formulario} onSubmit={entrar}>
            <label>
              Contraseña del panel
              <input type="password" name="clave" autoComplete="current-password" required />
            </label>
            <button className={estilos.boton} disabled={ocupado}>Entrar</button>
          </form>
        ) : (
          <form className={estilos.formulario} onSubmit={publicar}>
            <label>
              Video (MP4, MOV o WebM, máximo {MAX_MB} MB)
              <input type="file" name="video" accept="video/mp4,video/quicktime,video/webm" required />
              <span className={estilos.ayuda}>
                Lo ideal es MP4. Los MOV de iPhone a veces no se reproducen en todos los equipos.
              </span>
            </label>
            <label>
              Nombre del cliente
              <input name="nombre" maxLength={80} required />
            </label>
            <label>
              Negocio y comuna (opcional)
              <input name="negocio" maxLength={100} />
            </label>
            <label>
              Frase destacada, con sus palabras (opcional)
              <input name="frase" maxLength={220} />
            </label>
            <label className={estilos.permiso}>
              <input type="checkbox" required />
              <span>Tengo el permiso del cliente para publicar este video.</span>
            </label>
            <button className={estilos.boton} disabled={ocupado}>Publicar en la web</button>
          </form>
        )}

        {aviso && <p className={estilos.aviso} role="status">{aviso}</p>}

        {sesion && (
          <>
            <div className={estilos.fila}>
              <h2>Publicados ({lista.length})</h2>
              <a href="/#testimonios" target="_blank">Ver en la web</a>
            </div>
            {lista.map((t, i) => (
              <div key={t.id} className={estilos.item}>
                <label className={estilos.posicion}>
                  Posición en la portada
                  <select value={i} onChange={(e) => mover(t.id, Number(e.target.value))} disabled={ocupado || lista.length < 2}>
                    {lista.map((_, n) => (
                      <option key={n} value={n}>
                        {n + 1}º
                      </option>
                    ))}
                  </select>
                </label>
                <video src={`${t.video}#t=0.1`} controls playsInline preload="metadata" />
                <div className={estilos.fila}>
                  <span>
                    <strong>{t.nombre}</strong> {t.negocio && `· ${t.negocio}`}
                  </span>
                  <span className={estilos.acciones}>
                    <button
                      type="button"
                      className={estilos.secundario}
                      onClick={() => setEditando(editando === t.id ? "" : t.id)}
                      disabled={ocupado}
                    >
                      {editando === t.id ? "Cancelar" : "Editar"}
                    </button>
                    <button type="button" className={estilos.secundario} onClick={() => borrar(t)} disabled={ocupado}>
                      Quitar
                    </button>
                  </span>
                </div>
                {t.frase && editando !== t.id && <p className={estilos.ayuda}>“{t.frase}”</p>}
                {editando === t.id && (
                  <form className={estilos.formulario} onSubmit={(e) => guardarCambios(e, t.id)}>
                    <label>
                      Nombre del cliente
                      <input name="nombre" maxLength={80} defaultValue={t.nombre} required />
                    </label>
                    <label>
                      Negocio y comuna (opcional)
                      <input name="negocio" maxLength={100} defaultValue={t.negocio} />
                    </label>
                    <label>
                      Frase destacada, con sus palabras (opcional)
                      <input name="frase" maxLength={220} defaultValue={t.frase} />
                    </label>
                    <button className={estilos.boton} disabled={ocupado}>Guardar cambios</button>
                  </form>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
