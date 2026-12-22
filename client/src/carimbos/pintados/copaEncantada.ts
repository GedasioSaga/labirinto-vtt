/**
 * COPA DE ENCANTO (22/12/2026): a cerejeira em flor vista de cima, com pétalas soltas em volta do pé, e as irmãs dela em
 * cor de lugar mágico (ciano, dourada e congelada). Para o bosque das fadas, o jardim do palácio e a praça da festa.
 * Como lê a 25% de zoom: nuvens rosa em volta de um vão com galhos finos, cada uma com uma beira de vinho.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { FLOR, FOLHA_DE_BORDO, FOLHA_DE_GELO, porBolaDeEncanto, porCopaDeEncanto, type CopaDeEncanto, type CoresDeEncanto } from './_copasDeEncanto'
import { carimboPintado, type CarimboPintado } from './pintura'

const PX_DA_CASA = 56

const ROSA: CoresDeEncanto = {
  cima: ['#a45a78', '#bd7190', '#d08aa5', '#dea0b8', '#e9b7c9', '#f0cedb'].map(rgb),
  baixo: ['#5a3047', '#6e3b55', '#804c62', '#985f76', '#b06684'].map(rgb),
  centro: rgb('#8e3f5e'),
  casca: { sombra: rgb('#573e43'), meio: rgb('#735352'), luz: rgb('#96756c') },
  vao: rgb('#3c3338'),
  piso: rgb('#5a3148'),
}
const CIANO: CoresDeEncanto = {
  cima: ['#3f7a7d', '#4c8c8c', '#5fa6a1', '#78bfb6', '#93d2c7', '#b0e2d7'].map(rgb),
  baixo: ['#40305c', '#513b70', '#644a86', '#785d9a', '#8e76ac'].map(rgb),
  centro: rgb('#4a3a6c'),
  casca: { sombra: rgb('#473c5c'), meio: rgb('#5f5272'), luz: rgb('#82728e') },
  vao: rgb('#33323e'),
  piso: rgb('#43325e'),
}
const DOURADA: CoresDeEncanto = {
  cima: ['#9c7436', '#b38943', '#c69e54', '#d5b26b', '#dfc486', '#e8d6a6'].map(rgb),
  baixo: ['#1c484c', '#24585b', '#2f6c6d', '#408281', '#5a9a94'].map(rgb),
  centro: rgb('#7c5226'),
  casca: { sombra: rgb('#4f4031'), meio: rgb('#695540'), luz: rgb('#8f7654') },
  vao: rgb('#33352f'),
  piso: rgb('#1e4a4e'),
}
const CONGELADA: CoresDeEncanto = {
  cima: ['#4b93a2', '#62abb6', '#80c4c9', '#a0d8da', '#c0e9e9', '#daf3f2'].map(rgb),
  baixo: ['#293c62', '#334a74', '#415e8a', '#55769e', '#7090b2'].map(rgb),
  centro: rgb('#3a5a86'),
  casca: { sombra: rgb('#304466'), meio: rgb('#40597c'), luz: rgb('#62809e') },
  vao: rgb('#2f3a4a'),
  piso: rgb('#2a3e64'),
}

/** Quanto da meia peça a copa ocupa: o resto é o chão onde caem as pétalas. */
const DA_COPA = 0.94

function copa(id: string, nome: string, casas: number, bola: boolean, p: Omit<CopaDeEncanto, 'raio' | 'meia'>): CarimboPintado {
  const meia = (casas * PX_DA_CASA) / 2
  const inteira: CopaDeEncanto = { ...p, meia, raio: meia * DA_COPA }
  return carimboPintado({ id, nome, casas, altura: 3, sombra: 'deitada', montar: (c, cena) => (bola ? porBolaDeEncanto : porCopaDeEncanto)(c, cena, inteira) })
}

export const carimbo = copa('copa-encantada', 'Copa de cerejeira em flor', 4.5, false, { cores: ROSA, recorte: FLOR, tamanho: 6, aperto: 1.5, salto: 0, petalas: 14 })
export const petalas = copa('copa-encantada-petalas', 'Copa de cerejeira com pétalas no chão', 4.5, false, { cores: ROSA, recorte: FLOR, tamanho: 6, aperto: 1.5, salto: 3, petalas: 90 })
export const bola = copa('copa-encantada-bola', 'Copa de cerejeira em bola', 4, true, { cores: ROSA, recorte: FLOR, tamanho: 6.2, aperto: 1.4, salto: 0, petalas: 8 })
export const ciano = copa('copa-encantada-ciano', 'Copa de encanto ciano', 4.5, false, { cores: CIANO, recorte: FOLHA_DE_BORDO, tamanho: 9.4, aperto: 2.7, salto: 5, petalas: 0 })
export const dourada = copa('copa-encantada-dourada', 'Copa de encanto dourada', 4.5, false, { cores: DOURADA, recorte: FOLHA_DE_BORDO, tamanho: 9.4, aperto: 2.7, salto: 2, petalas: 0 })
export const congelada = copa('copa-encantada-congelada', 'Copa de encanto congelada', 4.5, false, { cores: CONGELADA, recorte: FOLHA_DE_GELO, tamanho: 9, aperto: 2.7, salto: 6, petalas: 0 })

export const paleta: readonly Rgb[] = [ROSA, CIANO, DOURADA, CONGELADA].flatMap((c) => [...c.cima, ...c.baixo, c.centro, c.casca.sombra, c.casca.meio, c.casca.luz, c.vao])
