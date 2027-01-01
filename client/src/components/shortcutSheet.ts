import { FEATURES, type FeatureFlags } from '../lib/features'
import { hiddenTools, TOOL_SHORTCUTS, type Action, type ShortcutEvent } from '../lib/keymap'
import { preparoLigado } from '../lib/preparo/chave'
import { FERRAMENTAS as FERRAMENTAS_DO_MUNDO } from '../mundo/ferramentas'
import type { DrawingTool } from '../types/tools'
import { TOOL_LABELS, TOOLBAR_SLOTS, toolsOfSlot } from './labels'

/**
 * O que a tela de atalhos (tecla `?`, `ShortcutsDialog.tsx`) mostra: cada
 * letra e cada combinação, com o que ela faz, agrupadas por assunto. PURO: só
 * dados, sem DOM.
 *
 * Duas amarras para a tela não mentir:
 *  - as letras de ferramenta saem de `TOOL_SHORTCUTS`/`TOOL_LABELS`, a MESMA
 *    tabela que escreve o "(W)" nos balões da barra, e na ordem da barra;
 *  - toda linha que é atalho do mapa de teclas diz qual `Action` promete, e o
 *    teste ao lado aperta a tecla em `resolveShortcut` para conferir. Linha sem
 *    `action` é gesto que o canvas trata antes do mapa de teclas (roda,
 *    Espaço, Enter, L segurado) ou o Alt tocado do endireitar, conferido no
 *    código que o trata.
 */

export interface ShortcutCombo {
  /** Teclas apertadas juntas, como estão escritas no teclado: ['Ctrl', 'Z']. Vazio = só mouse. */
  keys: readonly string[]
  /** O que o mouse faz junto, por extenso ("arrastar"). */
  mouse?: string
  /** A tecla fica apertada durante o gesto: segurar L é laser, tocar L é a Linha. */
  hold?: boolean
  /**
   * A tecla é TOCADA sozinha: apertar e soltar logo, sem nada no meio. É o
   * caso do Alt do endireitar (`lib/toqueDeAlt.ts`): segurado, o Alt é das
   * guias de medir, e com outra tecla ou clique é modificador.
   */
  tap?: boolean
}

export interface ShortcutRow {
  /** O que acontece, começando pelo verbo — ou o nome da ferramenta. */
  what: string
  combo: ShortcutCombo
  /** A ação de `resolveShortcut` que esta linha promete. */
  action?: Action
  /** A situação em que a promessa vale (pino selecionado, traço aberto). */
  when?: Pick<ShortcutEvent, 'canTogglePinType' | 'hasPointDraft'>
}

export interface ShortcutGroup {
  title: string
  rows: readonly ShortcutRow[]
}

/**
 * Toda ação do mapa de teclas tem linha na tela. `Record` exaustivo: ação nova
 * em `lib/keymap.ts` sem entrada aqui não compila, e o teste ao lado cobra a
 * linha — a tela não esquece um atalho em silêncio (o mesmo cuidado de
 * `TOOL_SHORTCUTS` com as ferramentas).
 */
export const DOCUMENTED_ACTIONS: Record<Action['kind'], true> = {
  selectTool: true,
  nudge: true,
  duplicate: true,
  copy: true,
  cut: true,
  paste: true,
  group: true,
  ungroup: true,
  save: true,
  open: true,
  zoomReset: true,
  selectAll: true,
  fitAll: true,
  cancel: true,
  deleteSelected: true,
  undo: true,
  redo: true,
  undoDraftPoint: true,
  togglePinType: true,
  showShortcuts: true,
  pauseNpcs: true,
}

/**
 * Grupos da barra (`TOOLBAR_SLOTS`) que viram "Construir": Escolher,
 * Construir, Terreno e Esconder e revelar. O último — Anotar: Desenho, Texto,
 * Pino, Medir, Borracha — é "Desenhar e anotar".
 */
const TOOLBAR_GROUPS_TO_BUILD = 4

function toolRow(tool: DrawingTool, hidden: ReadonlySet<DrawingTool>): ShortcutRow | null {
  const letter = TOOL_SHORTCUTS[tool]
  const label = TOOL_LABELS[tool]
  // Sem letra (Sala livre, Caminho), sem rótulo ou escondida por flag: a
  // tecla não faz nada, então a tela não a promete.
  if (letter === '' || !label || hidden.has(tool)) return null
  // 'Shift+C' (o Penhasco) vira as duas teclas, como as outras combinações da tela.
  return { what: label, combo: { keys: letter.split('+') }, action: { kind: 'selectTool', tool } }
}

