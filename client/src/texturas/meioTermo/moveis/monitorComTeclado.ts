/**
 * MONITOR COM TECLADO (lote M9 da Cidade viva, 28/12/2026): o computador que se põe em cima de qualquer mesa: a tela no pé
 * redondo, o teclado claro e o mouse. Quem já quer a mesa junto usa a Mesa com computador.
 *
 * As outras versões (desligado, dois monitores) moram em `versoes/monitorComTecladoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { janelas, MOLDURA, noAparelho, PLASTICO_CLARO, PLASTICO_ESCURO, porFio, porMouse, porTeclado, porTela, type Conteudo } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, elipse, uniao } from './formas'
import type { Cena } from './motor'
import type { Fatiador } from './pilhaDeFatias'

export const TECLA: Rgb = [0x9c, 0x9c, 0x98]

/** O monitor no pé, com o meio em x = 0 e a tela de `-meia` a `meia`. */
export function monitorNoPe(f: Fatiador, meia: number, mostra: Conteudo, k: number, semente: number): void {
  bloco(f, elipse(0, -5 * k, 9 * k, 5.4 * k), 0.4 * k, 2 * k, PLASTICO_ESCURO, k, semente)
  bloco(f, caixa(-2.4 * k, -8 * k, 2.4 * k, -5 * k, 0.6 * k), 2 * k, 12 * k, PLASTICO_ESCURO, k, semente + 2)
  porTela(f, { x0: -meia, x1: meia, y: 0.4, z0: 6, z1: 34, recuo: 17, espessura: 2, moldura: 1.3, queixo: 2, corpo: MOLDURA, mostra, semente: semente + 4 }, k)
}

/** 0,9 x 0,7 casa. */
export function comUmMonitor(c: ContextoDoMovel, cena: Cena, mostra: Conteudo): void {
  noAparelho(c, cena, [25.2, 19.6], (k) => uniao(elipse(0, -5 * k, 10 * k, 6 * k), caixa(-20 * k, 6 * k, 12 * k, 17 * k, 1 * k)), 5, (f, k) => {
    porFio(f, [[17, 7.4], [18.6, 2], [14, -6]], k, 8440)
    monitorNoPe(f, 23.6, mostra, k, 8442)
    porTeclado(f, [-21, 6, 12, 17.4], 0.4, k, PLASTICO_CLARO, TECLA, 8450)
    porMouse(f, 18, 11.4, k, PLASTICO_CLARO, 8452)
  })
}

export const montarMonitorComTeclado: MontarMovel = (c, cena) => comUmMonitor(c, cena, janelas)
