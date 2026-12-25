import type { CSSProperties } from 'react'
import type { LugarNaBalanca } from '../tipos'
import { ALTURA_DO_QUADRO, LARGURA_DO_QUADRO, type Caixa } from '../olhares/geometria'

/**
 * AS MEDIDAS DA BALANÇA (25/12/2026), em px do quadro de 1600 x 1000. São as do
 * estúdio (`balanca_pecas.py`), já com a perspectiva: o travessão fica na frente
 * da coluna, e por isso o eixo dele cai um pouco fora do lugar modelado.
 */
export const EIXO = { x: 553.2, y: 228.5 }
const BRACO = 339
/** Do gancho ao meio da imagem do prato, e do meio dela até a borda onde as peças pousam. */
const PRATO_ABAIXO_DO_GANCHO = 187
const BORDA_ABAIXO_DO_MEIO = 143
const PRATO: Pick<Caixa, 'largura' | 'altura'> = { largura: 324, altura: 404 }

/** Quanto o travessão gira para cada passo da inclinação (1 = falta pouco, 3 = falta muito). */
const GRAUS_POR_PASSO: readonly number[] = [0, 5, 9, 13]

export const BANDEJA: Caixa = { x: 560, y: 846, largura: 1000, altura: 212 }
export const QUADRO_DAS_CONTAS: Caixa = { x: 1346, y: 344, largura: 380, altura: 530 }
export const VAO_DO_COFRE: Caixa = { x: 1350, y: 795, largura: 384, altura: 182 }
const NICHO = { x: 1349, y: 795 }
export const BOTAO_PESAR: Caixa = { x: 552, y: 645, largura: 204, altura: 58 }
export const BOTAO_DE_APONTAR: Caixa = { x: 1351, y: 935, largura: 296, altura: 48 }
export const ALAVANCA = { x: 550.8, y: 520.8 }
/** O retângulo do travessão e da alavanca nas imagens, como o estúdio os recortou (canto e tamanho). */
export interface Recorte {
  x: number
  y: number
  largura: number
  altura: number
}

/** O lado da peça na bandeja; no prato e no nicho ela encolhe. */
export const LADO_DA_PECA = 100
const LADO_NO_NICHO = 96
const LADO_MAX_NO_PRATO = 74
/** A largura da pilha de peças: um pouco menos que a borda do prato. */
const LARGURA_DA_PILHA = 232
const LADO_COM_A_CARGA = 60
/** O saco (ou a urna) no prato da esquerda. */
const CARGA: Pick<Caixa, 'largura' | 'altura'> = { largura: 196, altura: 189 }

export function graus(desce: number): number {
  return Math.sign(desce) * (GRAUS_POR_PASSO[Math.abs(desce)] ?? 0)
}

/** Quanto o prato daquele lado anda, em px do quadro, com o travessão nestes graus. */
export function descidaDoPrato(lado: 'esquerda' | 'direita', angulo: number): { x: number; y: number } {
  const rad = (angulo * Math.PI) / 180
  const sinal = lado === 'esquerda' ? -1 : 1
  return { x: sinal * BRACO * (Math.cos(rad) - 1), y: sinal * BRACO * Math.sin(rad) }
}

const xDoPrato = (lado: 'esquerda' | 'direita'): number => EIXO.x + (lado === 'esquerda' ? -BRACO : BRACO)

export function caixaDoPrato(lado: 'esquerda' | 'direita'): Caixa {
  return { x: xDoPrato(lado), y: EIXO.y + PRATO_ABAIXO_DO_GANCHO, ...PRATO }
}

export function caixaDaCarga(): Caixa {
  const borda = EIXO.y + PRATO_ABAIXO_DO_GANCHO + BORDA_ABAIXO_DO_MEIO
  return { x: xDoPrato('esquerda'), y: borda - CARGA.altura / 2 + 6, ...CARGA }
}

export interface PousoDaPeca {
  x: number
  y: number
  /** Em relação ao lado dela na bandeja. */
  escala: number
}

/** A bandeja: uma fileira até 7 peças; mais que isso, duas. */
export function naMesa(i: number, total: number): PousoDaPeca {
  const colunas = total <= 7 ? total : Math.ceil(total / 2)
  const fileiras = total <= 7 ? 1 : 2
  const fileira = Math.floor(i / colunas)
  const nesta = fileira === 0 ? colunas : total - colunas
  const passo = Math.min(148, (BANDEJA.largura - LADO_DA_PECA) / Math.max(1, colunas - 1))
  return { x: BANDEJA.x + ((i % colunas) - (nesta - 1) / 2) * passo, y: BANDEJA.y + (fileiras === 1 ? 0 : (fileira - 0.5) * 104), escala: fileiras === 1 ? 1 : 0.94 }
}

