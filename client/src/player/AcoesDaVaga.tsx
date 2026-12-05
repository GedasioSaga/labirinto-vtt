import { useCallback, useEffect, useId, useRef, useState, type MutableRefObject, type RefObject } from 'react'
import { moedasLabel } from '../lib/troca'
import type { PedidoDaMochila } from '../net/protocoloDaMochila'
import { balasParaAArma, fraseDoFeito, opcoesDaVaga, SEM_REGRA, semRegra, type OpcaoDaVaga } from './acoesDaMochila'
import { itemNoticeText } from './itemNotice'
import { payerFor, payerLine, type InventoryCharacter, type InventoryColleague, type InventorySlot } from './inventario'
import type { ItemNotice } from './playerConnection'

/**
 * O QUE DÁ PARA FAZER COM UMA VAGA DA MOCHILA, num lugar só (inventário no painel, pedido do dono de
 * 04/12/2026): a tela grande do Inventário (tecla I, `PlayerInventory.tsx`) e a faixa embaixo da grade
 * do painel (`PlayerBackpack.tsx`) usam este mesmo estado e estes mesmos botões. Saiu de
 * `PlayerInventory.tsx` sem mudar o comportamento: Equipar ou Guardar, Recarregar, Jogar, Usar,
 * Acender, "Dar" (colega ou NPC; ao NPC vai ao mestre aprovar, N1 de 02/12) e "Largar" (a pilha
 * pergunta quantos), e a linha de status do que foi pedido.
 */

/** Sem resposta da mesa nesse tempo, a espera vira aviso: nada gira para sempre (o host descarta pedido rápido demais sem responder). */
export const INVENTORY_PENDING_TIMEOUT_MS = 10_000

/**
 * Sem a pergunta "Sim / Não" (decisão 8 do mestre, 12/11): escolher o colega já dá ou paga. E5a:
 * "Usar em quem?", "Com qual bala?" e "Quantos largar?" têm a mesma forma de duas fileiras.
 */
export type Step = { kind: 'idle' } | { kind: 'dar' } | { kind: 'pagar' } | { kind: 'usar' } | { kind: 'recarregar' } | { kind: 'largar' }

/**
 * Um pedido esperando o mapa novo. No pagamento, `bolsasAntes` é a bolsa de
 * CADA ficha dele na hora do pedido: o `coins.give` não diz de qual ficha sai,
 * e o host pode cobrar de outra que não a aberta — conferir só a aberta dava
 * "a mesa não respondeu" num pagamento feito, e convidava a pagar de novo. E a
 * soma das bolsas não serve: ela cai também quando uma ficha com moedas sai do
 * recorte (o mestre a esconde, encerra o empréstimo, dispensa o ajudante, ela
 * muda de piso) — dava "pagou" sem ninguém ter pago, e a recusa do host, que
 * chega depois, ficava sem pedido para mostrar.
 */
type Pending =
  | { kind: 'dar'; tokenId: string; itemId: string; nome: string; para: string; noticeId: number | null }
  /** `bolsa`: "Sai da bolsa de X." quando o host cobra de outra ficha dele (`payerFor`); a frase de sucesso diz. */
  | { kind: 'pagar'; quanto: number; bolsasAntes: ReadonlyMap<string, number>; para: string; noticeId: number | null; bolsa: string | null }
  /** E5a: um pedido da mochila ou um "Usar", esperando a resposta do host (a promessa). `texto`: "Equipando Rosa Fúnebre…". */
  | { kind: 'pedido'; texto: string }

interface Outcome {
  tone: 'ok' | 'erro'
  text: string
}

/** Para onde o foco vai depois do próximo desenho — quem mudou o passo diz. */
export type FocusTarget = 'vaga' | 'acao' | 'colega' | 'campo'

export const IDLE: Step = { kind: 'idle' }

/** A bolsa de cada ficha dele no mapa, por `tokenId`. */
function bolsasPorFicha(characters: readonly InventoryCharacter[]): ReadonlyMap<string, number> {
  return new Map(characters.map((c) => [c.tokenId, c.moedas]))
}

/**
 * O host cobrou: uma ficha que estava no recorte na hora do pedido, e continua
 * nele, tem exatamente `quanto` moedas a menos. Ficha que saiu do recorte não
 * conta — sumir não é pagar.
 */
function pagouDeUmaBolsa(antes: ReadonlyMap<string, number>, agora: readonly InventoryCharacter[], quanto: number): boolean {
  return agora.some((c) => {
    const moedasAntes = antes.get(c.tokenId)
    return moedasAntes !== undefined && moedasAntes - c.moedas === quanto
  })
}

