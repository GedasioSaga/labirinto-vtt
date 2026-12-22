/**
 * COPA GRANDE E CHEIA (22/12/2026): a árvore velha de 5,5 casas vista do alto. Como lê a 25% de zoom: uma nuvem verde de
 * beira recortada, com manchas claras em cima à esquerda e um rasgo escuro no meio, riscado de galho.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA } from '../../texturas/meioTermo/moveis/motor'
import type { CoresDaCasca } from './_copasAbertasGalhos'
import { DOIS_BRACOS, FECHADAS, FERRADURA, ROSCA, TRES_LOBULOS, type Plano } from './_copasGrandes'
import { porCopaGrande, type CoresDaCopaGrande } from './_copasGrandesPintor'
import { carimboPintado, type CarimboPintado } from './pintura'

const CASAS = 5.5
const RAIO = (CASAS * 56) / 2

const CASCA: CoresDaCasca = { sombra: rgb('#4a3e33'), meio: rgb('#6c5b49'), luz: rgb('#95826a') }
const VAO = rgb('#1d2a1c')
const VERDE: CoresDaCopaGrande = {
  escada: ['#2f5f42', '#397149', '#458253', '#53955f', '#64a567', '#7bb170', '#91ba78'].map(rgb),
  quente: rgb('#a6b870'),
  beira: [rgb('#2f5f42'), rgb('#3a7249')],
  fundo: rgb('#22452f'),
  casca: CASCA,
  vao: VAO,
}
const OLIVA: CoresDaCopaGrande = {
  escada: ['#37502f', '#425f35', '#4f6f3b', '#607f45', '#738f4d', '#899f56', '#a0b063'].map(rgb),
  quente: rgb('#b9b163'),
  beira: [rgb('#37502f'), rgb('#436036')],
  fundo: rgb('#2a3f24'),
  casca: CASCA,
  vao: VAO,
}

function copa(id: string, nome: string, cores: CoresDaCopaGrande, plano: (semente: number) => { plano: Plano; espelho?: boolean }): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 3.5,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      porCopaGrande(c, cena, { raio: RAIO, cores, ...plano(c.semente) })
    },
  })
}

/** Quatro árvores, cada uma também espelhada: os oito desenhos são oito contornos. */
const fechada = (semente: number): { plano: Plano; espelho: boolean } => ({ plano: FECHADAS[semente % FECHADAS.length], espelho: semente >= FECHADAS.length })

export const carimbo = copa('copa-grande', 'Copa grande', VERDE, fechada)
export const oliva = copa('copa-grande-oliva', 'Copa grande oliva', OLIVA, fechada)
/** As de forma própria têm lado certo: nelas o giro só gira. */
export const rosca = copa('copa-grande-rosca', 'Copa grande em rosca', VERDE, () => ({ plano: ROSCA }))
export const ferradura = copa('copa-grande-ferradura', 'Copa grande em ferradura', VERDE, () => ({ plano: FERRADURA }))
export const doisBracos = copa('copa-grande-dois-bracos', 'Copa grande de dois braços', VERDE, () => ({ plano: DOIS_BRACOS }))
export const tresLobulos = copa('copa-grande-tres-lobulos', 'Copa grande de três lóbulos', VERDE, () => ({ plano: TRES_LOBULOS }))

export const paleta: readonly Rgb[] = [...VERDE.escada, VERDE.quente, VERDE.fundo, ...OLIVA.escada, OLIVA.quente, OLIVA.fundo, CASCA.sombra, CASCA.meio, CASCA.luz]
