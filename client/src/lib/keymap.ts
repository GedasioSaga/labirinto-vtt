import type { DrawingTool } from '../types/tools'
import { FEATURES, type FeatureFlags } from './features'
import type { AtalhoDeSom } from './sons/biblioteca'

/**
 * Mapa de teclado — itens 5 e 7 do `docs/PLANO-REFINAMENTO.md` (Onda 1,
 * frente C). PURO: só decide "esta tecla significa o quê", não mexe em DOM,
 * store nem `PixiCanvas.tsx`. Quem liga isto a `window.addEventListener`
 * é o integrador da onda — ver o bloco "CONTRATO" no relatório do agente
 * para o trecho pronto para colar.
 *
 * Por que existe: hoje só há Ctrl+Z/Ctrl+Y (App.tsx:161-178). Trocar de
 * ferramenta é sempre olho→barra→clique→olho — dezenas de vezes por sessão
 * (diagnóstico do plano, item 5).
 */

/**
 * Forma mínima de um evento de teclado que `resolveShortcut` precisa —
 * assinatura pedida pelo integrador para que a função não dependa de
 * `KeyboardEvent`/DOM e continue testável sem jsdom. `targetTagName` é
 * `event.target.tagName` (sempre maiúsculo no DOM real, ex. `'INPUT'`) ou
 * `''` quando não há elemento focado.
 */
export interface ShortcutEvent {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  targetTagName: string
  /** `type` do INPUT focado, em minúsculas (`'checkbox'`, `'text'`…); ignorado
   *  nas outras tags. Ausente num INPUT = campo de texto, o lado seguro: na
   *  dúvida a letra continua sendo letra. */
  targetInputType?: string
  /** O alvo é `contenteditable` — digita como um campo, mesmo sem ser INPUT. */
  targetContentEditable?: boolean
  /** Há rascunho ponto a ponto aberto (Região, Área poligonal, Chão corredor).
   *  Com ele, Ctrl+Z e Backspace tiram o último ponto do rascunho. */
  hasPointDraft?: boolean
  /** Há um pino selecionado que o `?` sabe alternar entre "!" e "?" — quem
   *  confere é o canvas (o id ainda existe no mapa e o tipo tem troca). Sem
   *  ele, o `?` abre a tela de atalhos em vez de sumir sem efeito. */
  canTogglePinType?: boolean
}

export type Action =
  | { kind: 'selectTool'; tool: DrawingTool }
  /** dx/dy já vêm na unidade certa: célula de grade quando `fine` é falso
   *  (1 célula sem modificador, 10 com Shift), pixel cru quando `fine` é
   *  verdadeiro (Alt) — quem multiplica por `map.grid` é o integrador, que
   *  é quem tem o mapa em mãos; esta função não recebe grid nenhum. */
  | { kind: 'nudge'; dx: number; dy: number; fine: boolean }
  | { kind: 'duplicate' }
  /** Ctrl+C / Ctrl+X / Ctrl+V — área de transferência do editor, que
   *  sobrevive à troca de cena e de mapa (`stores/mapClipboard.ts`). */
  | { kind: 'copy' }
  | { kind: 'cut' }
  | { kind: 'paste' }
  | { kind: 'save' }
  | { kind: 'open' }
  | { kind: 'zoomReset' }
  | { kind: 'selectAll' }
  | { kind: 'fitAll' }
  | { kind: 'cancel' }
  | { kind: 'deleteSelected' }
  | { kind: 'undo' }
  | { kind: 'redo' }
  /** Tira o último ponto do rascunho aberto; sem ponto sobrando, cancela o rascunho. */
  | { kind: 'undoDraftPoint' }
  /** `?` com pino selecionado — alterna o pino entre "!" e "?". */
  | { kind: 'togglePinType' }
  /** `?` sem pino para alternar — abre a tela de atalhos, com o que cada letra
   *  e cada combinação faz (`components/ShortcutsDialog.tsx`). */
  | { kind: 'showShortcuts' }
  /** Ctrl+G — junta a seleção de vários num grupo (`lib/itemGroups.ts`). */
  | { kind: 'group' }
  /** Ctrl+Shift+G — desfaz o grupo de quem está selecionado. */
  | { kind: 'ungroup' }
  /** Shift+P — pausa ou retoma todo NPC andando sozinho (rotina e patrulha). */
  | { kind: 'pauseNpcs' }

