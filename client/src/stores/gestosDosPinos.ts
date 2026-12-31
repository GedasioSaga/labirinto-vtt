/** O QUE O CARTÃO E AS TECLAS FAZEM COM O PINO ABERTO: a mesma ação nos dois lugares. Pino de antes não passa por aqui. */
import { copiarEstilo, colarEstilo } from '../regras/pinos/estilo'
import { pinoDeCopia } from '../regras/pinos/mesa'
import { mudarPinos } from '../regras/pinos/mudar'
import { useMaoDosPinos } from './maoDosPinosStore'
import { useMapStore } from './mapStore'
import { apagarPinoPeloGesto, cravarPinoPeloGesto } from './pinoPeloGesto'
import { useToastStore } from './toastStore'
import type { SelectionItem } from '../lib/selectionModel'
import type { Pin } from '../types/map'

const avisar = (texto: string): void => void useToastStore.getState().push('info', texto)

/** Os pinos escolhidos juntos: os da lista, ou os do laço e do Shift+clique no mapa. */
export const pinosEscolhidos = (daLista: readonly string[], noMapa: readonly SelectionItem[]): readonly string[] => (daLista.length > 0 ? daLista : noMapa.filter(({ kind }) => kind === 'pin').map(({ id }) => id))

/** Fecha o cartão. `maisUm`: já pega outro igual, para cravar. */
export function terminarPino(maisUm: boolean): void {
  useMapStore.getState().setSelectedPin(null)
  if (maisUm) useMaoDosPinos.getState().repetir()
}

export function copiarEstiloDoPino(pin: Pin): void {
  const copiado = copiarEstilo(pin)
  if (copiado === null) return
  useMaoDosPinos.getState().copiar({ ...copiado, de: pin.id })
  avisar('Estilo copiado. Escolha outros pinos e aperte V.')
}

/** `false` = nada para colar ou ninguém para receber: a tecla segue o caminho dela. */
export function colarEstiloNosPinos(ids: readonly string[]): boolean {
  const { copiado } = useMaoDosPinos.getState()
  if (copiado === null || ids.length === 0) return false
  useMapStore.getState().mudarPinosNoMapa((map) =>
    mudarPinos(map, ids, (pin) => {
      const pedaco = colarEstilo(pin, copiado)
      return pedaco === null ? pin : { ...pin, ...pedaco }
    }),
  )
  avisar('Estilo colado.')
  return true
}

/** Outro igual ao lado, sem o que a mesa já fez com o primeiro. */
export function duplicarPino(pin: Pin): void {
  const { map, setSelectedPin } = useMapStore.getState()
  const outro: Pin = { ...structuredClone(pinoDeCopia(pin)), id: crypto.randomUUID(), x: pin.x + map.grid * 1.4, y: pin.y + map.grid * 0.8 }
  if (!cravarPinoPeloGesto(outro)) return
  setSelectedPin(outro.id)
  useMaoDosPinos.getState().cravou(outro.id, false)
}

export function apagarPino(pin: Pin): void {
  if (!apagarPinoPeloGesto(pin.id)) return
  const nome = pin.nome?.trim() ?? ''
  avisar(`${nome === '' ? 'O pino' : `“${nome}”`} saiu do mapa. Ctrl+Z traz de volta.`)
}

/** Crava o pino da mão em `ponto` do mundo. `false` = nada na mão, ou a camada recusou. */
export function cravarDaMao(ponto: { x: number; y: number }, emSerie: boolean): boolean {
  const mao = useMaoDosPinos.getState()
  if (mao.mao === null) return false
  if (emSerie) mao.emSerie()
  const pin: Pin = { ...structuredClone(mao.mao.molde), id: crypto.randomUUID(), x: ponto.x, y: ponto.y }
  if (!cravarPinoPeloGesto(pin)) return false
  const sozinho = !emSerie && !mao.mao.serie
  useMapStore.getState().setSelectedPin(sozinho ? pin.id : null)
  mao.cravou(pin.id, sozinho)
  return true
}
