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

## "Ao acionar" (`AoAcionarFicha.tsx`, automação dos acionáveis, fatia d1, 19/12/2026)
- A seção da ficha dos 7 objetos de `OBJETOS_QUE_MUDAM_O_MUNDO` (em `FichaDoObjeto.tsx`, aberta por padrão) e do pino
  Alavanca (em `FichaDoPino.tsx`, junto do "Muda o mundo"). De cima para baixo: a frase pronta (`fraseDaLista` de
  `regras/automacao/frases.ts`), a lista dos eventos, "Ligar a um evento", "Quem aciona" à vista e "Mais opções" fechado.
- As peças moram em `components/aoAcionar/`: `LinhaDoEfeito.tsx` (o verbo que alterna, o número com − e +, o "⋯"),
  `OpcoesDoAcionavel.tsx`, `ligarAoEvento.ts` (o clique armado acha o alvo pelo teste de clique do editor) e
  `LigarAoEventoNoMapa.tsx` (o aviso e o menu de frases junto do alvo, num portal no `body`; montado em
  `doApp/telaDoEditor.tsx`). Os textos ficam em `rotulosDoAoAcionar.ts`.
- Só edita (`stores/mapa/fatiaDaAutomacao.ts`, um passo do Ctrl+Z por mudança). Nada aplica efeito no mapa: o
  "Acionar agora" e o toque do jogador são da fatia (e). Jornada: `e2e/task-jornada-ligar-alavanca.spec.ts` (4 cliques).
