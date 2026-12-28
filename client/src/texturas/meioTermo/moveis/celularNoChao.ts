/**
 * CELULAR NO CHÃO (lote M7 da Cidade viva, 28/12/2026): o telefone da vítima ou do suspeito, caído com a tela TRINCADA (e, na versão inteira, o de qualquer um, em cima da mesa). A trinca
 * sai de um canto em teia: clara na tela apagada, escura na tela acesa.
 *
 * Um celular tem uns 15 x 7 cm; desenhado em 0,3 x 0,2 casa, entra no mapa com 0,45 x 0,3 para se reconhecer sem zoom. Sem marca, sem letra e sem ícone de ninguém. O brilho da tela acesa é
 * pintado (a emissão do motor); o clarão em volta é a chave "Brilho da tela" (`lib/mobilia/luzesDosModernos.ts`). Maior ou menor, cresce por igual. Sem material no painel. As outras versões
 * moram em `versoes/celularNoChaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESCURO_NEUTRO, pousada } from './apoioDaPericia'
import { levada, porNoLugar, type Por } from './apoioDosCaixotes'
import { liso, noTamanho } from './apoioDosLivrosEPapeis'
import { G, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, poligono, type Ponto } from './formas'

const PEGADA: Ponto = [0.3 * G, 0.2 * G]
const LUGAR = { x: 0, y: 0, ang: -0.08 } as const
const CAPA: Rgb = [0x52, 0x55, 0x5c]
const VIDRO_APAGADO: Rgb = [0x46, 0x4a, 0x52]
const TRINCA_CLARA: Rgb = [0xc4, 0xcc, 0xd0]
const TRINCA_ESCURA: Rgb = [0x50, 0x58, 0x60]
const CORPO = caixa(-7.9, -4.5, 7.9, 4.5, 1.6)
const TELA = caixa(-7.1, -3.8, 7.1, 3.8, 1)

/** De onde a trinca sai e até onde vai cada raio dela (px). */
const BATEU: Ponto = [5.4, -2.5]
const RAIOS: readonly Ponto[] = [[7, -3.6], [2.4, -3.7], [-1.6, -1.9], [-2.6, 1.4], [1.6, 3.7], [5.6, 3.7], [7, 0.6]]

/** A teia: os raios e duas voltas que os ligam. */
function porTrinca(por: Por, cor: Rgb): void {
  const fio = { tabua: 0, bisel: 0, contorno: 0, semente: 40 } as const
  for (const [x, y] of RAIOS) por(capsula(BATEU[0], BATEU[1], x, y, 0.17), liso(cor), { ...fio, alfa: 0.9 })
  for (const [parte, alfa] of [[0.34, 0.85], [0.66, 0.6]] as const) {
    por(cadeia(RAIOS.slice(1).map(([x, y]): Ponto => [BATEU[0] + (x - BATEU[0]) * parte, BATEU[1] + (y - BATEU[1]) * parte]), 0.15), liso(cor), { ...fio, alfa })
  }
}

/** O que a tela mostra: desenha por cima do vidro, antes da trinca. */
interface Tela {
  readonly fundo: Rgb
  readonly acesa: boolean
  readonly mostrar?: (por: Por) => void
}

const aceso = { tabua: 0, bisel: 0, contorno: 0, textura: (_u: number, _v: number, _x: number, _y: number, _p: unknown, s: Float32Array): void => void (s[4] = 1) } as const

