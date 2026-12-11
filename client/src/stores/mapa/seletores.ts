/** Os SELETORES da store do mapa, com a memória da última resposta (o painel pergunta a cada render). */
import type { MapData } from '../../types/map'
import { bloqueioDaSala, corredoresDaSala, motivoSemCorredor, type MotivoSemCorredor } from '../../lib/abrirCorredor'
import { nomesDosLugaresLigados, temPilula } from '../../lib/nomesDosLugares'
import { alignableUnitCount } from '../../lib/alignDistribute'
import { endireitarMudariaAlgo } from '../../lib/endireitar'
import { endireitarSalaMudariaAlgo } from '../../lib/alinhamento'
import { type SelectionSet } from '../../lib/selectionModel'
import { type MapStoreState } from './estado'

/** Última contagem de `selectAlignableUnitCount` e as referências de onde ela saiu. */
let lastAlignableCount: { map: MapData; selection: SelectionSet; count: number } | null = null

/**
 * Quantos blocos o painel "Alinhar e distribuir" deve contar: blocos que andam
 * inteiros, não entradas da seleção. O laço numa Sala sozinha põe 5 entradas
 * (a região e as 4 paredes), mas é 1 bloco — com `selection.length` o painel
 * mostraria botões clicáveis que não fazem nada. Seletor de número: o
 * componente só re-renderiza quando a contagem muda.
 *
 * O zustand reavalia o seletor a cada `set()` da store, inclusive o
 * `setCamera` de cada pointermove de pan e de cada evento de roda, e a conta
 * custa ~3 a 11 ms com 40 Salas selecionadas num mapa grande (a09-blocos).
 * Ela só depende de `map` e `selection`, que nunca mudam no lugar (toda ação
 * monta um objeto novo), então com as duas referências iguais vale a última.
 */
export function selectAlignableUnitCount(state: Pick<MapStoreState, 'map' | 'selection'>): number {
  const last = lastAlignableCount
  if (last !== null && last.map === state.map && last.selection === state.selection) return last.count
  const count = alignableUnitCount(state.map, state.selection)
  lastAlignableCount = { map: state.map, selection: state.selection, count }
  return count
}

/** Última resposta de `selectEndireitarMudaria` e as referências de onde ela saiu. */
let ultimoEndireitarMudaria: { map: MapData; selection: SelectionSet; mudaria: boolean } | null = null

/**
 * O botão "Endireitar" do painel aparece (`components/EndireitarControl.tsx`):
 * o clique mudaria alguma coisa na seleção (`lib/endireitar.ts` →
 * `endireitarMudariaAlgo`). Mesmo cuidado de `selectAlignableUnitCount`: o
 * zustand reavalia o seletor a cada `set()`, o `setCamera` do pan inclusive, e
 * a conta procura encostos no piso inteiro (~3,7 ms com uma linha torta num
 * mapa de 14 mil paredes). Ela só depende de `map` e `selection`, então com
 * as duas referências iguais vale a última resposta.
 */
export function selectEndireitarMudaria(state: Pick<MapStoreState, 'map' | 'selection'>): boolean {
  const ultimo = ultimoEndireitarMudaria
  if (ultimo !== null && ultimo.map === state.map && ultimo.selection === state.selection) return ultimo.mudaria
  // A sala torta da seleção (17/11/2026) também põe o botão no menu.
  const mudaria = endireitarMudariaAlgo(state.map, state.selection) || endireitarSalaMudariaAlgo(state.map, state.selection)
  ultimoEndireitarMudaria = { map: state.map, selection: state.selection, mudaria }
  return mudaria
}

/** O que a linha "Abrir para o corredor" do painel da Sala mostra, e de qual mapa e Sala saiu. */
interface AberturaNoPainel {
  map: MapData
  salaId: string
  corredores: number
  bloqueio: ReturnType<typeof bloqueioDaSala>
  /** Sem corredor nenhum e com parede encostando: o que acertar no desenho. */
  semCorredor: MotivoSemCorredor | null
}

/** Última resposta de `selectCorredoresParaAbrir` / `selectBloqueioParaAbrir` / `selectMotivoSemCorredor`. */
let ultimaAberturaNoPainel: AberturaNoPainel | null = null

