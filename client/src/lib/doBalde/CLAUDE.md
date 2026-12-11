# lib/doBalde: as peças do balde de tinta do Pincel

O balde de tinta do Pincel mora em `lib/baldeDeTinta.ts`. Esta pasta guarda as
peças que saíram dele na Fase 3 do plano
(`docs/planos/arrumacao-2026-12/PLANO.md`), sem mudar comportamento.

## Regras

- `lib/baldeDeTinta.ts` continua sendo a porta de entrada. Chamador de fora
  importa de `lib/baldeDeTinta`, não daqui.
- Nada aqui importa `lib/baldeDeTinta.ts` (sem ciclo).
- Teste da área: `npx vitest run src/lib/baldeDeTinta`.

## Módulos

- `costuraDosBuracos.ts`: o "buraco de fechadura" que costura cada buraco no anel de fora (`juntarBuracos`), para o polígono de um anel só pintar em volta dele.
