/**
 * PAINEL DE MONITORES (lote M9 da Cidade viva, 28/12/2026): a parede de vigilância: seis telas em duas fileiras no cavalete, cada
 * uma com uma câmera. É onde se descobre quem entrou.
 *
 * As outras versões (sem sinal, desligado, com a mesa do vigia) moram em `versoes/painelDeMonitoresVersoes.ts`.
 */
import { daCamera, MOLDURA, noAparelho, PLASTICO_ESCURO, porTela, type Conteudo } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa } from './formas'
import type { Cena } from './motor'
import type { Fatiador } from './pilhaDeFatias'

/** O mosaico: três telas por duas, com a moldura entre elas. `qual` diz o que cada uma mostra. */
export const mosaico = (qual: (i: number) => Conteudo): Conteudo => (u, v, s) => {
  const [cu, cv] = [Math.min(2, Math.floor(u * 3)), Math.min(1, Math.floor(v * 2))]
  const [du, dv] = [u * 3 - cu, v * 2 - cv]
  if (du < 0.03 || du > 0.97 || dv < 0.045 || dv > 0.955) return
  qual(cu + (1 - cv) * 3)((du - 0.03) / 0.94, (dv - 0.045) / 0.91, s)
}
export const asCameras = mosaico((i) => daCamera([0, 1, 2, 3, 0, 1][i] ?? 0))

/** O cavalete e o painel, com a beira de baixo da tela em `y`. */
export function painel(f: Fatiador, k: number, y: number, mostra: Conteudo): void {
  for (const x of [-38, 38]) {
    bloco(f, caixa((x - 3) * k, (y - 28) * k, (x + 3) * k, (y + 1) * k, 1 * k), 0.4 * k, 3 * k, PLASTICO_ESCURO, k, 8800)
    bloco(f, caixa((x - 1.8) * k, (y - 24) * k, (x + 1.8) * k, (y - 20) * k, 0.6 * k), 3 * k, 40 * k, PLASTICO_ESCURO, k, 8802)
  }
  porTela(f, { x0: -55, x1: 55, y, z0: 14, z1: 72, recuo: 32, espessura: 3, moldura: 1, corpo: MOLDURA, mostra, semente: 8804 }, k)
}

/** 2 x 0,8 casas. */
export function painelSolto(c: ContextoDoMovel, cena: Cena, mostra: Conteudo): void {
  noAparelho(c, cena, [56, 22.4], (k) => caixa(-52 * k, -15 * k, 52 * k, 12 * k, 2 * k), 30, (f, k) => painel(f, k, 17, mostra))
}

export const montarPainelDeMonitores: MontarMovel = (c, cena) => painelSolto(c, cena, asCameras)
