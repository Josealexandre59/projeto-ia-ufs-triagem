/*
 * Classificador Naive Bayes Multinomial no navegador.
 *
 * Reproduz o pipeline do notebook (limpar_texto -> CountVectorizer -> MultinomialNB)
 * usando os parâmetros já treinados pelo scikit-learn, exportados em dados_modelo.js
 * por gerar_dados.py. Não há novo treinamento aqui: as probabilidades são as mesmas
 * que o notebook mostra em classificar_chamado().
 */
(function (raiz) {
  "use strict";

  // string.punctuation do Python
  const PONTUACAO = new Set("!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~");

  function criarClassificador(dados) {
    const classes = dados.classes;
    const stop = new Set(dados.stop_words);
    const vocab = new Map(dados.modelo.vocabulario.map((termo, i) => [termo, i]));
    const prior = dados.modelo.class_log_prior;
    const flp = dados.modelo.feature_log_prob;

    // Etapas da função limpar_texto do notebook, expostas uma a uma para a interface
    function etapas(texto) {
      const minusculo = texto.toLowerCase();
      let semPontuacao = "";
      for (const ch of minusculo) if (!PONTUACAO.has(ch)) semPontuacao += ch;
      const tokens = semPontuacao.split(/\s+/).filter(Boolean);
      const removidas = tokens.filter((p) => stop.has(p));
      const uteis = tokens.filter((p) => !stop.has(p));
      const padronizado = uteis.join(" ");
      // token_pattern padrão do CountVectorizer: (?u)\b\w\w+\b
      const termos = (padronizado.match(/[\p{L}\p{N}_]+/gu) || []).filter((t) => t.length >= 2);
      return { original: texto, minusculo, semPontuacao, tokens, removidas, padronizado, termos };
    }

    function classificar(texto) {
      const e = etapas(texto);
      const contagem = new Map();
      const desconhecidos = [];
      for (const t of e.termos) {
        if (vocab.has(t)) contagem.set(t, (contagem.get(t) || 0) + 1);
        else desconhecidos.push(t);
      }

      const jll = classes.map((_, c) => {
        let s = prior[c];
        for (const [t, n] of contagem) s += n * flp[c][vocab.get(t)];
        return s;
      });
      const max = Math.max(...jll);
      const exps = jll.map((v) => Math.exp(v - max));
      const soma = exps.reduce((a, b) => a + b, 0);
      const probs = exps.map((v) => v / soma);

      const ranking = classes
        .map((classe, i) => ({ classe, indice: i, prob: probs[i] }))
        .sort((a, b) => b.prob - a.prob);
      const vencedora = ranking[0].indice;

      // Peso de cada termo: quanto ele favorece a classe vencedora frente à melhor outra
      const termos = [...contagem.entries()].map(([termo, n]) => {
        const i = vocab.get(termo);
        const logs = classes.map((_, c) => flp[c][i]);
        let melhorOutra = -1;
        for (let c = 0; c < classes.length; c++) {
          if (c !== vencedora && (melhorOutra < 0 || logs[c] > logs[melhorOutra])) melhorOutra = c;
        }
        const favorita = logs.indexOf(Math.max(...logs));
        return {
          termo,
          vezes: n,
          peso: n * (logs[vencedora] - logs[melhorOutra]),
          favorece: classes[favorita],
        };
      }).sort((a, b) => b.peso - a.peso);

      return {
        etapas: e,
        ranking,
        previsto: ranking[0].classe,
        confianca: ranking[0].prob,
        margem: ranking[0].prob - ranking[1].prob,
        termos,
        desconhecidos,
        reconhecidos: contagem.size,
      };
    }

    return { classes, classificar, etapas };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { criarClassificador };
  else raiz.criarClassificador = criarClassificador;
})(typeof window !== "undefined" ? window : globalThis);