function toolGroups(flags: Readonly<FeatureFlags>): [ShortcutGroup, ShortcutGroup] {
  const hidden = hiddenTools(flags)
  const build: ShortcutRow[] = []
  const draw: ShortcutRow[] = []
  const listed = new Set<DrawingTool>()
  TOOLBAR_SLOTS.forEach((slots, groupIndex) => {
    for (const tool of slots.flatMap(toolsOfSlot)) {
      const row = toolRow(tool, hidden)
      if (row === null) continue
      listed.add(tool)
      if (groupIndex < TOOLBAR_GROUPS_TO_BUILD) build.push(row)
      else draw.push(row)
    }
  })
  // Letra que vale sem botão na barra (o Token, quando a flag volta): a tecla
  // funciona, então a linha existe. `Object.keys` de um Record exaustivo só
  // devolve ferramentas de verdade (ver `buildToolByLetter`).
  for (const tool of Object.keys(TOOL_SHORTCUTS) as DrawingTool[]) {
    if (listed.has(tool)) continue
    const row = toolRow(tool, hidden)
    if (row !== null) build.push(row)
  }
  return [
    { title: 'Construir', rows: build },
    { title: 'Desenhar e anotar', rows: draw },
  ]
}

const EDIT_GROUP: ShortcutGroup = {
  title: 'Editar',
  rows: [
    { what: 'Desfazer', combo: { keys: ['Ctrl', 'Z'] }, action: { kind: 'undo' } },
    { what: 'Refazer', combo: { keys: ['Ctrl', 'Y'] }, action: { kind: 'redo' } },
    { what: 'Refazer', combo: { keys: ['Ctrl', 'Shift', 'Z'] }, action: { kind: 'redo' } },
    { what: 'Duplicar a seleção', combo: { keys: ['Ctrl', 'D'] }, action: { kind: 'duplicate' } },
    { what: 'Copiar a seleção', combo: { keys: ['Ctrl', 'C'] }, action: { kind: 'copy' } },
    { what: 'Recortar a seleção', combo: { keys: ['Ctrl', 'X'] }, action: { kind: 'cut' } },
    // Cola perto do cursor, também em outra cena ou outro mapa (`stores/mapClipboard.ts`).
    { what: 'Colar perto do cursor', combo: { keys: ['Ctrl', 'V'] }, action: { kind: 'paste' } },
    // Grupo se move e se seleciona como um item só (`lib/itemGroups.ts`).
    { what: 'Agrupar a seleção', combo: { keys: ['Ctrl', 'G'] }, action: { kind: 'group' } },
    { what: 'Desfazer o grupo', combo: { keys: ['Ctrl', 'Shift', 'G'] }, action: { kind: 'ungroup' } },
    { what: 'Selecionar tudo', combo: { keys: ['Ctrl', 'A'] }, action: { kind: 'selectAll' } },
    { what: 'Apagar a seleção', combo: { keys: ['Delete'] }, action: { kind: 'deleteSelected' } },
    { what: 'Mover a seleção 1 quadrado', combo: { keys: ['Setas'] }, action: { kind: 'nudge', dx: 1, dy: 0, fine: false } },
    { what: 'Mover 10 casas', combo: { keys: ['Shift', 'Setas'] }, action: { kind: 'nudge', dx: 10, dy: 0, fine: false } },
    { what: 'Mover 1 pixel', combo: { keys: ['Alt', 'Setas'] }, action: { kind: 'nudge', dx: 1, dy: 0, fine: true } },
    // Fora do mapa de teclas: quem lê o Ctrl é o arrasto da ficha (`passoDoArrastoDaFicha`, pixi/PixiCanvas.tsx).
    { what: 'Passar a ficha por parede e porta', combo: { keys: ['Ctrl'], mouse: 'arrastar a ficha', hold: true } },
    // Fora do mapa de teclas: quem ouve o Alt tocado é `lib/endireitarComAlt.ts`.
    { what: 'Endireitar a linha selecionada', combo: { keys: ['Alt'], tap: true } },
    { what: 'Soltar a seleção', combo: { keys: ['Esc'] }, action: { kind: 'cancel' } },
    {
      what: 'Trocar ! e ? no pino selecionado',
      combo: { keys: ['?'] },
      action: { kind: 'togglePinType' },
      when: { canTogglePinType: true },
    },
    { what: 'Abrir esta tela, sem pino selecionado', combo: { keys: ['?'] }, action: { kind: 'showShortcuts' } },
  ],
}

