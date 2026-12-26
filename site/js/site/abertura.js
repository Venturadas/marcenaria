/* Abertura: liga o móvel 3D de js/cena3d/sala.js.
   O título, os botões e uma imagem do móvel já vêm no HTML e aparecem na hora. O 3D
   baixa por trás e, quando está pronto, assume o lugar da imagem na mesma posição. */
import { porId } from "./dom.js";

export async function abrirSala() {
  try {
    const [{ criarSala }] = await Promise.all([import("../cena3d/sala.js"), document.fonts.load('640 42px "Archivo"')]);
    await criarSala(porId("sala"), porId("sala-area"));
    porId("inicio").classList.add("inicio--3d");
  } catch (motivo) {
    console.info("Sem 3D neste aparelho; a imagem do móvel continua.", motivo);
  }
}
