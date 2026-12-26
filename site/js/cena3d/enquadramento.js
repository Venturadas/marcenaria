/* ==========================================================================
   ENQUADRAMENTO — onde fica a câmera em cada momento do roteiro.

   A primeira pose é a câmera que tirou a foto. As outras são descritas por um
   ângulo e pelo que precisa caber na tela; a posição sai por conta, em qualquer
   formato de tela. Entre duas poses, a passagem é contínua.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { suave } from "./separacao.js";

const GRAUS = Math.PI / 180;
const limitar = (v, max) => Math.min(Math.max(v, -max), max);

export class Enquadramento {
  /** calibrada: resultado de calcularCamera. pivo: centro dos giros. */
  constructor(calibrada, foto, pivo) {
    this.foto = foto;
    this.pivo = pivo;
    this.focal = calibrada.focal;
    this.olho = new THREE.Vector3(...paraCena(calibrada.posicao));
    const eixo = (v, s = 1) => new THREE.Vector3(v[0], v[1], -v[2]).multiplyScalar(s);
    const matriz = new THREE.Matrix4().makeBasis(eixo(calibrada.direita), eixo(calibrada.cima), eixo(calibrada.frente, -1));
    // Giro em três números: em volta (y), altura do olhar (x), inclinação (z).
    this.giroFoto = new THREE.Euler().setFromRotationMatrix(matriz, "YXZ");
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.2, 80);
  }

  redimensionar(largura, altura) {
    this.largura = largura; this.altura = altura;
    this.camera.aspect = largura / altura;
    // A foto cobre a tela se perder pouco (até 22%); senão aparece inteira.
    const cobre = Math.max(largura / this.foto.largura, altura / this.foto.altura);
    const cabe = Math.min(largura / this.foto.largura, altura / this.foto.altura);
    // Inteira, ela ocupa 90%: sobra espaço para a borda do papel, que era cortada.
    this.tangenteFoto = altura / 2 / (this.focal * (cabe / cobre > 0.78 ? cobre : cabe * 0.9));
  }

  /** poses: [{ quando, emVolta, deCima (graus), lente (graus), cantos, folga (fração) }].
      emVolta/deCima podem ser { daFoto: 0..1 }: fração do ângulo original da foto. */
  definirPoses(poses) {
    const foto = this.giroFoto;
    const daFoto = this.#descrever(foto, this.tangenteFoto, this.olho);
    this.poses = [{ quando: 0, ...daFoto }, ...poses.map((p) => {
      const mistura = p.daFoto || 0;
      const giro = new THREE.Euler(
        THREE.MathUtils.lerp(-p.deCima * GRAUS, foto.x, mistura),
        THREE.MathUtils.lerp(p.emVolta * GRAUS, foto.y, mistura), foto.z * mistura, "YXZ");
      // A lente vale para o maior lado da tela, para o celular em pé não esticar.
      const tangente = Math.tan(p.lente / 2 * GRAUS) * Math.min(1, 1 / this.camera.aspect) * Math.max(1, 1 / this.camera.aspect);
      return { quando: p.quando, ...this.#descrever(giro, tangente, this.#ondeCabe(p.cantos, giro, tangente, p.folga)) };
    })];
  }

  /* Pose em números que podem ser misturados sem solavanco: ângulos, lente, onde o
     pivô aparece na tela e de que tamanho. */
  #descrever(giro, tangente, posicao) {
    const v = this.pivo.clone().sub(posicao).applyQuaternion(new THREE.Quaternion().setFromEuler(giro).invert());
    const meia = -v.z * tangente;
    return { giro: [giro.x, giro.y, giro.z], valores: [Math.log(tangente), Math.log(meia), v.x / meia, v.y / meia] };
  }

  /** extra: giro somado pelo dedo ou mouse, em radianos. */
  posicionar(p, extra) {
    const i = Math.max(0, this.poses.findLastIndex((k) => p >= k.quando));
    const a = this.poses[i], b = this.poses[i + 1] || a;
    const t = a === b ? 0 : suave(a.quando, b.quando, p);
    const misturar = (x, y) => x.map((v, k) => v + (y[k] - v) * t);
    const [gx, gy, gz] = misturar(a.giro, b.giro);
    const [lente, tamanho, x, y] = misturar(a.valores, b.valores);
    const tangente = Math.exp(lente), meia = Math.exp(tamanho), cam = this.camera;

    cam.rotation.set(gx + extra.y, gy + extra.x, gz, "YXZ");
    cam.fov = 2 * Math.atan(tangente) / GRAUS;
    const visto = new THREE.Vector3(x * meia, y * meia, -meia / tangente);
    cam.position.copy(this.pivo).sub(visto.applyQuaternion(cam.quaternion));
    // Em tela larga e baixa a câmera recua muito. O alcance dela vai junto: com um
    // limite fixo, o móvel ficava além do que ela enxerga e sumia.
    const recuo = meia / tangente;
    cam.near = Math.max(0.2, recuo * 0.1);
    cam.far = Math.max(80, recuo * 2);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /* Câmera mais próxima que enxerga todos os cantos, para um giro e uma lente dados.
     Conta direta: cada ponto impõe um limite a cada lado do quadro. */
  #ondeCabe(cantos, giro, tangente, folga) {
    const q = new THREE.Quaternion().setFromEuler(giro), inverso = q.clone().invert();
    const tx = tangente * this.camera.aspect * (1 - 2 * folga), ty = tangente * (1 - 2 * folga);
    let dir = -Infinity, esq = -Infinity, cima = -Infinity, baixo = -Infinity;
    for (const c of cantos) {
      const v = c.clone().applyQuaternion(inverso);
      dir = Math.max(dir, v.x + tx * v.z); esq = Math.max(esq, -v.x + tx * v.z);
      cima = Math.max(cima, v.y + ty * v.z); baixo = Math.max(baixo, -v.y + ty * v.z);
    }
    const z = Math.max((dir + esq) / (2 * tx), (cima + baixo) / (2 * ty));
    return new THREE.Vector3((dir - esq) / 2, (cima - baixo) / 2, z).applyQuaternion(q);
  }
}

export { limitar };
/** Milímetros do contrato (z para o fundo) → metros do three.js (z para quem olha). */
export const paraCena = ([x, y, z]) => [x / 1000, y / 1000, -z / 1000];
