# lib/daExploracao: as peças da memória do jogador

A memória do que o jogador já viu entra por `lib/exploration.ts`, que é só a
fachada. As peças moram aqui: as primeiras saíram na Fase 3 do plano
(`docs/planos/arrumacao-2026-12/PLANO.md`), o resto em 01/01/2027.

## Regras

- `lib/exploration.ts` continua sendo a porta de entrada: ele reexporta tudo o
  que exportava. Chamador de fora importa de `lib/exploration`, não daqui.
- Nada aqui importa `lib/exploration.ts` (sem ciclo).
- Teste da área: `npx vitest run src/lib/exploration`.

## Módulos

- `formaDaMemoria.ts`: os tipos (`Exploration`, `MemoryRing`, `ExploredWire`), os tetos (`MAX_EXPLORED_CELLS`, `MAX_MEMORY_VERTICES`, `MEMORY_QUANTUM`), o tamanho do bitset e a caixa envolvente.
- `casas.ts`: criar e mudar de tamanho; acender, apagar e ler uma casa.
- `contornos.ts`: os contornos lembrados (`rings`): quando um anel de visão é guardado e quando um cobre o outro.
- `geometria.ts`: os trechos de um anel numa linha de casas e as áreas proibidas com a caixa pronta.
- `marcar.ts`: o que ela viu entra (`markRings`, `markAll`, `marcarSoCasas`).
- `esquecer.ts`: o que sai (`forgetBlocked`, `forgetInside`, `forgetOutsideFloor`).
- `somar.ts`: uma memória somada a outra (`mergeExploration`, `mergeExplored`).
- `perguntar.ts`: o ponto, a forma ou a caixa já foi vista; os trechos vistos, linha a linha.
- `dentes.ts`: os dentes da escadinha, para a borda da memória sair lisa.
- `fio.ts`: a memória no fio, em base64 (`encodeExploration`, `decodeExploration`), com os campos `rings` e `ringsFar`.
