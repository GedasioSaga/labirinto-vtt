# components/livro: as páginas e fichas do Livro do mestre

Guia parcial, aberto em 18/12/2026 com o painel Objeto. Quem mexer noutra ficha desta pasta acrescenta a linha dela.

## Os marcadores do livro (`LivroDoMestre.tsx`)
- Ordem: Ficha, Cena, Aventura, Acervo (os quatro de sempre), depois os extras do App (Jogos, o Roteiro do Prelúdio),
  com DOCS logo depois de Jogos (`comDocumentos`) e População logo depois de DOCS (`comDocumentosEPopulacao`). As páginas
  DOCS e População são do próprio livro e montadas no corpo dele; a População mora em `components/populacao/` (ver o
  `CLAUDE.md` de lá).

## O painel Objeto (`EscolhaDoObjeto.tsx` + `escolhaDoObjeto.css`)
- A escolha do objeto (e da construção: o mesmo componente, pelo `rotulo`) na ficha da ferramenta, chamada por
  `FichaDaFerramenta.tsx`. De cima para baixo: o rótulo com o escolhido, a busca ("/" leva a ela), o filtro de época,
  "Usados há pouco" e os grupos recolhíveis (aberto/fechado lembrado pelo id do grupo, `lb-section:objeto-<id>`).
- Os grupos e a busca moram em `lib/mobilia/gruposDoObjeto.ts` (fachada de `doGrupoDoObjeto/`); a época, em
  `lib/mobilia/epocaDoObjeto.ts`. A tela não decide grupo nem época: só lê.
- O filtro de época (18/12/2026): Medieval, Moderno e Tudo, logo abaixo da busca. Só esconde da lista dos grupos (e o
  grupo que fica vazio); a busca acha todas as épocas e põe as de fora no bloco "De outra época (pode usar)" (o
  "(pode usar)" desde a volta 1 do conselho da V2, 18/12: o título sozinho parecia trava). Com Medieval ou Moderno,
  uma dica embaixo do filtro diz "Só esconde desta lista. Não muda o mapa nem proíbe nada: a busca acha todos."
  (volta 2, 18/12: "Medieval" parecia mudar a cena ou proibir o moderno); o Enter escolhe o
  primeiro da época e, sem nenhum, o primeiro de outra época; "Usados há pouco" não filtra; o escolhido segue no
  rótulo mesmo escondido. A troca fica guardada fora do componente (como a busca) até o mestre mudar de cena
  (`map.id`). Padrão: Tudo; a etapa 4 da parte 3 troca o padrão pela época da cena (`MapData.epoca`).
- Trocar o filtro não anima (é coisa de toda hora). Prints: `docs/design/cidade-viva/painel-objeto-*.png`.