/** Região, Sala livre, Polígono, Caminho e o corredor do Chão: clique a clique. */
const TRACE_GROUP: ShortcutGroup = {
  title: 'Traço ponto a ponto',
  rows: [
    // Tratado no canvas antes do mapa de teclas (`PixiCanvas.tsx`, Enter com rascunho aberto).
    { what: 'Fechar o traço', combo: { keys: ['Enter'] } },
    { what: 'Tirar o último ponto', combo: { keys: ['Backspace'] }, action: { kind: 'undoDraftPoint' }, when: { hasPointDraft: true } },
    { what: 'Cancelar o traço', combo: { keys: ['Esc'] }, action: { kind: 'cancel' } },
    // PAREDE CURVA: fora do mapa de teclas, com a ferramenta Parede na mão (`tracadoDaTecla`, stores/tracadoDaParede.ts).
    { what: 'Parede: Reta, Curva ou À mão', combo: { keys: ['Shift+1 a 3'] } },
    { what: 'Parede: arco de círculo ao dar a barriga', combo: { keys: ['Shift'], hold: true } },
    // CONSTRUTOR: fora do mapa de teclas, com o botão Cidade na mão (`components/construtor/tecladoDoConstrutor.ts`).
    { what: 'Cidade: Selecionar, Bairros, Ruas, Prédios, Verde ou Apagar', combo: { keys: ['1 a 6'] } },
    { what: 'Cidade: girar a casa na mão ou o que está escolhido', combo: { keys: ['R'] } },
    { what: 'Cidade: pôr uma cópia ao lado', combo: { keys: ['Ctrl+D'] } },
    // CIDADE PRONTA: fora do mapa de teclas, quem ouve é o gesto do bairro (`TECLA_DO_MODO`, pixi/bairroNoEditor.ts).
    { what: 'Bairro: Mover, Bairro, Rua, Muralha ou Apagar', combo: { keys: ['1 a 5'] } },
      { what: 'Bairro, onde há mar: Cais ou Água', combo: { keys: ['6 e 7'] } },
    { what: 'Bairro, no Império: Monumento', combo: { keys: ['8'] } },
    // CAVERNA: idem (`TECLA_DO_MODO_DA_CAVERNA`, pixi/cavernaNoEditor.ts).
    { what: 'Caverna: Mover, Cavar, Encher, Salão ou Túnel', combo: { keys: ['1 a 5'] } },
    { what: 'Caverna: Níveis, Abismo ou Ponte', combo: { keys: ['6 a 8'] } },
    // L e X são de outras ferramentas fora daqui: com a Caverna na mão, ela ouve a tecla antes do mapa de teclas.
    { what: 'Caverna: Água, Luz ou Apagar', combo: { keys: ['9, L ou X'] } },
    { what: 'Caverna: pincel menor ou maior', combo: { keys: ['[ e ]'] } },
    { what: 'Caverna: o contrário do modo que está na mão', combo: { keys: ['Alt'], mouse: 'arrastar', hold: true } },
    // RELEVO: idem (`TECLA_DO_MODO_DO_RELEVO`, pixi/relevoNoEditor.ts).
    { what: 'Relevo: os modos (o número está na dica)', combo: { keys: ['1 a 9, 0'] } },
    { what: 'Relevo: pincel menor ou maior', combo: { keys: ['[ e ]'] } },
    { what: 'Relevo: descer em vez de subir', combo: { keys: ['Alt'], mouse: 'arrastar', hold: true } },
    // PINOS: idem, com o Pino na mão ou um pino novo aberto (`atender`, components/pinos/useTeclasDosPinos.ts).
    { what: 'Pino: qual cravar, na ordem da bandeja', combo: { keys: ['1 a 9, 0 ou -'] } },
    { what: 'Pino: um dos "Meus pinos"', combo: { keys: ['Shift+1 a 9'] } },
    { what: 'Pino: repetir, copiar o estilo ou colar o estilo', combo: { keys: ['R, C ou V'] } },
    { what: 'Pino: abrir a lista de pinos', combo: { keys: ['L ou /'] } },
    { what: 'Pino: no nome, terminar e já pegar outro igual', combo: { keys: ['Ctrl', 'Enter'] } },
    { what: 'Ficha em cima da ponte; com Shift junto, embaixo', combo: { keys: ['Ctrl'], mouse: 'soltar', hold: true } },
  ],
}

