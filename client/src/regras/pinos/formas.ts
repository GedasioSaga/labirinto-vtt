/**
 * AS NOVE FORMAS E OS SEIS MATERIAIS: o nome e a medida de cada um. O desenho mora em `pixi/pinos/arte.ts`.
 * O pé do pino é sempre o (0, 0): é ele que fica no lugar do mapa. Quem está em pé cresce para cima; quem é deitado fica em volta.
 */
import type { FormaDoPino, MaterialDoPino } from '../../types/mapa/pinosDeIntencao'

export interface MedidaDaForma {
  nome: string
  emPe: boolean
  /** Onde fica a cabeça, em unidades do desenho. */
  meio: readonly [number, number]
  /** O raio que se toca em volta da cabeça. */
  raio: number
  /** A caixa do desenho inteiro: x, y, largura e altura. */
  cabe: readonly [number, number, number, number]
}

export const FORMAS: Readonly<Record<FormaDoPino, MedidaDaForma>> = {
  alfinete: { nome: 'Alfinete', emPe: true, meio: [0, -76], raio: 29, cabe: [-34, -112, 68, 122] },
  placa: { nome: 'Placa de madeira', emPe: true, meio: [0, -75], raio: 33, cabe: [-46, -112, 92, 122] },
  bandeira: { nome: 'Bandeira', emPe: true, meio: [27, -88], raio: 28, cabe: [-12, -122, 82, 132] },
  lacre: { nome: 'Lacre de cera', emPe: false, meio: [0, 0], raio: 32, cabe: [-42, -42, 84, 86] },
  cristal: { nome: 'Cristal', emPe: true, meio: [0, -56], raio: 28, cabe: [-38, -112, 76, 124] },
  papel: { nome: 'Papel pregado', emPe: false, meio: [0, 2], raio: 34, cabe: [-44, -50, 88, 96] },
  runa: { nome: 'Runa no chão', emPe: false, meio: [0, 0], raio: 36, cabe: [-50, -50, 100, 100] },
  moeda: { nome: 'Moeda', emPe: false, meio: [0, -4], raio: 30, cabe: [-40, -42, 80, 84] },
  brilho: { nome: 'Só o brilho', emPe: false, meio: [0, -6], raio: 28, cabe: [-46, -52, 92, 92] },
}
export const IDS_DE_FORMA: readonly FormaDoPino[] = ['alfinete', 'placa', 'bandeira', 'lacre', 'cristal', 'papel', 'runa', 'moeda', 'brilho']
export const ehForma = (valor: unknown): valor is FormaDoPino => IDS_DE_FORMA.some((id) => id === valor)

/** `aro`: a cor do metal, da madeira ou da pedra em volta da peça. O esmalte não tem: o contorno dele já basta. */
export const MATERIAIS: Readonly<Record<MaterialDoPino, { nome: string; aro: string | null }>> = {
  esmalte: { nome: 'Esmalte', aro: null },
  latao: { nome: 'Latão', aro: '#d3a04c' },
  ferro: { nome: 'Ferro', aro: '#7d838a' },
  madeira: { nome: 'Madeira', aro: '#8d6340' },
  pedra: { nome: 'Pedra', aro: '#a19a8c' },
  vidro: { nome: 'Vidro', aro: '#dfe7e4' },
}
export const IDS_DE_MATERIAL: readonly MaterialDoPino[] = ['esmalte', 'latao', 'ferro', 'madeira', 'pedra', 'vidro']
export const ehMaterial = (valor: unknown): valor is MaterialDoPino => IDS_DE_MATERIAL.some((id) => id === valor)

/** O tamanho na tela: quanto mais longe, menor o pino, mas nunca tão pequeno que suma nem maior que uma vez e meia. */
const PINO = 0.62
const CASA_CHEIA = 44
/** `pixelsPorCasa`: quantos pixels uma casa tem na tela agora. Devolve o fator do desenho, já com o tamanho escolhido. */
export const fatorDoDesenho = (pixelsPorCasa: number, tamanho = 1): number => Math.min(1.5, Math.max(0.52, Math.sqrt(pixelsPorCasa / CASA_CHEIA))) * PINO * tamanho
