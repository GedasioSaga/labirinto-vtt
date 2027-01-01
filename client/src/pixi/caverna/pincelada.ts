import { avisarCamadaTravada } from '../../lib/avisoCamadaTravada'
import { camadaTravada } from '../../lib/camadas/trava'
import { DE_OUTRO, LARGURA_DA_FICHA, cavar, encher, encherOResto, soFresta, tirar, type CenaDaCaverna, type GestoFeito } from '../../regras/caverna/gestos'
import { ABISMO, CELULAS, CHAO } from '../../regras/caverna/malha'
import { CODIGO_DO_NIVEL, cavaJunto, porNivel } from '../../regras/caverna/niveis'
import { cavernaDoPiso, cenaDaCaverna, comOGesto, comoNasce, gradeDaCaverna, type CaraNova } from '../../regras/caverna/noMapa'
import { juntar } from '../../regras/caverna/ruido'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { outraSemente } from '../../stores/cidade/fazerACidade'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import type { GravouNaCaverna } from '../../stores/mapa/fatiaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, RegionPoint } from '../../types/map'
import type { CavernaNoMapa } from './cavernaNoMapa'

/** De quanto em quanto tempo os pontos da mão viram rocha aberta, em ms. */
const RITMO_DO_PINCEL = 50

const GESTOS = { cavar, encher, tirar } as const
/** `planar` devolve o nível de sempre: é o Alt dos Níveis e do Abismo. */
export type OQuePincela = keyof typeof GESTOS | 'nivel' | 'abismo' | 'planar'
export const CAVAM: ReadonlySet<OQuePincela> = new Set(['cavar', 'nivel', 'abismo'])

type PassoDoPincel = (cena: CenaDaCaverna, pontos: readonly Ponto[], largura: number) => GestoFeito

/** O código que os Níveis e o Abismo pintam agora. */
export const codigoQuePinta = (oQue: 'nivel' | 'abismo' | 'planar'): number => (oQue === 'abismo' ? ABISMO : oQue === 'planar' ? CHAO : CODIGO_DO_NIVEL[useFerramentaDaCaverna.getState().nivel])

/** Um traço dos Níveis ou do Abismo diz na primeira célula se cava junto, e não muda de ideia no meio. */
function passoDe(oQue: OQuePincela, cena: CenaDaCaverna, comeco: Ponto): PassoDoPincel {
  if (oQue === 'cavar' || oQue === 'encher' || oQue === 'tirar') return GESTOS[oQue]
  const alvo = codigoQuePinta(oQue)
  const cava = oQue !== 'planar' && cavaJunto(cena, comeco)
  return (atual, pontos, largura) => porNivel(atual, pontos, largura, alvo, cava)
}

/** A camada Terreno está travada? O gesto para antes de começar, com o aviso dela. */
export function terrenoTravado(map: MapData): boolean {
  const travada = camadaTravada(map, 'terreno')
  if (travada !== null) avisarCamadaTravada(travada)
  return travada !== null
}

export interface CenaDoGesto {
  readonly cena: CenaDaCaverna
  /** Na primeira vez que se cava num andar vazio a rocha nasce no mapa todo, no mesmo passo: a caverna com ela, de onde o gesto parte. */
  readonly nascida?: GestoFeito['nascida']
  readonly nascer: CaraNova
  /** O mapa em que a rocha do mapa todo já nasceu: o rascunho parte dele, e cada passo do pincel só troca os blocos que tocou. */
  readonly nascido: MapData
}

/** O andar em edição como o próximo gesto o encontra. */
export function cenaDoGesto(map: MapData, piso: number, cava: boolean): CenaDoGesto {
  const { encheOVazio, casca, irregular, aparencia } = useFerramentaDaCaverna.getState()
  const caverna = cavernaDoPiso(map, piso)
  const cena = cenaDaCaverna(map, piso, { casca: caverna?.casca ?? casca, irregular })
  const soEmVolta = comoNasce(map, piso, encheOVazio) === 'volta'
  const nascer: CaraNova = { grao: outraSemente(), aparencia, ...(soEmVolta || !cava ? { casca } : {}) }
  if (!cava || caverna !== undefined || soEmVolta) return { cena, nascer, nascido: map }
  const cheia = encherOResto(cena)
  const nascido = comOGesto(map, piso, cheia, nascer)
  return { cena: cheia.cena, nascida: cavernaDoPiso(nascido, piso)?.blocos, nascer, nascido }
}

const AVISO_DA_FRESTA = 'Saiu só uma fresta. A ficha passa, com o corpo por cima da pedra. Para um corredor folgado, use o pincel a partir de 1,5 quadrado.'
export const AVISO_DE_OUTRO = 'Aqui é de uma sala, de um chão ou de um caminho. A caverna não mexe no que você já pôs.'
const AVISO_DO_LIVRE = 'O Fora do Chão desta cena passou a Livre: sem isso, a ficha não sairia do Chão para entrar na caverna.'

/** Grava o que o gesto fez e diz no cartão o que o mestre precisa saber. `false` = nada mudou no mapa. */
export function gravarNaCaverna(feito: GestoFeito, nascer: CaraNova, avisos: readonly (string | undefined)[]): boolean {
  const gravou = useMapStore.getState().porNaCaverna(feito, nascer)
  dizerDaCaverna(avisos, gravou)
  return gravou.como !== 'nada'
}

export function dizerDaCaverna(avisos: readonly (string | undefined)[], { como, avisos: doMapa }: GravouNaCaverna): void {
  const dizer = [...avisos, ...doMapa, como === 'liberou' ? AVISO_DO_LIVRE : undefined].filter((aviso) => aviso !== undefined)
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
    readonly passo: PassoDoPincel
    /** Por que o traço não pegou nada, enquanto não pega. */
    aviso: string | undefined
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
    const { cena, caixa, aviso } = traco.passo(traco.atual, pontos, traco.largura)
    if (caixa === null) {
      traco.aviso = aviso
      return
    }
    traco.atual = cena
    traco.mudou = juntar(traco.mudou, caixa)
    const [x, y] = traco.de
    noMapa.rascunhar(comOGesto(traco.nascido, traco.piso, feitoAteAqui(traco), traco.nascer), { x, y })
  }

  const feitoAteAqui = ({ atual, mudou, nascida }: EmCurso): GestoFeito => ({ cena: atual, caixa: mudou, nascida })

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
      const doGesto = cenaDoGesto(map, pisoAtivo, CAVAM.has(oQue))
      traco = { ...doGesto, oQue, map, piso: pisoAtivo, grade, largura: useFerramentaDaCaverna.getState().pincel, passo: passoDe(oQue, doGesto.cena, comeco), aviso: undefined, atual: doGesto.cena, mudou: null, de: comeco, espera: [comeco], relogio: null }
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
      const barrado = CAVAM.has(oQue) && feito.mudou === null && deOutro(cena, de)
      gravarNaCaverna(feitoAteAqui(feito), feito.nascer, [fino ? AVISO_DA_FRESTA : undefined, barrado ? AVISO_DE_OUTRO : feito.mudou === null && oQue !== 'cavar' ? feito.aviso : undefined])
      noMapa.rascunhar(null, null)
    },
    desistir() {
      if (acabar() !== null) noMapa.rascunhar(null, null)
    },
    oQue: () => traco?.oQue ?? null,
  }
}
