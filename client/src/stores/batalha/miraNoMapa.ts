import { create } from 'zustand'
import type { Casa, LadoDaMira, PegadaNaGrade } from '../../lib/batalha/area'
import type { CorDoAlcance } from '../../lib/batalha/alcance/cor'
import { olhaNaDiagonal, usaDirecao, type FormaDoAlcance } from '../../lib/batalha/alcance/forma'
import type { MapaDoAlcance } from '../../lib/batalha/alcance/quemEntra'
import type { AcaoDaMira } from '../../lib/batalha/golpe'

/**
 * A MIRA NO MAPA (plano docs/design/habilidades/ALCANCE.md §7.2, fase E): o que a mira de quem age
 * mostra no chão da batalha, entre a `MiraDoGolpe` (a dona, que escreve) e a camada Pixi
 * `pixi/alcanceDoGolpe.ts` (no mestre e no jogador, que só lê). Ninguém guarda cópia.
 *
 * Duas listas: `local` (a mira desta tela; só ela tem o passar do mouse) e `remotas` (as miras dos
 * outros na mesa, a fase D põe aqui, já com a ficha e as paredes desta tela). A camada lê as duas
 * juntas por `mirasParaDesenhar`, então a fase D não muda a API da camada.
 *
 * O ponteiro (`apontar`) vira a casa em foco e o lado para onde a forma olha; muda o estado só
 * quando a casa ou o lado mudam, para o mouse correndo não acordar a mira a cada pixel.
 */

/**
 * Fase D do alcance: o que a mira desta tela diz à mesa (`batalha.mira`): só a ação (o host tira a
 * forma do cartão dele), o ponto e a ficha do centro. O lado vai pela `direcao` da mira.
 */
export interface MiraParaOFio {
  acao: AcaoDaMira
  ponto?: Casa
  centroId?: string
  /** B07: as fichas marcadas. Vão só da jogadora ao mestre (a casa vermelha no mapa dele); a nenhum outro jogador. */
  alvos?: readonly string[]
}

/** Uma mira como o chão a desenha: a forma que vale agora (com as condições) e onde quem usa está. */
export interface MiraNoMapa {
  /** A ficha de quem mira (uma mira por ficha). */
  tokenId: string
  /** A forma que vale agora, já com as condições de quem usa (`alcanceComCondicoes`). */
  forma: FormaDoAlcance
  cor: CorDoAlcance
  /** A ficha inteira de quem usa, na grade. */
  quemUsa: PegadaNaGrade
  /** Para onde a forma olha (a diagonal, só na linha com "Inclui diagonal"); `null` = a forma não olha para um lado. */
  direcao: LadoDaMira | null
  /** As casas de quem usa também acendem (a ajuda que o pega, a forma `si`). */
  acendeQuemUsa: boolean
  /** As paredes e a grade da conta (as que esta tela tem). */
  mapa: MapaDoAlcance
  /** O centro escolhido da área longe (a casa da granada ou a ficha); `null` = ainda não. */
  centro: PegadaNaGrade | null
  /** As fichas marcadas (os cantos de latão). */
  alvos: readonly PegadaNaGrade[]
  /** As fichas da mesa na grade: a área numa ficha acende a explosão da ficha sob o mouse. */
  fichas: readonly PegadaNaGrade[]
  /** Fase D: só na mira desta tela, o que vai à mesa; ausente = a mira não sai daqui (as dos outros, a do Testar). */
  fio?: MiraParaOFio
}

/** Uma mira na hora de desenhar: a casa sob o mouse vale só para a mira desta tela. */
export interface MiraNoDesenho extends MiraNoMapa {
  foco: Casa | null
}

interface EstadoDaMiraNoMapa {
  local: MiraNoMapa | null
  /** As miras dos outros (fase D); vazia até lá. */
  remotas: readonly MiraNoMapa[]
  /** A casa sob o mouse (só da tela local); `null` = fora do mapa ou sem mira. */
  foco: Casa | null
  /**
   * O lado do mouse em relação a quem usa, só nas formas que olham; `null` = no meio ou sem mira. Fora do mapa, o
   * último lado firme (`FIRMEZA_DO_LADO_MS`), não o que o mouse varreu ao sair.
   */
  lado: LadoDaMira | null
  mostrar: (mira: MiraNoMapa | null) => void
  /** Fase D: as miras dos outros, já resolvidas com a ficha e as paredes desta tela (a lista inteira troca). */
  mostrarDaMesa: (miras: readonly MiraNoMapa[]) => void
  /**
   * O mouse em px do mundo; sem mira local, nada muda. `sobreOMapa` `false` = o ponteiro está num painel
   * por cima do mapa (a própria mira, o menu): a forma NÃO vira e a casa em foco apaga. Conserto de
   * 27/11/2026 ("tá fora do alcance sendo que o bloco azul tá em cima do Hector"): ir do Hector até o
   * Lançar passava por cima do painel, a linha virava para o lado do painel e a conferência saía com
   * o lado novo.
   */
  apontar: (x: number, y: number, sobreOMapa?: boolean) => void
  /** O ponteiro saiu do mapa (painel por cima, fora do canvas): a casa em foco apaga e o lado volta ao firme. */
  soltarPonteiro: () => void
}

