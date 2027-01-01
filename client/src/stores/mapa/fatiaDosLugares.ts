/**
 * Fatia da store do mapa: os lugares prontos, cada um inteiro num passo só do desfazer. A conta mora em `regras/lugares/montar.ts`. Com
 * `emPedacos` as peças entram uma leva por quadro (`passoEmLevas.ts`); quem chama as traz com `levarAoFim` (`levasNaTela.ts`).
 */
import { cenaMexida, cenaRefeita, comACena, ehUmaCena, semACena } from '../../regras/cenaPronta/cenas'
import { cenaGuardando } from '../../regras/cenaPronta/guardando'
import { camadasPresas } from '../../regras/lugares/cadeado'
import { NAO_DA_PARA_GUARDAR, refeitoGuardando } from '../../regras/lugares/guardando/lugar'
import { comOLugar, nomeNaPlaca, pecasMexidas, refeito, type LugarPosto, type OndePor } from '../../regras/lugares/montar'
import { LETRAS_DO_NOME } from '../../regras/lugares/nomes'
import { tirados } from '../../regras/lugares/quarteirao'
import { trensNele } from '../../regras/lugares/tirar'
import { trocado } from '../../regras/lugares/trocar'
import { nomeEscrito } from '../../regras/lugares/vivos'
import { naHoraDoLugar } from '../../regras/dieselpunk/noite'
import { comANevascaDele } from '../../regras/frostpunk/nevasca'
import { ehCena, temEstado, type EscolhasDoLugar, type LugarNoMapa, type TipoDeLugar } from '../../types/mapa/lugares'
import { criarContaAdiantada } from './contaAdiantada'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { seguraOTrancado } from './lugarTrancado'
import { seguraPorGenteNoTrem } from './genteNoTrem'