const VIEW_GROUP: ShortcutGroup = {
  title: 'Vista',
  rows: [
    // Com um penhasco do Relevo na mão ou escolhido, quem ouve o F é o gesto dele (`virar`, pixi/relevoNoEditor.ts).
    { what: 'Enquadrar tudo; no penhasco, vira o lado alto', combo: { keys: ['F'] }, action: { kind: 'fitAll' } },
    { what: 'Zoom em 100%', combo: { keys: ['Ctrl', '0'] }, action: { kind: 'zoomReset' } },
    // PAUSA GERAL: o mesmo "Pausar NPCs" da barra de cima (`PAUSE_NPCS_SHORTCUT`).
    { what: 'Pausar ou retomar os NPCs andando', combo: { keys: ['Shift', 'P'] }, action: { kind: 'pauseNpcs' } },
    // LIVRO DA MESA: fora do mapa de teclas, quem ouve é o livro (`RIGHT_COLUMN_SHORTCUT`, livro/LivroDaMesa.tsx).
    { what: 'Recolher ou abrir a página do livro da mesa', combo: { keys: ['Shift', 'J'] } },
    // PRELÚDIO AO LADO DO MAPA: fora do mapa de teclas, quem ouve é o painel (`PRELUDIO_SHORTCUT`, preludio/aoLado/PreludioAoLado.tsx). Só com o Prelúdio ligado.
    ...(preparoLigado() ? [{ what: 'Abrir ou fechar o Prelúdio ao lado do mapa', combo: { keys: ['Shift', 'R'] } }] : []),
    // MODO BATALHA: fora do mapa de teclas, quem ouve é o controle da batalha (`BATTLE_SHORTCUT`, livro/ControleDaBatalha.tsx).
    { what: 'Iniciar ou encerrar a batalha na cena', combo: { keys: ['Shift', 'B'] } },
    // SONS: fora do mapa de teclas, quem ouve é a folha Sons, sempre montada (`resolverAtalhoDeSom`, livro/PaginaSons.tsx).
    { what: 'Tocar o som da tecla (aba Sons)', combo: { keys: ['1 a 9'] } },
    // Os quatro abaixo são gestos do canvas, fora do mapa de teclas:
    // `resolveMapWheel` (roda = zoom, Shift+roda = descer), Espaço armando o pan e o L do laser.
    { what: 'Aproximar e afastar', combo: { keys: [], mouse: 'roda do mouse' } },
    { what: 'Descer e subir a vista (touchpad também)', combo: { keys: ['Shift'], mouse: 'roda do mouse', hold: true } },
    { what: 'Mover a vista', combo: { keys: ['Espaço'], mouse: 'arrastar' } },
    { what: 'Apontar o laser', combo: { keys: ['L'], mouse: 'arrastar', hold: true } },
  ],
}

const FILE_GROUP: ShortcutGroup = {
  title: 'Arquivo',
  rows: [
    { what: 'Salvar', combo: { keys: ['Ctrl', 'S'] }, action: { kind: 'save' } },
    { what: 'Abrir mapa', combo: { keys: ['Ctrl', 'O'] }, action: { kind: 'open' } },
    // Fora do mapa de teclas: quem ouve é o App (`isFindObjectShortcut`, lib/mapObjects.ts).
    { what: 'Procurar no mapa', combo: { keys: ['Ctrl', 'K'] } },
  ],
}

/** O cantinho de cada botão da barra (`Toolbar.tsx`): gesto de mouse, sem tecla. */
const TOOLBAR_GROUP: ShortcutGroup = {
  title: 'Barra de ferramentas',
  rows: [
    { what: 'Abrir as variantes da ferramenta', combo: { keys: [], mouse: 'clique direito ou segurar o botão' } },
  ],
}

/** MAPA DO MUNDO: com um aberto, as letras da barra são estas. Quem ouve é o mapa (`components/mundo/MapaDoMundo.tsx`). */
export const MUNDO_GROUP: ShortcutGroup = {
  title: 'Mapa do mundo',
  rows: [
    ...FERRAMENTAS_DO_MUNDO.map((f) => ({ what: f.nome, combo: { keys: [f.tecla] } })),
    { what: 'Folha inteira', combo: { keys: ['0'] } },
  ],
}

/** Os títulos das colunas, na ordem de `shortcutColumns`: as do protótipo. */
export const SHORTCUT_COLUMN_TITLES = ['Ferramentas', 'Geral'] as const

/**
 * As colunas da tela, cada uma com seus grupos, na ordem de leitura, como no
 * protótipo: Ferramentas (as letras da barra e o gesto das variantes) e Geral
 * (o resto). As ferramentas vêm primeiro porque são a pergunta mais comum
 * ("qual é a letra da Porta?").
 */
export function shortcutColumns(flags: Readonly<FeatureFlags> = FEATURES): ShortcutGroup[][] {
  const [build, draw] = toolGroups(flags)
  return [
    [build, draw, TOOLBAR_GROUP],
    [EDIT_GROUP, FILE_GROUP, VIEW_GROUP, TRACE_GROUP],
  ]
}
