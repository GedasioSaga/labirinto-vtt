/**
 * AS PEÇAS GIRATÓRIAS no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { CenaDoRelevo } from '../tipos'

// ------------------------------------------------------------------ as peças giratórias (28/11, 2º da fila de puzzles)

/**
 * AS PEÇAS GIRATÓRIAS (`docs/design/puzzles/FILA.md`): um medalhão na parede
 * com 3 a 6 anéis em volta de um miolo fixo. Cada anel gira de 45 em 45 graus
 * (`PASSOS_DO_GIRO` posições); o puzzle cede com todos na posição certa. Mora
 * no `futuro`, como a combinação (o app de antes guarda "como veio").
 *
 * O desenho gravado nos anéis: uma cena de fábrica (as do painel em relevo,
 * recortadas num círculo), uma imagem do mestre (`imagem`, `midia:<id>`) ou
 * símbolos (cada anel com os 8 de `SIMBOLOS_DO_ANEL`; `simbolos[k]` é o que o
 * anel `k` precisa mostrar na marca de cima). Os anéis contam de fora para dentro.
 *
 * `vizinhas`: girar um anel leva junto os dois vizinhos (o modo difícil).
 * `embaralho`: a semente do começo; o começo sai dela por giros de verdade,
 * então sempre tem solução. A posição certa e o começo ficam só no host.
 */
export interface GiratoriasDoPuzzle {
  tipo: 'giratorias'
  desenho: DesenhoDasGiratorias
  cena: CenaDoRelevo
  imagem: string | null
  material: MaterialDasGiratorias
  aneis: number
  simbolos: SimboloDoAnel[]
  vizinhas: boolean
  embaralho: number
  /** Castiga a cada N giros (de `CASTIGO_A_CADA_MIN` a `CASTIGO_A_CADA_MAX`); ausente = nunca, como antes de 29/11. */
  castigoACada?: number
  /** O começo montado à mão pelo mestre (29/11): `comeco[k]` = quantos dentes de 45 graus o anel `k` começa fora. Ausente = o sorteado. */
  comeco?: number[]
}

export type DesenhoDasGiratorias = 'cena' | 'imagem' | 'simbolos'
export const DESENHOS_DAS_GIRATORIAS: readonly DesenhoDasGiratorias[] = ['cena', 'imagem', 'simbolos']

export type MaterialDasGiratorias = 'bronze' | 'ferro' | 'prata' | 'pedra'
export const MATERIAIS_DAS_GIRATORIAS: readonly MaterialDasGiratorias[] = ['bronze', 'ferro', 'prata', 'pedra']

/** Os 8 símbolos de cada anel, um por posição. */
export type SimboloDoAnel = 'sol' | 'lua' | 'estrela' | 'olho' | 'peixe' | 'coroa' | 'chave' | 'ancora'
export const SIMBOLOS_DO_ANEL: readonly SimboloDoAnel[] = ['sol', 'lua', 'estrela', 'olho', 'peixe', 'coroa', 'chave', 'ancora']

/** Quantas posições um anel tem numa volta (de 45 em 45 graus). */
export const PASSOS_DO_GIRO = 8
export const ANEIS_MIN = 3
export const ANEIS_MAX = 6
export const ANEIS_PADRAO = 4

/**
 * O medalhão como o jogador o vê (lista branca do recorte): o desenho, o
 * material e onde cada anel está agora. Nunca vão a posição certa nem o começo.
 * `giros[k]` = a posição do anel `k` (de fora para dentro), em passos no
 * sentido horário; nos símbolos, o que está na marca sai dela (`simboloNaMarca`).
 */
export interface GiratoriasNaVista {
  desenho: DesenhoDasGiratorias
  /** Só no desenho `cena`. */
  cena: CenaDoRelevo | null
  /** Só no desenho `imagem` (`null` = o mestre ainda não escolheu). */
  imagem: string | null
  material: MaterialDasGiratorias
  giros: number[]
  vizinhas: boolean
}
