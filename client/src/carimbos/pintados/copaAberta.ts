/**
 * COPA ABERTA (22/12/2026): a árvore grande vista do alto, de tufos separados, com o tronco e os galhos aparecendo no
 * vão. Como lê a 25% de zoom: uma roda torta de tufos verdes com um buraco escuro fora do centro, riscado de galhos.
 *
 * Oito árvores escritas à mão em `_copasAbertas.ts`: roda, anel, ferradura e comprida com o tufo solto, duas de cada.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA } from '../../texturas/meioTermo/moveis/motor'
import { porCopaAberta, type CoresDaCopa } from './_copasAbertas'
import type { CoresDaCasca } from './_copasAbertasGalhos'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 5
/** Em px do motor (56 por casa): a ponta da folha mais comprida encosta nele. */
const RAIO = (CASAS * 56) / 2

const CASCA: CoresDaCasca = { sombra: rgb('#463832'), meio: rgb('#625044'), luz: rgb('#847060') }
/** O chão embaixo da copa, no vão. */
const VAO = rgb('#1d2a1c')
const VERDES: readonly Rgb[] = ['#2f5f42', '#397149', '#458253', '#53955f', '#69a66d', '#7fb27a'].map(rgb)
const OLIVAS: readonly Rgb[] = ['#37502f', '#425f35', '#4f6f3b', '#607f45', '#758f50', '#8ca262'].map(rgb)

const VERDE: CoresDaCopa = { escadas: [VERDES, VERDES, VERDES], quente: rgb('#a5bd6a'), casca: CASCA, vao: VAO }
const OLIVA: CoresDaCopa = { escadas: [OLIVAS, OLIVAS, OLIVAS], quente: rgb('#b9b163'), casca: CASCA, vao: VAO }

function copa(id: string, nome: string, cores: CoresDaCopa, salto: number): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      porCopaAberta(c, cena, { raio: RAIO, cores, salto })
    },
  })
}

export const carimbo = copa('copa-aberta', 'Copa aberta', VERDE, 0)
/** A mesma árvore em oliva, para misturar na mata. */
export const oliva = copa('copa-aberta-oliva', 'Copa aberta oliva', OLIVA, 3)

export const paleta: readonly Rgb[] = [...VERDES, VERDE.quente, ...OLIVAS, OLIVA.quente, CASCA.sombra, CASCA.meio, CASCA.luz]
