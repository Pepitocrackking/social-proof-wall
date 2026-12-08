// embed.js — Fase 0: esqueleto. El widget Masonry llega en la Fase 6.
// Uso previsto: <script src=".../embed.js" data-space="mi-espacio"></script>
(function () {
  const script = document.currentScript as HTMLScriptElement | null;
  const space = script?.dataset.space;
  if (!space) {
    console.warn("[social-proof-wall] falta data-space");
    return;
  }
  console.info("[social-proof-wall] space:", space);
})();
