# Fase 2: mapa das regras duplicadas (levantado em 11/12/2026)

Levantado por um batedor-fundo, só leitura. Os números de linha são de 11/12 e mudam quando o código mexe: confira com `rg` antes de usar.

## 1. Alcance até o pino (o mais seguro: comece por aqui)
- **Três cópias com a mesma conta:**
  - `lib/items.ts:105` tokenReachesPin, com `ITEM_REACH_CELLS=1` em `:29`;
  - `lib/doorReach.ts:94` tokenReachesPin, com `DOOR_REACH_CELLS=1` em `:12`;
  - `lib/ferrolho.ts:50` tokenAlcancaPino.

  A conta é `tokenRadiusOf + grid*1`, depois `hypot <= alcance`, senão `pelosObjetos`. Hoje as três dão o mesmo resultado. O perigo é alguém mudar uma constante e não a outra.
- **Quem chama:**
  - `items.ts`: `hostSession.ts`, em cerca de 15 lugares; `fogFilter.ts:6535`; `itemNoMapa.ts:120`; `pinTravelers.ts:123,154`;
  - `doorReach.ts`: `player/main.tsx:1645,1675,1751`;
  - `ferrolho.ts`: `hostSession.ts:6490` e `player/main.tsx:1668`.
- **Proposta:** `regras/alcance.ts` com:
  - `alcancaPino(ficha: Pick<Token,'x'|'y'|'size'|'piso'>, ponto, grid, pelosObjetos?)`;
  - `ALCANCE_DE_TOQUE_CASAS = 1`;
  - `raioDaFicha`.

  O comportamento não muda; só se troca o import em cerca de 22 lugares.
- **Testes:**
  - `lib/alcanceDaEscada.test.ts` (já compara as versões);
  - `lib/items.test.ts`;
  - `lib/ferrolho.test.ts`;
  - `puzzles/cooperacao/cooperacao.test.ts`;
  - e2e `alcance-no-site-ao-andar.spec.ts`.

## 2. Congelado
- `estaCongelada` (`lib/congelar.ts:20`) e o inline `t.congelado === true` / `!== true` fazem a mesma coisa.
- **Inline:**
  - `pinTravelers.ts:107,124,155`;
  - `PlayerView.tsx:1317`;
  - `PlayerEscada.tsx:40`;
  - `playerConnection.ts:4684`;
  - `congeladoNotice.ts:26`;
  - `moveValidation.ts:353`;
  - `GrupoCompacto.tsx:305`;
  - `App.tsx:4100`;
  - `FichaDoToken.tsx:389`.
- `grupoPorCena.ts:183,196` usa `member`, que é outro tipo. **Não entra.**
- Pegadinha: `congelar.ts:1` importa o tipo `HostWorld` de `net/hostSession`. Só a função vai para `regras/congelado.ts`, como `estaCongelada(t: {congelado?: unknown})`.
- **Testes:**
  - `lib/congelar.test.ts`;
  - `lib/pinTravelers.congelado.test.ts`;
  - `net/hostSession.congelar.test.ts`.

## 3. Camada oculta (só o lado do jogador)
- São 11 cópias à mão em `PlayerView.tsx` e 4 em `PixiCanvas.tsx` (3030, 3044, 3565, 3566).
- **Divergência de propósito:** o mestre usa `contextoDeCamadas(map).mestreVe('chao')`, o mapa v2. O jogador usa a lista antiga, porque `fogFilter.ts:735 ocultasNoRecorte` manda `[]`.
- **Proposta:** `regras/camadas.ts` com `planoVisivel(hidden)` e `paredesVisiveis(walls, hidden)`. Troque **só** no PlayerView: mexer no PixiCanvas muda o minimapa do mestre.
- **Testes:**
  - `player/PlayerView.chavesPorReferencia.test.tsx:372`;
  - `net/hostSession.camadas.test.ts`.

