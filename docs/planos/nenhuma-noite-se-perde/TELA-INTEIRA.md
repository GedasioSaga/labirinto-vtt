# Item 5: tela inteira reenviada

**PLANO: tela inteira reenviada (51 para até 18 em 140 passos)**
Só leitura: nenhum teste, build, tsc, navegador ou medição rodou. "Provado" = li no código ou em medida já guardada. "Conta" = estimativa minha. Caminhos a partir de `C:\dev\labirinto\client\src\`.

**Resumo:** a causa dos 33 a mais é `partyTokens` (os ids das fichas de colega com rosto), que viaja fora do remendo. O conserto é levar a lista inteira no remendo, só para página que avisa que sabe ler. Não reabre segredo. Minha conta é de 0 a 6 telas inteiras no mapa de 124. No mapa de 1.321 o peso é outra coisa: o contorno da visão.

## 1. O caminho hoje
- **Monta:** `net/sessao/recorteNaSessao.ts:177` (`snapshotFor`). `partyTokens` nasce na 333, já sem `fichasSemDono` (vulto e disfarce).
- **Separa em dois:**
  - `contentOf` (`net/telaEnviadaNoHost.ts:139`) é o que o remendo leva: mapa, visão, explorado, fichas próprias, portas por atravessar, olhares, ondas, alto, caminhos.
  - `extrasOf` (157) é o resto, num JSON só: `partyTokens, batalha, hazards, sceneName, place, places, gatilhos, andares, luz, glimpses, elsewhere, peek, waiting`.
- **Decide:** `messageFor` (`recorteNaSessao.ts:581-602`). Extras diferentes = tela inteira (594). Senão, `diffView` (`net/viewPatch.ts:545`).
- **Jogador:** `player/conexao/despachoDaTela.ts:35-74` lê a inteira (`partyTokens` na 51). `telaDoMestre.ts:213` (`applyPatch`) remonta e repete a lista velha de `ctx.state` (267). Base errada ou remendo que não encaixa pede `view.resync` (217, 222, 239, 244, 255).

## 2. O que vira tela inteira
1. Sem tela anterior (entrada, espera, `forgetSentView`): `recorteNaSessao.ts:592`.
2. Qualquer campo dos extras mudou: 594.
3. Um campo de topo do mapa sumiu: `viewPatch.ts:239` devolve `null`, e a 597 manda a inteira. Candidatos: `vistaDosMoveis`, `perigos`, `camadasDoJogador`, água, texturas.
4. Conexão que não avisou `view.patches`, ou tela menor que 16.384 caracteres: 600.
5. O jogador pediu `view.resync`, e o host não tem mais a tela dele ou caiu num dos casos acima.

**Correção:** `viewPatch.ts:371-374` NÃO manda a tela inteira. Manda inteira só aquela lista, dentro do remendo.

**Nos 140 passos do mapa de 124** (`tmp/consertos-0639/diag/tipos.log`):
- As telas inteiras impressas só têm, nos extras, `partyTokens`, `place` e `places`. Os dois últimos não mudam sem trocar de cena.
- Nos 4 passos impressos em que os lados divergiram, o mesmo passo foi remendo do outro lado. Logo o mapa cabia no remendo e o motivo só pode ser a lista. Isso vale até para 2 das 18 antigas (colega saindo da vista).
- Nos campos que diferiram nos 5 mapas também não aparece `glimpses`, `andares`, `hazards` nem `elsewhere`.

**Mapa de 1.321, os 233 KB** (a medida soma as 4 conexões no passo, sem gzip):
- Quase tudo é `vision` de quem andou, não uma tela inteira. `lib/visibility.ts:80-96` põe 64 + 6 pontos por parede ao alcance: com 720 paredes são 4.384 pontos. `viewPatch.ts:550` manda a visão inteira, com casas decimais cheias.
- Conta: ~46 caracteres por ponto = ~200 KB. Medido: mínimo de 192 KB, a maioria dos passos entre 190 e 210 KB. Os picos de 570 a 976 KB são as telas inteiras somadas.
- Falta confirmar com bytes por campo (fatia 3). Encolher isso (arredondar, tirar pontos alinhados) não entra na meta 5. **Recomendo anotar na fila.**

## 3. O conserto mínimo
- **`viewPatch.ts`:** `partyTokens?: string[]` em `PlayerViewContent` e `ViewPatch`. Entra em `diffView`, `applyViewPatch` e `isEmptyViewPatch` no molde de `porAtravessar`: lista inteira, `[]` viaja, ausente = a mesma de antes.
- **`telaEnviadaNoHost.ts`:** a lista entra em `contentOf` (`?? []`) e sai de `extrasOf`.
- **Aviso de capacidade (recomendado):** a página manda `{ type: 'view.patches', grupo: true }`.
  - `patchClients` vira `Map<string, { grupo: boolean }>`.
  - Em `messageFor`: se `patch.partyTokens` existe e a conexão não avisou `grupo`, vai a tela inteira, como hoje.
  - **Aba antiga com mestre novo:** sem o aviso, comportamento idêntico ao atual. Sem essa trava ela ignoraria o campo, e o "Dar a…" continuaria listando o colega que virou vulto.
  - **Página nova com mestre antigo:** o `parsePlayerMessage` descarta campo a mais (`protocol.test.ts:175` já prova).
- **Leitor (`telaDoMestre.ts`):** `opcional('partyTokens', data.partyTokens, comoLeitor(isStringList)) ?? ctx.state.partyTokens ?? []`. Ausente ou torto = a de antes, com aviso no console (regra do `player/CLAUDE.md`). Na tela inteira, torto continua `[]`.
- **Conserto que tem de ir junto:** `applyPatch` passa `{}` como lugares (270). Hoje o primeiro remendo já apaga `state.place` e congela a miniatura em "Lugares"; com menos telas inteiras isso piora. Passar `{ place: ctx.state.place }`. Custo: refazer a miniatura a cada remendo; conferir na medida do jogador.

Rejeitados:
- entra/sai da lista em vez da lista inteira: criaria um "quem saiu" e depende da base;
- o jogador deduzir a lista: reabriria o segredo;
- segurar a troca com folga de distância: lista errada na tela.

## 4. Segredo
- Nada novo é contado. Vai a mesma lista final, filtrada na mesma linha 333, na mesma ordem (a das fichas do mapa) e na mesma mensagem que muda a ficha.
- Quem saiu só se sabe comparando com a lista anterior, e a tela inteira já permite isso. Com lista de entra/sai, um id que ele nunca teve poderia escapar; com a lista inteira, não.
- O vulto sai com o id real da ficha. Isso é o achado B de `VAZAMENTOS-2.md`, anterior; este plano não melhora nem piora.

**Teste, em `player/playerConnection.grupoNoPatch.test.ts` (novo):**
- Duas mesas iguais (mesma semente e relógio), 4 jogadores com `createPlayerConnection` de verdade. Na segunda, o socket engole o `view.patches`, então só chegam telas inteiras.
- A cada passo, `getState()` dos 4 tem de ser igual nas duas (menos `rev`), incluindo `partyTokens`, `place` e `places`.
- Roteiro: cruzar a metade do raio nos dois sentidos, sair e voltar à vista, nome público trocado, vazio e desfeito, ficha dada e tirada de outro jogador, ordem das fichas trocada, batalha ligada, um remendo perdido.
- Também cobrar, no texto cru, que a lista nunca tem id de vulto ou disfarçado, e que o cruzamento veio como `patch`.

## 5. Contar de novo
O contador existe, mas só em `tmp/consertos-0639/diag/tipos.cjs`, fora do git. É o `client/desempenho/acoes/recorte-puro.cjs` com uma conta de tipos. Os 140 passos são 2 lugares × (10 de aquecimento + 60), com 4 jogadores; a conta soma as 4 conexões e deixa fora a primeira tela.

Entrada: `%TEMP%\labirinto-desempenho\mapas\p124\map.json` (cópia, já existe) e os dois pacotes em `...\lados\`. O "antes" (4f087afb4) está pronto. O "depois" é de 86030fd06 e o roteiro vai recusá-lo, porque o commit mudou.

Depois da suíte, da raiz:
```
node scripts/pesado.cjs -- node client/desempenho/acoes/preparar.cjs --builds --lados depois
node scripts/pesado.cjs -- node tmp/consertos-0639/diag/tipos.cjs --mapas 124
```
- O resultado está na linha JSON final: `snapshot` de cada lado. O "antes" tem de dar 18 de novo: é a prova de que a régua é a mesma.
- Rodar uma vez ANTES do conserto, para ver 51 no código de hoje.
- **Armadilha:** o roteiro avisa `view.patches` sem `grupo` (linha 104). Sem mudar isso, continuaria dando 51 depois do conserto.
- O build exige 8 GB livres (há 12,3) e a medida espera a CPU abaixo de 20%.

## 6. A meta
- 18 é alcançável sem reabrir segredo, porque parte das próprias 18 era a lista. Conta: **0 a 6** no mapa de 124. Nos 120 passos com bytes guardados, só 3 (153, 179 e 53 KB, iguais nos dois lados) podem ter outra causa; os 20 de aquecimento eu não vejo.
- Só depende de `partyTokens` ser o motivo também das telas que o log não imprimiu. Se passar de 18, a segunda tentativa é o motivo 3 (campo do mapa que some): um campo aditivo com os nomes que saíram, atrás do mesmo aviso de capacidade. Escolher só depois de ver o motivo contado.
- Nos outros mapas (68, 21 e 16) deve cair também, sem número prometido.

## 7. Fatias (1 escritor, em sequência, 1 commit cada; agente `programador`)

**Fatia 1: o jogador aprende a ler**
- Arquivos: `net/viewPatch.ts`, `player/conexao/telaDoMestre.ts`, `player/conexao/socketEVoltaDeQueda.ts:291`, `net/protocolo/mensagensDoJogador.ts:87`, `net/protocolo/leitorDoJogador.ts:333` (aceita só `grupo === true`), `net/protocolo/versaoDoProtocolo.ts:214`.
- Vermelhos:
  - `viewPatch.test.ts`: lista que muda, esvazia e não muda;
  - `playerConnection.leitorTolerante.test.ts`: remendo com a lista, ausente e torta;
  - `playerConnection.lugares.test.ts`: `place` sobrevive a um remendo.
- Ajuste esperado, por contrato: `playerConnection.test.ts:99` e `:337`, `pacoteComprimido.test.ts:88` e `:94`, `fioDasSpecs.test.ts:127`.
- Vizinhos: `protocol.test`, `protocol.caracterizacao`, `playerConnection.soOQueMudou`, `lugares-convivencia`, `itemPegavel`, `troca`, `visaoDeTeste/`.

**Fatia 2: o mestre passa a mandar**
- Arquivos: `net/telaEnviadaNoHost.ts`, `net/sessao/recorteNaSessao.ts` (53, 576, 593-601), `rotaNaSessao.ts` (31, 139), `estadoNaSessao.ts:451`, `entradaNaSessao.ts:97`, comentário em `protocolo/todasAsMensagensDoMestre.ts:60`, `net/CLAUDE.md`.
- Vermelhos:
  - o teste da seção 4;
  - `hostSession.soOQueMudou.patch.test.ts`: colega cruza a metade do raio, sai `patch` com a lista nova; e a conexão SEM `grupo` recebe a inteira (este nasce verde, é a trava da aba antiga; provar invertendo a condição).
- Vizinhos: `hostSession.vultoSemDono`, `apontarFichaSemDono`, `vulto`, `zonaOculta` (a Ana de lá passa a avisar `grupo: true`), `terrenoAlto`, `recorteComCache`, `exploradoIncremental`, `soOQueMudou`, `companheiros`, `itemPegavel`, `esconderSe`, `caravana`, `reconexao`, `custoCom7`, `lib/fogFilter`. Os `telaDe` dos testes ganham `partyTokens`.

**Fatia 3: a conta fica no repositório**
- Arquivos: `client/desempenho/acoes/recorte-puro.cjs`, `mesa.cjs:227`, `preparar.cjs`, `comum.cjs:19`.
- Pôr no `recorte-puro.cjs`: telas inteiras e remendos por lado, o motivo de cada inteira e os bytes por campo. O motivo sai sem tocar em produção: comparar os extras desta inteira com os da inteira anterior da mesma conexão; iguais = campo do mapa que sumiu. Só números e nomes de campo, nunca id ou nome.
- `--saida 0.6.40`: hoje ele grava por cima de `docs/desempenho/0.6.39/`. E `--so-recorte` no `preparar.cjs`, para pular o build do Vite.
- Vermelho: 18 e 51 antes da fatia 2. Verde: 18 e até 18.

**Fechamento:** `rtk proxy npx tsc --noEmit`, `node scripts/guarda-do-codigo.cjs`, os vizinhos, e a conta nos mapas 124, 152, 240 e 442. Um `auditor-seguranca` lê só o diff da fatia 2.

## Riscos
- Esquecer o `grupo` em um cliente de medida: o número não cai e parece que falhou. O motivo contado mostra na hora.
- `Map` no lugar de `Set` em `patchClients`: o `tsc` aponta quem faltou.
- Miniatura refeita a cada remendo pesar no jogador: ver `medir-acoes.cjs --acao andar --mapas 1321`. Se pesar, refazer só quando paredes, chão ou explorado mudarem de referência.

**Próximo passo:** `programador`, fatia 1, depois que a suíte acabar (~0h50), começando por reproduzir 18 e 51 com os dois comandos da seção 5.
