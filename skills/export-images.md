---
name: feedgenie-export-images
description: Finaliza um job FeedGenie — verifica os arquivos gerados, opcionalmente move para diretório destino, e produz um resumo amigável (caption + hashtags + paths) para o usuário copiar e colar.
---

# Export Images

Finaliza o pipeline: confirma os artefatos, organiza nomes, e devolve um briefing pronto para o usuário publicar.

## Procedimento

1. Liste os arquivos gerados no diretório de saída (use `ls`).
2. Confirme presença mínima:
   - Post: `post.png`, `post.html`, `post.json`.
   - Carrossel: `slide-01.png` até `slide-NN.png` + `carousel.json`.
3. (Opcional) Mover para diretório do usuário se ele tiver pedido (`mv`).

## Resumo final ao usuário

Formato sugerido:

```
✓ Post gerado em ./output/<slug>/

Caption:
<copia exatamente do JSON>

Hashtags:
<lista exatamente do JSON>

Imagens:
- ./output/<slug>/post.png
```

Para carrossel, liste todos os slides na ordem.

## Não faça

- Não publique no Instagram automaticamente (não é V1).
- Não edite o PNG depois de gerado.
- Não reescreva a caption — use o que está no JSON.