/** As mensagens que as ações mandam: as mesmas da tela grande e da faixa do painel. */
export interface MensagensDaVaga {
  /** "Dar a…": o `item.give`. `false` = não saiu (sem conexão, item que já não está com ele). */
  onGive: (itemId: string, toTokenId: string) => boolean
  /** "Pagar a…": o `coins.give`. */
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
  /** O último aviso de item da conexão: a recusa do host aparece na linha de status. */
  notice?: ItemNotice
}

interface OpcoesDaVaga extends MensagensDaVaga {
  /** Todas as fichas DELE no mapa (o pagamento confere a bolsa de cada uma). */
  characters: readonly InventoryCharacter[]
  /** A ficha dona da vaga escolhida. */
  character: InventoryCharacter | undefined
  /** A vaga escolhida (a da ficha: as ações agem nela). */
  selected: InventorySlot | undefined
  /** A vaga escolhida na tela, para onde o foco volta depois de um pedido. */
  vagaRef: RefObject<HTMLElement | null>
}

export interface AcoesDaVaga {
  step: Step
  pending: boolean
  /** A linha de status: "Equipando…", "Você deu…", a recusa do host. */
  statusText: string
  erro: boolean
  focusNext: MutableRefObject<FocusTarget | null>
  /** Volta ao passo de entrada (Esc, "Voltar"); o foco vai à ação. */
  back: () => void
  /** O foco na ação principal da vaga (Enter na vaga já escolhida), se ela não está desligada. */
  focarAcao: () => void
  /** Outra vaga escolhida: as perguntas abertas fecham. */
  irAoInicio: () => void
  /** Outra ficha: as perguntas e a frase de antes saem. */
  esquecer: () => void
  /** Os botões da vaga escolhida; `null` sem vaga ou sem ficha. */
  props: ActionsProps | null
  /** Um pedido feito fora dos botões (o item arrastado ao mapa): a mesma linha de status, sem mexer no foco. */
  pedir: (promessa: Promise<string | null>, texto: string, feito: string) => void
  /** Uma frase de erro na linha de status, sem pedido (o item solto longe da ficha). */
  avisar: (texto: string) => void
}

/**
 * O estado e o que cada botão faz. A resposta de um pedido que chega depois de a tela fechar não
 * escreve em nada; nem resposta nem mapa novo em `INVENTORY_PENDING_TIMEOUT_MS`, a espera vira aviso.
 */