/** Perto do meio da ficha, o lado fica como está (o protótipo: 0,3 casa). */
const ZONA_MORTA_EM_CASAS = 0.3

/**
 * A diagonal pega o mouse entre 22,5° e 67,5° de um eixo: a tangente de 22,5° (a fatia de 45° em volta de
 * cada um dos 8 lados, como a rosa dos ventos).
 */
const TANGENTE_DA_FATIA = Math.tan(Math.PI / 8)

/**
 * O lado para onde o mouse está, visto do meio da ficha de quem usa; `null` = na zona morta. `comDiagonal`
 * (a linha reta com "Inclui diagonal"): os 8 lados; sem ele, os 4.
 */
export function ladoDoPonteiro(quemUsa: PegadaNaGrade, col: number, row: number, comDiagonal = false): LadoDaMira | null {
  const dx = col - (quemUsa.col + quemUsa.tamanho / 2)
  const dy = row - (quemUsa.row + quemUsa.tamanho / 2)
  const zona = quemUsa.tamanho / 2 - 0.5 + ZONA_MORTA_EM_CASAS
  if (Math.abs(dx) < zona && Math.abs(dy) < zona) return null
  if (comDiagonal) {
    const menor = Math.min(Math.abs(dx), Math.abs(dy))
    const maior = Math.max(Math.abs(dx), Math.abs(dy))
    if (menor > maior * TANGENTE_DA_FATIA) {
      if (dy < 0) return dx > 0 ? 'nordeste' : 'noroeste'
      return dx > 0 ? 'sudeste' : 'sudoeste'
    }
  }
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'leste' : 'oeste'
  return dy > 0 ? 'sul' : 'norte'
}

/**
 * O MOUSE A CAMINHO DO LANÇAR (09/12/2026, ao vivo na v0.6.33: "eu miro na hora da batalha mas quando vou atirar muda
 * o alvo"): o lado só conta como mirado depois de o mouse ficar nele este tempo. Ao sair do mapa (um painel por cima,
 * ou fora do canvas), o lado volta ao que estava firme antes: as casas que o mouse só varreu no caminho até o painel
 * da mira ou a Mesa da batalha (à direita de quem usa, por exemplo) não viram a forma.
 */
export const FIRMEZA_DO_LADO_MS = 500

/**
 * As trocas de lado do mouse sobre o mapa desde a última vez firme (a mais antiga já é a firme). Abrir a mira começa
 * do lado com que ela abriu; sair do mapa deixa só a firme.
 */
let trilhaDoLado: { lado: LadoDaMira | null; em: number }[] = []

/** O lado que estava valendo há `FIRMEZA_DO_LADO_MS` (o que o mouse varreu depois disso é caminho). */
function ladoFirme(agora: number): LadoDaMira | null {
  let firme = trilhaDoLado[0]?.lado ?? null
  for (const troca of trilhaDoLado) if (troca.em <= agora - FIRMEZA_DO_LADO_MS) firme = troca.lado
  return firme
}

function anotarOLado(lado: LadoDaMira | null, agora: number): void {
  trilhaDoLado.push({ lado, em: agora })
  // Só a última troca já firme e as de depois importam.
  let firmes = 0
  while (firmes + 1 < trilhaDoLado.length && (trilhaDoLado[firmes + 1]?.em ?? agora) <= agora - FIRMEZA_DO_LADO_MS) firmes += 1
  if (firmes > 0) trilhaDoLado = trilhaDoLado.slice(firmes)
}

function mesmaCasa(a: Casa | null, b: Casa | null): boolean {
  return a === b || (a !== null && b !== null && a.col === b.col && a.row === b.row)
}

export const useMiraNoMapa = create<EstadoDaMiraNoMapa>()((set, get) => ({
  local: null,
  remotas: [],
  foco: null,
  lado: null,
  mostrar: (mira) => {
    // A mira que abre começa firme no lado com que abriu (passar pelo mapa sem parar volta a ele ao sair).
    if (mira === null) trilhaDoLado = []
    else if (get().local === null) trilhaDoLado = [{ lado: mira.direcao, em: Number.NEGATIVE_INFINITY }]
    set(mira === null ? { local: null, foco: null, lado: null } : { local: mira })
  },
  mostrarDaMesa: (miras) => set({ remotas: miras }),
  apontar: (x, y, sobreOMapa = true) => {
    const { local, foco, lado } = get()
    if (local === null || local.mapa.grade <= 0) return
    if (!sobreOMapa) {
      get().soltarPonteiro()
      return
    }
    const col = x / local.mapa.grade
    const row = y / local.mapa.grade
    const casa = { col: Math.floor(col), row: Math.floor(row) }
    const novoFoco = mesmaCasa(foco, casa) ? foco : casa
    // Fora da zona morta o lado segue o mouse; dentro dela, fica o último.
    const novoLado = usaDirecao(local.forma) ? (ladoDoPonteiro(local.quemUsa, col, row, olhaNaDiagonal(local.forma)) ?? lado) : null
    if (novoLado !== lado) anotarOLado(novoLado, Date.now())
    if (novoFoco !== foco || novoLado !== lado) set({ foco: novoFoco, lado: novoLado })
  },
  soltarPonteiro: () => {
    const { foco, lado } = get()
    // Saiu do mapa (estava nele: a casa em foco): o lado volta ao firme, e só ele fica.
    if (foco === null) return
    const firme = trilhaDoLado.length === 0 ? lado : ladoFirme(Date.now())
    trilhaDoLado = [{ lado: firme, em: Number.NEGATIVE_INFINITY }]
    set(firme === lado ? { foco: null } : { foco: null, lado: firme })
  },
}))

