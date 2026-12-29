/**
 * MAPA DE PAREDE (29/12/2026): o mapa grande de quem planeja, visto de frente, na moldura de madeira com cantoneiras de latão: o mar, as ilhas,
 * a quadrícula, as linhas de rumo e a rosa dos ventos. As ilhas saem de um sorteio fixo do desenho: não são lugar de campanha nenhuma.
 *
 * Material: nenhum. O antigo e o de alfinetes moram em `versoes/mapaDeParedeVersoes.ts`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { MAPA_DOS_MARES, pintarMapa, porCantoneiras, type DesenhoDoMapa } from './apoioDaTransmissao'
import { caixa } from './formas'
import type { MaterialDaPeca } from './motor'

export const MOLDURA_DO_MAPA: MaterialDaPeca = { classe: 'madeira', rgb: [0x8a, 0x60, 0x42] }

/** O quadro inteiro. Esticado, ganha mais mapa: a moldura e a rosa continuam do mesmo tamanho. */
export function porMapaDeParede(o: Obra, a: number, b: number, mapa: DesenhoDoMapa): void {
  const fora = caixa(-a + 1, -b + 1, a - 1, b - 1, 1.6)
  o.sombra(fora, 5)
  o.bloco(fora, 0, 3, MOLDURA_DO_MAPA, 1, { bisel: 1.8, contorno: 0.46 })
  o.chapa(caixa(-a + 5, -b + 5, a - 5, b - 5, 0.6), 3.1, [0x7a, 0x74, 0x68], 2, { camada: 2, contorno: 0.4 })
  o.chapa(caixa(-a + 6, -b + 6, a - 6, b - 6, 0.6), 3.2, mapa.mar, 3, { camada: 2, contorno: 0.12, bisel: 0, pincel: pintarMapa({ ...mapa, rosa: [a - 21, b - 20, 11] }) })
  porCantoneiras(o, a - 1.4, b - 1.4, 3.4, 6, 8)
}

export const montarMapaDeParede = naPegada(2.4, 1.4, (o, a, b) => porMapaDeParede(o, a, b, MAPA_DOS_MARES))
