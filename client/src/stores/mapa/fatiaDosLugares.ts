/** Fatia da store do mapa: os lugares prontos, cada um inteiro num passo só do desfazer. A conta mora em `regras/lugares/montar.ts`. */
import { isLayerLocked } from '../../lib/layers'
import { comOLugar, foiMexido, nomeNaPlaca, refeito, type LugarPosto } from '../../regras/lugares/montar'
import { tirados } from '../../regras/lugares/quarteirao'
import { trensNele } from '../../regras/lugares/tirar'
import { naHoraDoLugar } from '../../regras/dieselpunk/noite'
import { comANevascaDele } from '../../regras/frostpunk/nevasca'
import { temEstado, type EscolhasDoLugar, type LugarNoMapa, type TipoDeLugar } from '../../types/mapa/lugares'
import type { LayerId } from '../../types/map'
import { criarContaAdiantada } from './contaAdiantada'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { seguraPorGenteNoTrem } from './genteNoTrem'

const CAMADAS_DO_LUGAR: readonly LayerId[] = ['paredes', 'salas', 'objetos']
/** Só o dieselpunk e o frostpunk têm escada: o cadeado das escadas não segura um lugar de passeio. */
const CAMADAS_COM_ESCADA: readonly LayerId[] = [...CAMADAS_DO_LUGAR, 'escadas']

export function criarFatiaDosLugares({ get, withHistory, terrenoBarrado, barradoPelaCamada }: ContextoDaStore) {
  /** O lugar mexe em várias camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (tipo: TipoDeLugar | undefined): boolean =>
    terrenoBarrado() || barradoPelaCamada((tipo !== undefined && temEstado(tipo) ? CAMADAS_COM_ESCADA : CAMADAS_DO_LUGAR).filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  /** Grava o lugar num passo do desfazer, com a hora que ele pediu à cena. */
  const gravar = ({ map, lugar, avisos }: LugarPosto, hora: EscolhasDoLugar['hora']): LugarFeito => {
    const daHora = naHoraDoLugar(map, temEstado(lugar.tipo) ? hora : undefined)
    // O lugar com subsolo tem andares, e cada peça já vem com o dela.
    withHistory(() => daHora.map, undefined, temEstado(lugar.tipo) ? 'cadaUmNoSeu' : undefined)
    return { lugar, avisos: [...avisos, ...daHora.avisos] }
  }
  const novoId = (): string => crypto.randomUUID()
  const [adiantado, refeitoAntes] = [criarContaAdiantada<LugarPosto | null>(), criarContaAdiantada<LugarPosto | null>()]
  const achar = (id: string): LugarNoMapa | undefined => get().map.lugares?.find((l) => l.id === id)
  return {
    adiantarLugar: (escolhas, alvo, dados) => {
      const { map, pisoAtivo } = get()
      adiantado.adiantar(map, [pisoAtivo, escolhas, alvo, dados], () => comOLugar(map, pisoAtivo, escolhas, { alvo }, novoId, dados))
    },
    adiantarRefazer: (id, muda, zona) => {
      const { map } = get()
      refeitoAntes.adiantar(map, [id, muda, zona], () => refeito(map, id, muda, novoId, zona))
    },
    porLugar: (escolhas, alvo, dados) => {
      if (barrado(escolhas.tipo)) return null
      const { map, pisoAtivo } = get()
      const posto = adiantado.usar(map, [pisoAtivo, escolhas, alvo, dados], () => comOLugar(map, pisoAtivo, escolhas, { alvo }, novoId, dados))
      if (posto === null) return 'semEspaco'
      const nevando = comANevascaDele(posto.map, escolhas)
      return gravar({ ...posto, map: nevando.map, avisos: [...posto.avisos, ...nevando.avisos] }, escolhas.hora)
    },
    lugarMexido: (id) => {
      const lugar = achar(id)
      return lugar !== undefined && foiMexido(get().map, lugar)
    },
    refazerLugar: (id, muda, zona) => {
      const lugar = achar(id)
      if (barrado(lugar?.tipo)) return null
      // O trem dele nasce outro: quem está dentro ficaria sem saída. O do mestre continua na linha.
      if (lugar !== undefined && seguraPorGenteNoTrem(trensNele(get().map, lugar).dele)) return 'comGente'
      const { map } = get()
      const posto = refeitoAntes.usar(map, [id, muda, zona], () => refeito(map, id, muda, novoId, zona))
      return posto === null ? 'semEspaco' : gravar(posto, muda.hora)
    },
    tirarLugar: (id) => {
      const lugar = achar(id)
      if (lugar === undefined || barrado(lugar.tipo)) return 'cadeado'
      const { dele, doMestre } = trensNele(get().map, lugar)
      if (seguraPorGenteNoTrem([...dele, ...doMestre])) return 'comGente'
      withHistory((map) => tirados(map, [lugar]))
      return 'saiu'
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
  /** Faz já a conta de um `porLugar` igual a este, para ele só gravar (`contaAdiantada.ts`). */
  adiantarLugar: (escolhas: EscolhasDoLugar, alvo: { readonly x: number; readonly y: number }, dados?: { readonly nome?: string; readonly zona?: string }) => void
  /** O mesmo para o `refazerLugar`. */
  adiantarRefazer: (id: string, muda: Partial<EscolhasDoLugar>, zona?: string) => void
  /** Põe o lugar no terreno livre mais perto de `alvo` (px de mundo), no andar em edição. `null` = o cadeado segurou. `zona` = a do Parque da cidade desta cena. */
  porLugar: (escolhas: EscolhasDoLugar, alvo: { readonly x: number; readonly y: number }, dados?: { readonly nome?: string; readonly zona?: string }) => LugarFeito | 'semEspaco' | null
  /** O mestre mudou ou apagou algo do que este lugar pôs? Refazer apagaria essas mudanças. */
  lugarMexido: (id: string) => boolean
  /** `comGente` = há jogador num trem das linhas dele: nada muda, e o aviso da tela oferece tirá-los. */
  refazerLugar: (id: string, muda: Partial<EscolhasDoLugar>, zona?: string) => LugarFeito | 'semEspaco' | 'comGente' | null
  /** `cadeado` = uma camada presa segurou. */
  tirarLugar: (id: string) => 'saiu' | 'cadeado' | 'comGente'
  renomearLugar: (id: string, nome: string) => void
}
