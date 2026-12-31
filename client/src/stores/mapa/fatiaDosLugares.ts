/** Fatia da store do mapa: os lugares prontos, cada um inteiro num passo só do desfazer. A conta mora em `regras/lugares/montar.ts`. */
import { isLayerLocked } from '../../lib/layers'
import { comOLugar, foiMexido, nomeNaPlaca, refeito, type LugarPosto } from '../../regras/lugares/montar'
import { tirados } from '../../regras/lugares/quarteirao'
import { naHoraDoLugar } from '../../regras/dieselpunk/noite'
import { ehDoDieselpunk, type EscolhasDoLugar, type LugarNoMapa, type TipoDeLugar } from '../../types/mapa/lugares'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

const CAMADAS_DO_LUGAR = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas
/** Só a indústria tem escada: o cadeado das escadas não segura um lugar de passeio. */
const CAMADAS_DA_INDUSTRIA = [...CAMADAS_DO_LUGAR, 'escadas'] as const // as const: idem

export function criarFatiaDosLugares({ get, withHistory, terrenoBarrado, barradoPelaCamada }: ContextoDaStore) {
  /** O lugar mexe em várias camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (tipo: TipoDeLugar | undefined): boolean =>
    terrenoBarrado() || barradoPelaCamada((tipo !== undefined && ehDoDieselpunk(tipo) ? CAMADAS_DA_INDUSTRIA : CAMADAS_DO_LUGAR).filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  /** Grava o lugar num passo do desfazer, com a hora que ele pediu à cena. */
  const gravar = ({ map, lugar, avisos }: LugarPosto, hora: EscolhasDoLugar['hora']): LugarFeito => {
    const daHora = naHoraDoLugar(map, ehDoDieselpunk(lugar.tipo) ? hora : undefined)
    withHistory(() => daHora.map)
    return { lugar, avisos: [...avisos, ...daHora.avisos] }
  }
  const novoId = (): string => crypto.randomUUID()
  const achar = (id: string): LugarNoMapa | undefined => get().map.lugares?.find((l) => l.id === id)
  return {
    porLugar: (escolhas, alvo, dados) => {
      if (barrado(escolhas.tipo)) return null
      const { map, pisoAtivo } = get()
      const posto = comOLugar(map, pisoAtivo, escolhas, { alvo }, novoId, dados)
      return posto === null ? 'semEspaco' : gravar(posto, escolhas.hora)
    },
    lugarMexido: (id) => {
      const lugar = achar(id)
      return lugar !== undefined && foiMexido(get().map, lugar)
    },
    refazerLugar: (id, muda, zona) => {
      if (barrado(achar(id)?.tipo)) return null
      const posto = refeito(get().map, id, muda, novoId, zona)
      return posto === null ? 'semEspaco' : gravar(posto, muda.hora)
    },
    tirarLugar: (id) => {
      const lugar = achar(id)
      if (lugar === undefined || barrado(lugar.tipo)) return false
      withHistory((map) => tirados(map, [lugar]))
      return true
    },
    renomearLugar: (id, nome) => {
      const lugar = achar(id)
      if (lugar?.placa === undefined || barrado(lugar.tipo)) return
      const antes = nomeNaPlaca(get().map, lugar)
      if (antes === nome) return
      const salas = new Set(lugar.pecas.filter((p) => p.tipo === 'sala').map((p) => p.id))
      withHistory((map) => ({
        ...map,
        props: map.props.map((p) => (p.id === lugar.placa ? { ...p, luminoso: { ...p.luminoso, texto: nome } } : p)),
        // A Sala da lona leva o mesmo nome, enquanto o mestre não lhe deu outro.
        regions: map.regions.map((r) => (salas.has(r.id) && r.room !== undefined && r.room !== null && r.room.name === antes ? { ...r, room: { ...r.room, name: nome } } : r)),
      }), `lugar-nome-${id}`)
    },
  } satisfies Partial<MapStoreState>
}

export interface LugarFeito {
  readonly lugar: LugarNoMapa
  readonly avisos: readonly string[]
}

export interface AcoesDosLugares {
  /** Põe o lugar no terreno livre mais perto de `alvo` (px de mundo), no andar em edição. `null` = o cadeado segurou. `zona` = a do Parque da cidade desta cena. */
  porLugar: (escolhas: EscolhasDoLugar, alvo: { readonly x: number; readonly y: number }, dados?: { readonly nome?: string; readonly zona?: string }) => LugarFeito | 'semEspaco' | null
  /** O mestre mudou ou apagou algo do que este lugar pôs? Refazer apagaria essas mudanças. */
  lugarMexido: (id: string) => boolean
  refazerLugar: (id: string, muda: Partial<EscolhasDoLugar>, zona?: string) => LugarFeito | 'semEspaco' | null
  tirarLugar: (id: string) => boolean
  renomearLugar: (id: string, nome: string) => void
}
