/**
 * COPA GRANDE COM NEVE (22/12/2026): a mesma árvore da `copaGrande.ts`, com as mesmas massas e o mesmo rasgo, no
 * inverno. Como lê a 25% de zoom: placas brancas de beira rendada em cima de uma massa azul-esverdeada escura.
 *
 * Quatro camadas, de baixo para cima: o escuro azul-petróleo atrás de tudo, as folhas azul-marinho da beira, as
 * verde-azuladas da massa e a neve.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { FECHADAS, type Arvore } from './_copasGrandes'
import { placasDeNeve, type NeveDaCopa, type PlacasDeNeve } from './_copasGrandesNeve'
import { porCopaGrande, type CoresDaCopaGrande } from './_copasGrandesPintor'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 6
const RAIO = (CASAS * 56) / 2
/** O raio da copa verde, em que as medidas da folha foram tomadas. */
const PORTE = CASAS / 5.5

const FRIO: CoresDaCopaGrande = {
  escada: ['#1f5048', '#265c50', '#2e7060', '#3b7d6b', '#4d8c7a', '#639b89', '#7bad9c'].map(rgb),
  quente: rgb('#93bdae'),
  beira: [rgb('#234c58'), rgb('#32666b')],
  fundo: rgb('#1a3440'),
  casca: { sombra: rgb('#463c3e'), meio: rgb('#675a59'), luz: rgb('#8d807c'), neve: rgb('#dbe4ec') },
  vao: rgb('#1c2c44'),
}
/** Até onde o escuro é levantado: o azul-marinho da beira. */
const PISO_FRIO: Rgb = [0x20, 0x46, 0x50]

const TONS: NeveDaCopa['tons'] = [rgb('#eff3f5'), rgb('#e4ecf2'), rgb('#cedae5'), rgb('#b2c3d3'), rgb('#93aabf')]
/** A neve velha do degelo: molhada, mais azul. */
const TONS_DO_DEGELO: NeveDaCopa['tons'] = [rgb('#d8e4ee'), rgb('#c3d5e4'), rgb('#a9c1d5'), rgb('#8dabc4'), rgb('#7693ae')]

type NoLugar = (arvore: Arvore, semente: number, giro: number) => NeveDaCopa['segura']

function copa(id: string, nome: string, segura: NoLugar, tons = TONS, rolo = 4): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3.5,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_FRIO
      porCopaGrande(c, cena, {
        raio: RAIO,
        cores: FRIO,
        plano: FECHADAS[c.semente % FECHADAS.length],
        espelho: c.semente >= FECHADAS.length,
        neve: (arvore, semente, giro): PlacasDeNeve => placasDeNeve(arvore, semente, PORTE, { segura: segura(arvore, semente, giro), tons, rolo }),
      })
    },
  })
}

/** Quanto o ponto está para o lado da luz, de -1 a 1. */
const paraALuz = (x: number, y: number): number => (x * LUZ_X + y * LUZ_Y) / RAIO

/** Metade da copa: uma placa no alto de cada lóbulo, e umas juntas. */
export const carimbo = copa('copa-grande-nevada', 'Copa grande com neve', () => (_x, _y, altura) => altura - 0.49)

/** Um terço, do lado de onde o vento trouxe: gira com a árvore. */
export const pouca = copa('copa-grande-nevada-pouca', 'Copa grande com pouca neve', (_arvore, _semente, giro) => {
  const [vx, vy] = [Math.cos(giro - 2.2), Math.sin(giro - 2.2)]
  return (x, y, altura) => 0.5 * altura + (1.1 * (x * vx + y * vy)) / RAIO - 0.62
})

/** Quase toda: o verde só sobra na beira de baixo. */
export const coberta = copa('copa-grande-nevada-coberta', 'Copa grande toda nevada', () => (x, y, altura) => 0.8 * altura + 0.6 * paraALuz(x, y) - 0.02)

/** O degelo: poucas placas velhas, cada uma num lóbulo. */
export const degelo = copa(
  'copa-grande-nevada-degelo',
  'Copa grande no degelo',
  ({ lobulos }, semente) => {
    const sorte = sorteioDaPeca(semente, 12700)
    const placas = lobulos
      .map((l, i) => ({ l, vez: sorte(i, 1) }))
      .sort((a, b) => a.vez - b.vez)
      .slice(0, 3)
      .map(({ l }) => l)
    return (x, y) => 0.55 - Math.min(...placas.map((l) => Math.hypot(x - l.x, y - l.y) / l.raio))
  },
  TONS_DO_DEGELO,
  2.6,
)

export const paleta: readonly Rgb[] = [...FRIO.escada, FRIO.quente, ...FRIO.beira, ...TONS, ...TONS_DO_DEGELO, FRIO.casca.sombra, FRIO.casca.meio, FRIO.casca.luz]
