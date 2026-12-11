"""
Gera interface/dados_modelo.js a partir de chamados_municipais.csv.

Treina exatamente o mesmo pipeline do notebook (CountVectorizer com limpar_texto +
MultinomialNB, divisão 80/20 estratificada com random_state=42) e exporta:
  - os parâmetros do modelo treinado (vocabulário, log-probabilidades), para que a
    interface classifique no navegador com o mesmo resultado do scikit-learn;
  - as métricas de avaliação (teste, matriz de confusão, validação cruzada, erros,
    frases externas), para o painel "Desempenho do modelo".

Uso (na pasta do projeto):  python interface/gerar_dados.py
"""
import json
import string
from pathlib import Path

import pandas
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline

PASTA = Path(__file__).resolve().parent
CSV = PASTA.parent / "chamados_municipais.csv"
SAIDA = PASTA / "dados_modelo.js"

# Mesma lista e mesma função do notebook (seção 1)
stop_words = ["tem", "um", "uma", "na", "no", "de", "do", "da", "a", "o", "e", "que",
              "em", "os", "as", "dos", "das", "para", "por", "com", "ao", "é"]


def limpar_texto(texto):
    texto = texto.lower()
    texto = texto.translate(str.maketrans("", "", string.punctuation))
    palavras = texto.split()
    palavras_uteis = [p for p in palavras if p not in stop_words]
    return " ".join(palavras_uteis)


def novo_modelo():
    return make_pipeline(CountVectorizer(preprocessor=limpar_texto), MultinomialNB())


frases_novas = [
    ("Caiu um poste na orla de Atalaia", "Iluminação Pública"),
    ("A lâmpada do poste da minha rua está piscando faz três dias", "Iluminação Pública"),
    ("a rua ta um breu a noite, perigoso demais", "Iluminação Pública"),
    ("Tem um buraco gigante na Avenida Hermes Fontes", "Obras e Pavimentação"),
    ("o asfalto da minha rua afundou depois da chuva", "Obras e Pavimentação"),
    ("a ponte de madeira do canal está podre", "Obras e Pavimentação"),
    ("Tem lixo jogado na porta da minha casa", "Saneamento e Limpeza"),
    ("esgoto correndo a céu aberto no bairro", "Saneamento e Limpeza"),
    ("falta água aqui em casa desde ontem", "Saneamento e Limpeza"),
    ("O semáforo do cruzamento está desligado", "Trânsito e Mobilidade"),
    ("carro estacionado em cima da calçada", "Trânsito e Mobilidade"),
    ("o ônibus da linha do bairro demora mais de uma hora", "Trânsito e Mobilidade"),
]


def main():
    df = pandas.read_csv(CSV, encoding="utf-8")
    x, y = df["Texto"], df["Categoria"]
    x_treino, x_teste, y_treino, y_teste = train_test_split(
        x, y, test_size=0.2, random_state=42, stratify=y
    )

    modelo = novo_modelo()
    modelo.fit(x_treino, y_treino)
    vet = modelo.named_steps["countvectorizer"]
    nb = modelo.named_steps["multinomialnb"]
    classes = list(nb.classes_)

    previsoes = modelo.predict(x_teste)
    prob_teste = modelo.predict_proba(x_teste)
    p, r, f, s = precision_recall_fscore_support(y_teste, previsoes, labels=classes, zero_division=0)
    mp, mr, mf, _ = precision_recall_fscore_support(y_teste, previsoes, average="macro", zero_division=0)

    divisao = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    notas = cross_val_score(novo_modelo(), x, y, cv=divisao, scoring="accuracy")

    erros = []
    for texto, real, prev, prob in zip(x_teste, y_teste, previsoes, prob_teste):
        if real != prev:
            erros.append({"texto": texto, "real": real, "previsto": prev,
                          "confianca": round(float(prob.max()), 4)})

    externas = []
    for frase, esperado in frases_novas:
        prob = modelo.predict_proba([frase])[0]
        prev = classes[int(prob.argmax())]
        externas.append({"texto": frase, "esperado": esperado, "previsto": prev,
                         "confianca": round(float(prob.max()), 4)})

    # Vocabulário ordenado pelo índice da coluna
    vocab = [None] * len(vet.vocabulary_)
    for termo, idx in vet.vocabulary_.items():
        vocab[idx] = termo

    dados = {
        "gerado_de": CSV.name,
        "classes": classes,
        "stop_words": stop_words,
        "modelo": {
            "vocabulario": vocab,
            "class_log_prior": [round(float(v), 8) for v in nb.class_log_prior_],
            "feature_log_prob": [[round(float(v), 8) for v in linha] for linha in nb.feature_log_prob_],
        },
        "dataset": {
            "total": int(len(df)),
            "por_categoria": {c: int((y == c).sum()) for c in classes},
            "treino": int(len(x_treino)),
            "teste": int(len(x_teste)),
            "vazamento": int(x_teste.isin(set(x_treino)).sum()),
            "exemplos": {c: list(df[df["Categoria"] == c]["Texto"].sample(6, random_state=7)) for c in classes},
        },
        "metricas": {
            "acuracia": round(float(accuracy_score(y_teste, previsoes)), 4),
            "acertos": int((previsoes == y_teste).sum()),
            "por_classe": [
                {"classe": c, "precision": round(float(p[i]), 3), "recall": round(float(r[i]), 3),
                 "f1": round(float(f[i]), 3), "suporte": int(s[i])}
                for i, c in enumerate(classes)
            ],
            "macro": {"precision": round(float(mp), 3), "recall": round(float(mr), 3), "f1": round(float(mf), 3)},
            "matriz_confusao": confusion_matrix(y_teste, previsoes, labels=classes).tolist(),
            "validacao_cruzada": [round(float(n), 4) for n in notas],
            "erros": erros,
            "externas": externas,
        },
    }

    SAIDA.write_text(
        "// Arquivo gerado por gerar_dados.py — não edite à mão.\n"
        "window.DADOS_MODELO = " + json.dumps(dados, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print(f"OK: {SAIDA.name} | acurácia {dados['metricas']['acuracia']:.1%} | "
          f"CV {sum(notas) / len(notas):.1%} | vocabulário {len(vocab)} termos")


if __name__ == "__main__":
    main()