/**
 * Tecla do "Pausar NPCs" da barra de cima, no formato de `aria-keyshortcuts`
 * (é assim que o botão anuncia o atalho). P sozinho é o Pincel; Shift+P
 * estava livre, e P é de "pausa".
 */
export const PAUSE_NPCS_SHORTCUT = 'Shift+P'

/**
 * Recolhe ou abre a página do livro da mesa (Grupo, Chat, Cenas e Mesa), no mesmo formato.
 * J de Jogo, a primeira aba da coluna da direita que o livro substituiu;
 * Shift+J estava livre e segue a família dos Shift+letra do mestre
 * (Shift+P). Fora do `resolveShortcut`: quem ouve é o próprio livro
 * (`isRightColumnShortcut`, livro/LivroDaMesa.tsx).
 */
export const RIGHT_COLUMN_SHORTCUT = 'Shift+J'

/**
 * A tecla é o `RIGHT_COLUMN_SHORTCUT`? Num campo de texto não: ali o Shift+J
 * é um J maiúsculo.
 */
export function isRightColumnShortcut(evt: ShortcutEvent): boolean {
  if (!evt.shiftKey || evt.ctrlKey || evt.metaKey || evt.altKey) return false
  if (evt.key.toLowerCase() !== 'j') return false
  return !isEditableTarget(evt.targetTagName, evt.targetInputType, evt.targetContentEditable)
}

/**
 * Abre e fecha o PRELÚDIO AO LADO DO MAPA, no formato de `aria-keyshortcuts`:
 * R de Roteiro, o que ele mostra primeiro. Fora do `resolveShortcut`: quem
 * ouve é o painel (`isPreludioShortcut`, preludio/aoLado/PreludioAoLado.tsx).
 */
export const PRELUDIO_SHORTCUT = 'Shift+R'

export function isPreludioShortcut(evt: ShortcutEvent): boolean {
  if (!evt.shiftKey || evt.ctrlKey || evt.metaKey || evt.altKey) return false
  if (evt.key.toLowerCase() !== 'r') return false
  return !isEditableTarget(evt.targetTagName, evt.targetInputType, evt.targetContentEditable)
}

/**
 * MODO BATALHA (B5): inicia a batalha na cena aberta (abre a escolha da
 * abertura) ou a encerra, no formato de `aria-keyshortcuts`. B sozinho é a
 * ferramenta `prop`; Shift+B estava livre e segue a família dos Shift+letra do mestre.
 * Fora do `resolveShortcut`: quem ouve é o controle da batalha no livro da
 * mesa (`isBattleShortcut`, livro/ControleDaBatalha.tsx).
 */
export const BATTLE_SHORTCUT = 'Shift+B'

/** A tecla é o `BATTLE_SHORTCUT`? Num campo de texto não: ali o Shift+B é um B maiúsculo. */
export function isBattleShortcut(evt: ShortcutEvent): boolean {
  if (!evt.shiftKey || evt.ctrlKey || evt.metaKey || evt.altKey) return false
  if (evt.key.toLowerCase() !== 'b') return false
  return !isEditableTarget(evt.targetTagName, evt.targetInputType, evt.targetContentEditable)
}

/**
 * Teclas dos atalhos da aba Sons (Sistema 4, sons ao vivo): o dígito N toca o
 * efeito com o atalho N. Os dígitos estavam livres (só Ctrl+0 é atalho, o zoom).
 * Fora do `resolveShortcut`: quem ouve é a folha Sons do livro da mesa, que
 * fica sempre montada (`resolverAtalhoDeSom`, livro/PaginaSons.tsx).
 */
export const SOUND_SLOT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

