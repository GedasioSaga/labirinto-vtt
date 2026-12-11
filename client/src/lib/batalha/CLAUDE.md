# client/src/lib/batalha: as regras da batalha One Piece

## O que mora aqui
Lógica pura da batalha do sistema padrão (One Piece). Não tem tela, rede nem store. São 138 arquivos de código.
- `combate.ts` (1.791): os tipos do golpe, da reação, do contra-ataque e do estado de combate de cada personagem.
- `golpe.ts` ⚠ (2.261): o golpe lançado (`ContextoDoGolpe`, `GolpeLancado`, `partesSeguintes`).
- Turnos e ordem: `turnos.ts`, `ordemDosAlvos.ts`, `foraDaVez.ts`.
- Reação e esquiva: `reacao.ts`, `reacaoComTecnica.ts`, `disputa.ts`, `disputaNoUso.ts`.
- Área, mira e alcance: `area.ts` (`LadoDaMira`), `alcance/` (casas, forma, quem entra), `alcanceDoCartao.ts`, `alcanceNoCampo.ts`, `zona.ts`.
- Recursos e efeitos: `passivas.ts`, `selos.ts`, `condicoes.ts`, `transformacao.ts`, `invocacao.ts`, `agarrao.ts`, `judge.ts`, `equipes.ts`, `recursosDaBatalha.ts`.
- `registro.ts` (1.398): as linhas do registro e o que o jogador pode desfazer.
- `vistaDoJogador.ts` (1.401): o recorte que o jogador vê (`CartaParaJogador`...). É o par de `lib/fogFilter.ts` na batalha.
- O construtor de mecânicas:
  - `mecanica/`: a técnica montada por peças, gravada no cartão (`CartaoDaFicha.mecanica`, com `versao`). Arquivos: `pecas.ts`, `modelo.ts`, `resumo.ts`, `conversao/`;
  - `mecanicasAMao.ts`: as fichas antigas programadas à mão, uma tabela por `cartaoId`;
  - `requisitos/`: os "só se" e os gastos.
- Salvar: `batalhaSalva.ts` e `batalhaSalvaNoDisco.ts`.
- `ensaio/`: o ensaio de item e técnica.

## O que NÃO mora aqui
- Estado vivo da batalha: fica em `stores/batalhaFabrica.ts` e `stores/batalha/`.
- Mensagens e validação de rede: ficam em `net/protocoloDaBatalha.ts` e `net/batalhaNoHost.ts`.
- Telas: ficam em `components/batalha/` e `batalhaJanela/`.
- A batalha Dragon Ball: fica em `lib/dbt/`, e quem escolhe o sistema é `lib/motores.ts`.
- As lutas automáticas e o balanceador: ficam em `lib/treino/` e `lib/laboratorio/`. Eles **leem** daqui.

## Imports
- Pode importar outros arquivos de `lib/` e `types/`.
- **Exceções de hoje.** Elas quebram o muro quando a regra for para `regras/`:
  - 5 arquivos importam `type Point` de `pixi/world` (`blocos.ts`, `ferramentasDoJogador.ts`, `medicao.ts`, `movimentoEmBatalha.ts`, `previaDoPasso.ts`);
  - `batalhaSalva.ts` e `batalhaSalvaNoDisco.ts` importam tipos de `stores/`.
  - Não crie outras.
- Nunca React, `pixi.js`, `net/` ou store com valor (hoje: zero).
- Quem importa daqui:
  - o mestre (stores, `net/batalhaNoHost.ts`, `components/batalha/`);
  - a página do jogador;
  - **o site do Lobby** (`lobby-site/dados/fioDaLuta.ts`, `telas/luta/`, `telas/treino/`).

## Plano de corte (Fase 2, item 1, e Fase 3, item 3)
- **Fase 2:** alcance, mira, esquiva e reação vão para `client/src/regras/`, para o site do jogador e o app usarem a mesma conta. Cada regra ganha o teste "mestre e jogador dão o mesmo resultado".
  - Feito (item 6): os selos de alcance (`mudancaDoSelo`, `selosDoAlcance`), o corte dos selos da carta e a caixa REAÇÃO moram em `regras/batalha/` (veja o `CLAUDE.md` de lá). `doGolpe.ts` e `vistaDoJogador.ts` importam de lá.
- **Fase 3:** `golpe.ts` é o primeiro, com 40 consertos em 60 dias.
- Depois vêm os outros acima de 1.000 linhas: `mecanica/pecas.ts` (2.336), `mecanica/modelo.ts` (2.335), `mecanicasAMao.ts` (2.320), `combate.ts` (1.791), `vistaDoJogador.ts` (1.401), `registro.ts` (1.398) e `mecanica/resumo.ts` (1.211).
- O passo a passo de cada pedaço:
  1. Teste de caracterização.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- 92 arquivos de teste aqui. Um arquivo: `cd client; npx vitest run src/lib/batalha/foraDaVez.test.ts`. A pasta: `npx vitest run src/lib/batalha/`.
- **Teste de caracterização pronto:** `src/lib/treino/lutaAutomatica.igual.test.ts` confere o hash de 20 sementes de lutas inteiras (projeto `lento`, de 50 a 100 s). Se mover código daqui mudar o hash, mudou regra.
- Fichas de teste: `fichasDaFatia{B..F}.testkit.ts` e `batalha.fixture.ts`.
- e2e: os specs `lab-*.spec.ts` (laboratório), `b*-*.spec.ts` (balanceador), `mesa-trava-da-mira-em-janela.spec.ts` e `task-jornada-alvos-do-golpe.spec.ts`.

## Pegadinhas reais
- **Mudança aqui chega ao site do Lobby.** Publique o app e o site juntos (`scripts/publicar-versao.cjs` faz os dois).
- **Toda mecânica nova entra no balanceador** (`lib/treino/balanceador.ts`, menu "o que considerar"). Efeito novo vira opção liga/desliga com valor, nunca embutido na peça.
- **Duas fontes de mecânica.** `mecanica/` (montada no editor) e `mecanicasAMao.ts` (fichas antigas) convivem. `mecanicasAMao.ts` só passa parâmetros às funções gerais (`disputa.ts`...). Por isso, mudar uma função geral muda também as fichas antigas: rode os `mecanicasAMao.*.test.ts`.
- **A vista do jogador é recorte, não cópia.** `net/batalhaNoHost.ts` manda ao jogador o que `vistaParaJogador`/`efeitosParaJogador` devolvem, com os tipos de `net/protocoloDaBatalha.ts`. Campo novo no estado só chega ao jogador se entrar nos dois.