export function useAcoesDaVaga({ characters, character, selected, vagaRef, onGive, onPay, onAcender, onPedir, onUsar, notice }: OpcoesDaVaga): AcoesDaVaga {
  const actionRef = useRef<HTMLButtonElement | null>(null)
  const colleagueRef = useRef<HTMLButtonElement | null>(null)
  const fieldRef = useRef<HTMLInputElement | null>(null)
  const focusNext = useRef<FocusTarget | null>(null)
  const [step, setStep] = useState<Step>(IDLE)
  const [valor, setValor] = useState('1')
  const [pending, setPending] = useState<Pending | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const slots = character?.slots ?? []

  const back = useCallback(() => {
    setStep(IDLE)
    focusNext.current = 'acao'
  }, [])
  const irAoInicio = useCallback(() => setStep(IDLE), [])
  const esquecer = useCallback(() => {
    setStep(IDLE)
    setOutcome(null)
  }, [])

  // O foco que o passo pediu, depois do desenho que o montou.
  useEffect(() => {
    const target = focusNext.current
    if (target === null) return
    focusNext.current = null
    const byTarget: Record<FocusTarget, HTMLElement | null> = {
      vaga: vagaRef.current,
      acao: actionRef.current !== null && !actionRef.current.disabled ? actionRef.current : vagaRef.current,
      colega: colleagueRef.current,
      campo: fieldRef.current,
    }
    byTarget[target]?.focus()
  })

  // Deu certo: o mapa novo chegou sem o item, ou com `quanto` moedas a menos
  // numa das bolsas dele (o host escolhe de qual sai). Ficha que saiu do
  // recorte não é pagamento: o pedido segue esperando a recusa ou o prazo.
  useEffect(() => {
    // O pedido da mochila acaba pela promessa (o host responde `mochila.resultado`), não pelo mapa.
    if (pending === null || pending.kind === 'pedido') return
    if (pending.kind === 'pagar') {
      if (!pagouDeUmaBolsa(pending.bolsasAntes, characters, pending.quanto)) return
      const deOutraBolsa = pending.bolsa === null ? '' : ` ${pending.bolsa}`
      setOutcome({ tone: 'ok', text: `Você pagou ${moedasLabel(pending.quanto)} a ${pending.para}.${deOutraBolsa}` })
      setPending(null)
      return
    }
    const dono = characters.find((c) => c.tokenId === pending.tokenId)
    if (dono === undefined || dono.slots.some((s) => s.itemIds.includes(pending.itemId))) return
    // O aviso de quem deu, o mesmo do "Comigo" e do cartão da ficha (decisão 8 do mestre).
    setOutcome({ tone: 'ok', text: `Você deu ${pending.nome} a ${pending.para}.` })
    setPending(null)
  }, [characters, pending])

  // O host recusou: o aviso novo é deste pedido.
  useEffect(() => {
    if (pending === null || pending.kind === 'pedido' || notice === undefined || notice.id === pending.noticeId) return
    // N1 da troca com NPC: o "Pagar a…" (e o "Dar" sem pedido da mochila) ao NPC acaba quando o pedido chega ao mestre.
    if (notice.phase === 'npc_pedido' || notice.phase === 'npc_invalido') {
      setOutcome({ tone: notice.phase === 'npc_pedido' ? 'ok' : 'erro', text: itemNoticeText(notice) })
      setPending(null)
      return
    }
    const recusa = (pending.kind === 'dar' && notice.phase === 'give_rejected') || (pending.kind === 'pagar' && notice.phase === 'coins_rejected')
    if (!recusa) return
    setOutcome({ tone: 'erro', text: itemNoticeText(notice) })
    setPending(null)
  }, [notice, pending])

  // N1 da troca com NPC: a resposta do mestre ("O mestre recusou: …") chega com a tela aberta; o aviso de baixo
  // fica atrás do véu, então ela aparece aqui também. Só aviso NOVO: o que já estava ao abrir não volta.
  const avisoAoAbrir = useRef(notice?.id ?? null)
  useEffect(() => {
    if (notice === undefined || notice.id === avisoAoAbrir.current) return
    // N2: o que o NPC entregou ("Hector 2 te entregou …") também, pelo mesmo motivo.
    if (notice.phase !== 'npc_aceito' && notice.phase !== 'npc_recusado' && notice.phase !== 'npc_entregou') return
    setOutcome({ tone: notice.phase === 'npc_recusado' ? 'erro' : 'ok', text: itemNoticeText(notice) })
  }, [notice])

  // Nem resposta nem mapa novo: a espera acaba com aviso. O pedido da mochila tem o teto da conexão.
  useEffect(() => {
    if (pending === null || pending.kind === 'pedido') return
    const timer = window.setTimeout(() => {
      setOutcome({ tone: 'erro', text: 'A mesa não respondeu. Confira a conexão e tente de novo.' })
      setPending(null)
    }, INVENTORY_PENDING_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [pending])

  // A resposta de um pedido que chega depois de a tela fechar não escreve em nada. O `true` no corpo do efeito
  // (I1, 03/12): o StrictMode do desenvolvimento desmonta e monta de novo, e sem ele o `false` da 1ª limpeza
  // ficava para sempre: todo pedido do Inventário (o "Dar item" ao NPC inclusive) parava em "Enviando…".
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])

  /** Um pedido que acaba pela promessa: a linha de status diz "…" enquanto espera e o resultado depois. */
  function esperar(promessa: Promise<string | null>, texto: string, feito: string, focar = true) {
    setStep(IDLE)
    setOutcome(null)
    setPending({ kind: 'pedido', texto })
    if (focar) focusNext.current = 'vaga'
    void promessa.then((motivo) => {
      if (!vivo.current) return
      setPending(null)
      setOutcome(motivo === null ? { tone: 'ok', text: feito } : { tone: 'erro', text: motivo })
    })
  }

  /** Equipar, Guardar, Recarregar (uma bala só), Jogar, Usar, Acender e Apagar: a ação do tipo da vaga. */
  function fazer(opcao: OpcaoDaVaga) {
    const vagaId = selected?.itemIds[0]
    if (character === undefined || selected === undefined || vagaId === undefined || opcao.motivo !== null) return
    const tokenId = character.tokenId
    switch (opcao.acao) {
      case 'equipar':
      case 'guardar':
        if (onPedir === undefined) return
        esperar(
          onPedir({ type: 'mochila.equipar', tokenId, vagaId, equipado: opcao.acao === 'equipar' }),
          `${opcao.acao === 'equipar' ? 'Equipando' : 'Guardando'} ${selected.nome}…`,
          fraseDoFeito(opcao.acao, selected.nome),
        )
        return
      case 'recarregar': {
        const balas = balasParaAArma(selected, slots)
        if (balas.length === 1) recarregarCom(balas[0])
        else {
          setOutcome(null)
          setStep({ kind: 'recarregar' })
          focusNext.current = 'colega'
        }
        return
      }
      case 'usar':
        setOutcome(null)
        setStep({ kind: 'usar' })
        focusNext.current = 'colega'
        return
      case 'acender':
      case 'apagar':
        if (onAcender === undefined || selected.luz === undefined) return
        if (!onAcender(tokenId, selected.luz.vagaId, !selected.luz.acesa)) setOutcome({ tone: 'erro', text: 'Sem conexão com a mesa agora.' })
        return
      case 'jogar':
        return
    }
  }

  function recarregarCom(bala: InventorySlot) {
    const armaVagaId = selected?.itemIds[0]
    const balaVagaId = bala.itemIds[0]
    if (character === undefined || selected === undefined || armaVagaId === undefined || balaVagaId === undefined || onPedir === undefined) return
    esperar(onPedir({ type: 'mochila.recarregar', tokenId: character.tokenId, armaVagaId, balaVagaId }), `Recarregando ${selected.nome}…`, fraseDoFeito('recarregar', selected.nome))
  }

  function usarEm(alvoTokenId: string, alvoNome: string) {
    const vagaId = selected?.itemIds[0]
    if (character === undefined || selected === undefined || vagaId === undefined || onUsar === undefined) return
    const emQuem = alvoTokenId === character.tokenId ? '' : ` em ${alvoNome}`
    esperar(onUsar(character.tokenId, vagaId, alvoTokenId), `Usando ${selected.nome}${emQuem}…`, `Você usou ${selected.nome}${emQuem}.`)
  }

  function largar(quantidade: number) {
    const vagaId = selected?.itemIds[0]
    if (character === undefined || selected === undefined || vagaId === undefined || onPedir === undefined) return
    esperar(onPedir({ type: 'mochila.largar', tokenId: character.tokenId, vagaId, quantidade }), `Largando ${selected.nome}…`, fraseDoFeito('largar', selected.nome, quantidade))
  }

  /** "Largar": a pilha pergunta quantos; a vaga de um só vai direto. */
  function comecarLargar() {
    if (selected === undefined) return
    if (quantosDaVaga(selected) > 1) {
      setOutcome(null)
      setValor(String(quantosDaVaga(selected)))
      setStep({ kind: 'largar' })
      focusNext.current = 'campo'
      return
    }
    largar(1)
  }

  function giveTo(colleague: InventoryColleague, quantidade?: number) {
    const itemId = selected?.itemIds[0]
    if (character === undefined || selected === undefined || itemId === undefined) return
    // N1 da troca com NPC (02/12): ao NPC, sempre o pedido com a quantidade; a espera acaba quando ele chega à Caixa
    // do mestre (o item só sai no "Aceitar"), e a resposta do mestre vem depois, no aviso.
    if (colleague.npc === true && onPedir !== undefined) {
      const quantos = quantidade ?? selected.quantidade
      esperar(
        onPedir({ type: 'mochila.dar', tokenId: character.tokenId, vagaId: itemId, quantidade: quantos, paraTokenId: colleague.tokenId }),
        `Enviando o pedido ao mestre…`,
        `Pedido enviado ao mestre: ${quantos > 1 ? `${quantos} ${selected.nome}` : selected.nome} para ${colleague.name}.`,
      )
      return
    }
    // Uma parte da pilha vai pelo pedido novo (E5a); a vaga inteira, pelo `item.give` de sempre.
    if (quantidade !== undefined && quantidade < selected.quantidade && onPedir !== undefined) {
      esperar(
        onPedir({ type: 'mochila.dar', tokenId: character.tokenId, vagaId: itemId, quantidade, paraTokenId: colleague.tokenId }),
        `Dando ${quantidade} ${selected.nome} a ${colleague.name}…`,
        `Você deu ${quantidade} ${selected.nome} a ${colleague.name}.`,
      )
      return
    }
    setStep(IDLE)
    setOutcome(null)
    if (!onGive(itemId, colleague.tokenId)) {
      setOutcome({ tone: 'erro', text: 'Não deu para enviar. Confira a conexão e tente de novo.' })
    } else {
      setPending({ kind: 'dar', tokenId: character.tokenId, itemId, nome: selected.nome, para: colleague.name, noticeId: notice?.id ?? null })
    }
    focusNext.current = 'vaga'
  }

  function payTo(colleague: InventoryColleague, quanto: number) {
    if (character === undefined) return
    setStep(IDLE)
    setOutcome(null)
    // Sem a pergunta, a bolsa de outra ficha (o host escolhe) vai na frase de depois.
    const payer = payerFor(colleague, quanto)
    const bolsa = payer !== undefined && payer.tokenId !== character.tokenId ? payerLine(payer) : null
    if (!onPay(colleague.tokenId, quanto)) {
      setOutcome({ tone: 'erro', text: 'Não deu para enviar. Confira a conexão e tente de novo.' })
    } else {
      setPending({ kind: 'pagar', quanto, bolsasAntes: bolsasPorFicha(characters), para: colleague.name, noticeId: notice?.id ?? null, bolsa })
    }
    focusNext.current = 'vaga'
  }

  const statusText =
    pending !== null
      ? pending.kind === 'pedido'
        ? pending.texto
        : pending.kind === 'dar'
          ? `Dando ${pending.nome} a ${pending.para}…`
          : `Pagando ${moedasLabel(pending.quanto)} a ${pending.para}…`
      : (outcome?.text ?? '')

  const props: ActionsProps | null =
    selected === undefined || character === undefined
      ? null
      : {
          slot: selected,
          character,
          step,
          valor,
          busy: pending !== null,
          refs: { actionRef, colleagueRef, fieldRef },
          onValor: setValor,
          onStartPagar: () => {
            setOutcome(null)
            setValor('1')
            setStep({ kind: 'pagar' })
            focusNext.current = 'campo'
          },
          onStartDar: () => {
            setOutcome(null)
            setValor(String(quantosDaVaga(selected)))
            setStep({ kind: 'dar' })
            focusNext.current = quantosDaVaga(selected) > 1 && onPedir !== undefined ? 'campo' : 'colega'
          },
          // Acender só na ficha DELE: a emprestada (ajudante, NPC) o host recusa em silêncio (`handleItemAcender`), regra do "Comigo" de 01/12.
          // `acende` (04/12): a peça do acervo ligada ao Jogador chega `emprestada`, mas é dele para o host.
          opcoes: opcoesDaVaga(selected, character).filter((opcao) => podeFazer(opcao, onAcender !== undefined && (character.acende ?? character.editable), onPedir !== undefined, onUsar !== undefined)),
          balas: balasParaAArma(selected, slots),
          darComQuantidade: onPedir !== undefined && quantosDaVaga(selected) > 1,
          podeLargar: onPedir !== undefined,
          onFazer: fazer,
          onRecarregarCom: recarregarCom,
          onUsarEm: usarEm,
          onLargar: comecarLargar,
          onLargarQuantos: largar,
          onChooseGive: giveTo,
          onChoosePay: payTo,
          onBack: back,
        }

  return {
    step,
    pending: pending !== null,
    statusText,
    erro: outcome?.tone === 'erro' && pending === null,
    focusNext,
    back,
    focarAcao: () => {
      const acao = actionRef.current
      if (acao !== null && !acao.disabled) acao.focus()
    },
    irAoInicio,
    esquecer,
    props,
    pedir: (promessa, texto, feito) => esperar(promessa, texto, feito, false),
    avisar: (texto) => setOutcome({ tone: 'erro', text: texto }),
  }
}

