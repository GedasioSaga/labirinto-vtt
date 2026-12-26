/**
 * APAGAR O VEÍCULO COM GENTE DENTRO (veículos, V1, 26/12/2026): o Delete, o Ctrl+X, a borracha e o "Apagar" do painel perguntam
 * antes, em vez de deixar os jogadores num mapa sem saída. Quem está dentro mora em OUTRAS cenas, que a store do mapa não
 * conhece: a conta entra por ligação, como em `oQueAMesaViu.ts` (um import daqui para a `adventureStore` fecharia o ciclo).
 */
import { create } from 'zustand'
import type { SelectionSet } from '../../lib/selectionModel'
import { portaDoVeiculo, veiculoDaPorta } from '../../lib/veiculo/mapaDeDentro'
import type { MapData } from '../../types/map'
import { useToastStore } from '../toastStore'

/** Um veículo com jogador dentro, como a pergunta o diz. */
export interface VeiculoComGente {
  tokenId: string
  nome: string
  /** Fichas de jogador nas cenas de dentro. O NPC não segura: fica lá, e o mestre o acha pela cena. */
  quantos: number
}

type LerGente = (tokenId: string) => VeiculoComGente | null
let ler: LerGente = () => null
let tirarTodos: (tokenId: string) => void = () => undefined

/** A `adventureStore` liga aqui, ao carregar: quem está dentro, e como tirar todos. */
export function ligarGenteDosVeiculos(ligacao: { ler: LerGente; tirarTodos: (tokenId: string) => void }): void {
  ler = ligacao.ler
  tirarTodos = ligacao.tirarTodos
}

interface PerguntaDoVeiculoState {
  pergunta: { veiculos: readonly VeiculoComGente[]; apagar: () => void } | null
  /** "Tirar todos aqui" (`true`): saem para o lado do veículo e ele é apagado. "Cancelar": nada muda. */
  responder: (tirar: boolean) => void
}

export const usePerguntaDoVeiculo = create<PerguntaDoVeiculoState>((set, get) => ({
  pergunta: null,
  responder: (tirar) => {
    const { pergunta } = get()
    set({ pergunta: null })
    if (!tirar || pergunta === null) return
    for (const { tokenId } of pergunta.veiculos) tirarTodos(tokenId)
    pergunta.apagar()
  },
}))

/** O veículo sai vazio e a porta dele não foi junto: ela fica solta no mapa e ainda leva para dentro. */
function avisarDaPortaSolta(map: MapData, itens: SelectionSet): void {
  const saem = new Set(itens.map((item) => `${item.kind}:${item.id}`))
  const soltas = map.tokens.filter((t) => {
    const porta = saem.has(`token:${t.id}`) ? portaDoVeiculo(map, t) : null
    return porta !== null && !saem.has(`pin:${porta.id}`)
  })
  if (soltas.length > 0) useToastStore.getState().push('info', 'A entrada do veículo ficou solta no mapa: ela ainda leva para dentro. Apague o pino se não quiser mais.')
}

/**
 * Entre os `itens` que vão sair há veículo (ou a porta de um) com jogador dentro? A pergunta abre e só o "Tirar todos aqui"
 * chama `apagar`, que refaz o pedido com o veículo já vazio. `false` = ninguém dentro, siga.
 */
export function seguraPorGenteDentro(map: MapData, itens: SelectionSet, apagar: () => void): boolean {
  const ids = new Set<string>()
  for (const { kind, id } of itens) {
    if (kind === 'token' && map.tokens.some((t) => t.id === id && t.veiculo !== undefined)) ids.add(id)
    const pin = kind === 'pin' ? map.pins.find((p) => p.id === id) : undefined
    const dono = pin === undefined ? null : veiculoDaPorta(map, pin)
    if (dono !== null) ids.add(dono.id)
  }
  const veiculos = [...ids].flatMap((id) => ler(id) ?? [])
  if (veiculos.length === 0) {
    avisarDaPortaSolta(map, itens)
    return false
  }
  // A borracha arrastada pede de novo a cada passo: a pergunta que já está na tela vale.
  if (usePerguntaDoVeiculo.getState().pergunta === null) usePerguntaDoVeiculo.setState({ pergunta: { veiculos, apagar } })
  return true
}
