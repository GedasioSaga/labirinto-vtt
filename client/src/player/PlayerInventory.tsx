import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { lerCondicoesRecebidas, seguirCondicoesRecebidas } from '../lib/condicoes/recebidasDoMestre'
import { HEALTH_BAR_COLORS } from '../pixi/drawTokenHealth'
import { TOKEN_CONDITION_LABELS, TOKEN_CONDITION_SYMBOLS } from '../lib/tokenConditions'
import { simboloDaCondicaoPropria } from '../lib/condicoesProprias'
import { PastilhaDeCondicao } from '../components/PastilhaDeCondicao'
import { Actions, StepMold, useAcoesDaVaga } from './AcoesDaVaga'
import { ImagemOuGlifo, slotLabel } from './DesenhoDoItem'
import type { ItemNotice } from './playerConnection'
import type { PedidoDaMochila } from '../net/protocoloDaMochila'
import { estadoDaVaga, regrasDaVaga, rotuloDoTipo } from './acoesDaMochila'
import {
  CONDITION_WORDS,
  INVENTORY_COLUMNS,
  VAGAS_DA_MOCHILA,
  ecgPath,
  emptySlotCount,
  gridMove,
  hiddenConditionLine,
  slotDescription,
  slotFallbackLine,
  type InventoryCharacter,
  type InventoryCondition,
  type InventorySlot,
  type ItemTexts,
} from './inventario'

/** A pastilha de uma condição criada na lista "Condições na ficha", em px: o símbolo digitado (até 2 caracteres) ainda se lê. */
const PASTILHA_NA_LISTA = 22

/** Controles do inventário por onde o Tab circula; as vagas fora da escolhida saem (a grade é UMA parada do Tab). */
const FOCUSABLE = 'button:not(:disabled):not([tabindex="-1"]), input:not(:disabled)'

/**
 * Livres por cima do véu: o alarme do mestre e o aviso de conexão caída (z 40; o véu começa logo abaixo do alarme), e a imagem
 * que o mestre mostrou: o aviso dela e, no "Ver", a própria imagem (`imagemMostrada/`).
 */
const ACIMA_DO_VEU = '.pp-alarm, .pp-reconnecting, .im-aviso, .ic-visor'

/** A raiz do app, onde os avisos de cima nascem: ela nunca fica inerte inteira, só os outros filhos dela. */
const RAIZ_DO_APP = '#root'

interface PlayerInventoryProps {
  /** As fichas DELE no mapa da tela (`inventoryCharacters`), a própria primeiro. */
  characters: InventoryCharacter[]
  /** "Dar a…": o mesmo `item.give` do "Comigo". `false` = não saiu (sem conexão, item que já não está com ele). */
  onGive: (itemId: string, toTokenId: string) => boolean
  /** "Pagar a…": o mesmo `coins.give` do "Comigo". */
  onPay: (toTokenId: string, moedas: number) => boolean
  /** ITEM QUE ILUMINA: "Acender"/"Apagar" o item da ficha `tokenId` (`item.acender`). Ausente = sem o botão. */
  onAcender?: (tokenId: string, itemId: string, acesa: boolean) => boolean
  /**
   * SISTEMA DE ITENS REFEITO (E5a): equipar, guardar, recarregar, dar uma parte da pilha e largar
   * (`net/protocoloDaMochila.ts`). Resolve `null` quando o host fez, ou o motivo. Ausente = sem esses botões.
   */
  onPedir?: (pedido: PedidoDaMochila) => Promise<string | null>
  /** Fase 8: o "Usar" do consumível em si ou num colega (`item.usar`). Ausente = sem o botão. */
  onUsar?: (tokenId: string, vagaId: string, alvoTokenId: string) => Promise<string | null>
  /** O último aviso de item da conexão: a recusa do host aparece aqui dentro — o aviso de baixo fica atrás do véu. */
  notice?: ItemNotice
  onClose: () => void
  /** Aberto pelo teclado (tecla I): entra sem animação — movimento em resposta a tecla só atrasa. */
  instant?: boolean
  /** O texto que o mestre escreveu em cada item, lido enquanto ele estava no chão (`rememberItemTexts`). */
  itemTexts?: ItemTexts
}

/** Sem memória de textos: todo item cai na linha do que dá para fazer com ele. */
const NO_TEXTS: ItemTexts = new Map()

