# lib/daExploracao: as peças da memória do jogador

A memória do que o jogador já viu entra por `lib/exploration.ts`, que é só a
fachada. As peças moram aqui: as primeiras saíram na Fase 3 do plano
(`docs/planos/arrumacao-2026-12/PLANO.md`), o resto em 01/01/2027.

## Regras

- `lib/exploration.ts` continua sendo a porta de entrada: ele reexporta tudo o
  que exportava. Chamador de fora importa de `lib/exploration`, não daqui.
- Nada aqui importa `lib/exploration.ts` (sem ciclo).
- Teste da área: `npx vitest run src/lib/exploration src/net/hostSession.memoriaDaJogadora.test.ts`.

## A memória em blocos (01/01/2027)

- A casa é um quarto de quadrado em qualquer mapa. O bloco tem 64 x 64 casas (16 x 16 quadrados, na grade comum) e só existe se ela
  viu algo nele: a memória cresce com o que ela andou, não com o mapa.
- `Exploration.blocos` é um mapa de chave para 512 bytes, e **nem ele nem o bloco mudam no lugar**. Quem escreve abre a caneta
  (`abrirCaneta`, em `casas.ts`), que copia só o bloco tocado e troca o objeto no fim. Por isso guardar `exp.blocos` é guardar como
  estava, e comparar duas memórias pula os blocos que são o mesmo objeto.
- **O bloco não conta nada a ela.** Bloco sem casa vista não existe na memória nem no fio; a ordem no fio é a do mapa, nunca a da
  andança; a zona oculta e a sala secreta são apagadas antes, casa por casa. Ao criar um caminho novo para o fio, mantenha os três.
- No fio vão só os blocos que mudaram (`remendoDosBlocos.ts`), cada um em texto curto (`textoDoBloco.ts`).
- A página que não avisou que lê blocos recebe o formato de antes (`fioAntigo.ts`, `net/exploradoDeAntes.ts`): o bitset do mapa
  inteiro, com a casa mais grossa no mapa muito grande. A casa grossa só acende se todas as finas dela foram vistas.
- A mesa gravada antes abre igual: `decodeExploration` lê os dois formatos, e `naGradeDoMapa` passa a casa grossa para a fina.

## Módulos

- `formaDaMemoria.ts`: os tipos (`Exploration`, `Casas`, `MemoryRing`, `ExploredWire`), o tamanho do bloco e a chave dele, os tetos (`MAX_CASAS_NO_LADO`, `MAX_MEMORY_VERTICES`, `MEMORY_QUANTUM`; `MAX_EXPLORED_CELLS` é só do formato de antes) e a caixa envolvente.
- `casas.ts`: criar; a caneta que acende, apaga e soma; ler uma casa.
- `contas.ts`: duas memórias lado a lado: as mesmas casas, as que sobram, as em comum, as juntas.
- `mudarDeGrade.ts`: o mapa mudou de tamanho ou de grade (`resizeExploration`), e a memória gravada que entra na grade de agora (`naGradeDoMapa`).
- `contornos.ts`: os contornos lembrados (`rings`): quando um anel de visão é guardado e quando um cobre o outro.
- `geometria.ts`: os trechos de um anel numa linha de casas e as áreas proibidas com a caixa pronta.
- `marcar.ts`: o que ela viu entra (`markRings`, `markAll`, `marcarSoCasas`).
- `esquecer.ts`: o que sai (`forgetBlocked`, `forgetInside`, `forgetOutsideFloor`).
- `somar.ts`: uma memória somada a outra (`mergeExploration`, `mergeExplored`).
- `perguntar.ts`: o ponto, a forma ou a caixa já foi vista; os trechos vistos, linha a linha (`forEachExploredRun`) ou em retângulos (`forEachExploredRect`, menos formas para o desenho).
- `quadras.ts`: as quadras de 4 ou 16 casas com algo visto, para `lib/nevoa/ondeConhece.ts`.
- `dentes.ts`: os dentes da escadinha, para a borda da memória sair lisa.
- `fio.ts`: a memória no fio (`encodeExploration`, `decodeExploration`); `textoDoBloco.ts`, o texto de um bloco; `remendoDosBlocos.ts`, só os que mudaram.
- `contornosNoFio.ts` e `base64.ts`: os contornos, nos campos `rings` e `ringsFar`.
- `fioAntigo.ts`: o bitset do mapa inteiro, lido da mesa antiga e escrito para a página antiga.
