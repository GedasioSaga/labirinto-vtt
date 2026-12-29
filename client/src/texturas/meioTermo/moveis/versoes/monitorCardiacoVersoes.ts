/** As versões do MONITOR CARDÍACO (28/12/2026): a 1ª, batendo, é o desenho de `../monitorCardiaco.ts`. */
import { telaApagada } from '../apoioDosAparelhos'
import { comNaTela, telaDoMonitor } from '../monitorCardiaco'
import type { VersoesDesenhadas } from '.'

export const versoesDoMonitorCardiaco = {
  // A linha reta, com a luz do alarme em cima.
  semPulso: comNaTela(telaDoMonitor(() => 0.66), true),
  desligado: comNaTela(telaApagada),
} as const satisfies VersoesDesenhadas
