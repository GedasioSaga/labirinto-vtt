/**
 * COPA ABERTA DE OUTONO (22/12/2026): a mesma árvore de tufos separados da `copaAberta.ts`, em cor quente e já com menos
 * folha. Como lê a 25% de zoom: uma roda torta de tufos laranja e mostarda, com o vão grande riscado de galho claro.
 *
 * A cor muda por andar: ferrugem embaixo, laranja no meio, mostarda em cima. O galho é cinza-claro, porque o marrom sumia
 * entre a ferrugem e o vão escuro, e duas ou três folhas ficam pousadas nele.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { porCopaAberta, type CopaAberta, type CoresDaCopa } from './_copasAbertas'
import type { CoresDaCasca } from './_copasAbertasGalhos'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 5
/** Em px do motor (56 por casa): a ponta da folha mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2

const CASCA: CoresDaCasca = { sombra: rgb('#5a504a'), meio: rgb('#81766c'), luz: rgb('#a89d8f') }
/** O chão embaixo da copa, no vão. */
const VAO = rgb('#2a2018')
/** O escuro em que a folha é levantada: a ferrugem funda, no lugar do marrom da nogueira. */
const PISO: Rgb = [0x62, 0x32, 0x2a]

const tons = (cores: readonly string[]): readonly Rgb[] => cores.map(rgb)

const LARANJA: CoresDaCopa = {
  escadas: [
    tons(['#6c352c', '#814033', '#97503d', '#a96146', '#b57350', '#bf8459']),
    tons(['#74372c', '#8c4434', '#a2533e', '#b36445', '#c07649', '#c98b4f']),
    tons(['#874733', '#a15c3e', '#b87446', '#c48a4c', '#cb9c54', '#d4ac65']),
  ],
  quente: rgb('#ddbb7b'),
  casca: CASCA,
  vao: VAO,
}
const MOSTARDA: CoresDaCopa = {
  escadas: [
    tons(['#6e4a2a', '#7c562e', '#8c6534', '#9d763b', '#ac8845', '#ba9752']),
    tons(['#7c562e', '#946c37', '#aa813f', '#bf9747', '#cba452', '#d4b163']),
    tons(['#8e6634', '#a77f40', '#c09848', '#cfaa52', '#d9ba62', '#e0c577']),
  ],
  quente: rgb('#e6d08f'),
  casca: CASCA,
  vao: VAO,
}
const VERMELHO: CoresDaCopa = {
  escadas: [
    tons(['#5a2d2a', '#6f3630', '#854339', '#975244', '#a66150', '#b1705d']),
    tons(['#64302c', '#7e3a32', '#934639', '#a45242', '#b35f4b', '#bd6f58']),
    tons(['#773a34', '#8f473b', '#a45545', '#b5634e', '#bf745b', '#c88669']),
  ],
  quente: rgb('#d49c74'),
  casca: CASCA,
  vao: VAO,
}

/** O que a árvore de outono tem de diferente da verde: tufo menor e folha no galho. */
const DE_OUTONO = { raio: RAIO, folhagem: 0.93, pousadas: 3 } as const

function copa(id: string, nome: string, arvore: CopaAberta): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO
      porCopaAberta(c, cena, arvore)
    },
  })
}

export const carimbo = copa('copa-aberta-outono', 'Copa aberta de outono', { ...DE_OUTONO, cores: LARANJA, salto: 0 })
export const mostarda = copa('copa-aberta-outono-mostarda', 'Copa aberta de outono mostarda', { ...DE_OUTONO, cores: MOSTARDA, salto: 3 })
export const vermelha = copa('copa-aberta-outono-vermelha', 'Copa aberta de outono vermelha', { ...DE_OUTONO, cores: VERMELHO, salto: 5 })
/** O fim do outono: mais galho que folha. */
export const rala = copa('copa-aberta-outono-rala', 'Copa aberta de outono rala', { ...DE_OUTONO, cores: LARANJA, salto: 6, folhagem: 0.8, cheio: 0.5 })

export const paleta: readonly Rgb[] = [LARANJA, MOSTARDA, VERMELHO].flatMap((c) => [...c.escadas.flat(), c.quente]).concat(CASCA.sombra, CASCA.meio, CASCA.luz)