/** O que a tecla precisa a mais para virar som: diálogo modal aberto e tecla segurada não tocam. */
export interface EventoDoAtalhoDeSom extends ShortcutEvent {
  /** Há diálogo modal (`aria-modal`) na tela: a tecla é de quem está nele, não do mapa nem dos sons. */
  modalAberto?: boolean
  /** `KeyboardEvent.repeat`: segurar o 3 tocaria o efeito a cada repetição do teclado. */
  repeticao?: boolean
  /** `KeyboardEvent.code`, a tecla física: no AZERTY a fileira de números sem Shift dá `&é"'(` no `key`. */
  code?: string
}

/** As teclas físicas da fileira de números (1 a 9), qualquer que seja o layout. */
const TECLAS_FISICAS_DE_SOM = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'] as const

/**
 * O atalho de som (1 a 9) desta tecla, ou `null`. Só o dígito sozinho: com
 * Ctrl, Cmd, Alt ou Shift é outra coisa (Shift+3 é `#`); num campo de texto o
 * dígito é texto; com diálogo modal aberto, nada toca atrás dele. Vale o
 * dígito do `key` (fileira e teclado numérico) ou a tecla física `Digit1` a
 * `Digit9` (o AZERTY, que sem Shift não dá dígito na fileira).
 */
export function resolverAtalhoDeSom(evt: EventoDoAtalhoDeSom): AtalhoDeSom | null {
  if (evt.ctrlKey || evt.metaKey || evt.altKey || evt.shiftKey) return null
  if (evt.modalAberto === true || evt.repeticao === true) return null
  if (isEditableTarget(evt.targetTagName, evt.targetInputType, evt.targetContentEditable)) return null
  const pelaTecla = SOUND_SLOT_KEYS.findIndex((tecla) => tecla === evt.key)
  const indice = pelaTecla >= 0 ? pelaTecla : TECLAS_FISICAS_DE_SOM.findIndex((tecla) => tecla === evt.code)
  return indice < 0 ? null : ATALHOS_DE_SOM[indice]
}

const ATALHOS_DE_SOM: readonly AtalhoDeSom[] = [1, 2, 3, 4, 5, 6, 7, 8, 9]

/**
 * Tabela ferramenta → letra, para o integrador mostrar no `data-tip` de cada
 * botão (item 6 do plano — atalho invisível é atalho inexistente). Segue
 * V/W/R/O/L/P/E/T de Figma/Excalidraw onde a convenção existe (select,
 * rect, ellipse, line, brush/pen, eraser, text); o resto do léxico é
 * específico deste VTT (sem equivalente em nenhuma das duas ferramentas),
 * então a letra é mnemônica onde deu (circle→C, stair→S, measure→M) e livre
 * onde não sobrou letra óbvia (light→H porque L já é line; region→G;
 * polygon→A, pensando na "Área poligonal" do rótulo em pt-BR).
 *
 * `Record<DrawingTool, string>` é exaustivo por construção: se `DrawingTool`
 * ganhar uma ferramenta nova e este objeto não for atualizado, `tsc` recusa
 * compilar (falta a chave) — a tabela não pode ficar desatualizada em
 * silêncio.
 */
