/** Fatia da store do mapa: os lugares prontos, cada um inteiro num passo só do desfazer. A conta mora em `regras/lugares/montar.ts`. */
import { isLayerLocked } from '../../lib/layers'
import { comOLugar, foiMexido, nomeNaPlaca, refeito } from '../../regras/lugares/montar'
import { semOsLugares } from '../../regras/lugares/tirar'
import type { EscolhasDoLugar, LugarNoMapa } from '../../types/mapa/lugares'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

const CAMADAS_DO_LUGAR = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export function criarFatiaDosLugares({ get, withHistory, terrenoBarrado, barradoPelaCamada }: ContextoDaStore) {
  /** O lugar mexe em quatro camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (): boolean => terrenoBarrado() || barradoPelaCamada(CAMADAS_DO_LUGAR.filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  const novoId = (): string => crypto.randomUUID()
  const achar = (id: string): LugarNoMapa | undefined => get().map.lugares?.find((l) => l.id === id)
  return {
    porLugar: (escolhas, alvo, dados) => {
      if (barrado()) return null
      const { map, pisoAtivo } = get()
      const posto = comOLugar(map, pisoAtivo, escolhas, { alvo }, novoId, dados)
      if (posto === null) return 'semEspaco'
      withHistory(() => posto.map)
      return { lugar: posto.lugar, avisos: posto.avisos }
    },
    lugarMexido: (id) => {
      const lugar = achar(id)
      return lugar !== undefined && foiMexido(get().map, lugar)
    },
    refazerLugar: (id, muda, zona) => {
      if (barrado()) return null
      const posto = refeito(get().map, id, muda, novoId, zona)
      if (posto === null) return 'semEspaco'
      withHistory(() => posto.map)
      return { lugar: posto.lugar, avisos: posto.avisos }
    },
    tirarLugar: (id) => {
      const lugar = achar(id)
      if (lugar === undefined || barrado()) return false
      withHistory((map) => semOsLugares(map, [lugar]))
      return true
    },
    renomearLugar: (id, nome) => {
      const lugar = achar(id)
      if (lugar?.placa === undefined || barrado()) return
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
