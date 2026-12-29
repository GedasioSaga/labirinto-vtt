/** As versões do MONITOR CARDÍACO (28/12/2026): a 1ª, batendo, é o desenho de `../monitorCardiaco.ts`. */
import { telaApagada } from '../apoioDosAparelhos'
import { comNaTela, telaDoMonitor } from '../monitorCardiaco'
import type { VersoesDesenhadas } from '.'

export const versoesDoMonitorCardiaco = {
  // A linha reta é da luz do objeto; aqui só a lâmpada do alarme em cima.
  semPulso: comNaTela(telaDoMonitor, true),
  desligado: comNaTela(telaApagada),
} as const satisfies VersoesDesenhadas