export const TOOL_SHORTCUTS: Record<DrawingTool, string> = {
  select: 'V',
  wall: 'W',
  door: 'D',
  light: 'H',
  region: 'G',
  room: 'N',
  roomCircle: 'J',
  roomPolygon: 'Q',
  // Sala livre NASCEU SEM ATALHO, e isso é decisão de integração, não esquecimento:
  // ela e o Pino foram construídos em árvores separadas no mesmo dia e as duas
  // escolheram 'Y', a última letra livre (F é "enquadrar tudo" e Z fica reservada
  // ao Ctrl+Z, para quem erra o Ctrl não trocar de ferramenta sem querer). Duas
  // ferramentas na mesma letra fazem o índice letra→ferramenta perder uma delas
  // em silêncio. O Pino ficou com Y por ser anotação avulsa, usada no meio do
  // desenho; a Sala livre é a quarta forma da família Sala e o caminho natural
  // dela é o botão, ao lado de Sala, Sala Circular e Polígono Regular.
  // String vazia = sem letra; `buildToolByLetter` pula.
  roomFree: '',
  stair: 'S',
  token: 'K',
  prop: 'B',
  brush: 'P',
  line: 'L',
  circle: 'C',
  ellipse: 'O',
  rect: 'R',
  polygon: 'A',
  curve: 'U',
  text: 'T',
  measure: 'M',
  eraser: 'E',
  // Chão: nenhuma letra mnemônica sobrou (C/H/A ocupadas); I é livre e
  // X/Y/Z seguem sem atalho de propósito (keymap.test.ts).
  floor: 'I',
  // Zona oculta: todas as letras mnemônicas já estavam ocupadas; X ("área
  // riscada") era uma das livres. Z segue sem atalho.
  concealZone: 'X',
  // Pincel de revelar nasce SEM letra, como o Caminho abaixo: não sobrou
  // nenhuma livre (Z fica reservada ao Ctrl+Z). A barra o alcança, colado na
  // Zona oculta.
  revealBrush: '',
  // Pino (ponto de interesse): P é do Pincel e I do Chão; Y era a única letra
  // livre além de Z.
  pin: 'Y',
  // Caminho nasce SEM letra, pelo mesmo motivo da Sala livre acima: quando ele
  // chegou não sobrava nenhuma (C/H/A/I/P/X/Y ocupadas; F é "enquadrar tudo" e
  // Z fica reservada ao Ctrl+Z). String vazia = `buildToolByLetter` pula, e a
  // ferramenta fica alcançável pelo botão da barra, ao lado do Chão.
  path: '',
  // Objetos (mobília) nasce SEM letra, como o Caminho: não sobrou nenhuma livre
  // (F é "enquadrar tudo" e Z fica reservada ao Ctrl+Z). A barra o alcança, no
  // grupo só dele.
  mobilia: '',
  // Construção (12/11/2026): sem letra, pelo mesmo motivo do Objeto; mora ao lado dele na barra.
  construcao: '',
  // Penhasco: letra sozinha não sobrou nenhuma, então ele abre a família das
  // ferramentas de Shift+letra (a mesma dos atalhos do mestre, Shift+P/J).
  // C de "costa", onde o pincel risca; Shift+C estava livre.
  penhasco: 'Shift+C',
  // Barranco: sem letra. As livres que sobraram são de outros (Shift+B é a batalha);
  // ele mora ao lado do Penhasco na barra, e a barra o alcança em todo mapa.
  barranco: '',
  // Relevo: idem; é a primeira cara do botão Desnível.
  relevo: '',
  // Abismo: a família de Shift+letra do Penhasco, a outra cara do Desnível com tecla.
  // F de "fosso", "fenda" e "fundo"; F sozinho segue o "enquadrar tudo", e Shift+F
  // estava livre (Shift+A é dos Carimbos, Shift+B da batalha).
  abismo: 'Shift+F',
  // Texturas: segue a família de Shift+letra do Penhasco. T é do Texto;
  // Shift+T estava livre e é o T de "textura".
  texturas: 'Shift+T',
  // Neblina: sem letra por enquanto (a barra a alcança, no grupo Terreno, ao lado das Texturas).
  neblina: '',
  // Água nasce SEM letra, como o Barranco e o Ambiente: não sobrou nenhuma livre.
  agua: '',
  // Trilhos: sem letra, como a Água; mora no botão Objeto.
  trilhos: '',
  // Bairro: idem; é a Cidade pronta, dentro do Construtor.
  bairro: '',
  // Construtor: idem; é o botão Cidade da barra.
  construtor: '',
  // Caverna: idem; mora no botão Sala.
  caverna: '',
  poca: '',
  gas: '',
  // Pincel de zona (Cidade viva, B4): sem letra, como a Água e o Gás; a barra o alcança no fim do Terreno.
  zona: '',
  // Pincel de conjunto (22/12/2026, item 18): sem letra, e ainda fora da barra.
  conjunto: '',
  // Carimbos: a mesma família de Shift+letra. O A sozinho é do Polígono;
  // Shift+A estava livre e é o A de "árvore", o carimbo mais usado.
  carimbos: 'Shift+A',
}

