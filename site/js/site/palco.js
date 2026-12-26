/* Palco = foto real + tela do 3D por cima, no mesmo enquadramento.
   A foto aparece primeiro; o motor 3D (pesado) só é baixado depois. Quando fica
   pronto, assume o lugar da foto sem ninguém notar a troca. Se o aparelho não tem
   WebGL, a foto simplesmente continua ali. */

function mostrarFoto(img, projeto) {
  return new Promise((pronta) => {
    img.onload = img.onerror = () => {
      img.classList.toggle("carregada", img.naturalWidth > 0);
      pronta();
    };
    img.alt = `Foto do projeto ${projeto.titulo}`;
    img.width = projeto.foto.largura;
    img.height = projeto.foto.altura;
    img.src = projeto.foto.url;
  });
}

/* Mesma regra do motor 3D (cena3d/enquadramento.js): a foto cobre o palco quando
   perde até 22%; se perderia mais, aparece inteira, com um respiro em volta. Sem isso, a troca da foto pelo
   3D daria um salto. */
function enquadrarFoto(img, moldura, { largura, altura }) {
  new ResizeObserver(() => {
    const x = moldura.clientWidth / largura;
    const y = moldura.clientHeight / altura;
    const cobre = Math.min(x, y) / Math.max(x, y) > 0.78;
    img.style.objectFit = cobre ? "cover" : "contain";
    img.style.transform = cobre ? "" : "scale(0.9)";
  }).observe(moldura);
}

/* Devolve a cena pronta ou null quando não há 3D.
   aoMostrarFoto avisa que a foto chegou; aoPerder é chamado se a placa de vídeo derrubar o 3D no meio do caminho. */
export async function montarPalco({ moldura, projeto, aoSelecionar, aoPerder, aoMostrarFoto }) {
  const img = moldura.querySelector("img");
  const tela = moldura.querySelector("canvas");
  enquadrarFoto(img, moldura, projeto.foto);
  await mostrarFoto(img, projeto);
  aoMostrarFoto?.();

  if (!projeto.pecas?.length) return null;
  let cena;
  try {
    const { criarCena } = await import("../cena3d/cena.js");
    cena = await criarCena(tela, projeto, { aoSelecionar });
  } catch (motivo) {
    console.info("Sem 3D neste aparelho; mostrando a foto.", motivo);
    return null;
  }

  moldura.classList.add("moldura--3d");
  tela.addEventListener("webglcontextlost", () => {
    moldura.classList.remove("moldura--3d");
    aoPerder?.();
  }, { once: true });
  return cena;
}
