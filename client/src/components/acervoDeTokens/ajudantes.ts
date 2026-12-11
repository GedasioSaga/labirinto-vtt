/** Rótulos das linhas, foco depois do commit, foto, fantasma e a pergunta aberta do acervo (Fase 3: saíram do TokenLibraryPanel.tsx). */
import { convertFileSrc } from '@tauri-apps/api/core'
import type { ItemDoAcervoNaTela, PastaDoAcervo } from '../../lib/tokenLibrary'
import { ATRIBUTO_DE_PASTA } from './constantes'

export const rotuloMover = (item: ItemDoAcervoNaTela) => `Mover ${item.nome} para outra pasta`
export const rotuloApagar = (item: ItemDoAcervoNaTela) => `Apagar ${item.nome} do acervo`
export const rotuloApagarPasta = (pasta: PastaDoAcervo) => `Apagar a pasta ${pasta.nome}`
export const rotuloNovaSubpasta = (nomeDaMae: string) => `Nova subpasta em ${nomeDaMae}`
/** O nome acessível do nome da peça quando o clique é da ficha (com aventura e sistema). */
export const rotuloDoNomeComFicha = (item: ItemDoAcervoNaTela, temFicha: boolean) => (temFicha ? `Abrir a ficha de ${item.nome}` : `Criar ficha para ${item.nome}`)

/** O botão de `dentro` cujo nome acessível (o `aria-label`, senão o texto) é `nome`. */
export function botaoPorNome(dentro: Element, nome: string): HTMLButtonElement | null {
  for (const botao of dentro.querySelectorAll<HTMLButtonElement>('button')) {
    if ((botao.getAttribute('aria-label') ?? botao.textContent?.trim()) === nome) return botao
  }
  return null
}

/** Onde o foco vai depois do próximo commit: o botão chamado `nome` dentro de `dentro`. */
export interface FocoDepois {
  dentro: Element | null
  nome: string
}

/**
 * Caminho do disco → referência que o `<img>` carrega.
 *
 * `convertFileSrc` é a ponte de asset do Tauri e não existe no navegador: o
 * painel continua montado lá (com os itens vazios), e um `throw` aqui derrubaria
 * a tela inteira por causa de uma miniatura. Mesmo cuidado de
 * `pixi/tokensRenderer.ts` com `convertFileSrc(undefined)`.
 */
export function fonteDaFoto(caminho: string): string | null {
  try {
    return convertFileSrc(caminho)
  } catch {
    return null
  }
}

/** Leva o fantasma ao ponteiro, centrado nele. Estilo direto: sem render do React por quadro. */
export function posicionarFantasma(fantasma: HTMLElement, ponto: { x: number; y: number }): void {
  fantasma.style.transform = `translate(${ponto.x}px, ${ponto.y}px) translate(-50%, -50%)`
}

/**
 * A pasta sob o ponteiro, e só se ela for DESTE painel; `null` fora de todas.
 * `elementFromPoint` enxerga através do fantasma porque ele tem
 * `pointer-events: none` (ver `.lb-acervo__fantasma` em TokenLibraryPanel.css).
 */
export function pastaSobOPonteiro(raiz: HTMLElement | null, x: number, y: number): HTMLElement | null {
  if (raiz === null || typeof document.elementFromPoint !== 'function') return null
  const alvo = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[${ATRIBUTO_DE_PASTA}]`) ?? null
  return alvo !== null && raiz.contains(alvo) ? alvo : null
}

/** O aperto em curso sobre um nome da estante. */
export interface ApertoNoItem {
  item: ItemDoAcervoNaTela
  pointerId: number
  inicio: { x: number; y: number }
  /** Passou do limiar: é arrasto, não clique. */
  arrastando: boolean
  /** Esc no meio do arrasto: o soltar seguinte não põe nada. */
  cancelado: boolean
}

/** Qual pergunta em linha está aberta — uma de cada vez, para a coluna estreita não virar um formulário. */
export type Pergunta =
  | { tipo: 'apagar-token'; id: string }
  | { tipo: 'mover-token'; id: string }
  | { tipo: 'apagar-pasta'; id: string }
  /** O clique na peça sem ficha: "Criar ficha" ou desistir, na própria linha. */
  | { tipo: 'criar-ficha'; id: string }
  | null
