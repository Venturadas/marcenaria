/* ==========================================================================
   ENQUADRAMENTO — onde fica a câmera em cada momento.

   Em p=0 ela é a câmera que tirou a foto. Depois gira em volta do móvel e se
   afasta o bastante para tudo caber na tela, qualquer que seja o formato dela.
   ========================================================================== */
import * as THREE from "/vendor/three/three.module.js";
import { suave } from "./separacao.js";

const GRAUS = Math.PI / 180;
const LENTE = Math.tan(15 * GRAUS); // lente do protótipo, mais fechada: menos distorção

export class Enquadramento {
  /** calibrada: resultado de calcularCamera. foto: {largura, altura}. */
  constructor(calibrada, foto, pecas, medidas) {
    this.foto = foto;
    this.focal = calibrada.focal;
    this.olho = new THREE.Vector3(...paraCena(calibrada.posicao));
    const eixo = (v, s = 1) => new THREE.Vector3(v[0], v[1], -v[2]).multiplyScalar(s);
    const matriz = new THREE.Matrix4().makeBasis(eixo(calibrada.direita), eixo(calibrada.cima), eixo(calibrada.frente, -1));
    // Giro separado em três números: em volta (y), altura do olhar (x), inclinação (z).
    this.giroFoto = new THREE.Euler().setFromRotationMatrix(matriz, "YXZ");
    this.centroMontado = new THREE.Vector3(...paraCena([medidas.largura / 2, medidas.altura / 2, medidas.profundidade / 2]));
    this.poses = escolherPoses(this.giroFoto.y, pecas, medidas);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
    this.escalaFoto = new THREE.Vector2(1, 1);
  }

  redimensionar(largura, altura) {
    this.largura = largura; this.altura = altura;
    this.camera.aspect = largura / altura;
    // A foto cobre a tela se perder pouco (até 22%); senão aparece inteira.
    const cobre = Math.max(largura / this.foto.largura, altura / this.foto.altura);
    const cabe = Math.min(largura / this.foto.largura, altura / this.foto.altura);
    const zoom = cabe / cobre > 0.78 ? cobre : cabe;
    this.escalaFoto.set(this.foto.largura * zoom / largura, this.foto.altura * zoom / altura);
    this.tangenteFoto = altura / 2 / (this.focal * zoom);
  }

  /** Posiciona a câmera. cantos: pontos (Vector3) que precisam caber na tela.
      arrasto: giro extra pedido pelo dedo, em radianos. */
  posicionar(p, cantos, arrasto) {
    const cam = this.camera, [a, b] = this.poses;
    const giro = suave(0.14, 0.6, p), abre = suave(0.58, 0.98, p), solta = suave(0.12, 0.44, p);
    const mistura = (foto, meio, fim) => foto + (meio - foto) * giro + (fim - meio) * abre;
    const limite = (v, max) => Math.min(Math.max(v, -max), max);
    const emVolta = limite(mistura(this.giroFoto.y, a.y, b.y) + arrasto.x * solta, Math.max(75 * GRAUS, Math.abs(this.giroFoto.y)));
    const altura = mistura(this.giroFoto.x, a.x, b.x) + arrasto.y * solta;
    cam.rotation.set(solta ? limite(altura, 60 * GRAUS) : altura, emVolta, this.giroFoto.z * (1 - giro), "YXZ");

    // Lente: em telas em pé, a abertura escolhida vale para a altura.
    const lenteFinal = LENTE * Math.max(1, Math.min(1.5, 1 / cam.aspect));
    const tangente = Math.exp(THREE.MathUtils.lerp(Math.log(this.tangenteFoto), Math.log(lenteFinal), solta));
    cam.fov = 2 * Math.atan(tangente) / GRAUS;

    // O centro do móvel, visto da câmera, vai em linha reta do lugar onde estava
    // na foto até o lugar em que tudo cabe. A câmera se deduz disso.
    const girar = cam.quaternion, inverso = girar.clone().invert();
    const naFoto = this.centroMontado.clone().sub(this.olho)
      .applyQuaternion(new THREE.Quaternion().setFromEuler(this.giroFoto).invert());
    const caber = this.#ondeCabe(cantos, inverso, tangente);
    const noFim = this.centroMontado.clone().applyQuaternion(inverso).sub(caber);
    const visto = naFoto.lerp(noFim, solta);
    cam.position.copy(this.centroMontado).sub(visto.applyQuaternion(girar));
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /* Câmera mais próxima que enxerga todos os pontos, para um giro e lente dados.
     Conta direta: cada ponto impõe um limite a cada lado do quadro. */
  #ondeCabe(cantos, inverso, tangente) {
    // Folga para as cotas, que ficam por fora do móvel.
    const folgaX = Math.min(74, this.largura * 0.11), folgaY = Math.min(74, this.altura * 0.1);
    const tx = tangente * this.camera.aspect * (1 - 2 * folgaX / this.largura);
    const ty = tangente * (1 - 2 * folgaY / this.altura);
    let dir = -Infinity, esq = -Infinity, cima = -Infinity, baixo = -Infinity;
    const v = new THREE.Vector3();
    for (const c of cantos) {
      v.copy(c).applyQuaternion(inverso);
      dir = Math.max(dir, v.x + tx * v.z); esq = Math.max(esq, -v.x + tx * v.z);
      cima = Math.max(cima, v.y + ty * v.z); baixo = Math.max(baixo, -v.y + ty * v.z);
    }
    const z = Math.max((dir + esq) / (2 * tx), (cima + baixo) / (2 * ty));
    return v.set((dir - esq) / 2, (cima - baixo) / 2, z);
  }
}

/* Dois ângulos de vista: o do protótipo inteiro e o das peças separadas.
   Se houver perna lateral, olhamos sempre do lado oposto, para ela não tapar o resto. */
function escolherPoses(giroFoto, pecas, medidas) {
  const pernas = pecas.filter((p) => p.z + p.profundidade / 2 < -100);
  const naDireita = pernas.some((p) => p.x + p.largura / 2 > medidas.largura / 2);
  const naEsquerda = pernas.some((p) => p.x + p.largura / 2 <= medidas.largura / 2);
  const pose = (emVolta, deCima) => ({ y: emVolta * GRAUS, x: -deCima * GRAUS });
  if (naDireita && naEsquerda) return [pose(0, 24), pose(-12, 30)];
  if (naDireita) return [pose(-14, 17), pose(-27, 23)];
  if (naEsquerda) return [pose(14, 17), pose(27, 23)];
  // Sem perna: atravessa para o lado contrário ao da foto, que mostra mais volume.
  const lado = giroFoto > 0 ? -1 : 1;
  return [pose(30 * lado, 15), pose(36 * lado, 21)];
}

/** Milímetros do contrato (z para o fundo) → metros do three.js (z para quem olha). */
export const paraCena = ([x, y, z]) => [x / 1000, y / 1000, -z / 1000];
