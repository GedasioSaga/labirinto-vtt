/**
 * AVISO DE QUE DÁ PARA USAR (23/12/2026, `types/mapa/avisoDeUso.ts`): quem ganha o contorno de luz e a seta. Pura: o
 * recorte do jogador, a tela do mestre, a ficha e a página Cena perguntam aqui.
 *
 * O mestre decide tudo, a distância inclusive (`avisoNaTela`): a peça que o jogador não recebe não leva aviso, e a que só
 * avisa de perto vai calada enquanto ele está longe. Nem pela rede ele descobre o que tem evento.
 */
import { distanciaAoObjeto } from '../lib/itemNoMapa'
import { parseHexColor } from '../lib/tokenColor'
import type { MapData, Pin, Prop } from '../types/map'
import type { AvisoDeUso, AvisoNaTela, DesenhoDoAviso } from '../types/mapa/avisoDeUso'
import { limitarNaFaixa, type Faixa } from './faixa'
import { objetoMudaOMundo } from './mundoQueMuda'

/** A luz de sempre: o latão claro do programa. */
export const COR_DO_AVISO = '#ffce6b'
/** As cores da ficha: a de sempre e outras que se leem no claro e no escuro. */
export const CORES_DO_AVISO: readonly string[] = [COR_DO_AVISO, '#ff9a5c', '#ff7a8a', '#8fd694', '#7cc8ff', '#c7a6ff']
/** "A até N casas". */
export const CASAS_DO_AVISO: Faixa = { minimo: 1, maximo: 10, padrao: 3 }
/** Como o aviso nasce ao ser ligado (na peça ou na cena): some depois de usado, à vista de longe. */
export const AVISO_NOVO: Readonly<AvisoDeUso> = { jeito: 'ambos', someDepois: true }

const DESENHOS: readonly DesenhoDoAviso[] = ['contorno', 'seta', 'ambos']

export interface PecaDoMapa {
  tipo: 'objeto' | 'pino'
  id: string
}

export type PecaComAviso = { tipo: 'objeto'; peca: Prop } | { tipo: 'pino'; peca: Pin }

/** Uma ficha do jogador: o centro e o raio, em px de mundo. */
export interface FichaPerto {
  x: number
  y: number
  raio: number
}

/**
 * Por que a peça não avisa: sem evento nenhum, oculta para os jogadores (ou no editor, que a tira deles também), só o
 * mestre aciona, ou o evento já se gastou. `null` = avisa.
 */
export type SemAvisoPorque = 'semEvento' | 'oculta' | 'ocultaNoEditor' | 'soOMestre' | 'gasto'

function podeTerAviso(alvo: PecaComAviso): boolean {
  return alvo.tipo === 'objeto' ? objetoMudaOMundo(alvo.peca.mobilia) : alvo.peca.kind === 'alavanca'
}

export function semAvisoPorque(alvo: PecaComAviso): SemAvisoPorque | null {
  if (!podeTerAviso(alvo)) return 'semEvento'
  const { automacao: lista, mudaOMundo } = alvo.peca
  const direta = alvo.tipo === 'pino' && (alvo.peca.portaLigada !== undefined || alvo.peca.aguaLigada !== undefined)
  const ligados = (lista?.efeitos ?? []).filter((efeito) => efeito.ligado)
  if (ligados.length === 0 && mudaOMundo === undefined && !direta) return 'semEvento'
  if (alvo.peca.secret === true) return 'oculta'
  if (alvo.peca.hidden === true) return 'ocultaNoEditor'
  // A lista responde primeiro: "só o mestre" recusa o toque inteiro, com a ligação antiga junto (`planoDoToque`).
  if (lista?.quem === 'mestre') return 'soOMestre'
  const listaGasta = lista?.puxada === true && lista.deNovo === 'nada'
  const listaVale = !listaGasta && ligados.some((efeito) => efeito.umaVezSo !== true || efeito.usado !== true)
  const mundoVale = mudaOMundo !== undefined && !(mudaOMundo.deNovo === 'nada' && mudaOMundo.usado === true)
  return listaVale || mundoVale || direta ? null : 'gasto'
}

/** A escolha que vale: a da peça ou, sem ela, a da cena. */
export function escolhaDoAviso(daPeca: AvisoDeUso | undefined, daCena: AvisoDeUso | undefined): AvisoDeUso {
  return daPeca ?? daCena ?? { jeito: 'nada' }
}

