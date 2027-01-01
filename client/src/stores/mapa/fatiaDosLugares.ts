/**
 * Fatia da store do mapa: os lugares prontos, cada um inteiro num passo só do desfazer. A conta mora em `regras/lugares/montar.ts`. Com
 * `emPedacos` as peças entram uma leva por quadro (`passoEmLevas.ts`); quem chama as traz com `levarAoFim` (`levasNaTela.ts`).
 */
import { camadasPresas } from '../../regras/lugares/cadeado'
import { comOLugar, nomeNaPlaca, pecasMexidas, refeito, type LugarPosto } from '../../regras/lugares/montar'
import { tirados } from '../../regras/lugares/quarteirao'
import { trensNele } from '../../regras/lugares/tirar'
import { trocado } from '../../regras/lugares/trocar'
import { nomeEscrito } from '../../regras/lugares/vivos'
import { naHoraDoLugar } from '../../regras/dieselpunk/noite'
import { comANevascaDele } from '../../regras/frostpunk/nevasca'
import { temEstado, type EscolhasDoLugar, type LugarNoMapa, type TipoDeLugar } from '../../types/mapa/lugares'
import { criarContaAdiantada } from './contaAdiantada'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { seguraPorGenteNoTrem } from './genteNoTrem'

export function criarFatiaDosLugares({ get, withHistory, terrenoBarrado, barradoPelaCamada, proximaLeva, acabarAsLevas }: ContextoDaStore) {
  /** O lugar mexe em várias camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (tipo: TipoDeLugar | undefined): boolean =>
    terrenoBarrado() || barradoPelaCamada(camadasPresas(get().map, tipo))
  /** Grava o lugar num passo do desfazer, com a hora que ele pediu à cena. */
  const gravar = ({ map, lugar, avisos }: LugarPosto, hora: EscolhasDoLugar['hora'], emPedacos: boolean | undefined): LugarFeito => {
    const daHora = naHoraDoLugar(map, temEstado(lugar.tipo) ? hora : undefined)
    // Cada peça já vem com o andar dela, e refazer vale também com outro andar aberto na tela.
    withHistory(() => daHora.map, undefined, 'cadaUmNoSeu', emPedacos)
    return { lugar, avisos: [...avisos, ...daHora.avisos] }
  }
  const novoId = (): string => crypto.randomUUID()
  const [adiantado, refeitoAntes] = [criarContaAdiantada<LugarPosto | null>(), criarContaAdiantada<LugarPosto | null>()]
  const achar = (id: string): LugarNoMapa | undefined => get().map.lugares?.find((l) => l.id === id)
  return {
    adiantarLugar: (escolhas, alvo, dados) => {
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      adiantado.adiantar(map, [pisoAtivo, escolhas, alvo, dados], () => comOLugar(map, pisoAtivo, escolhas, { alvo }, novoId, dados))
    },
    adiantarRefazer: (id, muda, zona) => {
      acabarAsLevas()
      const { map } = get()
      refeitoAntes.adiantar(map, [id, muda, zona], () => refeito(map, id, muda, novoId, zona))
    },
    porLugar: (escolhas, alvo, dados, emPedacos) => {
      if (barrado(escolhas.tipo)) return null
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posto = adiantado.usar(map, [pisoAtivo, escolhas, alvo, dados], () => comOLugar(map, pisoAtivo, escolhas, { alvo }, novoId, dados))
      if (posto === null) return 'semEspaco'
      const nevando = comANevascaDele(posto.map, escolhas)
      return gravar({ ...posto, map: nevando.map, avisos: [...posto.avisos, ...nevando.avisos] }, escolhas.hora, emPedacos)
    },
    pecasMexidas: (id, soGente) => {
      const lugar = achar(id)
      return lugar === undefined ? 0 : pecasMexidas(get().map, lugar, soGente)
    },
    trocarLugar: (id, muda, zona) => {
      const lugar = achar(id)
      if (lugar === undefined || barrado(lugar.tipo)) return null
      const feito = trocado(get().map, lugar, muda, novoId, zona)
      if (feito === null) return 'precisaRefazer'
      withHistory(() => feito.map, undefined, 'cadaUmNoSeu')
      return { lugar: feito.lugar, avisos: [] }
    },
    refazerLugar: (id, muda, zona, emPedacos) => {
      acabarAsLevas()
      const lugar = achar(id)
      if (barrado(lugar?.tipo)) return null
      // O trem dele nasce outro: quem está dentro ficaria sem saída. O do mestre continua na linha.
      if (lugar !== undefined && seguraPorGenteNoTrem(trensNele(get().map, lugar).dele)) return 'comGente'
      const { map } = get()
      const posto = refeitoAntes.usar(map, [id, muda, zona], () => refeito(map, id, muda, novoId, zona))
      return posto === null ? 'semEspaco' : gravar(posto, muda.hora, emPedacos)
    },
    proximaLeva,
    acabarAsLevas,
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
      if (lugar?.placa === undefined || nomeEscrito(get().map, lugar) === null || barrado(lugar.tipo)) return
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
  porLugar: (escolhas: EscolhasDoLugar, alvo: { readonly x: number; readonly y: number }, dados?: { readonly nome?: string; readonly zona?: string }, emPedacos?: boolean) => LugarFeito | 'semEspaco' | null
  /** Quantas peças deste lugar o mestre mudou ou apagou: refazer apagaria essas mudanças. `soGente` = só as áreas de gente. `null` = não dá para contar. */
  pecasMexidas: (id: string, soGente?: boolean) => number | null
  /** Troca a cor ou a gente sem refazer: o que o mestre mexeu fica. `precisaRefazer` = a planta de hoje é outra. `null` = o cadeado segurou. */
  trocarLugar: (id: string, muda: Partial<Pick<EscolhasDoLugar, 'cor' | 'gente'>>, zona?: string) => LugarFeito | 'precisaRefazer' | null
  /** `comGente` = há jogador num trem das linhas dele: nada muda, e o aviso da tela oferece tirá-los. */
  refazerLugar: (id: string, muda: Partial<EscolhasDoLugar>, zona?: string, emPedacos?: boolean) => LugarFeito | 'semEspaco' | 'comGente' | null
  /** Põe mais uma leva do passo que entra em pedaços. `false` = não falta nenhuma. */
  proximaLeva: () => boolean
  /** Põe de uma vez as levas que faltam. */
  acabarAsLevas: () => void
  /** `cadeado` = uma camada presa segurou. */
  tirarLugar: (id: string) => 'saiu' | 'cadeado' | 'comGente'
  renomearLugar: (id: string, nome: string) => void
}
