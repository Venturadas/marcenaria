/* "Adicione o WhatsApp": aparece enquanto o número não está em conteudo/marcenaria.json.
   O número digitado vale só neste aparelho; serve para testar e mostrar o site.
   Para valer para todos os visitantes, ele precisa estar no arquivo. */
import { porId } from "./dom.js";
import { linkWhatsapp } from "./formato.js";

const CHAVE = "whatsapp-de-teste";

// Alguns navegadores bloqueiam o armazenamento em janela privada: aí vale só até fechar
const ler = () => { try { return localStorage.getItem(CHAVE) ?? ""; } catch { return ""; } };
const guardar = (numero) => { try { localStorage.setItem(CHAVE, numero); } catch { /* segue sem guardar */ } };

export function ligarNumero(marca) {
  if (marca.whatsapp) return;
  const caixa = porId("add-zap");
  const campo = porId("f-zap");
  const aviso = porId("aviso-zap");
  caixa.hidden = false;

  function usar(numero) {
    marca.whatsapp = numero;
    for (const link of document.querySelectorAll('[data-marca="whatsapp"]')) {
      link.href = linkWhatsapp(numero, "Olá! Vi o site de vocês e quero um orçamento de móvel planejado.");
      link.hidden = false;
    }
    caixa.querySelector("summary").textContent = "Trocar o WhatsApp";
    document.dispatchEvent(new Event("whatsapp-mudou"));
  }

  porId("form-zap").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const digitos = campo.value.replace(/\D/g, "");
    if (digitos.length < 10 || digitos.length > 13) {
      aviso.textContent = "Escreva o DDD e o número, como 11 90000-0000.";
      campo.focus();
      return;
    }
    guardar(digitos);
    usar(digitos);
    aviso.textContent = "Pronto. Vale neste aparelho; para todos os visitantes, coloque em conteudo/marcenaria.json.";
  });

  const guardado = ler();
  if (guardado) { campo.value = guardado; usar(guardado); }
}