/** Prefixo das ferramentas de Shift+letra em `TOOL_SHORTCUTS` ('Shift+C'). */
const COM_SHIFT = 'Shift+'

/** Ferramentas escondidas por flag: a letra delas fica na tabela, mas não aciona nada. */
export function hiddenTools(flags: Readonly<FeatureFlags> = FEATURES): ReadonlySet<DrawingTool> {
  const hidden = new Set<DrawingTool>()
  if (!flags.tokenTool) hidden.add('token')
  return hidden
}

/**
 * Índice letra → ferramenta, pulando as escondidas. `TOOL_SHORTCUTS` segue
 * exaustivo; religar a ferramenta é trocar a flag, sem mexer na tabela.
 */
export function buildToolByLetter(hidden: ReadonlySet<DrawingTool>): Map<string, DrawingTool> {
  const byLetter = new Map<string, DrawingTool>()
  for (const tool of Object.keys(TOOL_SHORTCUTS) as DrawingTool[]) {
    // `Object.keys` devolve `string[]` na lib padrão do TS — limitação
    // conhecida da própria assinatura, não imprecisão nossa: `TOOL_SHORTCUTS`
    // é `Record<DrawingTool, string>` EXAUSTIVO (comentário acima), então toda
    // chave que sai daqui é garantidamente uma `DrawingTool` de verdade.
    if (hidden.has(tool)) continue
    const letra = TOOL_SHORTCUTS[tool]
    // Ferramenta sem letra (string vazia) fica fora do índice: só a barra a
    // alcança. Sem esta guarda, todas elas colidiriam na chave ''. A de
    // Shift+letra mora no índice dela (`buildToolByShiftLetter`).
    if (letra.length === 0 || letra.startsWith(COM_SHIFT)) continue
    byLetter.set(letra.toLowerCase(), tool)
  }
  return byLetter
}

/** Índice letra → ferramenta das que vão com Shift ('Shift+C' entra como 'c'), pulando as escondidas. */
export function buildToolByShiftLetter(hidden: ReadonlySet<DrawingTool>): Map<string, DrawingTool> {
  const byLetter = new Map<string, DrawingTool>()
  for (const tool of Object.keys(TOOL_SHORTCUTS) as DrawingTool[]) { // `as`: Record exaustivo, só ferramentas de verdade (ver `buildToolByLetter`)
    const atalho = TOOL_SHORTCUTS[tool]
    if (hidden.has(tool) || !atalho.startsWith(COM_SHIFT)) continue
    byLetter.set(atalho.slice(COM_SHIFT.length).toLowerCase(), tool)
  }
  return byLetter
}

const TOOL_BY_LETTER = buildToolByLetter(hiddenTools())
const TOOL_BY_SHIFT_LETTER = buildToolByShiftLetter(hiddenTools())

type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

const ARROW_DELTA: Record<ArrowKey, { dx: number; dy: number }> = {
  // Y cresce pra baixo no canvas — mesma convenção documentada em
  // `pixi/world.ts` (`angleDegrees`) para não reinventar o sentido aqui.
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
}

function isArrowKey(key: string): key is ArrowKey {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight'
}

/**
 * Tipos de INPUT que NÃO recebem digitação: marcar, escolher, arrastar,
 * apertar. Com o foco num deles a letra não tem onde cair, então ela volta a
 * ser atalho (achado 10 do passeio de 20/09/2026: clicar no interruptor
 * "Mostrar grade" matava o W até alguém clicar no mapa).
 *
 * É lista do que NÃO digita, e não do que digita, de propósito: tipo
 * desconhecido ou futuro (e o `type` ausente, que o HTML trata como `text`)
 * continua sendo campo de texto — errar para esse lado só custa um atalho,
 * errar para o outro troca de ferramenta no meio de um nome.
 */
