import type { CSSProperties } from 'react'
import type { MaterialDosOlhares } from '../tipos'

/**
 * AS MEDIDAS DO PAINEL de "Cada um vê uma parte" (24/12/2026), em px do quadro
 * de 1600 x 1000. São as mesmas do estúdio (`olhares_pecas.py`): a base já traz
 * a moldura de cada campo, e as peças avulsas pousam por cima dela.
 */
export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000

export interface Caixa {
  /** O meio. */
  x: number
  y: number
  largura: number
  altura: number
}

/** Quem vê o quê: uma plaqueta com lente por pedaço, no alto. */
const VISOR: Pick<Caixa, 'largura' | 'altura'> = { largura: 372, altura: 120 }
const FAIXA_DOS_VISORES = { x: 800, y: 82, passo: 382 }
/** A placa da sequência. */
const FICHA_DA_PLACA: Pick<Caixa, 'largura' | 'altura'> = { largura: 112, altura: 100 }
const FAIXA_DA_PLACA = { x: 530, y: 226, passo: 114 }
/** O campo das teclas, por dentro da moldura. */
const CAMPO: Caixa = { x: 530, y: 636, largura: 888, altura: 612 }
/** A legenda embaixo de cada tecla. */
const ALTURA_DA_LEGENDA = 34
const FOLGA_ENTRE_TECLAS = 12
const TECLA_MAX = 246

/** O vão redondo da porta, medido na borda de dentro do aro (a câmera do estúdio olha de frente, com um pouco de perspectiva). */
export const VAO_DA_PORTA: Caixa = { x: 1307, y: 567, largura: 482, altura: 482 }
export const PLAQUETA_DA_CONTA: Caixa = { x: 1298, y: 922, largura: 400, altura: 64 }

/** Uma parte da porta em px do quadro: o canto, o tamanho e o eixo em que ela gira. */
export interface ParteDaPorta {
  id: string
  x: number
  y: number
  largura: number
  altura: number
  eixo: { x: number; y: number }
}

/** As partes como o estúdio as recortou (`pos_olhares.py` e o `pivos.json` de cada cena), de trás para a frente. */
export const PARTES_DA_PORTA: Readonly<Record<MaterialDosOlhares, readonly ParteDaPorta[]>> = {
  cofre: [
    { id: 'direita', x: 1281, y: 315, largura: 274, altura: 503, eixo: { x: 1305, y: 567 } },
    { id: 'esquerda', x: 1053, y: 316, largura: 273, altura: 502, eixo: { x: 1305, y: 567 } },
    { id: 'miolo', x: 1205, y: 447, largura: 215, altura: 208, eixo: { x: 1312.4, y: 567.9 } },
  ],
  pedra: [{ id: 'mo', x: 1054, y: 317, largura: 500, altura: 500, eixo: { x: 1305.2, y: 567 } }],
}

export function noQuadro({ x, y, largura, altura }: Caixa): CSSProperties {
  return {
    left: `${(((x - largura / 2) / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    top: `${(((y - altura / 2) / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`,
    width: `${((largura / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    height: `${((altura / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`,
  }
}

/** Uma parte da porta, em % do vão redondo, girando no eixo dela. */
export function noVao(parte: ParteDaPorta): CSSProperties {
  const { x, y, largura, altura } = VAO_DA_PORTA
  return {
    left: `${(((parte.x - (x - largura / 2)) / largura) * 100).toFixed(3)}%`,
    top: `${(((parte.y - (y - altura / 2)) / altura) * 100).toFixed(3)}%`,
    width: `${((parte.largura / largura) * 100).toFixed(3)}%`,
    height: `${((parte.altura / altura) * 100).toFixed(3)}%`,
    transformOrigin: `${(((parte.eixo.x - parte.x) / parte.largura) * 100).toFixed(2)}% ${(((parte.eixo.y - parte.y) / parte.altura) * 100).toFixed(2)}%`,
  }
}

/** `quantos` lugares numa fileira centrada. */
function fileira(faixa: { x: number; y: number; passo: number }, tamanho: Pick<Caixa, 'largura' | 'altura'>, quantos: number): Caixa[] {
  return Array.from({ length: quantos }, (_, i) => ({ ...tamanho, x: faixa.x + (i - (quantos - 1) / 2) * faixa.passo, y: faixa.y }))
}

export function lugaresDosVisores(quantos: number): Caixa[] {
  return fileira(FAIXA_DOS_VISORES, VISOR, quantos)
}

export function lugaresDaPlaca(etapas: number): Caixa[] {
  return fileira(FAIXA_DA_PLACA, FICHA_DA_PLACA, etapas)
}

/** Quantas teclas por fileira: 6 e 9 em três colunas, 12 e 16 em quatro. */
export function colunasDasTeclas(teclas: number): number {
  return teclas <= 9 ? 3 : 4
}

/** O lugar de cada tecla (com a legenda embaixo, por dentro da mesma caixa) e o lado do quadrado dela. */
export function lugaresDasTeclas(teclas: number): { lado: number; caixas: Caixa[] } {
  const colunas = colunasDasTeclas(teclas)
  const linhas = Math.ceil(teclas / colunas)
  const passoX = CAMPO.largura / colunas
  const passoY = CAMPO.altura / linhas
  const lado = Math.min(TECLA_MAX, passoX - FOLGA_ENTRE_TECLAS, passoY - ALTURA_DA_LEGENDA - FOLGA_ENTRE_TECLAS)
  const caixas = Array.from({ length: teclas }, (_, i) => ({
    x: CAMPO.x + ((i % colunas) - (colunas - 1) / 2) * passoX,
    y: CAMPO.y + (Math.floor(i / colunas) - (linhas - 1) / 2) * passoY,
    largura: passoX - FOLGA_ENTRE_TECLAS,
    altura: lado + ALTURA_DA_LEGENDA,
  }))
  return { lado, caixas }
}