export interface ActionsProps {
  slot: InventorySlot
  character: InventoryCharacter
  step: Step
  valor: string
  busy: boolean
  refs: {
    actionRef: RefObject<HTMLButtonElement | null>
    colleagueRef: RefObject<HTMLButtonElement | null>
    fieldRef: RefObject<HTMLInputElement | null>
  }
  onValor: (valor: string) => void
  onStartPagar: () => void
  onStartDar: () => void
  /** As ações do tipo da vaga (`opcoesDaVaga`), já sem as que esta tela não sabe fazer. */
  opcoes: OpcaoDaVaga[]
  /** As balas da mochila que a arma aceita: as escolhas do "Com qual bala?". */
  balas: InventorySlot[]
  /** O "Dar" pergunta quantos (a pilha de uma vaga só, com o pedido novo). */
  darComQuantidade: boolean
  podeLargar: boolean
  onFazer: (opcao: OpcaoDaVaga) => void
  onRecarregarCom: (bala: InventorySlot) => void
  onUsarEm: (alvoTokenId: string, alvoNome: string) => void
  onLargar: () => void
  onLargarQuantos: (quantidade: number) => void
  onChooseGive: (colleague: InventoryColleague, quantidade?: number) => void
  onChoosePay: (colleague: InventoryColleague, quantidade: number) => void
  onBack: () => void
  /** O nome do botão de dar: "Dar item" na tela grande, "Dar a…" na faixa do painel (o mesmo passo). */
  rotuloDoDar?: string
}