## 4. Ajudante
- **Mestre:** `loansFor` (`hostSession.ts:2857`), usado por `travelCandidates` (`:8387`).
- **Jogador:** `isHelper` (`pinTravelers.ts:87`), que lê o `token.contrato` posto pelo recorte com o mesmo `loansFor`.
- Não diverge hoje. Passa a divergir se alguma das 34 chamadas de `filterMapForPlayer` esquecer o `loansFor`.
- **Proposta:** `regras/ajudante.ts` com `quemPodeIrAFrente<T>(minhas, ehAjudante)`, o "próprias, senão todas" repetido em 4 lugares. O host injeta `loans.has` e o jogador injeta `readContract`.
- **Testes:** `net/hostSession.ajudante{,Viagem,Segue}.test.ts`, `net/hostSession.escolherFichas.test.ts`.

## 5. Veículo (passageira que não dirige)
- **Mestre:** `vehicle.ts:119 ridesWithoutDriving(map, id)`, usado só em `hostSession.ts:8277`.
- **Jogador:** `pinTravelers.ts:135 vaiSemDirigir(token)`, que lê o `aBordo` montado por `fogFilter.ts:5009 aboardOf`.
- A lógica é igual. A recusa também é igual, mas o **texto do motivo diverge**:
  - fichas encostadas = [A congelada, B a bordo]: o mestre diz `congelado` e o cartão diz "A bordo";
  - ninguém encostado: o mestre diz `far` e o cartão diz "A bordo".
- **Proposta:** `regras/veiculo.ts` com:
  - `marcaABordo(map, tokenId)`, que sai do `aboardOf`;
  - `vaiSemDirigir(marca)`.

  O host passa a chamar `vaiSemDirigir(marcaABordo(...))`. Juntar o texto do motivo muda o que o jogador lê: é decisão.
- **Testes:**
  - `lib/pinTravelers.aBordo.test.ts`;
  - `player/playerConnection.veiculo.test.ts`;
  - `stores/veiculo{Jogador,MotoristaViaja}.test.ts`.

  Nenhum testa `ridesWithoutDriving` direto.

## 6. Batalha
O alcance já é um código só: `alcanceDoGolpe`, `foraDasCasas`, `mapaDaMiraDaFicha` e `mudancaDoSelo`. Há 3 divergências reais:
- **Selos de alcance.**
  - A tela usa `carta.selos` cortados: `.slice(0, SELOS_POR_TOKEN_MAX=8)` mais `ehNomeDeSelo` (`vistaDoJogador.ts:596-602`).
  - O host usa `selosQueMudamOAlcance` sem corte (`doGolpe.ts:35`).
  - Com o 9º selo mexendo no alcance, a mira acende uma forma e o host confere outra.
  - Conserto: `regras/batalha/alcance.ts`, com `selosDoAlcance(selos, tokenId)` aplicado antes do corte.
- **Reação de quem rebate (`por`).**
  - Em `BatalhaDoJogador.tsx:526` faltam `reacoesDoJogador`, `reacoesComOBloqueio(naoTecnica)` e `reacoesSemAsSaidasTiradas`. Os três estão no caminho do alvo (`:551-557`) e o host recusa por eles (`stores/batalha/golpe.ts:586-598`).
  - Com Silenciado, o botão fica aceso e o host recusa.
  - Conserto: `regras/batalha/reacao.ts`, com `tecnicasDaReacao(...)` usada pela tela e pelo portão do host.
- **Esquiva.** Não ficou confirmado se `SeloParaJogador` leva os bloqueios que `seloComBloqueio` lê.
- **Testes:**
  - `components/batalha/BatalhaDoJogador.formaAlcance.test.ts`;
  - `lib/batalha/alcance/doGolpe.forma.test.ts`;
  - `linhaDiagonal.test.ts`;
  - `components/batalha/CaixaDeReacao.porPerto.test.tsx`;
  - `lib/batalha/mecanicasAMao.fatiaE.test.ts`.

  Nenhum cobre o 9º selo nem o `por` com Silenciado.

## Ordem
1. alcance;
2. congelado;
3. camada oculta (só o PlayerView);
4. ajudante;
5. veículo;
6. batalha.

## Pontas soltas
- `pinTravelers.ts` não é puro: importa `PIN_TRAVEL_MAX_TOKENS` de `net/protocol` e o tipo de `obstaculosDeObjeto`, que arrasta Pixi, Tauri e zustand. O muro `regras-puras` da guarda pega isso.
- Ninguém conferiu as 34 chamadas de `filterMapForPlayer` uma a uma, nem o caso de `tokenAsVulto`, que perderia o `contrato` e o `aBordo`.
