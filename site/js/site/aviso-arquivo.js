/* Aviso para quem abre o index.html com dois cliques (endereço file://).
   Nesse caso o navegador bloqueia, por segurança, os módulos e os arquivos JSON,
   e o site ficaria "carregando" para sempre. Este arquivo é um script comum, não
   um módulo, justamente para ainda funcionar aí. */
if (location.protocol === "file:") {
  const aviso = document.createElement("section");
  aviso.className = "aviso-arquivo";
  aviso.setAttribute("role", "alert");

  const paragrafo = (texto) => {
    const p = document.createElement("p");
    p.textContent = texto;
    return p;
  };
  const titulo = document.createElement("h2");
  titulo.textContent = "Este site precisa de um servidor local para abrir";
  const comando = document.createElement("pre");
  comando.textContent = "python3 -m http.server 8000";
  const link = document.createElement("a");
  link.href = "http://localhost:8000";
  link.textContent = "http://localhost:8000";
  const fim = paragrafo("Depois visite ");
  fim.append(link, ".");

  aviso.append(
    titulo,
    paragrafo("Abra um terminal na pasta “site” e rode:"),
    comando,
    fim,
  );
  document.querySelector(".topo").after(aviso);
  for (const parte of document.querySelectorAll("main, .topo nav, .topo button, .rodape")) parte.hidden = true; // sem os dados, sobrariam seções pela metade
}
