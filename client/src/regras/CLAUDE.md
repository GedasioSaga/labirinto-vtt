# client/src/regras: a regra do jogo, uma vez só

## O que mora aqui
A regra que o mestre (`net/hostSession.ts`, que decide) e o jogador (`player/` e `lib/pinTravelers.ts`, que só pede e mostra) calculam igual. Um arquivo por assunto, e cada um tem o seu `<assunto>.test.ts`.

## A regra de pureza
- Só funções puras: entra dado, sai resposta. Sem React, Pixi, Tauri, rede, store nem tela.
- Pode importar `types/` e `lib/` puro. Nunca `net/`, `stores/`, `components/`, `pixi/`, `player/` nem `screens/`.
- O muro `regras-puras` de `scripts/guarda-do-codigo.config.json` confere isso: rode `node scripts/guarda-do-codigo.cjs`.
- Mudou a regra aqui: muda no app e no site juntos. Não copie a conta para fora; importe daqui.

## As funções e quem chama
- `alcance.ts` (antes: `tokenReachesPin` em `lib/items.ts` e `lib/doorReach.ts`, `tokenAlcancaPino` em `lib/ferrolho.ts`):
  - `alcancaPino(ficha, ponto, grid, pelosObjetos?)`: `net/hostSession.ts`, `player/main.tsx`, `lib/pinTravelers.ts`, `lib/fogFilter.ts`, `lib/itemNoMapa.ts`;
  - `ALCANCE_DE_TOQUE_CASAS` e `raioDaFicha`: `lib/doorReach.ts` (`DOOR_REACH_CELLS`, `tokenRadiusOf`) e `lib/items.ts` (`ITEM_REACH_CELLS`).
- `congelado.ts` (antes: o `congelado === true` escrito à mão):
  - `estaCongelada(ficha)`: `lib/congelar.ts` (reexporta; o `hostSession.ts` e o `App.tsx` leem por lá), `lib/moveValidation.ts`, `lib/pinTravelers.ts`, `lib/fogFilter.ts`, `App.tsx`, `components/livro/FichaDoToken.tsx`, `player/PlayerView.tsx`, `player/PlayerEscada.tsx`, `player/playerConnection.ts`, `player/congeladoNotice.ts`.
  - Não vale para o `member.congelado` de `lib/grupoPorCena.ts` e `components/GrupoCompacto.tsx`: é o `PartyMember`, outro tipo.
- `ajudante.ts` (antes: `isHelper` no jogador e o "próprias, senão todas" à mão):
  - `quemPodeIrAFrente(minhas, ehAjudante)`: `net/hostSession.ts` (`travelCandidates`, injeta os empréstimos) e `lib/pinTravelers.ts` (injeta o `contrato` do recorte).
- `veiculo.ts` (antes: `ridesWithoutDriving` no mestre, `vaiSemDirigir(token)` no jogador e `aboardOf` no recorte):
  - `marcaABordo(map, tokenId)`: `lib/fogFilter.ts` (a marca `aBordo` do recorte) e `net/hostSession.ts`;
  - `vaiABordoSemDirigir(marca)`: `net/hostSession.ts` (`validTravel`) e `lib/pinTravelers.ts`.
  - O texto do motivo da recusa (`congelado`, `far`, "A bordo") continua diferente entre o mestre e o cartão: é decisão do dono.
- `camadas.ts` (antes: os `hidden.includes('salas' | 'paredes' | 'portas')` à mão):
  - `planoVisivel(hidden)` e `paredesVisiveis(walls, hidden)`: só `player/PlayerView.tsx`.
  - O mestre lê pelo mapa v2 (`contextoDeCamadas`); o `pixi/PixiCanvas.tsx` não usa isto, senão muda o minimapa dele.
- `batalha/`: as regras da batalha (outra frente; leia o `CLAUDE.md` de lá quando existir).

## Como testar
- Um assunto: `cd client; npx vitest run src/regras/alcance.test.ts`.
- Tudo daqui: `npx vitest run src/regras/`.
