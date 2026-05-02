---
name: feedgenie-research-topic
description: Pesquisa de tópicos, ângulos e insights para posts de Instagram. Use quando precisar de matéria-prima criativa antes de escrever copy — geralmente invocada por feedgenie-orchestrate. Combina WebSearch com síntese para retornar 3-5 ângulos editoriais.
---

# Research Topic

Objetivo: dado um tema + nicho + tom, devolver **3 a 5 ângulos editoriais** acionáveis para um post.

## Entrada

```
tema: string                # ex: "controle de estoque para pequenos negócios"
nicho: string               # ex: "salgados", "graficas"
tom: educativo|venda|storytelling|autoridade
audiencia: string?          # ex: "donos de pequenos negócios"
```

## Procedimento

1. **WebSearch** — busque 2 queries complementares em PT-BR:
   - `<tema> <nicho> dicas 2026`
   - `<nicho> erros comuns gestão` (ou similar conforme tom)
2. Leia 3–5 resultados. Extraia:
   - Dores recorrentes mencionadas.
   - Estatísticas/exemplos concretos.
   - Vocabulário do nicho (use isso na copy depois).
3. Sintetize em 3–5 **ângulos**, cada um com:
   - `headline` (curta, com gancho)
   - `insight` (1–2 frases que sustentam a headline)
   - `por_quê_funciona` (1 frase: dor que resolve / tom)

## Saída

JSON inline na resposta:

```json
{
  "tema": "...",
  "nicho": "...",
  "tom": "...",
  "angulos": [
    { "headline": "...", "insight": "...", "por_quê_funciona": "..." }
  ]
}
```

## Restrições

- **Não invente fontes.** Se WebSearch falhar, sinalize e use só conhecimento próprio (e marque `"fonte": "knowledge"` em cada ângulo).
- Vocabulário deve combinar com o tom: educativo é didático; venda é direto; autoridade usa dados.
- Evite clichês ("transforme seu negócio", "explosão de vendas").