/** O aviso que a peça mostra agora, sem olhar a distância; `null` = nenhum. */
export function avisoDaPeca(alvo: PecaComAviso, daCena: AvisoDeUso | undefined): (AvisoDeUso & AvisoNaTela) | null {
  const { peca } = alvo
  const { jeito, ...resto } = escolhaDoAviso(peca.avisoDeUso, daCena)
  if (jeito === 'nada' || jaSumiu(peca, resto.someDepois)) return null
  return semAvisoPorque(alvo) === null ? { jeito, ...resto } : null
}

/** O aviso que some depois de usado, na peça que um jogador já usou. */
function jaSumiu(peca: Prop | Pin, someDepois: true | undefined): boolean {
  return someDepois === true && peca.avisoUsado === true
}

/** Alguma ficha está a até `casas` da peça? Da borda da ficha à caixa do objeto (ou ao pé do pino). */
export function temFichaPerto(alvo: PecaComAviso, casas: number, grid: number, fichas: readonly FichaPerto[]): boolean {
  const { peca } = alvo
  const longe = (ficha: FichaPerto): number => (alvo.tipo === 'objeto' ? distanciaAoObjeto(alvo.peca, ficha) : Math.hypot(peca.x - ficha.x, peca.y - ficha.y))
  return fichas.some((ficha) => longe(ficha) - ficha.raio <= casas * grid)
}

/** O que vai à tela de um jogador, com as fichas DELE. Quem chama já sabe que ele vê a peça agora. */
export function avisoNaTela(alvo: PecaComAviso, daCena: AvisoDeUso | undefined, grid: number, fichas: readonly FichaPerto[]): AvisoNaTela | undefined {
  const aviso = avisoDaPeca(alvo, daCena)
  if (aviso === null || (aviso.perto !== undefined && !temFichaPerto(alvo, aviso.perto, grid, fichas))) return undefined
  return { jeito: aviso.jeito, ...(aviso.cor === undefined ? {} : { cor: aviso.cor }) }
}

/**
 * A conta da página Cena: quantas peças têm evento, em quantas o aviso VALE (fora a oculta, a que só o mestre aciona, a
 * gasta e a que diz "Nada"; a já usada continua na conta) e em quantas dessas ele já sumiu porque um jogador usou.
 */
export function contaDosAvisos(map: Pick<MapData, 'props' | 'pins' | 'avisosDeUso'>): { comEvento: number; valem: number; usados: number } {
  const alvos: PecaComAviso[] = [...map.props.map((peca) => ({ tipo: 'objeto', peca }) as const), ...map.pins.map((peca) => ({ tipo: 'pino', peca }) as const)]
  const daPeca = ({ peca }: PecaComAviso): AvisoDeUso => escolhaDoAviso(peca.avisoDeUso, map.avisosDeUso)
  const valem = alvos.filter((alvo) => semAvisoPorque(alvo) === null && daPeca(alvo).jeito !== 'nada')
  return {
    comEvento: alvos.filter((alvo) => semAvisoPorque(alvo) !== 'semEvento').length,
    valem: valem.length,
    usados: valem.filter((alvo) => jaSumiu(alvo.peca, daPeca(alvo).someDepois)).length,
  }
}

/** O que gravar na peça: `nada` onde a cena também não avisa é o mapa de antes, sem o campo. */
export function escolhaParaGravar(aviso: AvisoDeUso, daCena: AvisoDeUso | undefined): AvisoDeUso | undefined {
  if (aviso.jeito !== 'nada') return aviso
  return daCena === undefined ? undefined : { jeito: 'nada' }
}

function semCampo<T extends object, C extends keyof T>(peca: T, campo: C): T {
  const { [campo]: _fora, ...resto } = peca
  return resto as T
}

/** A peça sem a marca de já usada; a que não tem a marca volta a MESMA. */
export function semAvisoUsado<T extends { avisoUsado?: true }>(peca: T): T {
  return peca.avisoUsado === undefined ? peca : semCampo(peca, 'avisoUsado')
}

