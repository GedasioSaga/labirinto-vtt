# lib/doBarranco: as peças do barranco

O barranco (a parede de terra que dá parte alta e parte baixa ao mapa) mora em
`lib/barranco.ts`. Esta pasta guarda as peças que saíram dele na Fase 3 do
plano (`docs/planos/arrumacao-2026-12/PLANO.md`), sem mudar comportamento.

## Regras

- `lib/barranco.ts` continua sendo a porta de entrada: ele reexporta tudo o
  que exportava. Chamador de fora importa de `lib/barranco`, não daqui.
- Nada aqui importa `lib/barranco.ts` (sem ciclo).
- Teste da área: `npx vitest run src/lib/doBarranco src/lib/materialDoBarranco src/texturas/meioTermo/barranco src/lib/fogFilter.salaSecretaPassagem`.

## Módulos

- `medidas.ts`: as medidas do protótipo (quadrado, espessura, rolo da ponta, risco mínimo, vista), os modos da ferramenta, a escala pela grade, a altura do risco e a chave do quadrado alto.
- `leitura.ts`: o barranco do arquivo (`lerBarranco`, item torto sai), o barranco vazio e o mapa com barranco.
- `curvas.ts`: as contas de curva (Chaikin, reamostrar, ponto mais perto num trecho) com pontos `[x, y]` ou `[x, y, t]`.
- `caracterizacao.test.ts`: prende a leitura, o vazio, as medidas e a geometria de antes da partida.
