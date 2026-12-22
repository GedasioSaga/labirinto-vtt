/**
 * COPA ABERTA COM NEVE (22/12/2026): a mesma árvore de tufos separados da `copaAberta.ts`, no inverno. Como lê a 25% de
 * zoom: uma roda torta de montes brancos com a beira de baixo verde-escura, e o vão azulado riscado de galho.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { porCopaNoInverno, type CopaNoInverno, type CoresDoInverno } from './_copasAbertasNeve'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 4.5
/** Em px do motor (56 por casa): a ponta da folha mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2

/** O escuro mais fundo, entre o da folha e o da casca: com o da folha, a beira do galho saía com um fio verde. */
const PISO = rgb('#34433f')
const INVERNO: CoresDoInverno = {
  folhas: ['#1f5048', '#265c50', '#2e7060', '#3d7f6d', '#52907d', '#6da291'].map(rgb),
  quente: rgb('#93bdae'),
  // A casca da árvore nua cinza e a neve da copa grande: as três ficam no mesmo mapa.
  casca: { escada: ['#423b33', '#564e43', '#756b59', '#968a72', '#b8ad95'].map(rgb) },
  neve: [rgb('#eff3f5'), rgb('#e4ecf2'), rgb('#cedae5'), rgb('#b2c3d3'), rgb('#93aabf')],
  vao: rgb('#1c2c44'),
}

function copa(id: string, nome: string, neve: Omit<CopaNoInverno, 'raio' | 'cores'>): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO
      porCopaNoInverno(c, cena, { raio: RAIO, cores: INVERNO, ...neve })
    },
  })
}

/** Um monte em cada tufo; nos de baixo, abrigados pelos outros, um menor. */
export const carimbo = copa('copa-aberta-nevada', 'Copa aberta com neve', {
  salto: 0,
  segura: ({ tufo, altura, paraALuz }) => altura + 0.8 * paraALuz - (tufo.andar === 0 ? 0.8 : 0.64),
})

/** Uma mancha só, nos tufos do lado de onde o vento trouxe a neve. */
export const pouca = copa('copa-aberta-nevada-pouca', 'Copa aberta com pouca neve', {
  salto: 3,
  segura: ({ altura, paraALuz, noVento }) => altura + 0.8 * paraALuz + 1.5 * noVento - 1.4,
})

/** Todos os tufos cobertos: do verde, só um fio na beira de baixo. */
export const coberta = copa('copa-aberta-nevada-coberta', 'Copa aberta toda nevada', {
  salto: 5,
  segura: ({ altura, paraALuz }) => altura + 0.7 * paraALuz - 0.4,
})

export const paleta: readonly Rgb[] = [...INVERNO.neve, ...INVERNO.folhas, INVERNO.quente, ...INVERNO.casca.escada]
