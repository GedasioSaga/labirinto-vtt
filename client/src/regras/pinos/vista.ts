/**
 * DO PINO PARA O QUE SE PINTA. A vista do mestre sai do mapa inteiro, com os selos de estado; a da jogadora sai só do recorte dela. Pino de antes
 * (sem `estilo`) não entra aqui: quem o desenha é `pixi/drawPins.ts`, como sempre.
 */
import { corDoPino as corDaFicha } from '../../lib/marcadorDeContinente'
import { isPlayerSafePinImage } from '../../lib/pins'
import type { MapData, Pin } from '../../types/map'
import type { FormaDoPino, MaterialDoPino } from '../../types/mapa/pinosDeIntencao'
import { CORES_DO_PINO_NOVO } from './intencoes'
import { estadoDoMestre, grupoDoPino } from './quemVe'
import { passosDaTrilha } from './trilha'

export interface SeloDoPino {
  icone: string
  fundo: string
  tinta: string
}
export interface PinoPintado {
  id: string
  x: number
  y: number
  forma: FormaDoPino
  material: MaterialDoPino
  cor: string
  icone: string
  foto: string | null
  tamanho: number
  sombra: boolean
  movimento: boolean
  /** O que se lê embaixo dele; vazio = nada. */
  nome: string
  selos: readonly SeloDoPino[]
  /** A cor de cada uma que já o abriu. */
  vistos: readonly string[]
  op: number
  tracejado: boolean
  cinza: boolean
  novo: boolean
  aberto: boolean
}
export interface FioPintado {
  cor: string
  pontos: readonly string[]
  /** Só na vista do mestre: o número de cada passo e se elas já passaram por ele. */
  passos?: ReadonlyMap<string, { n: number; feito: boolean }>
}
export interface VistaDosPinos {
  pinos: readonly PinoPintado[]
  fios: readonly FioPintado[]
  semMontes: boolean
}

export const SELOS = {
  escondido: { icone: 'cego', fundo: '#3a2c20', tinta: '#f6dfae' },
  trancado: { icone: 'cadeado', fundo: '#7a4a2a', tinta: '#ffe9c0' },
  usado: { icone: 'certo', fundo: '#54724a', tinta: '#f4ffe6' },
  meu: { icone: 'pena', fundo: '#4a4e55', tinta: '#eef0f2' },
  nota: { icone: 'pena', fundo: '#8a6a4a', tinta: '#fff1d4' },
} as const satisfies Record<string, SeloDoPino>

const SO_COR = /^#[0-9a-f]{6}$/i
/** A cor da peça: a escolhida ou a primeira da paleta. A pena só entende `#rrggbb`. */
export const corDaPeca = (pin: Pick<Pin, 'cor'>): string => (pin.cor !== undefined && SO_COR.test(pin.cor) ? pin.cor : CORES_DO_PINO_NOVO[0])
/** A imagem que cabe na cabeça: a do pino, quando o mestre pediu e ela é segura de abrir. */
export const fotoDaCabeca = ({ estilo, image }: Pick<Pin, 'estilo' | 'image'>): string | null => (estilo?.fotoNaCabeca === true && image !== null && isPlayerSafePinImage(image) ? image : null)

type PinoComEstilo = Pin & { estilo: NonNullable<Pin['estilo']> }
export const temEstilo = (pin: Pin): pin is PinoComEstilo => pin.estilo !== undefined

const daCara = (pin: PinoComEstilo) => ({
  id: pin.id, x: pin.x, y: pin.y, forma: pin.estilo.forma, material: pin.estilo.material, icone: pin.estilo.icone,
  cor: corDaPeca(pin), foto: fotoDaCabeca(pin), tamanho: pin.escala ?? 1, sombra: pin.estilo.semSombra !== true, movimento: pin.estilo.parado !== true,
})

/** Um pino sem estado nenhum: a prévia na ponta do mouse e as miniaturas. */
export const pinoSolto = (pin: Pin): PinoPintado | null =>
  temEstilo(pin) ? { ...daCara(pin), nome: '', selos: [], vistos: [], op: 1, tracejado: false, cinza: false, novo: false, aberto: false } : null

/** `pins` = os do piso e das camadas à vista no editor. */
export function vistaDoMestre(map: MapData, pins: readonly Pin[], aberto: string | null): VistaDosPinos {
  const chaves = map.pinosDoMapa?.grupos
  const fichas = new Map(map.tokens.map((t) => [t.id, t]))
  const pinos = pins.filter(temEstilo).filter((pin) => pin.id === aberto || chaves?.[grupoDoPino(pin)]?.oculto !== true).map((pin): PinoPintado => {
    const e = estadoDoMestre(pin)
    const selos = [...(e.usado ? [SELOS.usado] : []), ...(e.trancado ? [SELOS.trancado] : []), ...(e.escondido ? [SELOS.escondido] : []), ...(e.soMeu ? [SELOS.meu] : [])]
    const vistos = e.vistoPor.flatMap((id) => {
      const ficha = fichas.get(id)
      return ficha === undefined ? [] : [corDaFicha(ficha, null)]
    })
    const nome = pin.estilo.semNome === true ? '' : (pin.nome ?? pin.regra?.lembrete ?? '')
    return { ...daCara(pin), nome, selos, vistos, op: e.escondido || e.soMeu ? 0.74 : 1, tracejado: e.escondido, cinza: e.usado, novo: false, aberto: pin.id === aberto }
  })
  const naTela = new Set(pinos.map(({ id }) => id))
  const fios = (map.trilhasDePinos ?? []).map((trilha): FioPintado => {
    const passos = passosDaTrilha(trilha, map.pins).filter(({ pin }) => naTela.has(pin.id))
    return { cor: trilha.cor, pontos: passos.map(({ pin }) => pin.id), passos: new Map(passos.map(({ pin, n }) => [pin.id, { n, feito: pin.mesa?.usado === true || (pin.mesa?.abriram?.length ?? 0) > 0 }])) }
  })
  return { pinos, fios, semMontes: map.pinosDoMapa?.semMontes === true }
}

/** `pins` já é o recorte dela; `novos` = os que ela ainda não abriu e que chamam atenção. */
export function vistaDaJogadora(map: Pick<MapData, 'fiosVistos'>, pins: readonly Pin[], aberto: string | null = null): VistaDosPinos {
  const pinos = pins.filter(temEstilo).map((pin): PinoPintado => {
    const dela = pin.naMesa
    const lembranca = dela?.estado === 'lembranca'
    const selos = [...(dela?.trancado === true ? [SELOS.trancado] : []), ...(dela?.resolvido === true ? [SELOS.usado] : []), ...(dela?.nota === undefined ? [] : [SELOS.nota])]
    return { ...daCara(pin), nome: pin.nome ?? '', selos, vistos: [], op: lembranca ? 0.62 : 1, tracejado: false, cinza: lembranca || dela?.estado === 'usado', novo: dela?.estado === 'novo', aberto: pin.id === aberto }
  })
  return { pinos, fios: (map.fiosVistos ?? []).map(({ cor, pontos }) => ({ cor, pontos })), semMontes: false }
}
