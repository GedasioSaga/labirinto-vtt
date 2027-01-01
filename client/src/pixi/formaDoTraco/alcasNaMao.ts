/**
 * O GESTO DAS ALÇAS de uma forma pronta: puxar um ponto, pôr um no meio da linha, tirar com dois cliques ou Alt, esticar pelo canto, girar pela
 * bolinha e levar pela cruz. Um só para o Relevo e a Caverna: quem usa diz o que está na mão, mostra como ficaria e grava ao soltar.
 */
import { arrastarBolinha, tirarBolinha } from '../../lib/agua/bolinhas'
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { esticadaDe, giroEmVolta } from '../../regras/relevo/aMao/editar'
import { alcaNoPonto, alvoNoFio, cantoDaCaixa, cantoOposto, comPontoNoMeio, lugaresDasAlcas, paraPontos, pontoDoFio, type Alca, type AlcasDaForma, type FioDaForma } from '../relevo/edicao/alcasDaForma'
import { dizerTamanho, riscarAlcas } from '../relevo/edicao/riscosDaEdicao'
import type { PenaDoRelevo } from '../relevo/penaDoRelevo'
import type { Placa } from '../relevo/placasDoRelevo'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
/** Dois cliques no mesmo ponto dentro deste tempo o tiram. */
const DOIS_CLIQUES_MS = 380
/** Com Shift, o giro para de 15 em 15 graus. */
const PASSO_DO_GIRO = Math.PI / 12
/** Esticada até isto do que era; menos que isto a forma viraria um risco. */
const MENOR_ESTICADA = 0.08
const ACIMA_DO_DEDO_PX = 26
const MINIMO = { fechado: 3, aberto: 2 } as const

/** O que está na mão, com as alças de agora. */
export interface ComAlcas<T> {
  readonly dono: T
  /** Quem ela é: dois cliques só valem no mesmo ponto da mesma forma. */
  readonly id: string
  readonly alcas: AlcasDaForma
  readonly lugares: ReturnType<typeof lugaresDasAlcas>
}

/** Cada um mostra como ficaria e devolve o que gravar se a mão soltar ali. */
export interface QuemTemAlcas<T> {
  readonly pxPorQuadrado: () => number
  /** `null` = não há o que puxar. */
  readonly daMao: () => ComAlcas<T> | null
  readonly meio: (dono: T) => Ponto
  readonly comFio: (dono: T, qual: number, pontos: readonly Ponto[]) => () => void
  readonly comLeva: (dono: T, leva: (p: Ponto) => Ponto) => () => void
  /** Só de quem tem cruz. */
  readonly comCruz?: (dono: T, dx: number, dy: number) => () => void
  readonly faltamPontos: (fechado: boolean) => void
  /** O arrasto acabou: some o que ele mostrava. */
  readonly largar: () => void
}

interface Arrasto<T> extends Pick<ComAlcas<T>, 'dono' | 'id' | 'alcas'> {
  readonly alca: Alca
  readonly de: Ponto
  readonly tira: boolean
  readonly fio: FioDaForma | null
  readonly k: number
  andou: boolean
  /** O que gravar se ele soltar agora. */
  gravar: (() => void) | null
  placa: { readonly onde: Ponto; readonly texto: string } | null
}

export interface GestoDasAlcas {
  emGesto: () => boolean
  /** O cursor da alça debaixo do dedo; `null` = não há alça aqui. */
  cursorEm: (p: Ponto) => string | null
  /** `true` = pegou uma alça: o gesto é dela. */
  apertar: (p: Ponto, alt: boolean) => boolean
  /** `igual`: o Shift. Estica igual para os lados e gira de 15 em 15 graus. */
  mover: (p: Ponto, igual: boolean) => void
  soltar: () => void
  cancelar: () => void
  riscar: (pena: PenaDoRelevo) => readonly Placa[]
}

function cursorDa(alca: Alca, puxando: boolean): string {
  if (alca.tipo === 'canto') return alca.canto[0] === alca.canto[1] ? 'nwse-resize' : 'nesw-resize'
  if (alca.tipo === 'cruz') return 'move'
  return puxando ? 'grabbing' : 'grab'
}

