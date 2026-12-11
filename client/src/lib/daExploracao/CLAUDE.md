# lib/daExploracao: as peças da memória do jogador

A memória do que o jogador já viu mora em `lib/exploration.ts`. Esta pasta
guarda as peças que saíram dele na Fase 3 do plano
(`docs/planos/arrumacao-2026-12/PLANO.md`), sem mudar comportamento.

## Regras

- `lib/exploration.ts` continua sendo a porta de entrada: ele reexporta tudo o
  que exportava. Chamador de fora importa de `lib/exploration`, não daqui.
- Nada aqui importa `lib/exploration.ts` (sem ciclo).
- Teste da área: `npx vitest run src/lib/exploration`.

## Módulos

- `formaDaMemoria.ts`: os tipos (`Exploration`, `MemoryRing`, `ExploredWire`), os tetos (`MAX_EXPLORED_CELLS`, `MAX_MEMORY_VERTICES`, `MEMORY_QUANTUM`), o tamanho do bitset e a caixa envolvente.
- `fio.ts`: a memória no fio, em base64 (`encodeExploration`, `decodeExploration`), com os campos `rings` e `ringsFar`.
