# doTipos

Os blocos de tipos e constantes de cada mecânica de puzzle, tirados do `puzzles/tipos.ts` na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` continua sendo a porta: reexporta tudo com `export *` (quem chama não muda) e guarda o núcleo (o puzzle gravado, os encaixes, o desfecho e o castigo, o progresso, as peças desenhadas, a ação, a recusa, o efeito, o contexto do motor e a vista do jogador).

Um arquivo por mecânica: `combinacao`, `giratorias`, `interruptores`, `cooperacao`, `mistura`, `camadas`, `deslizantes`, `sombra`, `bolinha`, `espelhos` (com a `PecaQueFaltaNaVista`, que os interruptores e os fios também usam), `fios`, `caixaDeMusica`, `estatuas`, `xadrez`, `olhares` ("Cada um vê uma parte", 24/12/2026), `balanca` e `barco` (25/12/2026).

O BARCO NO ESTALEIRO (`barco`, 25/12/2026; plano em `docs/planos/puzzle-do-barco-2026-12-25.md`). A regra pura mora em `../barco/`: `barco.ts` (o que cada obra pede, a leitura, o recorte da jogadora), `jogadas.ts`, `gesto.ts` (o traço da mão vira passo), `carga.ts` (a peça que a mão leva do gancho até o lugar, o remo, a vela que sobe) e `geometria.ts`; as medidas (`medidas.ts`) e as imagens saem do estúdio dos puzzles, não se editam à mão.

- O material é item do acervo, com id fixo por material (`itemDoMaterial`); o editor o põe lá sozinho (`components/puzzles/materiaisDoBarcoNoEditor.ts`). Sai da mochila de quem o levou, até o que falta agora: as duas jogadoras somam, e nunca gastam em dobro. O desenho é o mesmo na mochila, na folha e no editor: a imagem do item do mestre (`MaterialDaObra.imagem`), senão o desenho do estaleiro, senão a letra.
- O passo do gesto vai como valor absoluto (`ate`): o pedido repetido não conta de novo, e quem cai volta ao mesmo passo.
- SEGREDO: a avaria `escondida` que ninguém achou não vai no recorte por lado nenhum, nem na contagem; examinar um lugar sem nada responde igual. A lista desligada (`mostraMateriais`) manda "?" no lugar do nome, do número e da imagem. Prova: `net/hostSession.barco.test.ts`.
- MELHORAR: a melhoria pronta vale no barco do mapa ligado (`Desafio.barcoLigado`, uma ficha que leva gente). A conta mora em `../barco/noMapa.ts`; a ficha guarda o que cada uma somou (`TokenVehicle.melhorias`), e é por isso que ela sai sem deixar resto e nunca soma duas vezes. Entra como mudança comum do mapa (`mudarBarcoDoPuzzle` da store), um passo do Ctrl+Z: o progresso do puzzle não volta com ele, e a ficha do puzzle oferece "Pôr no barco". Só a tela de quem dirige recebe `Token.passoDoBarco` (campo de fio). O casco reforçado, a figura de proa e a melhoria com o efeito desligado ficam só no desenho, e isso está escrito na chave do editor, na folha do grupo (`ObraNaVista.soNoDesenho`) e na ficha do mestre; o canhão não é oferecido (o que atira é um objeto parado). Prova: `../barco/noMapa.test.ts`.

Regras da pasta:

- Só tipos e constantes, como o `tipos.ts`: do app e do `tipos.ts`, só `import type`. Assim `types/map.ts`, `minigames/tipos.ts`, a rede e as telas dependem daqui sem ciclo em tempo de execução.
- Nenhum arquivo daqui importa valor do `tipos.ts`; entre si, só `import type`.
- Mecânica nova ganha arquivo próprio aqui e uma linha `export *` no `tipos.ts`.
- `tipos.caracterizacao.test.ts` prende os nomes e os valores de todas as constantes que o `tipos.ts` exporta (snapshot em `__snapshots__/`).