/**
 * Tira de cena o que fica atrás do véu, como a pausa do RE: cada pedaço da
 * página fora do inventário ganha `inert` (clique, foco e leitor de tela não
 * chegam lá) e `data-pp-inv-fundo`, que o CSS esconde quando o véu termina de
 * cobrir — ou na hora (`'ja'`), para o que abriu pelo teclado ou chegou com ele
 * aberto (um aviso, um cartão). Quem já era inerte fica como estava, e a
 * volta desfaz só o que foi marcado aqui.
 */
function coverBackground(veil: Element, instant: boolean): () => void {
  const marked = new Set<Element>()
  const observers: MutationObserver[] = []

  function mark(el: Element, now: boolean): void {
    if (el.hasAttribute('inert')) return
    el.setAttribute('inert', '')
    el.setAttribute('data-pp-inv-fundo', now ? 'ja' : '')
    marked.add(el)
  }

  // O véu e os avisos de cima ficam livres; quem os contém é descido, para marcar só os irmãos deles.
  function place(el: Element, now: boolean): void {
    if (el === veil || el.matches(ACIMA_DO_VEU)) return
    if (el.matches(RAIZ_DO_APP) || el.contains(veil) || el.querySelector(ACIMA_DO_VEU) !== null) descend(el, now)
    else mark(el, now)
  }

  function descend(container: Element, now: boolean): void {
    for (const child of Array.from(container.children)) place(child, now)
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) if (node instanceof Element) place(node, true)
      }
    })
    observer.observe(container, { childList: true })
    observers.push(observer)
  }

  descend(document.body, instant)
  return () => {
    for (const observer of observers) observer.disconnect()
    for (const el of marked) {
      el.removeAttribute('inert')
      el.removeAttribute('data-pp-inv-fundo')
    }
  }
}

/**
 * INVENTÁRIO ESTILO RESIDENT EVIL (tecla I). O jogo "pausa" sob um véu escuro:
 * à esquerda o retrato e a faixa da condição (o ECG do RE — Bem, Cuidado,
 * Perigo, ou oculta quando o mestre guarda a vida), à direita a grade de itens
 * com a quantidade, e no meio o item escolhido com o que dá para fazer com ele.
 * Dar e pagar vão num toque, sem a pergunta "Sim/Não" (decisão 8 do mestre:
 * o mesmo número de passos do "Comigo" e do cartão da ficha), e saem pelas
 * MESMAS mensagens do "Comigo".
 *
 * Modal de verdade: o foco entra na grade, as setas andam de vaga em vaga,
 * Enter leva às ações, Esc volta um passo (ou fecha), o Tab não sai, e fechar
 * devolve o foco a quem abriu.
 */
