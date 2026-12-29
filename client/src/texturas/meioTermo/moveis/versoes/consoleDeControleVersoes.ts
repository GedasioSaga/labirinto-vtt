/** Os outros CONSOLES DE CONTROLE: o desligado, de tela escura e alavancas para baixo, e o de metal claro, da base. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { CHAPA, CHAPA_CLARA } from '../apoioDaTransmissao'
import { montarConsoleDesligado, porConsole } from '../consoleDeControle'
import type { VersoesDesenhadas } from '.'

export const versoesDoConsoleDeControle = {
  desligado: montarConsoleDesligado,
  deMetal: naPegada(2, 0.9, (o) => porConsole(o, { corpo: CHAPA_CLARA, painel: CHAPA, metal: [0xb8, 0xbc, 0xbc], ligado: true })),
} as const satisfies VersoesDesenhadas
