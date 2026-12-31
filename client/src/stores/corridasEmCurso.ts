/**
 * AS CORRIDAS EM CURSO (31/12/2026): a largada que o mestre dá na pista. Ela vive aqui e na peça do mapa aberto (`Prop.largada`), nunca no arquivo nem
 * no desfazer: desfazer outra coisa no meio da corrida não a para. A cada 2 s a peça ganha o passo seguinte, e é isso que leva o trecho novo às
 * telas dos jogadores; no fim, só o mestre lê quem ganhou. A largada leva a corrida que saiu, e a peça fica com o sorteio da próxima.
 */
import { corridaDaPista, ehPistaDeCorrida } from '../lib/mobilia/relogioECorrida'
import { fimDaCorridaMs, PASSO_DA_CORRIDA_MS, vencedorDaCorrida } from '../regras/corrida/corrida'
import type { MapData, Prop } from '../types/map'
import type { LargadaDaCorrida } from '../types/mapa/corrida'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

interface EmCurso {
  readonly largada: LargadaDaCorrida
  readonly acabou: boolean
}

const emCurso = new Map<string, EmCurso>()
let largadas = 0
let acertando = false

const comLargada = (p: Prop, largada: LargadaDaCorrida | undefined): Prop => {
  const { largada: _antes, ...resto } = p
  return largada === undefined ? resto : { ...resto, largada }
}

/** Deixa cada pista do mapa com a largada que está valendo; nada a mudar, o mapa é o mesmo. */
function comAsLargadas(map: MapData): MapData {
  const torta = (p: Prop): boolean => ehPistaDeCorrida(p.mobilia) && p.largada !== emCurso.get(p.id)?.largada
  return map.props.some(torta) ? { ...map, props: map.props.map((p) => (torta(p) ? comLargada(p, emCurso.get(p.id)?.largada) : p)) } : map
}

/** Grava sem passo do desfazer. */
function gravar(map: MapData): void {
  acertando = true
  useMapStore.setState({ map })
  acertando = false
}

function acertar(): void {
  if (acertando) return
  const { map } = useMapStore.getState()
  const certo = comAsLargadas(map)
  if (certo !== map) gravar(certo)
}

/** A pista está com a corrida na rua, ou com os animais ainda na chegada? */
export const estadoDaCorrida = (id: string): 'box' | 'correndo' | 'chegou' => {
  const corre = emCurso.get(id)
  return corre === undefined ? 'box' : corre.acabou ? 'chegou' : 'correndo'
}

export function darALargada(id: string): void {
  const { map } = useMapStore.getState()
  const pista = map.props.find((p) => p.id === id && ehPistaDeCorrida(p.mobilia))
  if (pista === undefined) return
  largadas += 1
  const corrida = corridaDaPista(pista)
  emCurso.set(id, { largada: { n: largadas, desde: Date.now(), passo: 0, corrida }, acabou: false })
  const seguinte: Prop = { ...pista, corrida: { ...corrida, semente: corrida.semente + 1 } }
  gravar(comAsLargadas({ ...map, props: map.props.map((p) => (p === pista ? seguinte : p)) }))
}

export function voltarAoBox(id: string): void {
  if (emCurso.delete(id)) acertar()
}

function andar(): void {
  const { map } = useMapStore.getState()
  for (const [id, { largada, acabou }] of emCurso) {
    if (!map.props.some((p) => p.id === id)) {
      emCurso.delete(id)
      continue
    }
    if (acabou) continue
    const { corrida } = largada
    const passo = Math.floor((Date.now() - largada.desde) / PASSO_DA_CORRIDA_MS)
    if (passo <= largada.passo) continue
    const chegou = passo * PASSO_DA_CORRIDA_MS >= fimDaCorridaMs(corrida)
    emCurso.set(id, { largada: { ...largada, passo }, acabou: chegou })
    if (chegou) useToastStore.getState().push('info', `A corrida acabou: venceu o animal ${vencedorDaCorrida(corrida) + 1}.`, undefined, { chave: `corrida-${id}` })
  }
  acertar()
}

/** De quanto em quanto tempo se olha se um passo venceu: fino o bastante para o trecho sair na hora. */
const OLHAR_MS = 250

/** Liga a escuta; devolve o desligar. O relógio só bate com corrida na rua. */
export function ligarCorridas(): () => void {
  const relogio = setInterval(() => {
    if (emCurso.size > 0) andar()
  }, OLHAR_MS)
  const parar = useMapStore.subscribe((s, antes) => {
    if (s.map === antes.map || acertando) return
    if (s.map.id !== antes.map.id) emCurso.clear()
    if (s.map.props !== antes.map.props) acertar()
  })
  return () => {
    clearInterval(relogio)
    parar()
    emCurso.clear()
  }
}
