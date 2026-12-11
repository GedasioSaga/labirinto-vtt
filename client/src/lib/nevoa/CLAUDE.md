# lib/nevoa: as peças do recorte do jogador

O recorte do jogador (`lib/fogFilter.ts`) decide o que de um mapa pode ir pela
rede para cada jogador. Esta pasta guarda as peças que saíram dele na Fase 3 do
plano (`docs/planos/arrumacao-2026-12/PLANO.md`), sem mudar comportamento.

## Regras

- `lib/fogFilter.ts` continua sendo a porta de entrada: ele reexporta tudo o
  que exportava. Chamador de fora importa de `lib/fogFilter`, não daqui.
- Nada aqui importa `lib/fogFilter.ts` (sem ciclo). O que depende de
  `filterMapForPlayer` (`planOfWholeMap`, `espiadaPeloPino`) fica no mesmo
  módulo dele: os testes de `net/hostSession.soACena` e `soOQueMudou` contam as
  chamadas de `filterMapForPlayer` pelo `vi.mock` do módulo, e uma chamada que
  passasse a vir de outro módulo mudaria a conta.
- Teste da área: `npx vitest run src/lib/fogFilter src/lib/juntarMundo.fogFilter src/lib/espiar.recorte`.

## Módulos

- `raio.ts`: o raio de visão (número ou por ficha) e as marcas que viajam nele (noite, período, cegas).
- `tiposDaVista.ts`: os tipos do que o recorte recebe e devolve (`PlayerMapView`, `PlayerOnlyView`, `GroupViewer`...).