/** A pilha no prato, em pirâmide: a base cabe tudo, e cada fileira de cima tem uma a menos. */
export function noPrato(lado: 'esquerda' | 'direita', ordem: number, total: number, comACarga: boolean): PousoDaPeca {
  let base = comACarga ? 4 : 3
  while ((base * (base + 1)) / 2 < total) base += 1
  if (!comACarga) base = Math.min(base, Math.max(1, total))
  const tamanho = Math.min(comACarga ? LADO_COM_A_CARGA : LADO_MAX_NO_PRATO, LARGURA_DA_PILHA / base)
  let fileira = 0
  let antes = 0
  while (ordem >= antes + base - fileira) {
    antes += base - fileira
    fileira += 1
  }
  const nesta = Math.min(base - fileira, total - antes)
  const borda = EIXO.y + PRATO_ABAIXO_DO_GANCHO + BORDA_ABAIXO_DO_MEIO
  return { x: xDoPrato(lado) + (ordem - antes - (nesta - 1) / 2) * tamanho, y: borda - tamanho * (fileira * 0.92 + 0.5) + 2, escala: tamanho / LADO_DA_PECA }
}

export const NO_NICHO: PousoDaPeca = { ...NICHO, escala: LADO_NO_NICHO / LADO_DA_PECA }

/** Onde cada peça pousa agora. */
export function pousos(lugares: readonly LugarNaBalanca[], comACarga: boolean): PousoDaPeca[] {
  const quantas = (lugar: LugarNaBalanca) => lugares.filter((onde) => onde === lugar).length
  const vez = { esquerda: 0, direita: 0 }
  return lugares.map((lugar, i) => {
    if (lugar === 'mesa') return naMesa(i, lugares.length)
    if (lugar === 'apontada') return NO_NICHO
    const ordem = vez[lugar]
    vez[lugar] += 1
    return noPrato(lugar, ordem, quantas(lugar), comACarga && lugar === 'esquerda')
  })
}

/** Em que lugar cai uma peça solta neste ponto do quadro. `null` = em nenhum: ela volta. */
export function lugarNoPonto(x: number, y: number, podem: readonly LugarNaBalanca[]): LugarNaBalanca | null {
  const dentro = (caixa: Caixa, folga = 0) => Math.abs(x - caixa.x) <= caixa.largura / 2 + folga && Math.abs(y - caixa.y) <= caixa.altura / 2 + folga
  if (podem.includes('esquerda') && dentro(caixaDoPrato('esquerda'), 40)) return 'esquerda'
  if (podem.includes('direita') && dentro(caixaDoPrato('direita'), 40)) return 'direita'
  if (podem.includes('apontada') && dentro(VAO_DO_COFRE, 30)) return 'apontada'
  return dentro(BANDEJA, 40) ? 'mesa' : null
}

/** Uma medida do quadro em `cqw`: a cena encolhe com a tela sem conta em JavaScript. */
export const emCqw = (px: number): string => `${((px / LARGURA_DO_QUADRO) * 100).toFixed(3)}cqw`

export function noQuadroPeloCanto({ x, y, largura, altura }: Recorte, eixo?: { x: number; y: number }): CSSProperties {
  return {
    left: `${((x / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    top: `${((y / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`,
    width: `${((largura / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    height: `${((altura / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`,
    ...(eixo === undefined ? {} : { transformOrigin: `${(((eixo.x - x) / largura) * 100).toFixed(2)}% ${(((eixo.y - y) / altura) * 100).toFixed(2)}%` }),
  }
}

/** As partes que se mexem, como o estúdio as recortou (`pos_balanca.py`): iguais nos dois visuais. */
export const PARTES_DA_BALANCA: Readonly<Record<'travessao' | 'alavanca' | 'tampa', Recorte>> = {
  travessao: { x: 191, y: 184, largura: 726, altura: 174 },
  alavanca: { x: 523, y: 421, largura: 56, altura: 127 },
  tampa: { x: 1150, y: 696, largura: 396, altura: 196 },
}
