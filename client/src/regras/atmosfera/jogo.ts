/** O QUE A ATMOSFERA MUDA NO JOGO (31/12/2026): a visão, o escuro, o passo e o dano do raio. Tudo desligado de fábrica. Quem aplica é o host. Pura. */
import { VISAO_DA_NOITE } from '../../lib/periodo'
import type { MapData, Periodo, RegionPoint, Token } from '../../types/map'
import type { JogoDaAtmosfera, RaioQueFere } from '../../types/mapa/atmosfera'
import { pisoDe } from '../../lib/pisos'
import { criarTesteDoCeuAberto } from './altos'
import { LIMITES_DO_JOGO } from './limites'

export const RAIO_QUE_FERE_PADRAO: Readonly<RaioQueFere> = { dano: LIMITES_DO_JOGO.dano.padrao, casas: LIMITES_DO_JOGO.casas.padrao }

/** O raio de visão (px) com a atmosfera: a visão que sobra e a noite de mentira. Nunca menos que uma casa, nem mais do que era. */
export function visaoComAtmosfera(raio: number, jogo: JogoDaAtmosfera | undefined, periodo: Periodo, grid: number): number {
  if (jogo === undefined || !(raio > 0)) return raio
  const noEscuro = jogo.escuro === true && periodo !== 'noite' ? VISAO_DA_NOITE : 1
  const sobra = raio * noEscuro * (jogo.visao ?? 1)
  return Math.min(raio, Math.max(grid, sobra))
}

/** Quem o raio pega: a até `casas` do ponto, no mesmo piso e a céu aberto. */
export function quemORaioPega(map: MapData, ponto: RegionPoint, piso: number, { casas }: Pick<RaioQueFere, 'casas'>): Token[] {
  const aberto = criarTesteDoCeuAberto(map, piso)
  const perto = (casas + 0.5) * map.grid
  return map.tokens.filter((t) => pisoDe(t) === piso && Math.max(Math.abs(t.x - ponto.x), Math.abs(t.y - ponto.y)) <= perto && aberto(t))
}