export function PlayerInventory({ characters, onGive, onPay, onAcender, onPedir, onUsar, notice, onClose, instant = false, itemTexts = NO_TEXTS }: PlayerInventoryProps) {
  const titleId = useId()
  const textId = useId()
  const veilRef = useRef<HTMLDivElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const slotRef = useRef<HTMLButtonElement | null>(null)

  const [characterId, setCharacterId] = useState(characters[0]?.tokenId ?? '')
  const character = characters.find((c) => c.tokenId === characterId) ?? characters[0]
  const slots = character?.slots ?? []
  const [selectedKey, setSelectedKey] = useState<string | null>(slots[0]?.key ?? null)
  // A vaga escolhida sumiu (o item foi dado): a escolha fica no vizinho, no mesmo lugar da grade.
  const lastIndex = useRef(0)
  const found = slots.findIndex((s) => s.key === selectedKey)
  const index = found !== -1 ? found : Math.min(lastIndex.current, slots.length - 1)
  const selected: InventorySlot | undefined = index >= 0 ? slots[index] : undefined
  useEffect(() => {
    lastIndex.current = Math.max(index, 0)
  })

  // As ações da vaga escolhida e a linha de status: o mesmo estado da faixa do "Inventário" do painel (AcoesDaVaga.tsx).
  const acoes = useAcoesDaVaga({ characters, character, selected, vagaRef: slotRef, onGive, onPay, onAcender, onPedir, onUsar, notice })
  const { back, focusNext } = acoes
  // Como a vaga atual foi escolhida. Só o clique traz o objeto ao palco com
  // movimento: pela seta ou pelo Enter a troca é imediata, porque animação em
  // resposta a tecla só atrasa quem está percorrendo a grade.
  const [via, setVia] = useState<'clique' | null>(null)
  const descricao = selected === undefined ? null : slotDescription(selected, itemTexts)

  const stepRef = useRef(acoes.step)
  stepRef.current = acoes.step
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // Abrir: o resto da página sai de cena (inerte, e escondido quando o véu
  // cobre). Fechar: tudo volta, e o foco a quem abriu. Efeito de layout porque
  // marca antes do primeiro desenho (nada pisca por cima do véu) e, ao fechar,
  // devolve o foco antes de o véu sair da página, depois de desfazer o inerte
  // (quem abriu estava atrás do véu). `instant` só diz como a abertura entra.
  useLayoutEffect(() => {
    const opener = document.activeElement
    const veil = veilRef.current
    const uncover = veil === null ? null : coverBackground(veil, instant)
    return () => {
      uncover?.()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  // O foco entra na vaga escolhida (sem nada, no "Fechar").
  useEffect(() => {
    ;(slotRef.current ?? closeRef.current)?.focus()
  }, [])

  // Esc volta um passo ou fecha; Tab circula só aqui dentro. Na captura do
  // documento, antes de todo o resto: nenhum outro ouvinte vê o Esc — nem os
  // cartões e a gaveta que ficaram atrás do véu, nem os modos do mapa na janela.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (stepRef.current.kind === 'idle') onCloseRef.current()
        else back()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (dialog === null) return
      const controls = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (first === undefined || last === undefined) return
      const inside = document.activeElement instanceof Node && dialog.contains(document.activeElement)
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [back])

  // A vaga com o foco sumiu (item dado, ficha trocada): o foco volta à grade em vez de cair no nada.
  useEffect(() => {
    if (document.activeElement === null || document.activeElement === document.body) (slotRef.current ?? closeRef.current)?.focus()
  }, [slots])

  function select(next: number) {
    const slot = slots[next]
    if (slot === undefined) return
    if (slot.key !== selected?.key) acoes.irAoInicio()
    setSelectedKey(slot.key)
  }

  function onSlotKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, at: number) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      // Outra vaga: o foco vai às ações depois do desenho novo. A mesma: nada
      // muda na tela, então nenhum desenho vem — o foco vai já.
      if (slots[at]?.key !== selected?.key) {
        select(at)
        setVia(null)
        focusNext.current = 'acao'
        return
      }
      acoes.focarAcao()
      return
    }
    const next = gridMove(at, event.key, slots.length, event.ctrlKey || event.metaKey)
    if (next === null) return
    event.preventDefault()
    select(next)
    setVia(null)
    focusNext.current = 'vaga'
  }

  function switchCharacter(tokenId: string) {
    const next = characters.find((c) => c.tokenId === tokenId)
    setCharacterId(tokenId)
    setSelectedKey(next?.slots[0]?.key ?? null)
    lastIndex.current = 0
    acoes.esquecer()
    setVia(null)
  }

  const vagasUsadas = slots.filter((slot) => slot.kind === 'item').length
  const naoCabem = vagasUsadas - VAGAS_DA_MOCHILA

  return createPortal(
    <div
      ref={veilRef}
      className="pp-inv"
      data-instant={instant ? '' : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div ref={dialogRef} className="pp-inv__quadro" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="pp-inv__topo">
          <h2 id={titleId} className="pp-inv__titulo">
            Inventário
          </h2>
          <button ref={closeRef} type="button" className="pp-button pp-inv__fechar" onClick={onClose}>
            Fechar
          </button>
        </header>

        {character === undefined ? (
          <p className="pp-inv__nada">Nenhuma ficha sua nesta cena.</p>
        ) : (
          <div className="pp-inv__corpo">
            <section className="pp-inv__ficha" aria-label={`Ficha de ${character.name}`}>
              {characters.length > 1 && (
                <div className="pp-inv__fichas" role="group" aria-label="Ficha">
                  {characters.map((c) => (
                    <button
                      key={c.tokenId}
                      type="button"
                      className="pp-inv__ficha-botao"
                      aria-pressed={c.tokenId === character.tokenId}
                      onClick={() => switchCharacter(c.tokenId)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
              <Portrait character={character} />
              {character.photo === null && (
                <p className="pp-inv__semfoto">{character.editable ? 'Sem foto. Escolha uma no Painel, em Meu personagem.' : 'Sem foto.'}</p>
              )}
              <p className="pp-inv__nome">{character.name}</p>
              <ConditionStrip condition={character.condition} owner={character} />
              {(character.conditions.length > 0 || character.condicoesProprias.length > 0) && (
                <ul className="pp-inv__marcas" aria-label="Condições na ficha">
                  {character.conditions.map((c) => (
                    <li key={c} className="pp-inv__marca">
                      <span className="pp-inv__marca-cor" style={{ background: TOKEN_CONDITION_SYMBOLS[c].fill }} aria-hidden="true" />
                      {TOKEN_CONDITION_LABELS[c]}
                    </li>
                  ))}
                  {/* As que o mestre criou: a mesma pastilha que está em cima da ficha no mapa, e o nome ao lado. */}
                  {character.condicoesProprias.map((c) => (
                    <li key={c.id} className="pp-inv__marca pp-inv__marca--criada">
                      <PastilhaDeCondicao symbol={simboloDaCondicaoPropria(c)} tamanho={PASTILHA_NA_LISTA} />
                      {c.nome}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="pp-inv__lado-grade">
              <p className="pp-inv__vagas">
                {vagasUsadas} de {VAGAS_DA_MOCHILA} vagas
              </p>
              {/* Nada some da mochila: o que passa das 16 aparece embaixo, com o aviso. */}
              {naoCabem > 0 && <p className="pp-inv__cheia">Mochila cheia: {naoCabem === 1 ? '1 coisa não cabe' : `${naoCabem} coisas não cabem`}. Dê ou largue algo.</p>}
              <Grid
                owner={character.name}
                slots={slots}
                index={index}
                slotRef={slotRef}
                describedBy={textId}
                onSelect={(at) => {
                  if (slots[at]?.key !== selected?.key) setVia('clique')
                  select(at)
                  focusNext.current = 'vaga'
                }}
                onKeyDown={onSlotKeyDown}
              />
            </div>

            <div className="pp-inv__detalhe">
              {selected === undefined ? (
                <p className="pp-inv__convite">Nada na mochila. Itens que você pegar no mapa aparecem aqui.</p>
              ) : (
                <>
                  {/* O palco de examinar do RE: o objeto grande sob a luz do lampião. Só desenho — o nome e o texto abaixo dizem o mesmo ao leitor de tela. */}
                  <div className="pp-inv__palco" aria-hidden="true" data-entrada={via ?? undefined}>
                    <div key={selected.key} className="pp-inv__palco-objeto">
                      <ImagemOuGlifo slot={selected} className="pp-inv__palco-glifo" />
                    </div>
                    {(selected.kind === 'moedas' || selected.quantidade > 1) && <span className="pp-inv__palco-qtd">{selected.quantidade}</span>}
                  </div>
                  <div className="pp-inv__detalhe-corpo">
                    {/* A placa do RE: caixa de borda fina, o nome no alto, um fio e o texto. Sem o texto do mestre, a linha do que dá para fazer, em tinta mais fraca. */}
                    <div className="pp-inv__placa">
                      <h3 className="pp-inv__detalhe-nome">{selected.nome}</h3>
                      {/* O cartão inteiro do item, só para ler (E5a): o tipo, o texto, o que ele faz, o estado da vaga e a nota do mestre. */}
                      <CartaoDaVaga slot={selected} />
                      <p id={textId} className={descricao === null ? 'pp-inv__detalhe-texto pp-inv__detalhe-texto--derivado' : 'pp-inv__detalhe-texto'}>
                        {descricao ?? slotFallbackLine(selected)}
                      </p>
                      {selected.notaDaVaga !== undefined && <p className="pp-inv__nota-da-vaga">Nota do mestre: {selected.notaDaVaga}</p>}
                    </div>
                    {/* A caixa das ações tem sempre a altura do passo mais alto, como a
                        janela de comandos do RE3: trocar "Dar item" por "Dar a quem?" ou
                        "Pagar" troca só o miolo, e nem o texto nem a grade saem do lugar. */}
                    <div className="pp-inv__passos">
                      {acoes.props !== null && <Actions {...acoes.props} />}
                      <StepMold colleagues={character.colleagues} moedas={character.moedas} />
                    </div>
                  </div>
                </>
              )}
              <p className={acoes.erro ? 'pp-inv__status pp-inv__status--erro' : 'pp-inv__status'} role="status" aria-live="polite">
                {acoes.statusText}
              </p>
            </div>
          </div>
        )}

        <ul className="pp-inv__teclas" aria-label="Atalhos do teclado">
          <li>
            <kbd>←</kbd>
            <kbd>↑</kbd>
            <kbd>↓</kbd>
            <kbd>→</kbd> escolher
          </li>
          <li>
            <kbd>Enter</kbd> ações do item
          </li>
          <li>
            <kbd>Esc</kbd> voltar
          </li>
          <li>
            <kbd>I</kbd> fechar
          </li>
        </ul>
      </div>
    </div>,
    document.body,
  )
}

/** A foto que viaja no recorte, ou a inicial na cor da ficha. */
function Portrait({ character }: { character: InventoryCharacter }) {
  const initial = Array.from(character.name.trim())[0]?.toLocaleUpperCase('pt-BR') ?? '?'
  return (
    <div className="pp-inv__retrato" style={{ '--pp-inv-ficha': character.color } as CSSProperties}>
      {character.photo !== null ? (
        <img className="pp-inv__foto" src={character.photo} alt={`Foto de ${character.name}`} />
      ) : (
        <span className="pp-inv__monograma" aria-hidden="true">
          {initial}
        </span>
      )}
    </div>
  )
}

/** A cor do estado sai da MESMA constante que pinta a barra sob a ficha no mapa. */
function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`
}

/**
 * A faixa do ECG. Três pistas juntas, nunca a cor sozinha: a palavra, a cor e
 * o ritmo do traço (calmo no Bem, apertado no Cuidado, curto e irregular no
 * Perigo). Oculta: linha pontilhada parada — "sem leitura", nunca uma linha
 * reta, que leria como morte.
 */
function ConditionStrip({ condition, owner }: { condition: InventoryCondition; owner: Pick<InventoryCharacter, 'name' | 'editable'> }) {
  const hidden = condition.kind === 'hidden'
  const word = hidden ? 'Oculta' : CONDITION_WORDS[condition.state]
  const nota = hiddenConditionLine(owner)
  const label = hidden ? `Condição oculta. ${nota}` : `Condição: ${word}`
  const path = ecgPath(hidden ? 'hidden' : condition.state)
  const style = hidden ? undefined : ({ '--pp-inv-vida': cssHex(HEALTH_BAR_COLORS[condition.state]) } as CSSProperties)
  return (
    <div className={`pp-inv-ecg pp-inv-ecg--${hidden ? 'oculta' : condition.state}`} role="img" aria-label={label} style={style}>
      <svg className="pp-inv-ecg__linha" viewBox="0 0 240 56" aria-hidden="true" focusable="false">
        <path className="pp-inv-ecg__traco" d={path} />
        {!hidden && (
          <>
            <path className="pp-inv-ecg__halo" d={path} pathLength={100} />
            <path className="pp-inv-ecg__rastro" d={path} pathLength={100} />
            <path className="pp-inv-ecg__cabeca" d={path} pathLength={100} />
          </>
        )}
      </svg>
      <p className="pp-inv-ecg__estado">{word}</p>
      {hidden && <p className="pp-inv-ecg__nota">{nota}</p>}
    </div>
  )
}

interface GridProps {
  owner: string
  slots: InventorySlot[]
  index: number
  slotRef: RefObject<HTMLButtonElement | null>
  /** O id do texto do visor: a vaga escolhida aponta para ele, e o leitor de tela lê o que o item é ao chegar nela. */
  describedBy: string
  onSelect: (at: number) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>, at: number) => void
}

/** O número do pente no canto da vaga: "3/6", ou só "3" quando a vaga não traz a capacidade. */
function penteCurto(slot: InventorySlot): string | null {
  if (slot.pente === undefined) return slot.capacidade === undefined ? null : `0/${slot.capacidade}`
  return slot.capacidade === undefined ? String(slot.pente.n) : `${slot.pente.n}/${slot.capacidade}`
}

/**
 * A grade: 4 colunas em qualquer largura. As vagas vazias (o X do RE) só
 * completam o desenho — fora da árvore de acessibilidade e fora do foco.
 */
function Grid({ owner, slots, index, slotRef, describedBy, onSelect, onKeyDown }: GridProps) {
  const cells: (InventorySlot | null)[] = [...slots, ...Array.from({ length: emptySlotCount(slots.length) }, () => null)]
  const rows: (InventorySlot | null)[][] = []
  for (let at = 0; at < cells.length; at += INVENTORY_COLUMNS) rows.push(cells.slice(at, at + INVENTORY_COLUMNS))

  if (slots.length === 0) {
    return (
      <div className="pp-inv__grade" aria-hidden="true">
        {rows.map((row, r) => (
          <div key={r} className="pp-inv__fila">
            {row.map((_, c) => (
              <div key={c} className="pp-inv__vazia" />
            ))}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="pp-inv__grade" role="grid" aria-label={`Itens de ${owner}`}>
      {rows.map((row, r) => {
        const filled = row.some((cell) => cell !== null)
        return (
          <div key={r} className="pp-inv__fila" role={filled ? 'row' : undefined} aria-hidden={filled ? undefined : true}>
            {row.map((slot, c) => {
              const at = r * INVENTORY_COLUMNS + c
              if (slot === null) return <div key={`vazia-${c}`} className="pp-inv__vazia" aria-hidden="true" />
              const chosen = at === index
              // ITEM QUE ILUMINA: a vaga acesa ganha o claro morno por dentro (`data-acesa`, como a mochila do mestre).
              const acesa = slot.luz?.acesa === true
              const pente = penteCurto(slot)
              return (
                <div key={slot.key} role="gridcell" aria-selected={chosen} className="pp-inv__vaga" data-acesa={acesa ? '' : undefined} data-equipado={slot.equipado ? '' : undefined}>
                  <button
                    ref={chosen ? slotRef : undefined}
                    type="button"
                    className="pp-inv__item"
                    tabIndex={chosen ? 0 : -1}
                    title={acesa ? `${slot.nome}, aceso` : undefined}
                    aria-label={slotLabel(slot)}
                    aria-describedby={chosen ? describedBy : undefined}
                    onClick={() => onSelect(at)}
                    onKeyDown={(event) => onKeyDown(event, at)}
                  >
                    <ImagemOuGlifo slot={slot} className="pp-inv__glifo" />
                    <span className="pp-inv__rotulo" aria-hidden="true">
                      {slot.nome}
                    </span>
                    {(slot.kind === 'moedas' || slot.quantidade > 1) && (
                      <span className="pp-inv__qtd" aria-hidden="true">
                        {slot.quantidade}
                      </span>
                    )}
                    {/* E5a: o "em uso" (o E do protótipo) e o pente, como na mochila do mestre. O rótulo da vaga diz os dois. */}
                    {slot.equipado && (
                      <span className="pp-inv__eq" aria-hidden="true">
                        E
                      </span>
                    )}
                    {pente !== null && (
                      <span className="pp-inv__pente" aria-hidden="true">
                        {pente}
                      </span>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

/**
 * O cartão do item, só para ler: o tipo, as regras inteiras (decisão 18, quando a vaga traz a regra),
 * o que ele faz (a frase do efeito) e o estado da vaga.
 */
function CartaoDaVaga({ slot }: { slot: InventorySlot }) {
  // LC-3c (g): as criadas que o host mandou (as que a ficha dele nomeia): a frase da bala diz o que a criada faz.
  const criadas = useSyncExternalStore(seguirCondicoesRecebidas, lerCondicoesRecebidas)
  if (slot.kind === 'moedas') return null
  const tipo = rotuloDoTipo(slot)
  const estado = estadoDaVaga(slot)
  const aceita = slot.aceita.map((m) => m.nome).join(', ')
  const regras = regrasDaVaga(slot, criadas)
  if (tipo === null && estado === '' && slot.efeitoResumo === undefined && aceita === '' && regras.length === 0) return null
  return (
    <dl className="pp-inv__cartao">
      {tipo !== null && (
        <div>
          <dt>Tipo</dt>
          <dd>{tipo}</dd>
        </div>
      )}
      {regras.length > 0 && (
        <div>
          <dt>Regras</dt>
          <dd>
            <ul className="pp-inv__regras">
              {regras.map((frase) => (
                <li key={frase}>{frase}</li>
              ))}
            </ul>
          </dd>
        </div>
      )}
      {slot.efeitoResumo !== undefined && (
        <div>
          <dt>O que faz</dt>
          <dd>{slot.efeitoResumo}</dd>
        </div>
      )}
      {estado !== '' && (
        <div>
          <dt>Agora</dt>
          <dd>{estado}</dd>
        </div>
      )}
      {aceita !== '' && (
        <div>
          <dt>Aceita</dt>
          <dd>{aceita}</dd>
        </div>
      )}
    </dl>
  )
}
