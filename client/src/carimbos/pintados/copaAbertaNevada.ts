/**
 * COPA ABERTA COM NEVE (22/12/2026): a mesma árvore de tufos separados da `copaAberta.ts`, no inverno. Como lê a 25% de
 * zoom: uma roda torta de almofadas brancas de beira verde-escura, com o vão azulado riscado de galho.
 *
 * Cada tufo leva a sua calota: branca em cima à esquerda, com um degrau azulado na beira de baixo, e as folhas da beira
 * furando a neve.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA } from '../../texturas/meioTermo/moveis/motor'
import { porCopaAberta, type CoresDaCopa } from './_copasAbertas'
import type { NeveDaCopa } from './_copasAbertasTufo'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 4.5
/** Em px do motor (56 por casa): a ponta da folha mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2

const NEVE = rgb('#e4ecf2')
const SOMBRA_DA_NEVE = rgb('#b3c3d1')
const FRIOS: readonly Rgb[] = ['#1f5048', '#265c50', '#2e7060', '#3d7f6d', '#52907d', '#6da291'].map(rgb)
const FRIO: CoresDaCopa = {
  escadas: [FRIOS, FRIOS, FRIOS],
  quente: rgb('#93bdae'),
  casca: { sombra: rgb('#43353c'), meio: rgb('#61505a'), luz: rgb('#857380'), neve: rgb('#dbe4ec') },
  vao: rgb('#1c2c44'),
}

function copa(id: string, nome: string, neve: NeveDaCopa, salto: number): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      porCopaAberta(c, cena, { raio: RAIO, cores: FRIO, salto, neve })
    },
  })
}

/** A calota em quase todos os tufos: só os de baixo, abrigados pelos outros, ficam sem. */
export const carimbo = copa('copa-aberta-nevada', 'Copa aberta com neve', { neve: NEVE, sombra: SOMBRA_DA_NEVE, cobre: [0, 0.74, 0.78], tufos: 99 }, 0)
export const pouca = copa('copa-aberta-nevada-pouca', 'Copa aberta com pouca neve', { neve: NEVE, sombra: SOMBRA_DA_NEVE, cobre: [0, 0.62, 0.66], tufos: 2 }, 3)
export const coberta = copa('copa-aberta-nevada-coberta', 'Copa aberta toda nevada', { neve: NEVE, sombra: SOMBRA_DA_NEVE, cobre: [0.8, 0.88, 0.9], tufos: 99 }, 5)

export const paleta: readonly Rgb[] = [NEVE, SOMBRA_DA_NEVE, ...FRIOS, FRIO.quente, FRIO.casca.sombra, FRIO.casca.meio, FRIO.casca.luz]