/**
 * O que dá para fazer com a vaga (E5a, protótipo "Tela do jogador"): as ações do TIPO do item
 * (Equipar ou Guardar, Recarregar, Jogar, Usar, Acender), depois "Dar item" e "Largar", que valem
 * para todo item; na bolsa, "Pagar a…". Botão que não vale agora fica desligado com o motivo ao
 * lado ("O pente está cheio"), nunca escondido: o jogador sabe que existe e o que falta.
 * Escolher o colega já dá ou paga, sem a pergunta "Sim/Não" (decisão 8 do mestre); a frase de
 * depois diz o que foi.
 *
 * "Dar a quem?", "Pagar", "Usar em quem?", "Com qual bala?" e "Quantos largar?" têm a mesma forma,
 * como a janela de comandos do RE3: duas fileiras da altura de um botão. Em cima, o que se
 * pergunta (ou o campo da quantidade) e, no canto direito, o "Voltar"; embaixo, as respostas.
 *
 * Num valor que não vale, as respostas ficam indisponíveis com o aviso como motivo, até o valor
 * voltar a valer. `aria-disabled`, e não `disabled`, como no zoom do mapa: o botão desligado de
 * verdade não pega foco, e o toque nele jogava o foco do campo para fora da janela (no celular,
 * fechando o teclado). O clique não faz nada: devolve o foco ao campo, onde está o conserto.
 */
