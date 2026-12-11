# lib/doRelevo: as peças do relevo do mapa

O relevo do mapa (luz, sombra no mar, fronteiras, divisas pintadas e a parede
do penhasco) mora em `lib/relevo.ts`. Esta pasta guarda as peças que saíram
dele na Fase 3 do plano (`docs/planos/arrumacao-2026-12/PLANO.md`), sem mudar
comportamento.

## Regras

- `lib/relevo.ts` continua sendo a porta de entrada: ele reexporta tudo o que
  exportava. Chamador de fora importa de `lib/relevo`, não daqui.
- Nada aqui importa `lib/relevo.ts` (sem ciclo).
- Teste da área: `npx vitest run src/lib/relevo src/lib/penhasco.relevo src/lib/penhasco.altura src/pixi/drawRelevo src/pixi/relevoRaster`.

## Módulos

- `ajustes.ts`: todos os números do relevo (`AJUSTE_DO_RELEVO`, `AJUSTE_DAS_DIVISAS`, `AJUSTE_DO_PENHASCO`, lado do protótipo, teto da textura), a altura e a cor da parede do penhasco e a mistura de cor.
- `tipos.ts`: os tipos do plano (`PlanoDoRelevo`, `Segmento`, `RetanguloDeMundo`), o que o jogador conhece (`ConhecidoDoRelevo`) e a cadeia da costa.
- `consulta.ts`: o polígono preparado para muitas perguntas "está dentro?" (por faixas), a caixa dos pontos, o ponto finito e as oito direções em volta.
- `perfilDoPenhasco.ts`: a costa emendada em cadeias (`cadeiasDaCosta`), a altura da parede ao longo dela (`perfilDoPenhasco`) e o "o jogador conhece este ponto?" (`conheceNoRelevo`).