const INPUT_QUE_NAO_DIGITA: ReadonlySet<string> = new Set([
  'checkbox',
  'radio',
  'range',
  'button',
  'submit',
  'reset',
  'color',
  'file',
  'image',
])

/**
 * O foco está num lugar onde a tecla vira TEXTO? Campo de texto (INPUT de
 * digitar, TEXTAREA), lista suspensa (SELECT, que salta pela inicial) e
 * `contenteditable`. Interruptor, rádio, controle deslizante e botão não.
 */
export function isEditableTarget(tagName: string, inputType?: string, contentEditable = false): boolean {
  if (contentEditable) return true
  if (tagName === 'TEXTAREA' || tagName === 'SELECT') return true
  if (tagName !== 'INPUT') return false
  if (inputType === undefined) return true
  return !INPUT_QUE_NAO_DIGITA.has(inputType.toLowerCase())
}

/**
 * INPUT que não digita, mas anda com as setas: o controle deslizante muda o
 * valor e o grupo de rádios troca a opção. A seta é do controle, então ela não
 * empurra a seleção por baixo (13/12/2026: ajustar o "Raio de visão" pelo
 * teclado andava com a ficha, uma casa por toque).
 */
const INPUT_QUE_USA_SETAS: ReadonlySet<string> = new Set(['range', 'radio'])

/** INPUT sem texto onde o Ctrl+Z do mapa vale: não há o que o campo desfazer. */
const INPUT_QUE_DEIXA_DESFAZER: ReadonlySet<string> = new Set(['range', 'checkbox', 'radio', 'color'])

/**
 * O Ctrl+Z/Ctrl+Y global (desfazer do mapa, `App.tsx`) vale com o foco aqui?
 * Revisão da fatia 6: arrastar a opacidade de uma camada deixa o foco no
 * controle deslizante, e o Ctrl+Z logo depois não fazia nada. Controle
 * deslizante, interruptor, rádio e amostra de cor (25/12/2026) não têm texto
 * para desfazer: o Ctrl+Z é do mapa. Campo de texto, número, busca, TEXTAREA, SELECT e `contenteditable`
 * NUNCA: lá o Ctrl+Z é do campo. Lista do que deixa, não do que barra: tipo
 * novo ou desconhecido continua barrando.
 */
export function focoDeixaDesfazerGlobal(tagName: string, inputType?: string, contentEditable = false): boolean {
  if (contentEditable) return false
  if (tagName === 'TEXTAREA' || tagName === 'SELECT') return false
  if (tagName !== 'INPUT') return true
  return inputType !== undefined && INPUT_QUE_DEIXA_DESFAZER.has(inputType.toLowerCase())
}

/**
 * Decide a ação para uma tecla — sem tocar em DOM, store ou `PixiCanvas`.
 * `null` significa "não é atalho nosso, deixe o navegador/campo tratar".
 *
 * REGRA CRÍTICA (risco #4 do plano): com o foco em INPUT/TEXTAREA/SELECT,
 * toda tecla que teria efeito ao digitar devolve `null` — letra de
 * ferramenta, `F`, setas (moveriam o cursor de texto) e todo combo Ctrl
 * (Ctrl+A/Z/Y já têm significado nativo de edição de texto no campo). Só
 * `Escape` escapa dessa trava, porque cancelar um rascunho de desenho não
 * atrapalha ninguém digitando — mesmo comportamento que `PixiCanvas.tsx`
 * já tem hoje para `Escape` (não checa `target`) enquanto `Delete` checa
 * (`:2051-2053`); este módulo generaliza a mesma linha de raciocínio pros
 * atalhos novos.
 */