/** O mapa com a peça trocada; a troca que devolve a mesma peça devolve o MESMO mapa. */
export function comPecaTrocada(map: MapData, alvo: PecaDoMapa, trocar: <T extends Prop | Pin>(peca: T) => T): MapData {
  if (alvo.tipo === 'objeto') {
    const antes = map.props.find((p) => p.id === alvo.id)
    const depois = antes === undefined ? undefined : trocar(antes)
    return depois === undefined || depois === antes ? map : { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
  }
  const antes = map.pins.find((p) => p.id === alvo.id)
  const depois = antes === undefined ? undefined : trocar(antes)
  return depois === undefined || depois === antes ? map : { ...map, pins: map.pins.map((p) => (p === antes ? depois : p)) }
}

/**
 * Um jogador usou a peça (ou o mestre desfez o uso). Só marca a que avisa e some depois: no mapa sem aviso nada muda,
 * e ele continua igual ao de antes.
 */
export function comUsoDoAviso(map: MapData, alvo: PecaDoMapa, usado: boolean): MapData {
  return comPecaTrocada(map, alvo, (peca) => {
    if ((peca.avisoUsado === true) === usado) return peca
    if (!usado) return semCampo(peca, 'avisoUsado')
    const escolha = escolhaDoAviso(peca.avisoDeUso, map.avisosDeUso)
    return escolha.jeito === 'nada' || escolha.someDepois !== true ? peca : { ...peca, avisoUsado: true }
  })
}

/** O aviso desta peça já sumiu porque um jogador a usou? */
export function avisoUsadoNoMapa(map: MapData, alvo: PecaDoMapa): boolean {
  const lista: readonly (Prop | Pin)[] = alvo.tipo === 'objeto' ? map.props : map.pins
  return lista.find((peca) => peca.id === alvo.id)?.avisoUsado === true
}

/** Tira a marca de usado de toda peça: os avisos voltam a aparecer. */
export function semUsosDoAviso(map: MapData): MapData {
  const [props, pins] = [map.props.map(semAvisoUsado), map.pins.map(semAvisoUsado)]
  return props.every((p, i) => p === map.props[i]) && pins.every((p, i) => p === map.pins[i]) ? map : { ...map, props, pins }
}

/* ---- a leitura do arquivo ---- */

/** O aviso lido do disco: jeito desconhecido = sem aviso; cor torta sai; casas tortas vão à faixa. */
export function lerAvisoDeUso(bruto: unknown): AvisoDeUso | undefined {
  if (typeof bruto !== 'object' || bruto === null) return undefined
  const { jeito, cor, perto, someDepois } = bruto as Record<string, unknown>
  if (jeito === 'nada') return { jeito }
  const desenho = DESENHOS.find((d) => d === jeito)
  if (desenho === undefined) return undefined
  return {
    jeito: desenho,
    ...(typeof cor === 'string' && parseHexColor(cor) !== null ? { cor: cor.toLowerCase() } : {}),
    ...(typeof perto === 'number' && Number.isFinite(perto) ? { perto: limitarNaFaixa(perto, CASAS_DO_AVISO) } : {}),
    ...(someDepois === true ? { someDepois: true } : {}),
  }
}

/** O da cena: `nada` não se grava (é a chave desligada). */
export function avisosDeUsoDoArquivo(bruto: unknown): Pick<MapData, 'avisosDeUso'> {
  const aviso = lerAvisoDeUso(bruto)
  return aviso === undefined || aviso.jeito === 'nada' ? {} : { avisosDeUso: aviso }
}

/** A peça lida do disco; sem campo nenhum, a MESMA referência. `avisoNaTela` é do recorte e nunca vem do arquivo. */
function pecaComAvisoDoArquivo<T extends { avisoDeUso?: AvisoDeUso; avisoUsado?: true; avisoNaTela?: AvisoNaTela }>(peca: T, leva: boolean): T {
  if (!('avisoDeUso' in peca) && !('avisoUsado' in peca) && !('avisoNaTela' in peca)) return peca
  const { avisoDeUso, avisoUsado, avisoNaTela: _doRecorte, ...resto } = peca
  const aviso = leva ? lerAvisoDeUso(avisoDeUso) : undefined
  return { ...resto, ...(aviso === undefined ? {} : { avisoDeUso: aviso }), ...(leva && avisoUsado === true ? { avisoUsado } : {}) } as T
}

export const objetoComAvisoDoArquivo = (prop: Prop): Prop => pecaComAvisoDoArquivo(prop, objetoMudaOMundo(prop.mobilia))
export const pinoComAvisoDoArquivo = (pin: Pin): Pin => pecaComAvisoDoArquivo(pin, pin.kind === 'alavanca')

/** Alguém avisa aqui, na peça ou na cena? Sem a chave da cena, "Nada" é o mesmo que não ter escolhido, e a marca de usado não muda nada. */
export function usaAvisoDeUso(map: Pick<MapData, 'avisosDeUso' | 'props' | 'pins'>): boolean {
  const avisa = (aviso: AvisoDeUso | undefined): boolean => aviso !== undefined && aviso.jeito !== 'nada'
  return avisa(map.avisosDeUso) || map.props.some((p) => avisa(p.avisoDeUso)) || map.pins.some((p) => avisa(p.avisoDeUso))
}
