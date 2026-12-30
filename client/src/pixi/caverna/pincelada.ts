import { avisarCamadaTravada } from '../../lib/avisoCamadaTravada'
import { camadaTravada } from '../../lib/camadas/trava'
import { DE_OUTRO, LARGURA_DA_FICHA, cavar, encher, encherOResto, soFresta, tirar, type CenaDaCaverna, type GestoFeito } from '../../regras/caverna/gestos'
import { CELULAS } from '../../regras/caverna/malha'
import { cavernaDoPiso, cenaDaCaverna, comOGesto, comoNasce, gradeDaCaverna, type CaraNova } from '../../regras/caverna/noMapa'
import { juntar } from '../../regras/caverna/ruido'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { outraSemente } from '../../stores/cidade/fazerACidade'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import type { ComoGravouACaverna } from '../../stores/mapa/fatiaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import type { CavernaNoMapa } from './cavernaNoMapa'

/** De quanto em quanto tempo os pontos da mão viram rocha aberta, em ms. */
const RITMO_DO_PINCEL = 50

const GESTOS = { cavar, encher, tirar } as const
export type OQuePincela = keyof typeof GESTOS

/** A camada Terreno está travada? O gesto para antes de começar, com o aviso dela. */
export function terrenoTravado(map: MapData): boolean {
  const travada = camadaTravada(map, 'terreno')
  if (travada !== null) avisarCamadaTravada(travada)
  return travada !== null
}

export interface CenaDoGesto {
  readonly cena: CenaDaCaverna
  /** Na primeira vez que se cava num andar vazio a rocha nasce no mapa todo, no mesmo passo. */
  readonly nasceu: Caixa | null
  readonly nascer: CaraNova
}

/** O andar em edição como o próximo gesto o encontra. */
export function cenaDoGesto(map: MapData, piso: number, cava: boolean): CenaDoGesto {
  const { emVolta, casca, irregular, aparencia } = useFerramentaDaCaverna.getState()
  const cena = cenaDaCaverna(map, piso, { casca, irregular })
  const nascer = { grao: outraSemente(), aparencia }
  if (!cava || cavernaDoPiso(map, piso) !== undefined || comoNasce(map, piso, emVolta) === 'volta') return { cena, nasceu: null, nascer }
  const cheia = encherOResto(cena)
  return { cena: cheia.cena, nasceu: cheia.caixa, nascer }
}

const AVISO_DA_FRESTA = 'Saiu só uma fresta. A ficha passa, com o corpo por cima da pedra. Para um corredor folgado, use o pincel a partir de 1,5 quadrado.'
const AVISO_DE_OUTRO = 'Aqui é de uma sala, de um chão ou de um caminho. A caverna não mexe no que você já pôs.'
const AVISO_DO_LIVRE = 'O Fora do Chão desta cena passou a Livre: sem isso, a ficha não sairia do Chão para entrar na caverna.'

/** Grava o que o gesto fez e diz no cartão o que o mestre precisa saber. `false` = nada mudou no mapa. */
export function gravarNaCaverna(feito: GestoFeito, nascer: CaraNova, avisos: readonly (string | undefined)[]): boolean {
  const como = useMapStore.getState().porNaCaverna(feito, nascer)
  dizerDaCaverna(avisos, como)
  return como !== 'nada'
}

export function dizerDaCaverna(avisos: readonly (string | undefined)[], como: ComoGravouACaverna): void {
  const dizer = [...avisos, como === 'liberou' ? AVISO_DO_LIVRE : undefined].filter((aviso) => aviso !== undefined)
  useFerramentaDaCaverna.getState().dizer(dizer.join(' '))
}

/** O ponto cai no que já é de outra coisa do mapa. */
export const deOutro = ({ L, A, reservas }: CenaDaCaverna, [x, y]: Ponto): boolean => {
  const [i, j] = [Math.floor(x * CELULAS), Math.floor(y * CELULAS)]
  return i >= 0 && j >= 0 && i < L && j < A && reservas[j * L + i] === DE_OUTRO
}

