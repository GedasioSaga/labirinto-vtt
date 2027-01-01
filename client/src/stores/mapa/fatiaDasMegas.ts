/** Fatia da store do mapa: as megaestruturas, cada uma inteira num passo só do desfazer. A conta mora em `regras/megaestruturas/`. */
import { isLayerLocked } from '../../lib/layers'
import { TETO_DO_NOME_DA_MEGA } from '../../lib/doMapFile/megaestruturasDoArquivo'
import { cidadeNoMapa, comASaidaNaRua, type CidadeNoMapa } from '../../regras/megaestruturas/cidadeNoMapa'
import { NAO_DA_PARA_GUARDAR } from '../../regras/lugares/guardando/lugar'
import type { ObraQueNasceu } from '../../regras/lugares/guardando/obra'
import { megaGuardando } from '../../regras/megaestruturas/guardando'
import { megaMexida } from '../../regras/megaestruturas/marca'
import { comAMega, comAMegaRefeita, comONome, comOMovimento } from '../../regras/megaestruturas/montar'
import type { PlantaDaMega } from '../../regras/megaestruturas/obra'
import type { OndeCai } from '../../regras/lugares/terrenoLivre'
import { semAMega } from '../../regras/megaestruturas/tirar'
import type { EscolhasDaMega, MegaNoMapa, MudancaNaMega } from '../../types/mapa/megaestruturas'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { seguraOTrancado } from './lugarTrancado'

const CAMADAS_DA_MEGA = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export interface MegaFeita {
  readonly mega: MegaNoMapa
  readonly avisos: readonly string[]
}
/** `presa` = o cadeado de uma camada segurou. `naoDaParaGuardar` = a planta dela mudou numa versão nova, e nada muda no mapa. */
export type RecusaDaMega = 'semEspaco' | 'presa' | 'sumiu' | 'naoDaParaGuardar'

export interface AcoesDasMegas {
  /** Põe a megaestrutura no terreno livre mais perto do ponto, ou no canto apontado, no andar em edição. Com `emPedacos`, em levas (`levasNaTela.ts`). */
  porMega: (escolhas: EscolhasDaMega, planta: PlantaDaMega, onde: OndeCai, nome: string, emPedacos?: boolean) => MegaFeita | RecusaDaMega
  /** Põe a cidade que anda: só o veículo. O convés é a cena de dentro dele (`criarMapaDeDentro`). */
  porCidadeQueAnda: (escolhas: EscolhasDaMega, onde: OndeCai, nome: string) => Omit<CidadeNoMapa, 'map'> | RecusaDaMega
  /** `nasceu` = a de hoje como o botão a fez: com ela, o que o mestre mexeu fica (`regras/megaestruturas/guardando.ts`). Sem ela, tudo do zero. */
  refazerMega: (id: string, escolhas: EscolhasDaMega, planta: PlantaDaMega, nome?: string, emPedacos?: boolean, nasceu?: ObraQueNasceu) => MegaFeita | RecusaDaMega
  /** O mestre mudou ou apagou algo do que ela pôs? Refazer pergunta antes. */
  megaMexida: (id: string) => boolean
  tirarMega: (id: string) => boolean
  renomearMega: (id: string, nome: string) => void
  /** O que se mexe nela, de uma vez. `juntar` = o arrasto da régua é um passo só. */
  mexerMega: (id: string, muda: MudancaNaMega, juntar?: string) => void
}

export function criarFatiaDasMegas({ get, withHistory, terrenoBarrado, barradoPelaCamada, acabarAsLevas }: ContextoDaStore) {
  /** Ela mexe em quatro camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (): boolean => terrenoBarrado() || barradoPelaCamada(CAMADAS_DA_MEGA.filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  const novoId = (): string => crypto.randomUUID()
  const achar = (id: string): MegaNoMapa | undefined => get().map.megaestruturas?.find((m) => m.id === id)
  return {
    porMega: (escolhas, planta, onde, nome, emPedacos) => {
      if (barrado()) return 'presa'
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posta = comAMega(map, pisoAtivo, escolhas, planta, onde, novoId, nome.slice(0, TETO_DO_NOME_DA_MEGA))
      if (posta === null) return 'semEspaco'
      withHistory(() => posta.map, undefined, 'cadaUmNoSeu', emPedacos)
      return { mega: posta.mega, avisos: posta.avisos }
    },
    porCidadeQueAnda: (escolhas, onde, nome) => {
      if (barradoPelaCamada(isLayerLocked(get().map.lockedLayers, 'tokens') ? ['tokens'] : [])) return 'presa'
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posta = cidadeNoMapa(map, pisoAtivo, escolhas, onde, nome.slice(0, TETO_DO_NOME_DA_MEGA), novoId)
      if (posta === null) return 'semEspaco'
      const { map: feito, ...volta } = posta
      withHistory(() => feito, undefined, pisoAtivo)
      return volta
    },
    refazerMega: (id, escolhas, planta, nome, emPedacos, nasceu) => {
      acabarAsLevas()
      const mega = achar(id)
      if (mega === undefined) return 'sumiu'
      if (barrado() || seguraOTrancado(get().map, { qual: 'mega', id })) return 'presa'
      const doNome = nome?.slice(0, TETO_DO_NOME_DA_MEGA)
      const guardada = nasceu === undefined ? NAO_DA_PARA_GUARDAR : megaGuardando(get().map, mega, nasceu, escolhas, planta, novoId, doNome)
      // Sem nada mexido, não há o que guardar: ela se refaz inteira.
      if (nasceu !== undefined && guardada === NAO_DA_PARA_GUARDAR && megaMexida(get().map, mega)) return guardada
      const posta = guardada === NAO_DA_PARA_GUARDAR ? comAMegaRefeita(get().map, mega, escolhas, planta, novoId, doNome) : guardada
      if (posta === null) return 'semEspaco'
      const feito = comASaidaNaRua(posta.map, mega, posta.mega)
      withHistory(() => feito, undefined, 'cadaUmNoSeu', emPedacos)
      return { mega: posta.mega, avisos: posta.avisos }
    },
    megaMexida: (id) => {
      const mega = achar(id)
      return mega !== undefined && megaMexida(get().map, mega)
    },
    tirarMega: (id) => {
      const mega = achar(id)
      if (mega === undefined || barrado() || seguraOTrancado(get().map, { qual: 'mega', id })) return false
      withHistory((map) => semAMega(map, mega))
      return true
    },
    renomearMega: (id, nome) => {
      const mega = achar(id)
      if (mega === undefined || mega.nome === nome || barrado()) return
      withHistory((map) => comONome(map, id, nome.slice(0, TETO_DO_NOME_DA_MEGA)), `mega-nome-${id}`)
    },
    mexerMega: (id, muda, juntar) => {
      if (achar(id) === undefined || barrado()) return
      withHistory((map) => comOMovimento(map, id, muda), juntar)
    },
  } satisfies Partial<MapStoreState>
}
