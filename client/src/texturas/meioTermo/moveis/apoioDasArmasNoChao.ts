/**
 * AJUDANTE da PISTOLA NO CHÃO (lote M7 da Cidade viva, 28/12/2026): a pistola e o revólver deitados de lado, genéricos, sem
 * modelo nem marca que se reconheça. Desenhados em volta da origem, com o cano para a esquerda, na medida de partida (px).
 */
import type { Rgb } from '../../ruido'
import { PRETO_FOSCO, pousada } from './apoioDaPericia'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { liso, noLugar } from './apoioDosLivrosEPapeis'
import type { ContextoDoMovel } from './contexto'
import { anel, caixa, capsula, poligono, uniao } from './formas'
import type { Cena } from './motor'

const FERROLHO: Rgb = [0x5a, 0x5d, 0x62]
const ACO_DO_REVOLVER: Rgb = [0x72, 0x77, 0x7c]
const BRILHO: Rgb = [0xb0, 0xb6, 0xba]
const CABO_DE_MADEIRA: Rgb = [0x86, 0x62, 0x48]
const LATAO: Rgb = [0xc6, 0xa1, 0x5e]
const BAIXA = 1.6
const SECO = { tabua: 0, bisel: 0, contorno: 0 } as const

export function porPistola(c: ContextoDoMovel, cena: Cena, lugar: Lugar, comCarregador: boolean): void {
  const por = porNoLugar(c, cena, lugar)
  const ferrolho = caixa(-8.4, -4.4, 6.8, -1.1, 0.7)
  const cabo = poligono([[1.4, 0], [6, -0.4], [7.9, 5.6], [7.3, 6.5], [3.7, 6.5], [3.1, 5.6]])
  const guardaMato = anel(-0.2, 1.7, 2.3, 1.95, 1.4, 1.15)
  pousada(cena, levada(uniao(uniao(ferrolho, cabo), guardaMato), lugar), BAIXA)
  por(guardaMato, liso(PRETO_FOSCO), { ...SECO, contorno: 0.2, semente: 1 })
  por(capsula(0.2, 0.6, -0.3, 2, 0.35), liso(PRETO_FOSCO), { ...SECO, semente: 2 })
  por(cabo, liso(PRETO_FOSCO), {
    tabua: 0, bisel: 0.6, contorno: 0.3, semente: 3,
    // A borracha riscada do cabo: linhas de través, na direção dele.
    textura: noLugar(lugar, (px, py, s) => {
      if (py > 0.9 && py < 5.4) s[3] += Math.sin((py + px * 0.2) * 4.6) * 0.16
    }),
  })
  if (comCarregador) por(caixa(3.3, 6, 7.9, 7, 0.4), liso(FERROLHO), { ...SECO, contorno: 0.24, semente: 4 })
  por(caixa(-7, -1.4, 6, 0.6, 0.5), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.4, contorno: 0.26, luz: 0.08, semente: 5 })
  por(ferrolho, liso(FERROLHO), {
    tabua: 0, bisel: 0.7, contorno: 0.3, semente: 6,
    // Os sulcos de puxar, atrás, e a janela por onde o estojo sai.
    textura: noLugar(lugar, (px, py, s) => {
      if (px > 3.6 && px < 6.4) s[3] += Math.sin(px * 7.4) * 0.2
      if (px > -1.6 && px < 1.6 && py < -2.5 && py > -4) s[3] -= 0.34
    }),
  })
  por(capsula(-7.8, -3.9, 6.2, -3.9, 0.34), liso(BRILHO), { ...SECO, alfa: 0.75, semente: 7 })
}

/** O carregador solto, com o último cartucho aparecendo na boca. */
export function porCarregador(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  const corpo = poligono([[-3.8, -1.5], [3.4, -1.7], [3.9, -1.2], [3.9, 1.4], [-3.8, 1.5]])
  pousada(cena, levada(corpo, lugar), 1.2)
  por(capsula(-5, 0.2, -3.6, 0.1, 0.8), liso(LATAO), { tabua: 0, bisel: 0.5, contorno: 0.3, semente: 21 })
  por(corpo, liso(FERROLHO), { tabua: 0, bisel: 0.6, contorno: 0.3, semente: 22 })
  por(caixa(3.2, -2, 4.4, 1.8, 0.4), liso(PRETO_FOSCO), { ...SECO, contorno: 0.24, semente: 23 })
}

export function porRevolver(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  const cano = caixa(-8.6, -4, 0, -1.9, 0.6)
  const armacao = poligono([[-1.6, -4.2], [5, -4.4], [6.6, -2.4], [5.4, 0.8], [-1.6, 0.6]])
  const cabo = poligono([[3, -0.6], [6.4, -2.2], [7.8, 1.2], [8.3, 4.8], [7.2, 6.6], [4.7, 6.2], [4.6, 3.2]])
  const guardaMato = anel(1, 1.7, 2.2, 1.9, 1.35, 1.1)
  pousada(cena, levada([cano, armacao, cabo, guardaMato].reduce(uniao), lugar), BAIXA)
  por(guardaMato, liso(ACO_DO_REVOLVER), { ...SECO, contorno: 0.24, semente: 31 })
  por(capsula(1.3, 0.6, 0.8, 2, 0.35), liso(PRETO_FOSCO), { ...SECO, semente: 32 })
  por(cabo, liso(CABO_DE_MADEIRA), { tabua: 0, bisel: 0.8, contorno: 0.32, semente: 33 })
  por(poligono([[5.4, -3.8], [8, -5.4], [8.2, -4.4], [6.4, -2.6]]), liso(ACO_DO_REVOLVER), { ...SECO, contorno: 0.26, semente: 34 })
  por(cano, liso(ACO_DO_REVOLVER), { tabua: 0, bisel: 0.7, contorno: 0.3, semente: 35 })
  por(capsula(-7, -1.5, -1, -1.5, 0.45), liso(ACO_DO_REVOLVER), { ...SECO, contorno: 0.2, luz: -0.1, semente: 36 })
  por(armacao, liso(ACO_DO_REVOLVER), { tabua: 0, bisel: 0.5, contorno: 0.28, luz: -0.06, semente: 37 })
  por(caixa(-1.2, -4.9, 3.6, 0.5, 1.1), liso(ACO_DO_REVOLVER), {
    tabua: 0, bisel: 0.8, contorno: 0.3, semente: 38,
    // O tambor: três canais fundos ao comprido dele.
    textura: noLugar(lugar, (px, py, s) => {
      if (px < 2.4) s[3] -= 0.36 * Math.max(0, Math.cos((py + 2.2) * 2.1)) ** 6
    }),
  })
  por(capsula(-8, -3.5, -1.6, -3.5, 0.32), liso(BRILHO), { ...SECO, alfa: 0.8, semente: 39 })
}
