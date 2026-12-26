/* Abertura: liga o móvel 3D de js/cena3d/sala.js. O título e os botões são HTML
   comum e aparecem na hora; o 3D entra suave assim que termina de baixar. */
import { porId } from "./dom.js";

export async function abrirSala() {
  const secao = porId("inicio");
  try {
    const [{ criarSala }] = await Promise.all([import("../cena3d/sala.js"), document.fonts.load('640 42px "Archivo"')]);
    criarSala(porId("sala"), porId("sala-area"));
    secao.classList.add("inicio--3d");
  } catch (motivo) {
    console.info("Sem 3D neste aparelho; mostrando a imagem do móvel.", motivo);
    secao.classList.add("inicio--imagem");
  }
}