export function criarGestoDasAlcas<T>({ pxPorQuadrado, daMao, meio, comFio, comLeva, comCruz, faltamPontos, largar: esconder }: QuemTemAlcas<T>): GestoDasAlcas {
  let arrasto: Arrasto<T> | null = null
  let comDedo: Alca | null = null
  let ultimo: { readonly chave: string; readonly quando: number } | null = null

  const alcaEm = (p: Ponto): Alca | null => {
    const dela = daMao()
    return dela === null ? null : alcaNoPonto(dela.lugares, p, pxPorQuadrado())
  }

  function tirarPonto(a: Arrasto<T>): void {
    if (a.alca.tipo !== 'ponto' || a.fio === null || a.fio.soAsPontas) return
    const { pontos, marcadas, fechado } = a.fio
    const resto = tirarBolinha(pontos, marcadas, a.k, fechado, fechado ? MINIMO.fechado : MINIMO.aberto)
    if (resto === null) faltamPontos(fechado)
    else comFio(a.dono, a.alca.fio, paraPontos(resto.pontos))()
  }

  function puxarFio(a: Arrasto<T>, [x, y]: Ponto): void {
    if (a.fio === null || (a.alca.tipo !== 'ponto' && a.alca.tipo !== 'meio')) return
    const { pontos, marcadas, fechado } = a.fio
    const [ox, oy] = pontoDoFio(pontos[marcadas[a.k]])
    a.gravar = comFio(a.dono, a.alca.fio, paraPontos(arrastarBolinha(pontos, marcadas, a.k, alvoNoFio([ox + x - a.de[0], oy + y - a.de[1]]), fechado)))
  }

  function puxarCanto(a: Arrasto<T>, [x, y]: Ponto, igual: boolean): void {
    if (a.alca.tipo !== 'canto' || a.alcas.caixa === null) return
    const [canto, parado] = [cantoDaCaixa(a.alcas.caixa, a.alca.canto), cantoDaCaixa(a.alcas.caixa, cantoOposto(a.alca.canto))]
    const [largo, alto] = [canto[0] - parado[0], canto[1] - parado[1]]
    let [ex, ey] = [Math.max(MENOR_ESTICADA, (largo + x - a.de[0]) / largo), Math.max(MENOR_ESTICADA, (alto + y - a.de[1]) / alto)]
    if (igual) ex = ey = Math.max(ex, ey)
    const leva = esticadaDe(parado, ex, ey)
    a.gravar = comLeva(a.dono, leva)
    a.placa = { onde: leva(canto), texto: dizerTamanho(largo * ex, alto * ey) }
  }

  function girar(a: Arrasto<T>, [x, y]: Ponto, igual: boolean): void {
    const centro = meio(a.dono)
    const livre = Math.atan2(y - centro[1], x - centro[0]) - Math.atan2(a.de[1] - centro[1], a.de[0] - centro[0])
    const angulo = igual ? Math.round(livre / PASSO_DO_GIRO) * PASSO_DO_GIRO : livre
    a.gravar = comLeva(a.dono, giroEmVolta(centro, angulo))
    a.placa = { onde: centro, texto: `${Math.round((Math.atan2(Math.sin(angulo), Math.cos(angulo)) * 180) / Math.PI)} graus` }
  }

  function largar(): void {
    arrasto = null
    esconder()
  }

  return {
    emGesto: () => arrasto !== null,
    cursorEm(p) {
      comDedo = arrasto?.alca ?? alcaEm(p)
      return comDedo === null ? null : cursorDa(comDedo, arrasto !== null)
    },
    apertar(p, alt) {
      const dela = daMao()
      const alca = alcaEm(p)
      if (dela === null || alca === null) return false
      const doFio = alca.tipo === 'ponto' || alca.tipo === 'meio' ? dela.alcas.fios[alca.fio] : null
      const com = doFio !== null && alca.tipo === 'meio' ? comPontoNoMeio(doFio, alca.k) : { fio: doFio, k: 'k' in alca ? alca.k : 0 }
      arrasto = { alca, dono: dela.dono, id: dela.id, alcas: dela.alcas, de: p, tira: alt, ...com, andou: false, gravar: null, placa: null }
      comDedo = alca
      return true
    },
    mover(p, igual) {
      const a = arrasto
      if (a === null) return
      if (!a.andou && comprimento(p[0] - a.de[0], p[1] - a.de[1]) * pxPorQuadrado() <= TREMOR_PX) return
      a.andou = true
      if (a.alca.tipo === 'canto') puxarCanto(a, p, igual)
      else if (a.alca.tipo === 'giro') girar(a, p, igual)
      else if (a.alca.tipo === 'cruz') a.gravar = comCruz?.(a.dono, p[0] - a.de[0], p[1] - a.de[1]) ?? null
      else puxarFio(a, p)
    },
    soltar() {
      const a = arrasto
      if (a === null) return
      largar()
      const chave = `${a.id}|${JSON.stringify(a.alca)}`
      const agora = performance.now()
      const deNovo = !a.andou && ultimo?.chave === chave && agora - ultimo.quando <= DOIS_CLIQUES_MS
      ultimo = a.andou || deNovo ? null : { chave, quando: agora }
      if (a.andou) a.gravar?.()
      else if (a.tira || deNovo) tirarPonto(a)
      largar()
    },
    cancelar: largar,
    riscar(pena) {
      const placa = arrasto?.placa ?? null
      // No meio do arrasto as alças somem: elas ainda estão no lugar de antes, e cobririam o que ele está vendo mudar.
      if (arrasto?.andou !== true) riscarAlcas(pena, daMao()?.lugares ?? [], comDedo)
      return placa === null ? [] : [{ x: placa.onde[0] * pena.grade, y: placa.onde[1] * pena.grade, texto: placa.texto, acima: ACIMA_DO_DEDO_PX }]
    },
  }
}
