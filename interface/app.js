/* TriagemAju — lógica da interface */
(function () {
  "use strict";

  const DADOS = window.DADOS_MODELO;
  const clf = window.criarClassificador(DADOS);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pct = (v, casas = 0) => (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + "%";
  const num = (v, casas = 3) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

  // ---------- Metadados das secretarias ----------
  const META = {
    "Iluminação Pública":    { icone: "i-luz",        curta: "Iluminação", desc: "Postes, lâmpadas e iluminação de ruas, praças e espaços públicos." },
    "Obras e Pavimentação":  { icone: "i-obras",      curta: "Obras",      desc: "Buracos, asfalto, calçadas, pontes e estruturas públicas." },
    "Saneamento e Limpeza":  { icone: "i-saneamento", curta: "Saneamento", desc: "Lixo, esgoto, drenagem, alagamentos e abastecimento de água." },
    "Trânsito e Mobilidade": { icone: "i-transito",   curta: "Trânsito",   desc: "Semáforos, sinalização, estacionamento e transporte coletivo." },
  };
  DADOS.classes.forEach((c, i) => { META[c].indice = i; META[c].cor = `var(--cat-${i})`; });
  const icone = (c) => `<svg aria-hidden="true"><use href="#${META[c].icone}"/></svg>`;

  const BAIRROS = ["13 de Julho", "17 de Março", "Aeroporto", "América", "Atalaia", "Bugio", "Capucho", "Centro", "Cidade Nova", "Cirurgia",
    "Coroa do Meio", "Dezoito do Forte", "Farolândia", "Getúlio Vargas", "Grageru", "Inácio Barbosa", "Industrial", "Jabotiana", "Japãozinho",
    "Jardim Centenário", "Jardins", "José Conrado de Araújo", "Lamarão", "Luzia", "Mosqueiro", "Novo Paraíso", "Olaria", "Palestina",
    "Pereira Lobo", "Ponto Novo", "Porto Dantas", "Salgado Filho", "Santa Maria", "Santo Antônio", "Santos Dumont", "São Conrado",
    "São José", "Siqueira Campos", "Soledade", "Suíssa", "Zona de Expansão"];

  const EXEMPLOS = [
    { t: "A lâmpada do poste da minha rua está piscando faz três dias" },
    { t: "Tem um buraco gigante na Avenida Hermes Fontes" },
    { t: "esgoto correndo a céu aberto no bairro" },
    { t: "o ônibus da linha do bairro demora mais de uma hora" },
    { t: "o asfalto está bom, o que falta é a faixa de pedestre", alerta: "Negação: o modelo tende a errar" },
    { t: "falta água aqui em casa desde ontem", alerta: "Caso de erro documentado no artigo" },
  ];

  // ---------- Armazenamento local ----------
  const CHAVE = "triagemaju.v1";
  const estado = carregar();
  function carregar() {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE));
      if (s && Array.isArray(s.chamados)) return s;
    } catch (_) { /* ignora */ }
    return { chamados: semente(), limiar: 0.6, seq: 1, prefs: {} };
  }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (_) { /* modo privado */ } }

  function semente() {
    const base = [
      ["Caiu um poste na orla de Atalaia", "Atalaia", 2],
      ["o asfalto da minha rua afundou depois da chuva", "Jabotiana", 5],
      ["Tem lixo jogado na porta da minha casa", "Santa Maria", 8],
      ["O semáforo do cruzamento está desligado", "Centro", 12],
      ["a rua ta um breu a noite, perigoso demais", "Bugio", 20],
      ["falta água aqui em casa desde ontem", "Farolândia", 26],
      ["o asfalto está bom, o que falta é a faixa de pedestre", "Grageru", 33],
      ["carro estacionado em cima da calçada", "Jardins", 41],
      ["a ponte de madeira do canal está podre", "Porto Dantas", 55],
      ["a sinalização ta tampada pelas árvores, o motorista só vê a placa depois que passa", "Luzia", 70],
    ];
    const agora = Date.now();
    return base.map(([texto, bairro, minAtras], i) => novoChamado(texto, bairro, "", agora - minAtras * 60000, `EX-${String(i + 1).padStart(3, "0")}`, true));
  }

  function novoChamado(texto, bairro, referencia, data, protocolo, exemplo = false) {
    const r = clf.classificar(texto);
    return {
      protocolo, texto, bairro, referencia, data, exemplo,
      previsto: r.previsto, confianca: r.confianca, segunda: r.ranking[1].classe,
      destino: r.previsto, revisado: false,
    };
  }
  const situacao = (c) => (c.revisado ? "humano" : c.confianca < estado.limiar ? "revisao" : "auto");

  // ---------- Acessibilidade e tema ----------
  const raiz = document.documentElement;
  function aplicarPrefs() {
    const p = estado.prefs;
    raiz.dataset.tema = p.tema || "claro";
    if (p.contraste) raiz.dataset.contraste = "alto"; else delete raiz.dataset.contraste;
    raiz.style.setProperty("--escala", p.escala || 1);
    $("#btn-tema").setAttribute("aria-pressed", String(p.tema === "escuro"));
    $("#rotulo-tema").textContent = p.tema === "escuro" ? "Escuro" : "Claro";
    $("#btn-contraste").setAttribute("aria-pressed", String(!!p.contraste));
  }
  $("#btn-tema").addEventListener("click", () => { estado.prefs.tema = estado.prefs.tema === "escuro" ? "claro" : "escuro"; aplicarPrefs(); salvar(); });
  $("#btn-contraste").addEventListener("click", () => { estado.prefs.contraste = !estado.prefs.contraste; aplicarPrefs(); salvar(); });
  $("#btn-fonte-mais").addEventListener("click", () => { estado.prefs.escala = Math.min(1.4, (estado.prefs.escala || 1) + 0.1); aplicarPrefs(); salvar(); });
  $("#btn-fonte-menos").addEventListener("click", () => { estado.prefs.escala = Math.max(0.8, (estado.prefs.escala || 1) - 0.1); aplicarPrefs(); salvar(); });
  if (!estado.prefs.tema && window.matchMedia("(prefers-color-scheme: dark)").matches) estado.prefs.tema = "escuro";
  aplicarPrefs();

  // ---------- Navegação ----------
  const menuBtn = $("#menu-btn"), nav = $("#nav-principal");
  menuBtn.addEventListener("click", () => {
    const aberto = nav.classList.toggle("aberto");
    menuBtn.setAttribute("aria-expanded", String(aberto));
  });
  function rotear() {
    const rota = (location.hash || "#inicio").slice(1);
    const pagina = $$(".pagina").find((p) => p.dataset.pagina === rota) ? rota : "inicio";
    $$(".pagina").forEach((p) => (p.hidden = p.dataset.pagina !== pagina));
    $$(".nav a").forEach((a) => (a.dataset.rota === pagina ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    nav.classList.remove("aberto"); menuBtn.setAttribute("aria-expanded", "false");
    if (pagina === "painel") renderPainel();
    if (pagina === "desempenho") renderDesempenho();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", rotear);

  // ---------- Dicas (tooltips) ----------
  const dica = document.createElement("div");
  dica.className = "dica"; dica.setAttribute("role", "tooltip"); document.body.appendChild(dica);
  document.addEventListener("mouseover", (e) => {
    const alvo = e.target.closest("[data-dica]");
    if (!alvo) { dica.classList.remove("visivel"); return; }
    dica.innerHTML = alvo.dataset.dica; dica.classList.add("visivel");
  });
  document.addEventListener("mousemove", (e) => {
    if (!dica.classList.contains("visivel")) return;
    const w = dica.offsetWidth, h = dica.offsetHeight;
    let x = e.clientX + 14, y = e.clientY - h - 10;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y < 8) y = e.clientY + 18;
    dica.style.left = x + "px"; dica.style.top = y + "px";
  });

  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("visivel");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("visivel"), 2600);
  }

  // =====================================================================
  // REGISTRAR CHAMADO
  // =====================================================================
  const campoTexto = $("#texto-chamado");
  const btnEnviar = $("#btn-enviar");

  $("#h-acc").textContent = pct(DADOS.metricas.acuracia, 1);

  $("#bairro").insertAdjacentHTML("beforeend", BAIRROS.map((b) => `<option>${esc(b)}</option>`).join(""));

  $("#exemplos").innerHTML = EXEMPLOS.map((e, i) =>
    `<button type="button" class="chip${e.alerta ? " chip--alerta" : ""}" data-ex="${i}" ${e.alerta ? `title="${esc(e.alerta)}"` : ""}>${esc(e.t)}</button>`).join("");
  $("#exemplos").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ex]"); if (!b) return;
    preencher(EXEMPLOS[+b.dataset.ex].t);
  });

  function preencher(texto) {
    campoTexto.value = texto;
    campoTexto.dispatchEvent(new Event("input"));
    campoTexto.focus();
  }

  $("#lista-secretarias").innerHTML = DADOS.classes.map((c) => {
    const ex = DADOS.dataset.exemplos[c][0];
    return `<button type="button" class="secretaria" style="--c:${META[c].cor}" data-sec="${esc(c)}">
      <span class="secretaria__icone">${icone(c)}</span>
      <strong>${esc(c)}</strong>
      <p>${esc(META[c].desc)}</p>
      <span class="ver">Testar um exemplo <svg aria-hidden="true"><use href="#i-seta"/></svg></span>
    </button>`;
  }).join("");
  $("#lista-secretarias").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sec]"); if (!b) return;
    const lista = DADOS.dataset.exemplos[b.dataset.sec];
    preencher(lista[Math.floor(Math.random() * lista.length)]);
    window.scrollTo({ top: $("#form-chamado").offsetTop - 110, behavior: "smooth" });
  });

  let timer;
  campoTexto.addEventListener("input", () => {
    $("#contador").textContent = campoTexto.value.length;
    clearTimeout(timer);
    timer = setTimeout(renderResultado, 90);
  });
  $("#btn-limpar").addEventListener("click", () => {
    $("#form-chamado").reset(); $("#contador").textContent = "0"; renderResultado(); campoTexto.focus();
  });

  function renderResultado() {
    const texto = campoTexto.value.trim();
    const vazio = $("#resultado-vazio"), cheio = $("#resultado-cheio");
    if (!texto) { vazio.hidden = false; cheio.hidden = true; btnEnviar.disabled = true; return; }
    const r = clf.classificar(texto);
    btnEnviar.disabled = false;
    vazio.hidden = true; cheio.hidden = false;

    if (r.reconhecidos === 0) {
      cheio.innerHTML = `
        <div class="selo selo--atencao"><svg aria-hidden="true"><use href="#i-alerta"/></svg>
          Nenhuma palavra da sua descrição aparece no vocabulário do modelo. Escreva um pouco mais sobre o problema.</div>
        ${blocoLeitura(r)}`;
      return;
    }

    const m = META[r.previsto];
    const revisao = r.confianca < estado.limiar;
    const fortes = r.termos.filter((t) => t.peso > 0);
    const contra = r.termos.filter((t) => t.peso <= 0);

    cheio.innerHTML = `
      <div class="veredito" style="--c:${m.cor}">
        <span class="veredito__icone">${icone(r.previsto)}</span>
        <div><small>Encaminhar para</small><strong>${esc(r.previsto)}</strong></div>
        <div class="veredito__conf"><b>${pct(r.confianca, 1)}</b><span>confiança</span></div>
      </div>
      ${revisao
        ? `<div class="selo selo--atencao"><svg aria-hidden="true"><use href="#i-alerta"/></svg>
             Confiança abaixo de ${pct(estado.limiar)}: o chamado irá para revisão humana. Segunda opção: ${esc(r.ranking[1].classe)} (${pct(r.ranking[1].prob)}).</div>`
        : `<div class="selo selo--ok"><svg aria-hidden="true"><use href="#i-ok"/></svg>
             Encaminhamento automático: confiança acima do limiar de ${pct(estado.limiar)}.</div>`}

      <div class="bloco">
        <h3>Probabilidade por secretaria</h3>
        <ul class="probs">
          ${DADOS.classes.map((c) => {
            const p = r.ranking.find((x) => x.classe === c).prob;
            return `<li class="${c === r.previsto ? "vencedora" : ""}" style="--c:${META[c].cor}">
              ${icone(c)}
              <div class="probs__nome">${esc(c)}<div class="probs__trilho" role="presentation"><div class="probs__barra" style="width:${(p * 100).toFixed(1)}%"></div></div></div>
              <span class="probs__valor">${pct(p, 1)}</span></li>`;
          }).join("")}
        </ul>
      </div>

      <div class="bloco">
        <h3>Palavras que pesaram na decisão</h3>
        <div class="termos">
          ${fortes.slice(0, 10).map((t) => `<span class="termo" style="--c:${m.cor}" data-dica="<b>${esc(t.termo)}</b> é mais frequente em ${esc(t.favorece)} no treino.">
              <i></i>${esc(t.termo)}${t.vezes > 1 ? ` <small>×${t.vezes}</small>` : ""}</span>`).join("")}
          ${contra.slice(0, 6).map((t) => `<span class="termo termo--fraco" style="--c:${META[t.favorece].cor}" data-dica="<b>${esc(t.termo)}</b> puxa para ${esc(t.favorece)}.">
              <i></i>${esc(t.termo)} <small>→ ${esc(META[t.favorece].curta)}</small></span>`).join("")}
        </div>
        ${r.desconhecidos.length ? `<p class="nota">Palavras que o modelo nunca viu (ignoradas): ${r.desconhecidos.slice(0, 8).map(esc).join(", ")}${r.desconhecidos.length > 8 ? "…" : ""}</p>` : ""}
      </div>
      ${blocoLeitura(r)}`;
  }

  function blocoLeitura(r) {
    const e = r.etapas;
    return `<details class="leitura bloco">
      <summary>Como o modelo leu sua frase</summary>
      <ol>
        <li><div><b>Letras minúsculas</b><code>${esc(e.minusculo)}</code></div></li>
        <li><div><b>Sem pontuação</b><code>${esc(e.semPontuacao)}</code></div></li>
        <li><div><b>Palavras (tokens)</b><code>${esc(JSON.stringify(e.tokens))}</code></div></li>
        <li><div><b>Sem stopwords</b><code>${esc(e.padronizado || "∅")}</code>${e.removidas.length ? `<br><small>removidas: ${esc(e.removidas.join(", "))}</small>` : ""}</div></li>
        <li><div><b>Contagem (bag of words)</b>${r.termos.length ? r.termos.map((t) => `<code>${esc(t.termo)}: ${t.vezes}</code>`).join(" ") : "<code>nenhum termo conhecido</code>"}</div></li>
      </ol>
    </details>`;
  }

  // Envio
  const modal = $("#modal-protocolo");
  $("#form-chamado").addEventListener("submit", (e) => {
    e.preventDefault();
    const texto = campoTexto.value.trim();
    if (!texto) { campoTexto.focus(); return; }
    const ano = new Date().getFullYear();
    const protocolo = `AJU-${ano}-${String(estado.seq++).padStart(5, "0")}`;
    const c = novoChamado(texto, $("#bairro").value, $("#referencia").value.trim(), Date.now(), protocolo);
    estado.chamados.unshift(c);
    salvar(); atualizarBadge();

    $("#m-protocolo").textContent = protocolo;
    const rev = situacao(c) === "revisao";
    $("#m-detalhe").innerHTML = `
      <div class="veredito" style="--c:${META[c.previsto].cor}">
        <span class="veredito__icone">${icone(c.previsto)}</span>
        <div><small>${rev ? "Sugestão do modelo" : "Encaminhado para"}</small><strong>${esc(c.previsto)}</strong></div>
      </div>
      ${rev ? `<div class="selo selo--atencao"><svg aria-hidden="true"><use href="#i-alerta"/></svg>Um atendente vai confirmar a secretaria antes do encaminhamento.</div>`
            : `<div class="selo selo--ok"><svg aria-hidden="true"><use href="#i-ok"/></svg>Encaminhamento automático (confiança ${pct(c.confianca)}).</div>`}`;
    modal.showModal();
  });
  $("#m-novo").addEventListener("click", () => { modal.close(); $("#btn-limpar").click(); });
  $("#m-painel").addEventListener("click", () => { modal.close(); $("#btn-limpar").click(); });

  // =====================================================================
  // PAINEL DE TRIAGEM
  // =====================================================================
  const filtro = { sec: "todas", revisao: false, busca: "" };
  const limiar = $("#limiar");
  limiar.value = Math.round(estado.limiar * 100);
  $("#limiar-valor").textContent = pct(estado.limiar);
  limiar.addEventListener("input", () => {
    estado.limiar = +limiar.value / 100;
    $("#limiar-valor").textContent = pct(estado.limiar);
    salvar(); renderPainel(); atualizarBadge(); renderResultado();
  });
  $("#filtro-revisao").addEventListener("change", (e) => { filtro.revisao = e.target.checked; renderLista(); });
  $("#busca").addEventListener("input", (e) => { filtro.busca = e.target.value.trim().toLowerCase(); renderLista(); });
  $("#btn-resetar").addEventListener("click", () => {
    estado.chamados = estado.chamados.filter((c) => !c.exemplo).concat(semente());
    salvar(); renderPainel(); atualizarBadge(); toast("Chamados de exemplo restaurados");
  });

  function atualizarBadge() {
    const n = estado.chamados.filter((c) => situacao(c) === "revisao").length;
    const b = $("#badge-revisao");
    b.hidden = n === 0; b.textContent = n; b.setAttribute("aria-label", `${n} pendentes de revisão`);
  }

  function renderPainel() {
    const cs = estado.chamados;
    const n = (s) => cs.filter((c) => situacao(c) === s).length;
    const conf = cs.length ? cs.reduce((a, c) => a + c.confianca, 0) / cs.length : 0;
    $("#kpis-painel").innerHTML = [
      { k: "var(--petroleo)", r: "Chamados recebidos", v: cs.length, s: "neste navegador" },
      { k: "var(--ok)", r: "Encaminhados automaticamente", v: n("auto"), s: `confiança ≥ ${pct(estado.limiar)}` },
      { k: "var(--atencao)", r: "Aguardando revisão", v: n("revisao"), s: "precisam de um atendente" },
      { k: "var(--laranja)", r: "Confiança média", v: pct(conf), s: `${n("humano")} já revisados` },
    ].map((x) => `<div class="kpi" style="--k:${x.k}"><small>${x.r}</small><strong>${x.v}</strong><span>${x.s}</span></div>`).join("");

    const abas = [{ id: "todas", nome: "Todas", n: cs.length }].concat(
      DADOS.classes.map((c) => ({ id: c, nome: META[c].curta, n: cs.filter((x) => x.destino === c).length, cor: META[c].cor })));
    $("#filtro-secretaria").innerHTML = abas.map((a) =>
      `<button type="button" role="tab" class="aba" aria-selected="${filtro.sec === a.id}" data-aba="${esc(a.id)}" ${a.cor ? `style="--c:${a.cor}"` : ""}>
        ${a.cor ? "<i></i>" : ""}${esc(a.nome)} <b>${a.n}</b></button>`).join("");
    renderLista();
  }
  $("#filtro-secretaria").addEventListener("click", (e) => {
    const b = e.target.closest("[data-aba]"); if (!b) return;
    filtro.sec = b.dataset.aba; renderPainel();
  });

  function tempo(ts) {
    const min = Math.round((Date.now() - ts) / 60000);
    if (min < 1) return "agora";
    if (min < 60) return `há ${min} min`;
    if (min < 1440) return `há ${Math.round(min / 60)} h`;
    return new Date(ts).toLocaleDateString("pt-BR");
  }

  function renderLista() {
    const lista = estado.chamados.filter((c) =>
      (filtro.sec === "todas" || c.destino === filtro.sec) &&
      (!filtro.revisao || situacao(c) === "revisao") &&
      (!filtro.busca || c.texto.toLowerCase().includes(filtro.busca) || c.protocolo.toLowerCase().includes(filtro.busca)));
    // pendentes primeiro, depois mais recentes
    lista.sort((a, b) => (situacao(b) === "revisao") - (situacao(a) === "revisao") || b.data - a.data);

    $("#contagem-lista").textContent = `${lista.length} de ${estado.chamados.length} chamados`;
    if (!lista.length) {
      $("#lista-chamados").innerHTML = `<div class="vazio">Nenhum chamado com esses filtros.</div>`; return;
    }
    $("#lista-chamados").innerHTML = lista.map((c) => {
      const s = situacao(c);
      const m = META[c.destino];
      const rotulo = { auto: ["estado--auto", "i-ok", "Automático"], revisao: ["estado--revisao", "i-alerta", "Revisão humana"], humano: ["estado--humano", "i-pessoa", "Revisado"] }[s];
      const mudou = c.destino !== c.previsto;
      return `<article class="chamado" data-id="${esc(c.protocolo)}">
        <div>
          <div class="chamado__meta">
            <span class="protocolo">${esc(c.protocolo)}</span>
            <span class="estado ${rotulo[0]}"><svg aria-hidden="true"><use href="#${rotulo[1]}"/></svg>${rotulo[2]}</span>
            ${c.exemplo ? `<span class="estado estado--exemplo">exemplo</span>` : ""}
            ${c.bairro ? `<span>${esc(c.bairro)}</span>` : ""}
            <span>${tempo(c.data)}</span>
          </div>
          <p class="chamado__texto">${esc(c.texto)}</p>
          ${c.referencia ? `<small style="color:var(--texto-3)">Ref.: ${esc(c.referencia)}</small>` : ""}
          ${mudou ? `<small style="color:var(--texto-3);display:block">Modelo sugeriu ${esc(c.previsto)}; atendente reencaminhou.</small>` : ""}
        </div>
        <div class="chamado__decisao">
          <span class="badge-sec" style="--c:${m.cor}"><span class="ic">${icone(c.destino)}</span>${esc(c.destino)}</span>
          <div class="conf-mini" style="--c:${META[c.previsto].cor}" data-dica="Confiança do modelo em <b>${esc(c.previsto)}</b>: ${pct(c.confianca, 1)}<br>2ª opção: ${esc(c.segunda)}<br>Linha vertical = limiar (${pct(estado.limiar)})">
            <div class="conf-mini__trilho"><div class="conf-mini__barra" style="width:${(c.confianca * 100).toFixed(1)}%"></div><div class="conf-mini__limiar" style="left:${estado.limiar * 100}%"></div></div>
            <span>${pct(c.confianca)}</span>
          </div>
          <div class="chamado__acoes">
            <select aria-label="Reencaminhar ${esc(c.protocolo)}" data-acao="mover">
              ${DADOS.classes.map((x) => `<option value="${esc(x)}" ${x === c.destino ? "selected" : ""}>${esc(x)}</option>`).join("")}
            </select>
            ${s === "revisao" ? `<button type="button" class="btn btn--confirmar" data-acao="confirmar">Confirmar</button>` : ""}
          </div>
        </div>
      </article>`;
    }).join("");
  }

  $("#lista-chamados").addEventListener("change", (e) => {
    if (e.target.dataset.acao !== "mover") return;
    const c = estado.chamados.find((x) => x.protocolo === e.target.closest("[data-id]").dataset.id);
    c.destino = e.target.value; c.revisado = true;
    salvar(); renderPainel(); atualizarBadge(); toast(`${c.protocolo} encaminhado para ${c.destino}`);
  });
  $("#lista-chamados").addEventListener("click", (e) => {
    if (e.target.dataset.acao !== "confirmar") return;
    const art = e.target.closest("[data-id]");
    const c = estado.chamados.find((x) => x.protocolo === art.dataset.id);
    c.destino = $("select", art).value; c.revisado = true;
    salvar(); renderPainel(); atualizarBadge(); toast(`${c.protocolo} confirmado: ${c.destino}`);
  });

  // =====================================================================
  // DESEMPENHO
  // =====================================================================
  let desempenhoPronto = false;
  function renderDesempenho() {
    if (desempenhoPronto) return;
    desempenhoPronto = true;
    const M = DADOS.metricas;
    const cv = M.validacao_cruzada, mediaCv = cv.reduce((a, b) => a + b, 0) / cv.length;
    const extOk = M.externas.filter((e) => e.esperado === e.previsto).length;

    $("#kpis-modelo").innerHTML = [
      { k: "var(--laranja)", r: "Acurácia no teste", v: pct(M.acuracia, 1), s: `${M.acertos} de ${DADOS.dataset.teste} chamados` },
      { k: "var(--teal)", r: "F1 macro", v: num(M.macro.f1), s: `precision ${num(M.macro.precision)} · recall ${num(M.macro.recall)}` },
      { k: "var(--petroleo)", r: "Validação cruzada", v: pct(mediaCv, 1), s: "média em 5 partições" },
      { k: "var(--coral)", r: "Frases externas", v: `${extOk}/${M.externas.length}`, s: "acertos fora do dataset" },
    ].map((x) => `<div class="kpi" style="--k:${x.k}"><small>${x.r}</small><strong>${x.v}</strong><span>${x.s}</span></div>`).join("");

    // F1 por classe (eixo 0,5–1,0 declarado no subtítulo)
    const min = 0.5, esc01 = (v) => Math.max(0, (v - min) / (1 - min)) * 100;
    $("#grafico-f1").innerHTML = M.por_classe.map((p) => `
      <div class="gb-linha" style="--c:${META[p.classe].cor}">
        <span class="gb-nome">${icone(p.classe)}${esc(META[p.classe].curta)}</span>
        <div class="gb-trilho"><div class="gb-barra" style="width:0" data-w="${esc01(p.f1)}"
          data-dica="<b>${esc(p.classe)}</b><br>F1 ${num(p.f1)} · Precision ${num(p.precision)} · Recall ${num(p.recall)}<br>${p.suporte} chamados de teste"></div></div>
        <span class="gb-valor">${num(p.f1)}</span>
      </div>`).join("") +
      `<div class="gb-eixo"><span></span><div><span>0,5</span><span>0,6</span><span>0,7</span><span>0,8</span><span>0,9</span><span>1,0</span></div><span></span></div>`;
    requestAnimationFrame(() => $$("#grafico-f1 .gb-barra").forEach((b) => (b.style.width = b.dataset.w + "%")));

    $("#tabela-classes").innerHTML = `<table>
      <thead><tr><th>Categoria</th><th>Precision</th><th>Recall</th><th>F1</th><th>Suporte</th></tr></thead>
      <tbody>${M.por_classe.map((p) => `<tr><td>${esc(p.classe)}</td><td>${num(p.precision)}</td><td>${num(p.recall)}</td><td>${num(p.f1)}</td><td>${p.suporte}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td>Média macro</td><td>${num(M.macro.precision)}</td><td>${num(M.macro.recall)}</td><td>${num(M.macro.f1)}</td><td>${DADOS.dataset.teste}</td></tr></tfoot>
    </table>`;

    // Matriz de confusão — sequencial em um único tom (azul-petróleo)
    const mat = M.matriz_confusao;
    const maxv = Math.max(...mat.flat());
    const cab = DADOS.classes.map((c) => `<div class="matriz__cab" style="--c:${META[c].cor}">${icone(c)}<span>${esc(META[c].curta)}</span></div>`).join("");
    $("#matriz").innerHTML =
      `<div class="matriz__linha"><div class="matriz__cab matriz__cab--lado">real ↓ / prevista →</div>${cab}</div>` +
      mat.map((linha, i) => {
        const real = DADOS.classes[i], tot = linha.reduce((a, b) => a + b, 0);
        return `<div class="matriz__linha"><div class="matriz__cab matriz__cab--lado" style="--c:${META[real].cor}">${icone(real)}<span>${esc(META[real].curta)}</span></div>` +
          linha.map((v, j) => {
            const t = v / maxv;
            const fundo = v === 0 ? "var(--superficie-2)" : `color-mix(in srgb, #015b7e ${Math.round(12 + t * 88)}%, var(--superficie))`;
            const cor = t > 0.45 ? "#fff" : "var(--texto)";
            const prev = DADOS.classes[j];
            const d = i === j ? `<b>${v}</b> chamados de ${esc(real)} classificados corretamente`
                              : `<b>${v}</b> chamados de ${esc(real)} foram para ${esc(prev)}`;
            return `<div class="celula" style="background:${fundo};color:${cor}" data-dica="${d}">${v}<small>${pct(v / tot)}</small></div>`;
          }).join("") + `</div>`;
      }).join("") +
      `<div class="matriz__legenda"><span>${M.acertos} acertos na diagonal · ${DADOS.dataset.teste - M.acertos} erros fora dela</span>
        <span class="matriz__escala">0 <i></i> ${maxv}</span></div>`;

    // Validação cruzada — eixo 0–100%
    $("#grafico-cv").innerHTML = `
      <div class="cv-eixo"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
      <div class="cv-area">
        <div class="cv-media" style="bottom:${mediaCv * 100}%"></div>
        ${cv.map((v, i) => `<div class="cv-col" data-dica="Rodada ${i + 1}: <b>${pct(v, 1)}</b> de acurácia">
            <div class="cv-barra" style="height:0" data-h="${v * 100}"><b>${pct(v, 1)}</b></div><span>${i + 1}ª</span></div>`).join("")}
      </div>`;
    $("#grafico-cv").insertAdjacentHTML("afterend",
      `<div class="cv-legenda"><span><i class="l-barra"></i>acurácia na rodada</span><span><i class="l-media"></i>média ${pct(mediaCv, 1)} (desvio ${pct(Math.sqrt(cv.reduce((a, v) => a + (v - mediaCv) ** 2, 0) / cv.length), 1)})</span></div>`);
    requestAnimationFrame(() => $$("#grafico-cv .cv-barra").forEach((b) => (b.style.height = b.dataset.h + "%")));

    // Frases externas
    $("#lista-externas").innerHTML = M.externas.map((e) => {
      const ok = e.esperado === e.previsto;
      return `<li class="${ok ? "acerto" : "erro"}">
        <svg aria-hidden="true"><use href="#${ok ? "i-ok" : "i-alerta"}"/></svg>
        <div>${esc(e.texto)}<small>${ok ? esc(e.previsto) : `previsto ${esc(e.previsto)} · correto ${esc(e.esperado)}`}</small></div>
        <em>${pct(e.confianca)}</em>
        <span class="visualmente-oculto">${ok ? "acerto" : "erro"}</span></li>`;
    }).join("");

    // Erros
    $("#lista-erros").innerHTML = M.erros.map((e, i) => `
      <div class="erro-item">
        <p>${esc(e.texto)}</p>
        <div class="erro-item__rota">
          <span class="pilula" style="--c:${META[e.real].cor}"><i></i>real: ${esc(META[e.real].curta)}</span>
          <svg class="seta" aria-hidden="true"><use href="#i-seta"/></svg>
          <span class="pilula pilula--errada" style="--c:${META[e.previsto].cor}"><i></i>previsto: ${esc(META[e.previsto].curta)} · ${pct(e.confianca)}</span>
          <button type="button" data-erro="${i}">Testar</button>
        </div>
      </div>`).join("");
    $("#lista-erros").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-erro]"); if (!b) return;
      location.hash = "#inicio";
      setTimeout(() => preencher(M.erros[+b.dataset.erro].texto), 50);
    });
  }

  // ---------- Início ----------
  atualizarBadge();
  rotear();
})();
