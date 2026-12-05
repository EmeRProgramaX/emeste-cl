import type { Testimonio } from "./testimonios";

// Sección de testimonios de la portada. Se arma en el servidor para que el motor 3D la vea
// como una sección más. Sin testimonios no aparece nada.
function esc(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function seccionTestimonios(lista: Testimonio[]): string {
  if (!lista.length) return "";

  const tarjetas = lista
    .map(
      (t) => `<figure class="testimonio m3d-reveal">
          <video controls playsinline preload="metadata" src="${esc(t.video)}#t=0.1" aria-label="Testimonio de ${esc(t.nombre)}"></video>
          <figcaption>
            ${t.frase ? `<blockquote>“${esc(t.frase)}”</blockquote>` : ""}
            <strong>${esc(t.nombre)}</strong>
            ${t.negocio ? `<span>${esc(t.negocio)}</span>` : ""}
          </figcaption>
        </figure>`,
    )
    .join("\n        ");

  // El logo 3D va por delante del contenido: en esta sección se oculta para no tapar los videos.
  // Es la primera sección de la portada: "opacidad":0 oculta el objeto de reserva del motor.
  return `<section id="testimonios" class="m3d-seccion m3d-seccion--centro seccion-testimonios"
             data-3d='{"opacidad":0,"cam":[0,0,6.6],"mira":[0,0,0],"luz":1.0,"objetos":{"logo":{"pos":[0,2.6,-1],"rot":[0,0,0],"escala":0.6,"opacidad":0},"ambiente":{"opacidad":0.25}}}'>
      <span class="m3d-etiqueta m3d-reveal">Testimonios</span>
      <h2 class="m3d-titulo m3d-reveal">Lo dicen quienes ya trabajan conmigo.</h2>
      <div class="testimonios">
        ${tarjetas}
      </div>
      <div class="testimonios-flechas" hidden>
        <button type="button" aria-label="Testimonio anterior">←</button>
        <button type="button" aria-label="Testimonio siguiente">→</button>
      </div>
    </section>

    `;
}