export function resolveShortcut(evt: ShortcutEvent): Action | null {
  if (evt.key === 'Escape') return { kind: 'cancel' }
  if (isEditableTarget(evt.targetTagName, evt.targetInputType, evt.targetContentEditable)) return null

  const ctrlOrCmd = evt.ctrlKey || evt.metaKey
  const key = evt.key
  const lower = key.length === 1 ? key.toLowerCase() : key

  if (ctrlOrCmd) {
    if (lower === 'z' && evt.shiftKey) return { kind: 'redo' }
    // Com rascunho aberto o último ponto é o "último passo" do mestre;
    // desfazer o mapa aqui apagava a Sala anterior e deixava o rascunho vivo.
    if (lower === 'z') return evt.hasPointDraft ? { kind: 'undoDraftPoint' } : { kind: 'undo' }
    if (lower === 'y') return { kind: 'redo' }
    if (lower === 'd') return { kind: 'duplicate' }
    if (lower === 'c') return { kind: 'copy' }
    if (lower === 'x') return { kind: 'cut' }
    if (lower === 'v') return { kind: 'paste' }
    if (lower === 's') return { kind: 'save' }
    if (lower === 'o') return { kind: 'open' }
    if (lower === 'a') return { kind: 'selectAll' }
    // Mesmo par de Figma/Excalidraw/PowerPoint. Com Shift o navegador manda
    // `G` maiúsculo — `lower` já cobre os dois.
    if (lower === 'g') return evt.shiftKey ? { kind: 'ungroup' } : { kind: 'group' }
    if (key === '0') return { kind: 'zoomReset' }
    return null
  }

  if (key === 'Backspace' && evt.hasPointDraft) return { kind: 'undoDraftPoint' }
  if (key === 'Delete' || key === 'Backspace') return { kind: 'deleteSelected' }

  if (isArrowKey(key)) {
    if (evt.targetTagName === 'INPUT' && evt.targetInputType !== undefined && INPUT_QUE_USA_SETAS.has(evt.targetInputType.toLowerCase())) return null
    const base = ARROW_DELTA[key]
    if (evt.altKey) {
      // Alt sempre vence sobre Shift — mesma convenção de `applySnap` em
      // `pixi/PixiCanvas.tsx:527` ("altKey INVERTE... só neste gesto").
      return { kind: 'nudge', dx: base.dx, dy: base.dy, fine: true }
    }
    const magnitude = evt.shiftKey ? 10 : 1
    return { kind: 'nudge', dx: base.dx * magnitude, dy: base.dy * magnitude, fine: false }
  }

  // A partir daqui só sobra tecla "crua" de letra única (ferramenta ou
  // `F`=enquadrar). Shift e Alt já têm significado próprio nas setas acima;
  // exigir ausência dos dois aqui evita, por exemplo, Shift+V competir no
  // futuro com um atalho de Shift+letra que venha a existir.
  //
  // `?` é a exceção, e vem ANTES da trava: ele só existe com Shift (Shift+/
  // no teclado americano e no ABNT2), então a trava o engolia sempre. Lê
  // `key`, não a tecla física, para valer em qualquer layout. Alt fica de
  // fora pelo mesmo motivo das letras.
  //
  // Duas leituras, a do pino primeiro: com um pino que ele sabe trocar, o `?`
  // é do pino; sem, abre a tela de atalhos — antes a tecla sumia sem efeito.
  if (key === '?' && !evt.altKey) return evt.canTogglePinType ? { kind: 'togglePinType' } : { kind: 'showShortcuts' }
  // Shift+P (`PAUSE_NPCS_SHORTCUT`): pausa geral dos NPCs. Também antes da
  // trava de Shift, pelo mesmo motivo do `?`.
  if (evt.shiftKey && !evt.altKey && lower === 'p') return { kind: 'pauseNpcs' }
  // Ferramenta de Shift+letra (o Penhasco): pelo mesmo caminho, antes da trava.
  const comShift = evt.shiftKey && !evt.altKey ? TOOL_BY_SHIFT_LETTER.get(lower) : undefined
  if (comShift) return { kind: 'selectTool', tool: comShift }
  if (evt.shiftKey || evt.altKey) return null

  if (lower === 'f') return { kind: 'fitAll' }

  const tool = TOOL_BY_LETTER.get(lower)
  if (tool) return { kind: 'selectTool', tool }

  return null
}