/** Quanto o ponteiro pode andar entre apertar e soltar e ainda ser clique (px de tela): mais que isso é arrasto. */
const FOLGA_DO_CLIQUE_PX = 5

/** A casa é de uma ficha (a pegada inteira, do token grande também). */
function casaDeFicha(casa: Casa, fichas: readonly PegadaNaGrade[]): boolean {
  return fichas.some((ficha) => casa.col >= ficha.col && casa.col < ficha.col + ficha.tamanho && casa.row >= ficha.row && casa.row < ficha.row + ficha.tamanho)
}

/**
 * O clique no mapa com a mira aberta. Ouve o apertar e o soltar na janela inteira, na captura (antes de quem trata o
 * mapa: a Arena, o mapa do mestre e o do jogador, sem mexer em nenhum), e chama `aoClicar` quando o ponteiro estava
 * sobre o mapa nos dois (a casa em foco que o `apontar` deixa) e não andou (o arrasto da câmera ou da ficha não conta).
 * Devolve o desligar.
 */
function ouvirCliqueParado(aoClicar: () => void): () => void {
  let apertou: { pointerId: number; x: number; y: number } | null = null
  const aoApertar = (evento: PointerEvent) => {
    apertou = evento.button === 0 && useMiraNoMapa.getState().foco !== null ? { pointerId: evento.pointerId, x: evento.clientX, y: evento.clientY } : null
  }
  const aoSoltar = (evento: PointerEvent) => {
    const inicio = apertou
    apertou = null
    if (inicio === null || evento.pointerId !== inicio.pointerId || Math.hypot(evento.clientX - inicio.x, evento.clientY - inicio.y) > FOLGA_DO_CLIQUE_PX) return
    aoClicar()
  }
  window.addEventListener('pointerdown', aoApertar, true)
  window.addEventListener('pointerup', aoSoltar, true)
  return () => {
    window.removeEventListener('pointerdown', aoApertar, true)
    window.removeEventListener('pointerup', aoSoltar, true)
  }
}

/**
 * MIRA TRAVADA (pedido de 04/12/2026: "se eu dou lock in em um alvo porque que quando eu movo meu mouse ele tira
 * seleção"): o clique no mapa vira a forma para o lado do clique. A casa de ficha não conta (o clique na ficha marca o
 * alvo, pelo caminho de sempre).
 */
export function ouvirCliqueNoMapa(aoClicar: (lado: LadoDaMira) => void): () => void {
  return ouvirCliqueParado(() => {
    const { local, foco, lado } = useMiraNoMapa.getState()
    if (local === null || foco === null || lado === null || casaDeFicha(foco, local.fichas)) return
    aoClicar(lado)
  })
}

/** A ÁREA NUM PONTO (29/12/2026): o clique no mapa escolhe a casa do centro, a mesma da grade do cartão; a casa com ficha também vale. */
export function ouvirCasaNoMapa(aoClicar: (casa: Casa) => void): () => void {
  return ouvirCliqueParado(() => {
    const { local, foco } = useMiraNoMapa.getState()
    if (local !== null && foco !== null) aoClicar(foco)
  })
}

let guardado: { local: MiraNoMapa | null; remotas: readonly MiraNoMapa[]; foco: Casa | null; miras: readonly MiraNoDesenho[] } | null = null

/**
 * O que a camada do chão desenha: a mira desta tela (com o foco do mouse) e as dos outros. A mesma
 * lista enquanto nada muda (a camada compara pela referência).
 */
export function mirasParaDesenhar(estado: Pick<EstadoDaMiraNoMapa, 'local' | 'remotas' | 'foco'>): readonly MiraNoDesenho[] {
  if (guardado !== null && guardado.local === estado.local && guardado.remotas === estado.remotas && guardado.foco === estado.foco) return guardado.miras
  const daMesa = estado.remotas.filter((mira) => mira.tokenId !== estado.local?.tokenId).map((mira) => ({ ...mira, foco: null }))
  const miras = estado.local === null ? daMesa : [{ ...estado.local, foco: estado.foco }, ...daMesa]
  guardado = { local: estado.local, remotas: estado.remotas, foco: estado.foco, miras }
  return miras
}
