# Protótipo de cavernas

Abra `index.html` com dois cliques. Não precisa de internet nem de servidor.

## O que experimentar

- **Cavar** (2) e **Encher** (3): arraste na rocha, ela abre na hora. As teclas `[` e `]` mudam o pincel, e Alt troca Cavar por Encher.
- **Salão** (4) e **Túnel** (5): a linha dourada mostra o que vai abrir antes de soltar.
- **Níveis** (6), **Abismo** (7) e **Ponte** (8): andares, buracos e jeitos de passar de um lado a outro.
- **Água** (9), **Luz** (L) e **Apagar** (X).
- **Mover** (1): clique numa ponte ou numa luz para mexer nela. Com nada escolhido, o cartão mostra a caverna: rocha, parede, pedra solta, plantas, umidade e as cinco cavernas prontas.
- **Ver como jogadora**: ande com as setas ou clique num lugar que ela já viu.
- Ctrl+Z desfaz, Ctrl+Y refaz, 0 mostra a caverna inteira.

## Três perguntas

1. A parede parece rocha ou parece massinha? Em qual dos seis tipos de rocha?
2. A caverna está escura demais ou clara demais?
3. Ao cavar, o que você tentou fazer e não saiu?

## Para quem mexe no código

As fontes estão em `fonte/`. Rode da raiz do repositório:

- `node docs/design/cavernas/fonte/montar.cjs` monta o `index.html`.
- `node --test docs/design/cavernas/caverna.test.mjs` roda os testes.
- `node docs/design/cavernas/fonte/folha.cjs <pasta>` pinta a folha de provas, sem navegador.