export function criarFatiaDosLugares({ get, withHistory, terrenoBarrado, aguaBarrada, barradoPelaCamada, proximaLeva, acabarAsLevas }: ContextoDaStore) {
  /** O lugar mexe em várias camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (tipo: TipoDeLugar | undefined): boolean =>
    terrenoBarrado() || (tipo === 'baseDeTransmissao' && aguaBarrada()) || barradoPelaCamada(camadasPresas(get().map, tipo))
  /** Grava o lugar num passo do desfazer, com a hora que ele pediu à cena. */
  const gravar = ({ map, lugar, avisos }: LugarPosto, hora: EscolhasDoLugar['hora'], emPedacos: boolean | undefined): LugarFeito => {
    const daHora = naHoraDoLugar(map, temEstado(lugar.tipo) ? hora : undefined)
    // Cada peça já vem com o andar dela, e refazer vale também com outro andar aberto na tela.
    withHistory(() => daHora.map, undefined, 'cadaUmNoSeu', emPedacos)
    return { lugar, avisos: [...avisos, ...daHora.avisos] }
  }
  const novoId = (): string => crypto.randomUUID()
  const [adiantado, refeitoAntes] = [criarContaAdiantada<LugarPosto | null>(), criarContaAdiantada<ReturnType<typeof refeitoGuardando>>()]
  const por = (onde: PontoDoMapa | CantoDoMapa, escolhas: EscolhasDoLugar, dados: DadosDoLugar | undefined): LugarPosto | null => {
    const { map, pisoAtivo } = get()
    const ali: OndePor = 'em' in onde ? onde : { alvo: onde }
    const { tipo } = escolhas
    return ehCena(tipo) ? comACena(map, pisoAtivo, { ...escolhas, tipo }, ali, novoId, dados?.nome) : comOLugar(map, pisoAtivo, escolhas, ali, novoId, dados)
  }
  const deNovo = (id: string, muda: Partial<EscolhasDoLugar>, zona: string | undefined, modo: ModoDeRefazer): ReturnType<typeof refeitoGuardando> => {
    const lugar = achar(id)
    if (lugar !== undefined && ehUmaCena(lugar)) return modo === 'guardando' ? cenaGuardando(get().map, lugar, muda, novoId) : cenaRefeita(get().map, lugar, muda, novoId)
    return modo === 'guardando' ? refeitoGuardando(get().map, id, muda, novoId, zona) : refeito(get().map, id, muda, novoId, zona)
  }
  const achar = (id: string): LugarNoMapa | undefined => get().map.lugares?.find((l) => l.id === id)
  return {
    adiantarLugar: (escolhas, onde, dados) => {
      acabarAsLevas()
      adiantado.adiantar(get().map, [get().pisoAtivo, escolhas, onde, dados], () => por(onde, escolhas, dados))
    },
    adiantarRefazer: (id, muda, zona, modo = 'doZero') => {
      acabarAsLevas()
      refeitoAntes.adiantar(get().map, [id, muda, zona, modo], () => deNovo(id, muda, zona, modo))
    },
    porLugar: (escolhas, onde, dados, emPedacos) => {
      if (barrado(escolhas.tipo)) return null
      acabarAsLevas()
      const posto = adiantado.usar(get().map, [get().pisoAtivo, escolhas, onde, dados], () => por(onde, escolhas, dados))
      if (posto === null) return 'semEspaco'
      const nevando = comANevascaDele(posto.map, escolhas)
      return gravar({ ...posto, map: nevando.map, avisos: [...posto.avisos, ...nevando.avisos] }, escolhas.hora, emPedacos)
    },
    pecasMexidas: (id, soGente, muda) => {
      const lugar = achar(id)
      if (lugar === undefined) return 0
      return ehUmaCena(lugar) ? cenaMexida(get().map, lugar) : pecasMexidas(get().map, lugar, soGente, muda)
    },
    trocarLugar: (id, muda, zona) => {
      const lugar = achar(id)
      if (lugar === undefined || barrado(lugar.tipo)) return null
      const feito = trocado(get().map, lugar, muda, novoId, zona)
      if (feito === null) return 'precisaRefazer'
      withHistory(() => feito.map, undefined, 'cadaUmNoSeu')
      return { lugar: feito.lugar, avisos: [] }
    },
    refazerLugar: (id, muda, zona, emPedacos, modo = 'doZero') => {
      acabarAsLevas()
      const lugar = achar(id)
      if (barrado(lugar?.tipo) || seguraOTrancado(get().map, { qual: 'lugar', id })) return null
      // O trem dele nasce outro: quem está dentro ficaria sem saída. O do mestre continua na linha.
      if (lugar !== undefined && seguraPorGenteNoTrem(trensNele(get().map, lugar).dele)) return 'comGente'
      const posto = refeitoAntes.usar(get().map, [id, muda, zona, modo], () => deNovo(id, muda, zona, modo))
      if (posto === NAO_DA_PARA_GUARDAR) return posto
      return posto === null ? 'semEspaco' : gravar(posto, muda.hora, emPedacos)
    },
    proximaLeva,
    acabarAsLevas,
    tirarLugar: (id) => {
      const lugar = achar(id)
      if (lugar === undefined || barrado(lugar.tipo)) return 'cadeado'
      if (seguraOTrancado(get().map, { qual: 'lugar', id })) return 'trancado'
      const { dele, doMestre } = trensNele(get().map, lugar)
      if (seguraPorGenteNoTrem([...dele, ...doMestre])) return 'comGente'
      withHistory((map) => (ehUmaCena(lugar) ? semACena(map, lugar) : tirados(map, [lugar])))
      return 'saiu'
    },
    renomearLugar: (id, nome) => {
      const lugar = achar(id)
      if (lugar === undefined || nomeEscrito(get().map, lugar) === null || barrado(lugar.tipo)) return
      const antes = nomeNaPlaca(get().map, lugar)
      if (antes === nome) return
      if (ehUmaCena(lugar)) return withHistory((map) => ({ ...map, lugares: map.lugares?.map((l) => (l.id === id ? { ...l, nome: nome.slice(0, LETRAS_DO_NOME) } : l)) }), `lugar-nome-${id}`)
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

/** O livre mais perto deste ponto, em px de mundo. */
export interface PontoDoMapa {
  readonly x: number
  readonly y: number
}
/** Exatamente ali: o canto de cima e da esquerda, em casas. `noMar` = a praia está na beira de um mar do mapa. */
export interface CantoDoMapa {
  readonly em: readonly [x: number, y: number]
  readonly noMar?: boolean
}
export interface DadosDoLugar {
  readonly nome?: string
  /** A do Parque da cidade desta cena. */
  readonly zona?: string
}

/** `guardando` = a peça que ele mexeu fica, a que ele apagou não volta; `doZero` = tudo como o botão faz. */
export type ModoDeRefazer = 'guardando' | 'doZero'

export interface LugarFeito {
  readonly lugar: LugarNoMapa
  readonly avisos: readonly string[]
}

export interface AcoesDosLugares {
  /** Faz já a conta de um `porLugar` igual a este, para ele só gravar (`contaAdiantada.ts`). */
  adiantarLugar: (escolhas: EscolhasDoLugar, onde: PontoDoMapa | CantoDoMapa, dados?: DadosDoLugar) => void
  /** O mesmo para o `refazerLugar`. */
  adiantarRefazer: (id: string, muda: Partial<EscolhasDoLugar>, zona?: string, modo?: ModoDeRefazer) => void
  /** Põe o lugar, ou a cena pronta, no andar em edição. `null` = o cadeado segurou. */
  porLugar: (escolhas: EscolhasDoLugar, onde: PontoDoMapa | CantoDoMapa, dados?: DadosDoLugar, emPedacos?: boolean) => LugarFeito | 'semEspaco' | null
  /**
   * Quantas coisas o mestre perde se este lugar mudar assim: as peças que ele mudou ou apagou, e o que ele prendeu a elas. `soGente` = só as áreas de gente do
   * lugar. Sem `muda`, o lugar sai inteiro. `null` = não dá para contar.
   */
  pecasMexidas: (id: string, soGente?: boolean, muda?: Partial<EscolhasDoLugar>) => number | null
  /** Troca a cor ou a gente sem refazer: o que o mestre mexeu fica. `precisaRefazer` = a planta de hoje é outra. `null` = o cadeado segurou. */
  trocarLugar: (id: string, muda: Partial<Pick<EscolhasDoLugar, 'cor' | 'gente'>>, zona?: string) => LugarFeito | 'precisaRefazer' | null
  /**
   * `comGente` = há jogador num trem das linhas dele: nada muda, e o aviso da tela oferece tirá-los. `naoDaParaGuardar` = a planta dele mudou numa versão
   * nova, e não há como saber o que ele mexeu: nada muda.
   */
  refazerLugar: (id: string, muda: Partial<EscolhasDoLugar>, zona?: string, emPedacos?: boolean, modo?: ModoDeRefazer) => LugarFeito | 'semEspaco' | 'comGente' | 'naoDaParaGuardar' | null
  /** Põe mais uma leva do passo que entra em pedaços. `false` = não falta nenhuma. */
  proximaLeva: () => boolean
  /** Põe de uma vez as levas que faltam. */
  acabarAsLevas: () => void
  /** `cadeado` = uma camada presa segurou; `trancado` = o cadeado do lugar inteiro. */
  tirarLugar: (id: string) => 'saiu' | 'cadeado' | 'trancado' | 'comGente'
  renomearLugar: (id: string, nome: string) => void
}