export function Actions(props: ActionsProps) {
  const { slot, character, step, refs, onBack } = props
  const questionId = useId()

  if (step.kind === 'dar' || step.kind === 'pagar' || step.kind === 'largar') return <PassoComQuantidade {...props} />

  if (step.kind === 'usar' || step.kind === 'recarregar') {
    const usar = step.kind === 'usar'
    const escolhas = usar
      ? [{ id: character.tokenId, nome: `Em ${character.editable ? 'mim' : character.name}` }, ...character.colleagues.map((c) => ({ id: c.tokenId, nome: c.name }))]
      : props.balas.map((bala) => ({ id: bala.key, nome: bala.quantidade > 1 ? `${bala.nome} (${bala.quantidade})` : bala.nome }))
    return (
      <div className="pp-inv__passo">
        <div className="pp-inv__passo-topo">
          <p id={questionId} className="pp-inv__pergunta">
            {usar ? `Usar ${slot.nome} em quem?` : 'Recarregar com qual bala?'}
          </p>
          <button type="button" className="pp-button pp-inv__acao pp-inv__acao--nao" onClick={onBack}>
            Voltar
          </button>
        </div>
        <div className="pp-inv__passo-escolhas">
          <ul className="pp-inv__colegas" aria-labelledby={questionId}>
            {escolhas.map((escolha, i) => (
              <li key={escolha.id}>
                <button
                  ref={i === 0 ? refs.colleagueRef : undefined}
                  type="button"
                  className="pp-button pp-inv__acao"
                  onClick={() => {
                    if (usar) {
                      props.onUsarEm(escolha.id, escolha.id === character.tokenId ? character.name : escolha.nome)
                      return
                    }
                    const bala = props.balas.find((b) => b.key === escolha.id)
                    if (bala !== undefined) props.onRecarregarCom(bala)
                  }}
                >
                  {escolha.nome}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  }

  return <PassoInicial {...props} />
}

/** O passo de entrada: as ações do tipo e, embaixo, os motivos dos botões desligados. */
function PassoInicial({ slot, character, busy, refs, opcoes, podeLargar, onStartPagar, onStartDar, onFazer, onLargar, rotuloDoDar = 'Dar item' }: ActionsProps) {
  const reasonId = useId()
  const pagar = slot.kind === 'moedas'
  const semColega = character.colleagues.length === 0
  // O Enter da vaga leva à primeira ação principal que vale; sem ela, à primeira que vale.
  const alvoDoEnter = opcoes.find((o) => o.principal && o.motivo === null) ?? opcoes.find((o) => o.motivo === null)
  const darRecebeOEnter = alvoDoEnter === undefined
  const desligadas = opcoes.filter((o) => o.motivo !== null)
  return (
    <div className="pp-inv__passo">
      <div className="pp-inv__acoes">
        {opcoes.map((opcao) => (
          <button
            key={opcao.acao}
            ref={opcao === alvoDoEnter ? refs.actionRef : undefined}
            type="button"
            className={opcao.principal ? 'pp-button pp-inv__acao pp-inv__acao--principal' : 'pp-button pp-inv__acao'}
            disabled={busy || opcao.motivo !== null}
            aria-describedby={opcao.motivo !== null ? `${reasonId}-${opcao.acao}` : undefined}
            aria-pressed={opcao.acao === 'apagar' ? true : opcao.acao === 'acender' ? false : undefined}
            onClick={() => onFazer(opcao)}
          >
            {opcao.rotulo}
          </button>
        ))}
        <button
          ref={darRecebeOEnter ? refs.actionRef : undefined}
          type="button"
          className="pp-button pp-inv__acao"
          disabled={semColega || busy}
          aria-describedby={semColega ? reasonId : undefined}
          onClick={pagar ? onStartPagar : onStartDar}
        >
          {pagar ? 'Pagar a…' : rotuloDoDar}
        </button>
        {!pagar && podeLargar && (
          <button type="button" className="pp-button pp-inv__acao pp-inv__acao--nao" disabled={busy} onClick={onLargar}>
            Largar
          </button>
        )}
      </div>
      {desligadas.map((opcao) => (
        <p key={opcao.acao} id={`${reasonId}-${opcao.acao}`} className="pp-inv__motivo">
          {opcao.rotulo}: {opcao.motivo}
        </p>
      ))}
      {semColega && (
        <p id={reasonId} className="pp-inv__motivo">
          {pagar ? 'Para pagar, encoste a sua ficha na de um colega ou de um NPC.' : 'Para dar, encoste a sua ficha na de um colega ou de um NPC.'}
        </p>
      )}
      {semRegra(slot) && <p className="pp-inv__motivo">{SEM_REGRA}</p>}
    </div>
  )
}

/**
 * "Pagar", "Dar a quem?" (com a quantidade, na pilha) e "Quantos largar?": em cima o campo e o
 * "Voltar"; embaixo as respostas e a linha reservada do aviso de valor.
 */
function PassoComQuantidade({ slot, character, step, valor, refs, darComQuantidade, onValor, onChooseGive, onChoosePay, onLargarQuantos, onBack }: ActionsProps) {
  const questionId = useId()
  const fieldId = useId()
  const avisoId = useId()
  const pagar = step.kind === 'pagar'
  const largar = step.kind === 'largar'
  const comCampo = pagar || largar || darComQuantidade
  const maximo = pagar ? character.moedas : quantosDaVaga(slot)
  const quanto = Number(valor)
  const valido = !comCampo || (Number.isInteger(quanto) && quanto >= 1 && quanto <= maximo)
  const rotulo = pagar ? 'Quantas moedas' : largar ? 'Quantos largar' : 'Quantos dar'
  const pergunta = pagar ? 'Pagar a quem?' : 'Dar a quem?'

  function escolher(colleague: InventoryColleague) {
    if (!valido) {
      refs.fieldRef.current?.focus()
      return
    }
    if (pagar) onChoosePay(colleague, quanto)
    else onChooseGive(colleague, darComQuantidade ? quanto : undefined)
  }

  return (
    <div className="pp-inv__passo">
      <div className="pp-inv__passo-topo">
        {comCampo ? (
          <div className="pp-inv__campo">
            <label className="pp-label" htmlFor={fieldId}>
              {rotulo}
            </label>
            <input
              ref={refs.fieldRef}
              id={fieldId}
              className="pp-input"
              type="number"
              inputMode="numeric"
              min={1}
              max={maximo}
              step={1}
              value={valor}
              aria-invalid={!valido}
              aria-describedby={valido ? undefined : avisoId}
              onChange={(event) => onValor(event.target.value)}
              onKeyDown={(event) => {
                if (largar && event.key === 'Enter' && valido) onLargarQuantos(quanto)
              }}
            />
          </div>
        ) : (
          <p id={questionId} className="pp-inv__pergunta">
            {pergunta}
          </p>
        )}
        <button type="button" className="pp-button pp-inv__acao pp-inv__acao--nao" onClick={onBack}>
          Voltar
        </button>
      </div>
      <div className="pp-inv__passo-escolhas">
        {largar ? (
          <button
            ref={refs.colleagueRef}
            type="button"
            className="pp-button pp-inv__acao"
            aria-disabled={valido ? undefined : true}
            aria-describedby={valido ? undefined : avisoId}
            onMouseDown={(event) => {
              if (!valido) event.preventDefault()
            }}
            onClick={() => {
              if (valido) onLargarQuantos(quanto)
              else refs.fieldRef.current?.focus()
            }}
          >
            Largar no chão
          </button>
        ) : (
          <>
            {comCampo && (
              <p id={questionId} className="pp-inv__pergunta">
                {pergunta}
              </p>
            )}
            <ul className="pp-inv__colegas" aria-labelledby={questionId}>
              {character.colleagues.map((colleague, i) => (
                <li key={colleague.tokenId}>
                  <button
                    ref={i === 0 && !comCampo ? refs.colleagueRef : undefined}
                    type="button"
                    className="pp-button pp-inv__acao"
                    aria-disabled={valido ? undefined : true}
                    aria-describedby={valido ? undefined : avisoId}
                    onMouseDown={(event) => {
                      if (!valido) event.preventDefault()
                    }}
                    onClick={() => escolher(colleague)}
                  >
                    {colleague.name}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {/* Montado desde a entrada no passo, vazio enquanto o valor vale: o leitor de tela
            anuncia o aviso quando o texto chega, e a linha já está reservada. */}
        <p id={avisoId} className="pp-error pp-inv__aviso" role="alert">
          {valido ? '' : avisoDeValor(maximo)}
        </p>
      </div>
    </div>
  )
}

/** Quantos dá para escolher na vaga: a de um item do Acervo é uma vaga só; o pego de pino junto pelo nome vai um por vez. */
export function quantosDaVaga(slot: InventorySlot): number {
  return slot.itemIds.length === 1 ? slot.quantidade : 1
}

/** A ação que esta tela sabe fazer com o que a página deu: sem o pedido da mochila, nem Equipar nem Recarregar. */
function podeFazer(opcao: OpcaoDaVaga, acende: boolean, pede: boolean, usa: boolean): boolean {
  switch (opcao.acao) {
    case 'acender':
    case 'apagar':
      return acende
    case 'usar':
      return usa
    case 'jogar':
      return true
    default:
      return pede
  }
}

/** O aviso do "Pagar" quando o valor não vale; o molde reserva a linha dele com o mesmo texto. */
function avisoDeValor(moedas: number): string {
  return `Use um número inteiro de 1 a ${moedas}`
}

/**
 * O molde da caixa de ações: o passo "Pagar", o mais largo (o campo e o
 * "Voltar" em cima; "Pagar a quem?", os colegas e a linha do aviso de valor
 * embaixo), desenhado sem tinta na mesma célula dos passos de verdade. Numa
 * coluna estreita é ele que quebra primeiro, então a caixa fica com a altura
 * dele em todos os passos, e trocar de passo ou errar o valor não empurra
 * nada. O texto vem do CSS (`data-texto`), fora do texto da página e do leitor
 * de tela.
 */
export function StepMold({ colleagues, moedas }: { colleagues: readonly InventoryColleague[]; moedas: number }) {
  return (
    <div className="pp-inv__molde" aria-hidden="true">
      <div className="pp-inv__passo">
        <span className="pp-inv__passo-topo">
          <span className="pp-inv__campo">
            <span className="pp-label" data-texto="Quantas moedas" />
            <span className="pp-input" />
          </span>
          <span className="pp-button pp-inv__acao pp-inv__acao--nao" data-texto="Voltar" />
        </span>
        <span className="pp-inv__passo-escolhas">
          <span className="pp-inv__pergunta" data-texto="Pagar a quem?" />
          <span className="pp-inv__colegas">
            {/* Sem colega, um botão vazio guarda a fileira: quando alguém encosta,
                a caixa já tem o tamanho certo e nada pula. */}
            {colleagues.length === 0 ? (
              <span className="pp-button pp-inv__acao" />
            ) : (
              colleagues.map((colleague) => <span key={colleague.tokenId} className="pp-button pp-inv__acao" data-texto={colleague.name} />)
            )}
          </span>
          <span className="pp-error pp-inv__aviso" data-texto={avisoDeValor(moedas)} />
        </span>
      </div>
    </div>
  )
}