/**
 * A conta e o motivo da linha "Abrir para o corredor" numa passada só, com a
 * última resposta guardada. Mesmo cuidado de `selectEndireitarMudaria`: o
 * zustand reavalia o seletor a cada `set()`, o `setCamera` do pan inclusive,
 * e a conta passa por toda parede do piso (`lib/abrirCorredor.ts`). Ela só
 * depende do mapa e da Sala, então com os dois iguais vale a última resposta;
 * quando o mapa muda a cada quadro (a Sala arrastada), o que segura o custo é
 * a lib medir contra a borda só as paredes perto dela.
 */
function aberturaNoPainel(map: MapData, salaId: string): AberturaNoPainel {
  const ultima = ultimaAberturaNoPainel
  if (ultima !== null && ultima.map === map && ultima.salaId === salaId) return ultima
  const sala = map.regions.find((r) => r.id === salaId)
  const corredores = corredoresDaSala(map, salaId).length
  const nova: AberturaNoPainel = {
    map,
    salaId,
    corredores,
    bloqueio: sala === undefined ? null : bloqueioDaSala(map, sala),
    // Com corredor a abrir o motivo seria `null` de qualquer jeito: a segunda
    // leitura da borda só acontece na Sala sem nada a abrir.
    semCorredor: corredores > 0 ? null : motivoSemCorredor(map, salaId),
  }
  ultimaAberturaNoPainel = nova
  return nova
}

/**
 * Quantos corredores o "Abrir para o corredor" ainda abre na Sala
 * (`components/RoomControls.tsx`): CORREDORES, par de linhas, e não paredes, e
 * só os que têm o que fazer — 0 faz a linha sumir. Conta também os que a Sala
 * travada ou secreta recusaria: aí a linha aparece desabilitada, com o motivo
 * (`selectBloqueioParaAbrir`). Seletor de número: o painel só re-renderiza
 * quando a conta muda.
 */
export function selectCorredoresParaAbrir(state: Pick<MapStoreState, 'map'>, salaId: string): number {
  return aberturaNoPainel(state.map, salaId).corredores
}

/** Por que a Sala não abriria para o corredor ('secreta' ou 'travada', `lib/abrirCorredor.bloqueioDaSala`), ou `null`. */
export function selectBloqueioParaAbrir(state: Pick<MapStoreState, 'map'>, salaId: string): ReturnType<typeof bloqueioDaSala> {
  return aberturaNoPainel(state.map, salaId).bloqueio
}

/**
 * Por que a Sala, com parede solta encostando, não tem corredor nenhum
 * (`lib/abrirCorredor.motivoSemCorredor`), ou `null`: com motivo, a linha
 * "Abrir para o corredor" aparece desabilitada e diz o que acertar no desenho;
 * sem motivo e sem conta, some.
 */
export function selectMotivoSemCorredor(state: Pick<MapStoreState, 'map'>, salaId: string): MotivoSemCorredor | null {
  return aberturaNoPainel(state.map, salaId).semCorredor
}

/**
 * O nome desta Sala sai na PÍLULA de "Nomes dos lugares", não na plaquinha:
 * a chave da cena está ligada e a Sala tem nome e polígono. A pílula não usa o
 * estilo do título (tamanho, cor, fundo, orientação), então o painel troca
 * esses controles por uma dica — senão eles mexeriam em nada na tela.
 */
export function selectNomeNaPilula(state: Pick<MapStoreState, 'map'>, salaId: string): boolean {
  if (!nomesDosLugaresLigados(state.map)) return false
  const sala = state.map.regions.find((r) => r.id === salaId)
  return sala !== undefined && temPilula(sala)
}

/** O pedaço da store que diz de onde veio o `map` atual. */
interface MapHistoryView {
  map: MapData
  past: readonly MapData[]
  future: readonly MapData[]
}

/**
 * Por que o `map` mudou entre `previous` e `state`: `'history'` quando ele é
 * o retrato do topo do desfazer (`undo`) ou do refazer (`redo`) de antes, e
 * `'edit'` para toda outra mudança (as ações nunca reaproveitam um retrato
 * guardado: sempre montam um mapa novo). `null` = o mapa não mudou.
 */
export function mapChangeCause(state: MapHistoryView, previous: MapHistoryView): 'edit' | 'history' | null {
  if (state.map === previous.map) return null
  const undone = previous.past[previous.past.length - 1]
  const redone = previous.future[previous.future.length - 1]
  return state.map === undone || state.map === redone ? 'history' : 'edit'
}