export const APAGADO: Tela = { fundo: VIDRO_APAGADO, acesa: false }
/** A tela de início: a barra de cima e oito quadradinhos de cor. */
export const ACESO: Tela = {
  fundo: [0xc6, 0xd8, 0xde],
  acesa: true,
  mostrar: (por) => {
    const cores: readonly Rgb[] = [[0x6f, 0x9c, 0xb4], [0xb8, 0x74, 0x62], [0x7c, 0xa4, 0x80], [0xc2, 0xa0, 0x64]]
    for (let i = 0; i < 8; i += 1) por(caixa(-5.7 + Math.floor(i / 2) * 2.7, -2 + (i % 2) * 2.7, -4 + Math.floor(i / 2) * 2.7, -0.3 + (i % 2) * 2.7, 0.4), liso(cores[(i * 3) % 4] ?? cores[0]), { ...aceso, semente: 20 + i })
    por(caixa(5.5, -2.6, 6, 2.6, 0.2), liso([0x8c, 0xa2, 0xac]), { ...aceso, semente: 29 })
  },
}
/** Alguém liga: o retrato sem rosto e os dois botões, o verde e o vermelho. */
export const TOCANDO: Tela = {
  fundo: [0x5c, 0x7c, 0x8c],
  acesa: true,
  mostrar: (por) => {
    por(elipse(-3.4, 0, 2.3, 2.3), liso([0xc6, 0xd8, 0xde]), { ...aceso, semente: 20 })
    por(elipse(-3.9, 0, 0.85, 0.85), liso([0x5c, 0x7c, 0x8c]), { ...aceso, semente: 21 })
    por(poligono([[-2.9, -1.5], [-2.2, -1.1], [-2.2, 1.1], [-2.9, 1.5]]), liso([0x5c, 0x7c, 0x8c]), { ...aceso, semente: 22 })
    por(elipse(2.9, -1.9, 1.35, 1.35), liso([0x86, 0xc2, 0x8e]), { ...aceso, semente: 23 })
    por(elipse(2.9, 1.9, 1.35, 1.35), liso([0xd0, 0x74, 0x66]), { ...aceso, semente: 24 })
  },
}

/** `trincada` = falso é o telefone inteiro, de quem ainda o usa (lote M9). */
export function montarCelular(tela: Tela, trincada = true): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    noTamanho(c, cena, PEGADA, (daqui) => {
      const por = porNoLugar(c, daqui, LUGAR)
      pousada(daqui, levada(CORPO, LUGAR), 1.3)
      por(CORPO, liso(CAPA), { tabua: 0, bisel: 0.8, contorno: 0.3, semente: 1 })
      por(TELA, liso(tela.fundo), tela.acesa ? { ...aceso, semente: 2 } : { tabua: 0, bisel: 0, contorno: 0.12, semente: 2 })
      // A janela refletida no vidro apagado.
      if (!tela.acesa) por(poligono([[-6.6, 0.4], [-3.2, -3.6], [-0.6, -3.6], [-5.6, 2.6]]), liso(TRINCA_CLARA), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.2, semente: 3 })
      tela.mostrar?.(por)
      if (trincada) porTrinca(por, tela.acesa ? TRINCA_ESCURA : TRINCA_CLARA)
    })
  }
}

/** Virado para baixo: as costas da capa, com o módulo das câmeras. */
export const montarCelularDeCostas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  noTamanho(c, cena, PEGADA, (daqui) => {
    const por = porNoLugar(c, daqui, LUGAR)
    pousada(daqui, levada(CORPO, LUGAR), 1.3)
    por(CORPO, liso([0x66, 0x72, 0x7a]), { tabua: 0, bisel: 1, contorno: 0.3, semente: 1 })
    por(poligono([[-3.4, 4], [1.8, -4], [3.4, -4], [-1.8, 4]]), liso(TRINCA_CLARA), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.16, semente: 2 })
    por(caixa(-6.9, -3.5, -3.1, 1, 0.9), liso(CAPA), { tabua: 0, bisel: 0.5, contorno: 0.26, semente: 3, projeta: { dist: 0.6, forca: 0.3, suave: 0.6 } })
    for (const y of [-2.3, -0.3]) {
      por(elipse(-5, y, 0.95, 0.95), liso(ESCURO_NEUTRO), { tabua: 0, bisel: 0, contorno: 0.2, semente: 5 })
      por(elipse(-5.3, y - 0.3, 0.3, 0.3), liso(TRINCA_CLARA), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.8, semente: 6 })
    }
  })
}

export const montarCelularNoChao = montarCelular(APAGADO)