export interface Pincelada {
  /** `false` = o cadeado segurou. */
  comecar: (oQue: OQuePincela, p: RegionPoint) => boolean
  mover: (pontos: readonly RegionPoint[]) => void
  soltar: () => void
  /** Volta como estava antes do traço. */
  desistir: () => void
  oQue: () => OQuePincela | null
}

/**
 * A PINCELADA: a rocha muda na hora, num rascunho fora da store, e o mapa só recebe o traço inteiro ao soltar. Gravada a cada
 * passo, ela refaria painel, névoa e recorte de cada jogadora vinte vezes por segundo.
 */
export function criarPincelada(noMapa: Pick<CavernaNoMapa, 'rascunhar'>): Pincelada {
  interface EmCurso extends CenaDoGesto {
    readonly oQue: OQuePincela
    readonly map: MapData
    readonly piso: number
    readonly grade: number
    readonly largura: number
    atual: CenaDaCaverna
    mudou: Caixa | null
    /** O último ponto já pincelado. */
    de: Ponto
    espera: Ponto[]
    relogio: ReturnType<typeof setTimeout> | null
  }
  let traco: EmCurso | null = null

  function passar(): void {
    if (traco === null) return
    traco.relogio = null
    if (traco.espera.length === 0) return
    const pontos = [traco.de, ...traco.espera]
    traco.espera = []
    traco.de = pontos[pontos.length - 1]
    const { cena, caixa } = GESTOS[traco.oQue](traco.atual, pontos, traco.largura)
    if (caixa === null) return
    traco.atual = cena
    traco.mudou = juntar(traco.mudou, caixa)
    const [x, y] = traco.de
    noMapa.rascunhar(comOGesto(traco.map, traco.piso, feitoAteAqui(traco), traco.nascer), { x, y })
  }

  const feitoAteAqui = ({ atual, mudou, nasceu }: EmCurso): GestoFeito => ({ cena: atual, caixa: mudou === null ? null : nasceu === null ? mudou : juntar(nasceu, mudou) })

  function acabar(): EmCurso | null {
    const feito = traco
    if (feito !== null && feito.relogio !== null) clearTimeout(feito.relogio)
    traco = null
    return feito
  }

  return {
    comecar(oQue, p) {
      const { map, pisoAtivo } = useMapStore.getState()
      if (terrenoTravado(map)) return false
      acabar()
      const grade = gradeDaCaverna(map, pisoAtivo)
      const comeco: Ponto = [p.x / grade, p.y / grade]
      const doGesto = cenaDoGesto(map, pisoAtivo, oQue === 'cavar')
      traco = { ...doGesto, oQue, map, piso: pisoAtivo, grade, largura: useFerramentaDaCaverna.getState().pincel, atual: doGesto.cena, mudou: null, de: comeco, espera: [comeco], relogio: null }
      passar()
      return true
    },
    mover(pontos) {
      if (traco === null) return
      const { grade } = traco
      for (const p of pontos) traco.espera.push([p.x / grade, p.y / grade])
      traco.relogio ??= setTimeout(passar, RITMO_DO_PINCEL)
    },
    soltar() {
      passar()
      const feito = acabar()
      if (feito === null) return
      const { oQue, cena, atual, largura, de } = feito
      const fino = oQue === 'cavar' && largura < LARGURA_DA_FICHA && feito.mudou !== null && soFresta(cena, atual)
      const barrado = oQue === 'cavar' && feito.mudou === null && deOutro(cena, de)
      gravarNaCaverna(feitoAteAqui(feito), feito.nascer, [fino ? AVISO_DA_FRESTA : undefined, barrado ? AVISO_DE_OUTRO : undefined])
      noMapa.rascunhar(null, null)
    },
    desistir() {
      if (acabar() !== null) noMapa.rascunhar(null, null)
    },
    oQue: () => traco?.oQue ?? null,
  }
}
