import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode, RefObject } from 'react'
import { GRUPO_DO_TESTE } from '../servicos/visaoDeTeste'
import type { ToastMessage, ToastResposta } from '../stores/toastStore'
import { agruparAvisos, deixarTodos, temRespostaEmLote, tituloDaCaixa, type ItemDaPilha } from './caixaDeAvisos'
import { Torrada } from './grimorio/Torrada'
import { useImagemDaMesa } from './ImagemDaMesa'
import './Toast.css'

/** O desenho do item na linha do pedido (N1 da troca com NPC). Decorativo: a linha já diz o nome. */
function ImagemDoAviso({ imagem }: { imagem: string }) {
  const src = useImagemDaMesa()(imagem)
  const [falhou, setFalhou] = useState(false)
  if (src === null || falhou) return null
  return <img className="lb-toastcaixa__img" src={src} alt="" onError={() => setFalhou(true)} />
}

interface ToastProps {
  toasts: ToastMessage[]
  onDismiss: (id: string) => void
  /**
   * O relógio dos avisos para: o ponteiro entrou num aviso, ou o foco entrou
   * na pilha (`usePausaEnquantoLe`). Sem ele, os avisos somem no prazo de
   * sempre — o caso dos testes que não tratam de tempo.
   */
  onPausar?: () => void
  /** O ponteiro e o foco saíram da pilha, ou ela saiu da tela: o relógio volta a correr. */
  onRetomar?: () => void
}

/**
 * FRENTE A (onda 2, plano de refinamento — item 12: NOTIFICAÇÃO).
 *
 * Empilha os avisos de `useToastStore` no canto da tela. Não lê a store
 * direto (recebe `toasts`/`onDismiss` por prop) — mesma escolha de
 * `ZoomHud.tsx` (recebe `scale`/`onReset`), deixa o componente testável sem
 * precisar montar a store real e dá ao integrador o mesmo ponto de wiring
 * (um `useToastStore()` + `useToastStore.getState().dismiss` em `App.tsx`).
 *
 * Acessibilidade: cada aviso tem `role="alert"` (erro e instrução —
 * interrompe o leitor de tela) ou `role="status"` (info, anuncia sem
 * interromper — mesmo papel já usado no hint da Toolbar, `Toolbar.tsx:307`).
 * A instrução entra com `alert` de propósito: ela é o único aviso que a
 * pessoa PRECISA ouvir inteiro, porque o gesto dela não foi adiante. O nome
 * acessível é o
 * PRÓPRIO texto do aviso (conteúdo, não `aria-label`) — estável e é
 * exatamente o que a spec e2e deve procurar com
 * `getByRole('alert', { name: '...' })` / `getByRole('status', { name: '...' })`.
 * O botão de dispensar tem `aria-label` fixo ("Dispensar aviso"), igual para
 * todo toast — não inclui o texto do aviso porque um leitor de tela já leu o
 * texto do próprio card antes de chegar no botão.
 *
 * Aviso com `actions` (pedido de passagem do jogador) ganha os botões embaixo
 * do texto, na ordem: o primeiro é a resposta esperada (latão), os outros são
 * a alternativa. O × de um aviso desses roda `onDismiss` — a pergunta nunca
 * some sem resposta. Aviso com `resposta` ganha também um campo de texto, de
 * um de dois jeitos: com `enviar` (o "Responder" do chamado), um botão que
 * abre o campo na linha e manda o texto sozinho; sem `enviar` (pedido de ação
 * sobre ficha), um campo acima dos botões, e o que se escreve nele vai com o
 * botão apertado.
 *
 * Avisos de mesmo `grupo` (os pedidos de passagem), dois ou mais, viram UMA
 * caixa — ver `CaixaDeAvisos` e a regra em `caixaDeAvisos.ts`. O pedido da
 * porta trancada (`sempreEmCaixa`) abre a caixa mesmo sozinho: "Pedidos (1)".
 *
 * O aviso solto (fora de caixa) vai na torrada do Grimório — ver `ehTorrada`.
 *
 * Os pedidos da janela de teste (`GRUPO_DO_TESTE`, Visão de jogador) vêm na
 * caixa "Pedidos do teste", com a variante `lb-toast--teste` no lugar da
 * `lb-toast--instrucao`: tracejado neutro e nenhum botão de latão. O latão é de
 * quem espera do outro lado da mesa; o teste não pode se passar por isso.
 *
 * Nenhum aviso some enquanto é lido: com o ponteiro em cima de um deles, ou o
 * foco dentro da pilha, o relógio de todos para (`onPausar`/`onRetomar`).
 */
export function Toast({ toasts, onDismiss, onPausar, onRetomar }: ToastProps) {
  const pilhaRef = useRef<HTMLDivElement>(null)
  usePausaEnquantoLe(pilhaRef, toasts, onPausar, onRetomar)
  // Mora aqui, e não na linha: a linha é desmontada quando a pilha troca de forma.
  const [respostasEmCurso] = useState(() => new Map<string, RespostaEmCurso>())
  // O texto dos campos acima dos botões mora AQUI, por id de aviso, e não no
  // campo: chegar o 2º pedido troca o aviso solto pela caixa (outro
  // componente), e o que o mestre já tinha escrito não pode sumir no meio da frase.
  const [textos, setTextos] = useState<Readonly<Record<string, string>>>({})

  // Aviso que saiu da pilha (respondido, apagado pelo mestre ou pelo jogador) leva junto o rascunho.
  useEffect(() => {
    const presentes = new Set(toasts.map((toast) => toast.id))
    for (const id of respostasEmCurso.keys()) if (!presentes.has(id)) respostasEmCurso.delete(id)
  }, [toasts, respostasEmCurso])

  const vivos = new Set(toasts.map((toast) => toast.id))
  const rascunhos: Rascunhos = {
    de: (id) => textos[id] ?? '',
    // Aviso que já saiu da tela leva o rascunho junto: o mapa não cresce sem fim.
    escrever: (id, texto) => setTextos((atual) => ({ ...Object.fromEntries(Object.entries(atual).filter(([chave]) => vivos.has(chave))), [id]: texto })),
  }

  const { saindo, ordem, saiu } = useTorradasSaindo(toasts)
  const pilula = useLugarDaPilha(pilhaRef, toasts.length > 0 || saindo.length > 0)
  const recolher = useRecolherSobAJanela(toasts, pilula !== null, pilula?.janelaVeioAntes === true)

  if (toasts.length === 0 && saindo.length === 0) return null

  const pecas = new Map<string, ReactNode>()
  for (const item of agruparAvisos(toasts)) {
    const chave = chaveDoItem(item)
    pecas.set(
      chave,
      item.tipo === 'aviso' ? (
        ehTorrada(item.toast) ? (
          <TorradaDoAviso key={chave} toast={item.toast} onDismiss={onDismiss} rascunhos={rascunhos} />
        ) : (
          <AvisoSoltoDoTeste key={chave} toast={item.toast} onDismiss={onDismiss} rascunhos={rascunhos} />
        )
      ) : (
        <CaixaDeAvisos key={chave} grupo={item.grupo} toasts={item.toasts} onDismiss={onDismiss} rascunhos={rascunhos} />
      ),
    )
  }
  // A torrada que sai fica onde estava enquanto some (`ordem`): a pilha só fecha o vão depois.
  for (const toast of saindo) pecas.set(toast.id, <TorradaDoAviso key={toast.id} toast={toast} onDismiss={onDismiss} rascunhos={rascunhos} aoSair={saiu} />)
  const itens: ReactNode[] = ordem.flatMap((chave) => {
    const peca = pecas.get(chave)
    return peca === undefined ? [] : [peca]
  })

  return (
    <RespostasEmCurso.Provider value={respostasEmCurso}>
      {pilula !== null && (
        <button
          type="button"
          className="lb-toastpilula"
          style={{ left: pilula.left, top: pilula.top }}
          aria-expanded={!recolher.recolhida}
          aria-label={`Avisos (${toasts.length})`}
          onClick={recolher.alternar}
        >
          <span className="lb-toastpilula__n">{toasts.length}</span>
          <span className="lb-toastpilula__rotulo">{toasts.length === 1 ? 'aviso' : 'avisos'}</span>
        </button>
      )}
      <div ref={pilhaRef} className={recolher.recolhida ? 'lb-toaststack lb-toaststack--recolhida' : 'lb-toaststack'}>
        {itens}
      </div>
    </RespostasEmCurso.Provider>
  )
}

/** A pílula "Avisos (N)" da pilha recolhida, em px da viewport: na margem à direita da janela, alinhada ao topo dela. */
interface LugarDaPilula {
  left: number
  top: number
  /** A janela já estava aberta quando o primeiro aviso chegou. */
  janelaVeioAntes: boolean
}

/**
 * Recolher a pilha sob a janela (T2, 03/12): os avisos que já estavam na tela quando a janela cobriu a coluna da
 * pilha recolhem na pílula; o que chega depois (a resposta ao que o mestre acabou de fazer na janela, como o
 * "Desfazer" do "Usar" da Fase 8) abre a pilha até sair. A pílula abre e recolhe na mão; recolher na mão conta
 * como "já visto" tudo o que está na tela.
 */
function useRecolherSobAJanela(toasts: readonly ToastMessage[], recolhivel: boolean, janelaVeioAntes: boolean): { recolhida: boolean; alternar: () => void } {
  const [vistos, setVistos] = useState<ReadonlySet<string> | null>(null)
  const [aberta, setAberta] = useState(false)
  const idsRef = useRef<readonly string[]>([])
  idsRef.current = toasts.map((toast) => toast.id)
  // Antes da pintura: o aviso que já estava na tela não chega a aparecer por cima da janela que acabou de abrir.
  useLayoutEffect(() => {
    // Com a janela já aberta, o primeiro aviso é resposta ao que se fez nela: abre, em vez de nascer recolhido.
    setVistos(recolhivel ? new Set(janelaVeioAntes ? [] : idsRef.current) : null)
    setAberta(false)
  }, [recolhivel, janelaVeioAntes])
  const chegouDepois = vistos !== null && toasts.some((toast) => !vistos.has(toast.id))
  const recolhida = recolhivel && vistos !== null && !aberta && !chegouDepois
  const alternar = () => {
    if (recolhida) {
      setAberta(true)
      return
    }
    setVistos(new Set(idsRef.current))
    setAberta(false)
  }
  return { recolhida, alternar }
}

/**
 * Todo aviso solto vai na torrada do Grimório (fatia 20): informação, erro e
 * instrução, com ou sem campo de resposta. O prazo continua o da store (a
 * instrução não tem nenhum) e o papel o de sempre (`TorradaDoAviso`).
 *
 * Ficam na casca antiga, de propósito:
 * - as CAIXAS agrupadas ("Pedidos (N)", e "Pedidos (1)" com `sempreEmCaixa`,
 *   como a oferta de troca e o seu "Desfazer"): são uma `region` com título
 *   vivo, linhas e "Deixar todos", e não um aviso; a torrada é de um aviso só;
 * - o pedido da janela de teste fora da caixa (`GRUPO_DO_TESTE`): tracejado
 *   neutro e latão nenhum, para nunca se passar por pedido da mesa.
 */
export function ehTorrada(toast: ToastMessage): boolean {
  return toast.grupo !== GRUPO_DO_TESTE
}

/** A chave de um item da pilha na tela: o id do aviso, ou o grupo da caixa. */
function chaveDoItem(item: ItemDaPilha): string {
  return item.tipo === 'aviso' ? item.toast.id : `grupo:${item.grupo}`
}

/** O que a pilha mostra, numa foto só: trocar uma parte sem as outras desencontraria a ordem. */
interface PilhaNaTela {
  /** A última foto da store. */
  avisos: readonly ToastMessage[]
  /** As torradas que a store já tirou e que ainda estão saindo. */
  saindo: readonly ToastMessage[]
  /** A ordem na tela, por chave (`chaveDoItem`): as vivas e as que saem. */
  ordem: readonly string[]
}

/**
 * As torradas que a store acabou de tirar (prazo vencido, ×, Desfazer), que
 * ainda ficam na tela enquanto a transição de saída do CSS corre. A store não
 * espera: o aviso já saiu dela, e a pilha guarda só a cópia do que some. A
 * conta é feita no render, e não num efeito: o nó da torrada nunca sai do DOM
 * no meio (sairia e voltaria do zero, sem a saída).
 */
function useTorradasSaindo(toasts: readonly ToastMessage[]): { saindo: readonly ToastMessage[]; ordem: readonly string[]; saiu: (id: string) => void } {
  const [pilha, setPilha] = useState<PilhaNaTela>(() => ({ avisos: toasts, saindo: [], ordem: agruparAvisos(toasts).map(chaveDoItem) }))
  let agora = pilha
  if (pilha.avisos !== toasts) {
    agora = proximaPilha(pilha, toasts)
    setPilha(agora)
  }
  const saiu = useCallback(
    (id: string) =>
      setPilha((atual) =>
        atual.saindo.some((toast) => toast.id === id)
          ? { ...atual, saindo: atual.saindo.filter((toast) => toast.id !== id), ordem: atual.ordem.filter((chave) => chave !== id) }
          : atual,
      ),
    [],
  )
  return { saindo: agora.saindo, ordem: agora.ordem, saiu }
}

function proximaPilha(pilha: PilhaNaTela, toasts: readonly ToastMessage[]): PilhaNaTela {
  const vivos = new Set(toasts.map((toast) => toast.id))
  // Sai animada só a torrada que estava na tela por conta própria; a linha de uma caixa sai com a caixa.
  const foram = agruparAvisos(pilha.avisos).flatMap((item) => (item.tipo === 'aviso' && ehTorrada(item.toast) && !vivos.has(item.toast.id) ? [item.toast] : []))
  // O aviso que voltou com o mesmo id (o mesmo erro de novo) não está mais saindo.
  const saindo = [...pilha.saindo.filter((toast) => !vivos.has(toast.id)), ...foram]
  const ordem = ordemNaTela(pilha.ordem, agruparAvisos(toasts).map(chaveDoItem), new Set(saindo.map((toast) => toast.id)))
  return { avisos: toasts, saindo, ordem }
}

/**
 * A ordem da pilha depois de uma foto nova: as vivas na ordem da store, e cada
 * torrada que sai no lugar onde estava, logo antes da viva que vinha depois
 * dela. Duas que saem nunca trocam de lugar entre si: o React moveria o nó no
 * meio da transição, o navegador a cancelaria e a torrada pararia invisível.
 */
function ordemNaTela(anterior: readonly string[], vivas: readonly string[], saindo: ReadonlySet<string>): string[] {
  const vivasAgora = new Set(vivas)
  const antesDa = new Map<string, string[]>()
  let pendentes: string[] = []
  for (const chave of anterior) {
    if (vivasAgora.has(chave)) {
      if (pendentes.length > 0) antesDa.set(chave, pendentes)
      pendentes = []
    } else if (saindo.has(chave)) {
      pendentes.push(chave)
    }
  }
  const ordem = vivas.flatMap((chave) => [...(antesDa.get(chave) ?? []), chave])
  ordem.push(...pendentes)
  // Saída que não tinha lugar na tela: vai para o fim, para sair e não ficar presa na lista.
  for (const chave of saindo) if (!ordem.includes(chave)) ordem.push(chave)
  return ordem
}

/** As transições que correm na caixa; sem `getAnimations` (jsdom, WebView antiga), nenhuma. */
function transicoesDe(caixa: HTMLElement): Animation[] {
  return typeof caixa.getAnimations === 'function' ? caixa.getAnimations() : []
}

function fimDas(transicoes: readonly Animation[]): Promise<unknown> {
  return Promise.all(transicoes.map((transicao) => transicao.finished))
}

interface TorradaDoAvisoProps {
  toast: ToastMessage
  onDismiss: (id: string) => void
  rascunhos: Rascunhos
  /** Saindo: a pilha a tira quando a transição de saída acaba. */
  aoSair?: (id: string) => void
}

function TorradaDoAviso({ toast, onDismiss, rascunhos, aoSair }: TorradaDoAvisoProps) {
  const raiz = useRef<HTMLDivElement>(null)
  const saindo = aoSair !== undefined

  useLayoutEffect(() => {
    const caixa = raiz.current
    if (aoSair === undefined || caixa === null) return
    // O foco não fica num aviso que já saiu: a pilha volta a correr (`usePausaEnquantoLe`).
    const focado = document.activeElement
    if (focado instanceof HTMLElement && caixa.contains(focado)) focado.blur()
    // Espera a transição de saída que o CSS acabou de ligar; sem transição, sai já.
    const transicoes = transicoesDe(caixa)
    if (transicoes.length === 0) {
      aoSair(toast.id)
      return
    }
    // Desligado na limpeza: o aviso voltou (o mesmo id de novo) e não está mais saindo.
    let valendo = true
    const sair = () => {
      if (valendo) aoSair(toast.id)
    }
    fimDas(transicoes).then(sair, () => {
      // Cancelada sem o aviso ter voltado (o nó mudou de lugar no meio, e a
      // transição parou já no fim): sem outra correndo, sai já. A torrada
      // nunca fica presa na pilha, inerte e invisível.
      const restantes = transicoesDe(caixa)
      if (restantes.length === 0) sair()
      else fimDas(restantes).then(sair, sair)
    })
    return () => {
      valendo = false
    }
  }, [aoSair, toast.id])

  return (
    <Torrada
      ref={raiz}
      className={`lb-toast lb-toast--${toast.kind}${toast.lugar === 'registro' ? ' lb-toast--no-registro' : ''}`}
      papel={toast.kind === 'info' ? 'status' : 'alert'}
      duracaoMs={null}
      saindo={saindo}
      mensagem={
        <>
          <span className="lb-toast__text">{toast.text}</span>
          {toast.detalhe !== undefined && <DetalheVivo ler={toast.detalhe} />}
        </>
      }
      // O primeiro botão é a resposta esperada ("Desfazer"), em latão; os outros, fantasma.
      acoes={
        <>
          <AcoesDoAviso
            toast={toast}
            rascunhos={rascunhos}
            classeDoPrimeiro="gr-bt gr-bt--latao gr-bt--p"
            classeDosOutros="gr-bt gr-bt--fantasma gr-bt--p"
            classeDoEnviar="gr-bt gr-bt--latao gr-bt--p"
            onResponder={() => onDismiss(toast.id)}
          />
          {/* O × de sempre (mesmo nome e mesmo texto do aviso solto), no fim da torrada. */}
          <button
            type="button"
            className="lb-toast__dismiss"
            onClick={() => {
              onDismiss(toast.id)
              toast.onDismiss?.()
            }}
            aria-label="Dispensar aviso"
          >
            ×
          </button>
        </>
      }
    />
  )
}

/** Por que a pilha está parada. Os dois `false`: o relógio corre. */
interface MotivosDaPausa {
  ponteiro: boolean
  foco: boolean
}

/**
 * Segura os avisos enquanto a pessoa lê: o ponteiro em cima de um aviso, ou o
 * foco num botão ou campo da pilha, chamam `onPausar`; os dois fora,
 * `onRetomar`. Só avisa na virada (parou agora, voltou a correr agora): andar
 * de um aviso para outro, ou de um botão para outro, não chama nada.
 *
 * Ouve no `document`, e não na pilha: o aviso sob o ponteiro (ou com o foco)
 * pode sair da tela — dispensado no ×, respondido —, e dele não vem mais
 * saída nenhuma. Onde o ponteiro foi parar diz o próximo `pointerover`, venha
 * de onde vier; o foco que sumiu junto com o aviso, a conferência depois de
 * cada troca da pilha. Pilha vazia ou desmontada solta a pausa: senão o
 * próximo aviso nasceria parado e não sumiria mais.
 */
function usePausaEnquantoLe(
  pilhaRef: RefObject<HTMLDivElement | null>,
  toasts: readonly ToastMessage[],
  onPausar: (() => void) | undefined,
  onRetomar: (() => void) | undefined,
): void {
  const motivos = useRef<MotivosDaPausa>({ ponteiro: false, foco: false })
  // Os callbacks de agora, lidos na hora: o App trocar a função não reinstala
  // os ouvintes — nem solta a pausa no meio da leitura.
  const avisar = useRef({ onPausar, onRetomar })
  useLayoutEffect(() => {
    avisar.current = { onPausar, onRetomar }
  }, [onPausar, onRetomar])

  const marcar = useCallback((motivo: keyof MotivosDaPausa, ativo: boolean) => {
    const antes = motivos.current.ponteiro || motivos.current.foco
    motivos.current = { ...motivos.current, [motivo]: ativo }
    const agora = motivos.current.ponteiro || motivos.current.foco
    if (agora && !antes) avisar.current.onPausar?.()
    else if (antes && !agora) avisar.current.onRetomar?.()
  }, [])

  const temAvisos = toasts.length > 0

  useEffect(() => {
    if (!temAvisos) return
    const naPilha = (alvo: EventTarget | null): boolean => alvo instanceof Node && pilhaRef.current !== null && pilhaRef.current.contains(alvo)
    const aoPassar = (event: PointerEvent) => marcar('ponteiro', naPilha(event.target))
    // `pointerout` sem destino: o ponteiro saiu da janela.
    const aoSairDaJanela = (event: PointerEvent) => {
      if (event.relatedTarget === null) marcar('ponteiro', false)
    }
    const aoFocar = (event: FocusEvent) => marcar('foco', naPilha(event.target))
    // `focusout` sem destino: o foco foi para o `body` ou para fora da janela.
    // Com destino, quem decide é o `focusin` que vem logo depois.
    const aoDesfocar = (event: FocusEvent) => {
      if (event.relatedTarget === null) marcar('foco', false)
    }
    // Na captura: `stopPropagation` de outro canto da tela não esconde a passagem.
    document.addEventListener('pointerover', aoPassar, true)
    document.addEventListener('pointerout', aoSairDaJanela, true)
    document.addEventListener('focusin', aoFocar, true)
    document.addEventListener('focusout', aoDesfocar, true)
    return () => {
      document.removeEventListener('pointerover', aoPassar, true)
      document.removeEventListener('pointerout', aoSairDaJanela, true)
      document.removeEventListener('focusin', aoFocar, true)
      document.removeEventListener('focusout', aoDesfocar, true)
      marcar('ponteiro', false)
      marcar('foco', false)
    }
  }, [temAvisos, pilhaRef, marcar])

  // O botão com o foco pode sair da pilha sem `focusout` (o nó removido não
  // avisa). Roda depois do efeito da caixa, que devolve o foco à linha
  // seguinte quando há uma: só o foco que caiu fora da pilha solta a pausa.
  useLayoutEffect(() => {
    const pilha = pilhaRef.current
    if (pilha === null || !motivos.current.foco) return
    if (!pilha.contains(document.activeElement)) marcar('foco', false)
  }, [toasts, pilhaRef, marcar])
}

/** Folga, em px, entre a base das abas (ou do cabeçalho) da janela e o primeiro aviso. */
const FOLGA_SOB_A_JANELA_PX = 8

/** A janela de antes e a do Grimório (`grimorio/Dialogo.tsx`); a que está saindo já não conta. */
const JANELA_ABERTA = ['.lb-dialog-backdrop [role="dialog"]', '.gr-dlg-fundo:not(.gr-sai) .gr-dlg'].join()

/**
 * Onde acaba o topo da janela aberta mais de cima (cabeçalho e, se houver, a lista de abas dela), em px da
 * viewport, ou `null` sem janela aberta ou com a janela longe da coluna da pilha. A lista de abas só conta na
 * metade de cima da janela: uma lista de abas no meio do conteúdo não é o topo da janela.
 */
function janelaSobreAPilha(pilha: HTMLElement): { caixa: DOMRect; base: number } | null {
  const janela = Array.from(document.querySelectorAll<HTMLElement>(JANELA_ABERTA)).at(-1)
  if (janela === undefined) return null
  const caixa = janela.getBoundingClientRect()
  const minha = pilha.getBoundingClientRect()
  if (minha.left >= caixa.right || minha.right <= caixa.left) return null
  let base = caixa.top
  const cabecalho = janela.querySelector('.lb-dialog__head, .gr-dlg__topo')
  if (cabecalho !== null) base = Math.max(base, cabecalho.getBoundingClientRect().bottom)
  // As pastilhas no alto da janela do Grimório trocam a página dela, como abas.
  const abas = janela.querySelector('[role="tablist"], .gr-dlg__corpo > .lb-seg')
  if (abas !== null) {
    const daLista = abas.getBoundingClientRect()
    if (daLista.height > 0 && daLista.bottom <= caixa.top + caixa.height / 2) base = Math.max(base, daLista.bottom)
  }
  return { caixa, base }
}

/** Largura da pílula "Avisos (N)" (`.lb-toastpilula`, Toast.css): ela só recolhe a pilha se couber na margem da janela. */
const LARGURA_DA_PILULA_PX = 56

/**
 * Janela aberta sobre o mapa. T1 (03/12, print `npc-item-01`): a pilha, que fica ACIMA do véu de propósito (o
 * "Desfazer" do "Usar" da ficha, `Toast.css`), tapava as abas da ficha do NPC; com uma janela que cruza a coluna
 * da pilha, ela desce para logo abaixo do cabeçalho e das abas. T2 (03/12): abaixo das abas ela ainda cobria o
 * conteúdo ("Armas por batalha / Sem limite"). Agora, nessa ordem:
 *  1. cabe ao lado da janela (tela larga): a pilha vai para a direita dela, inteira, sem cobrir nada;
 *  2. não cabe, mas a margem à direita da janela cabe a pílula: a pilha fica abaixo das abas, RECOLHIDA na pílula
 *     "Avisos (N)" da margem (`useRecolherSobAJanela`), e devolve onde a pílula mora;
 *  3. nem a pílula cabe: a pilha fica abaixo das abas, aberta (a regra da T1).
 * Sem janela, ou com a janela longe, volta ao canto do CSS. Mede de novo quando a árvore muda (janela abre ou
 * fecha, aviso chega) e quando a tela muda de tamanho, no máximo uma vez por quadro.
 */
function useLugarDaPilha(pilhaRef: RefObject<HTMLDivElement | null>, ativo: boolean): LugarDaPilula | null {
  const [pilula, setPilula] = useState<LugarDaPilula | null>(null)
  useLayoutEffect(() => {
    const pilha = pilhaRef.current
    if (!ativo || pilha === null) return
    const mostrar = (lugar: LugarDaPilula | null) =>
      setPilula((atual) => (atual === lugar || (atual !== null && lugar !== null && atual.left === lugar.left && atual.top === lugar.top) ? atual : lugar))
    let janelaVeioAntes = true
    const medir = () => {
      pilha.style.removeProperty('top')
      pilha.style.removeProperty('right')
      const janela = janelaSobreAPilha(pilha)
      if (janela === null) {
        janelaVeioAntes = false
        return mostrar(null)
      }
      const pai = pilha.offsetParent
      const margem = window.innerWidth - janela.caixa.right
      if (margem - 2 * FOLGA_SOB_A_JANELA_PX >= pilha.offsetWidth) {
        const direitaDoPai = pai === null ? window.innerWidth : pai.getBoundingClientRect().right
        pilha.style.right = `${direitaDoPai - window.innerWidth + FOLGA_SOB_A_JANELA_PX}px`
        return mostrar(null)
      }
      if (pilha.getBoundingClientRect().top < janela.base + FOLGA_SOB_A_JANELA_PX) {
        const origem = pai === null ? 0 : pai.getBoundingClientRect().top + pai.clientTop
        pilha.style.top = `${janela.base + FOLGA_SOB_A_JANELA_PX - origem}px`
      }
      const cabe = margem - 2 * FOLGA_SOB_A_JANELA_PX >= LARGURA_DA_PILULA_PX
      mostrar(cabe ? { left: Math.round(janela.caixa.right + (margem - LARGURA_DA_PILULA_PX) / 2), top: Math.round(janela.caixa.top), janelaVeioAntes } : null)
    }
    let quadro = 0
    const pedir = () => {
      if (quadro === 0) quadro = requestAnimationFrame(() => {
        quadro = 0
        medir()
      })
    }
    medir()
    const observador = new MutationObserver(pedir)
    observador.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', pedir)
    return () => {
      observador.disconnect()
      window.removeEventListener('resize', pedir)
      if (quadro !== 0) cancelAnimationFrame(quadro)
      pilha.style.removeProperty('top')
      pilha.style.removeProperty('right')
      mostrar(null)
    }
  }, [ativo, pilhaRef])
  return pilula
}

/**
 * A resposta que o mestre está escrevendo num aviso, guardada pelo `id` do
 * aviso. Um chamado sozinho é aviso solto; dois ou mais viram a caixa — e a
 * troca desmonta a linha inteira (outro componente, outra chave). Sem isto o
 * campo aberto fechava, o texto se perdia e o foco caía no `body` a cada
 * chamado que chegava ou saía enquanto o mestre escrevia.
 */
interface RespostaEmCurso {
  rascunho: string
  /** O campo tinha o foco quando a linha saiu da tela: a linha nova o devolve. */
  focado: boolean
}

/**
 * Valor padrão só para `RespostaNoAviso` fora de um `Toast`, o que não
 * acontece: o `Toast` sempre fornece o mapa dele.
 */
const RespostasEmCurso = createContext(new Map<string, RespostaEmCurso>())

/** O texto de cada campo acima dos botões, por id de aviso (ver `Toast`). */
interface Rascunhos {
  de: (id: string) => string
  escrever: (id: string, texto: string) => void
}

/** O campo de resposta de um aviso, dos dois jeitos (ver `Toast`). */
type CampoDoAviso = NonNullable<ToastMessage['resposta']>

/** Com `enviar`, o campo manda o texto sozinho; sem, o texto vai com o botão apertado. */
function respostaQueEnvia(campo: CampoDoAviso): campo is CampoDoAviso & ToastResposta {
  return 'enviar' in campo
}

interface AvisoSoltoProps {
  toast: ToastMessage
  onDismiss: (id: string) => void
  rascunhos: Rascunhos
}

/**
 * O pedido da janela de teste fora da caixa (o grupo só leva pedidos,
 * `avisosDeTeste.ts`, e eles abrem a caixa mesmo sozinhos): o cartão com a
 * variante do teste, e não a torrada (ver `ehTorrada`).
 */
function AvisoSoltoDoTeste({ toast, onDismiss, rascunhos }: AvisoSoltoProps) {
  return (
    <div role={toast.kind === 'info' ? 'status' : 'alert'} className="lb-panel lb-toast lb-toast--teste">
      <div className="lb-toast__body">
        <span className="lb-toast__text">{toast.text}</span>
        {toast.detalhe !== undefined && <DetalheVivo ler={toast.detalhe} />}
        {/* No teste, latão nenhum: a resposta é neutra. */}
        <AcoesDoAviso toast={toast} rascunhos={rascunhos} classeDoPrimeiro="lb-btn" onResponder={() => onDismiss(toast.id)} />
      </div>
      <button
        type="button"
        className="lb-toast__dismiss"
        onClick={() => {
          onDismiss(toast.id)
          toast.onDismiss?.()
        }}
        aria-label="Dispensar aviso"
      >
        ×
      </button>
    </div>
  )
}

interface CaixaDeAvisosProps {
  grupo: string
  toasts: ToastMessage[]
  onDismiss: (id: string) => void
  rascunhos: Rascunhos
}

/**
 * A caixa "Pedidos (N)": uma linha por aviso, cada uma com os botões dela, e
 * "Deixar todos" embaixo. É uma `region` com nome, não um diálogo modal: o
 * mestre continua mexendo no mapa enquanto os pedidos esperam.
 *
 * Sem ×: cada linha já tem o "Não", e fechar a caixa inteira sumiria com
 * perguntas que alguém do outro lado está esperando.
 *
 * O foco: responder uma linha pelo teclado tira o botão focado da tela. Se o
 * foco estava na caixa e ela continua, ele volta para o primeiro botão da
 * linha seguinte — senão cairia no `body` e quem usa teclado recomeçaria do
 * topo da página a cada resposta.
 *
 * A caixa "Pedidos do teste" (`GRUPO_DO_TESTE`) é a mesma peça sem latão: a
 * variante `lb-toast--teste`, a resposta da linha neutra e o "Deixar todos"
 * secundário. De longe, a pilha separa o teste dos pedidos de verdade.
 */
function CaixaDeAvisos({ grupo, toasts, onDismiss, rascunhos }: CaixaDeAvisosProps) {
  const caixaRef = useRef<HTMLElement>(null)
  const devolverFoco = useRef(false)
  const titulo = tituloDaCaixa(grupo, toasts.length)
  const doTeste = grupo === GRUPO_DO_TESTE
  // Caixa de uma linha só (o pedido da porta, `sempreEmCaixa`): "Deixar todos"
  // repetiria o botão da linha, e a resposta esperada volta a ser de latão —
  // menos no teste, que não usa latão.
  const variasLinhas = toasts.length > 1

  useLayoutEffect(() => {
    if (!devolverFoco.current) return
    devolverFoco.current = false
    caixaRef.current?.querySelector('button')?.focus()
  }, [toasts.length])

  /** Guarda se o foco estava aqui antes de a resposta tirar o botão da tela. */
  const lembrarFoco = () => {
    const caixa = caixaRef.current
    devolverFoco.current = caixa !== null && caixa.contains(document.activeElement)
  }

  return (
    <section ref={caixaRef} role="region" aria-label={titulo} className={`lb-panel lb-toast ${doTeste ? 'lb-toast--teste' : 'lb-toast--instrucao'} lb-toastcaixa`}>
      {/* Polido, e não alerta: o número mudando é notícia, não interrupção. */}
      <h2 className="lb-toastcaixa__title" aria-live="polite">
        {titulo}
      </h2>
      <ul className="lb-toastcaixa__rows lb-scroll">
        {toasts.map((toast) => (
          <li key={toast.id} className="lb-toastcaixa__row">
            {toast.imagem === undefined ? (
              <span className="lb-toast__text">{toast.text}</span>
            ) : (
              <span className="lb-toastcaixa__comimagem">
                <ImagemDoAviso imagem={toast.imagem} />
                <span className="lb-toast__text">{toast.text}</span>
              </span>
            )}
            {toast.detalhe !== undefined && <DetalheVivo ler={toast.detalhe} />}
            {/* Na linha, o botão de latão é o "Deixar todos" da caixa; aqui a
                resposta esperada só ganha o contorno cheio. Caixa de uma linha
                só: sem "Deixar todos", o latão volta para a resposta. */}
            <AcoesDoAviso
              toast={toast}
              rascunhos={rascunhos}
              classeDoPrimeiro={variasLinhas || doTeste ? 'lb-btn' : 'lb-btn lb-btn--primary'}
              onResponder={() => {
                lembrarFoco()
                onDismiss(toast.id)
              }}
            />
          </li>
        ))}
      </ul>
      {/* Só com várias linhas e resposta em lote: numa caixa de chamados, ou de
          uma linha só, "Deixar todos" não quer dizer nada. */}
      {variasLinhas && temRespostaEmLote(toasts) && (
        <button type="button" className={`lb-btn${doTeste ? '' : ' lb-btn--primary'} lb-toastcaixa__all`} onClick={() => deixarTodos(toasts, onDismiss)}>
          Deixar todos
        </button>
      )}
    </section>
  )
}

/**
 * De quanto em quanto tempo a linha viva do aviso (`toast.detalhe`) se relê.
 * Um segundo: a idade anda em minutos, mas a distância muda quando a ficha
 * anda, e o mestre que olha a caixa enquanto o jogador caminha não pode ler
 * uma distância velha.
 */
export const DETALHE_RELEITURA_MS = 1000

/**
 * A linha "há 3 min · agora a 20 casas do pino" de um pedido. Só ELA relê:
 * o relógio é deste componente, e não da pilha, para o resto dos avisos (e o
 * rascunho do campo de resposta) não renderizar a cada segundo. O estado
 * guarda o último texto só para a React pular a renderização quando nada
 * mudou; o que aparece é sempre a leitura de agora.
 *
 * `aria-live="off"`: o aviso de fora é `alert`, e uma linha que muda sozinha
 * dentro dele seria lida em voz alta de novo a cada minuto.
 */
function DetalheVivo({ ler }: { ler: () => string }) {
  const [, guardarLeitura] = useState('')
  useEffect(() => {
    const relogio = setInterval(() => guardarLeitura(ler()), DETALHE_RELEITURA_MS)
    return () => clearInterval(relogio)
  }, [ler])
  const texto = ler()
  if (texto === '') return null
  return (
    <span className="lb-toast__detalhe" aria-live="off">
      {texto}
    </span>
  )
}

interface AcoesDoAvisoProps {
  toast: ToastMessage
  rascunhos: Rascunhos
  /** Classe do primeiro botão (a resposta esperada); os outros são fantasma. */
  classeDoPrimeiro: string
  /** Classe dos outros botões; padrão o fantasma da casca antiga. Vale também para o "Responder" e o "Cancelar" do campo. */
  classeDosOutros?: string
  /** Classe do "Enviar" do campo de resposta aberto; padrão o da casca antiga. */
  classeDoEnviar?: string
  /** Tira o aviso da tela (e, na caixa, lembra o foco): a pergunta respondida não pode ficar clicável. */
  onResponder: () => void
}

/**
 * Os botões de um aviso, na ordem, e o campo de resposta quando o aviso pede
 * texto. O botão que `mantem` age sem tirar o aviso; os outros tiram ANTES de
 * agir — a ação pode empilhar outro aviso.
 *
 * Campo sem `enviar` (`toast.resposta`, pedido de ação sobre ficha): fica
 * acima dos botões; o mestre escreve o que o NPC responde e aperta Aceitar ou
 * Recusar, e o texto, aparado, vai para a `run` do botão. O campo é de CADA
 * aviso (por id, em `rascunhos`): na caixa, o que se escreve numa linha não
 * vaza para a outra. O texto entra no `value` do campo, nunca como HTML.
 *
 * Campo com `enviar` (o "Responder" do chamado): vira o botão de
 * `RespostaNoAviso`, depois dos outros.
 */
function AcoesDoAviso({ toast, rascunhos, classeDoPrimeiro, classeDosOutros = 'lb-btn lb-btn--ghost', classeDoEnviar = 'lb-btn', onResponder }: AcoesDoAvisoProps) {
  const campoId = useId()
  const campo = toast.resposta
  if (toast.actions === undefined && campo === undefined) return null
  const campoAcima = campo !== undefined && !respostaQueEnvia(campo) ? campo : undefined
  const campoQueEnvia = campo !== undefined && respostaQueEnvia(campo) ? campo : undefined
  const escrito = rascunhos.de(toast.id)
  return (
    <>
      {campoAcima !== undefined && (
        <div className="lb-toast__resposta">
          <label className="lb-toast__rotulo" htmlFor={campoId}>
            {campoAcima.rotulo}
          </label>
          <input
            id={campoId}
            className="lb-input lb-toast__campo"
            type="text"
            value={escrito}
            maxLength={campoAcima.maxLength}
            onChange={(event) => rascunhos.escrever(toast.id, event.target.value)}
          />
        </div>
      )}
      <div className="lb-toast__actions">
        {toast.actions?.map((action, index) => (
          <button
            key={action.label}
            type="button"
            className={index === 0 && toast.botoesIguais !== true ? classeDoPrimeiro : classeDosOutros}
            onClick={() => {
              if (action.mantem !== true) onResponder()
              // Aviso sem campo acima dos botões chama como sempre chamou: sem argumento.
              if (campoAcima === undefined) action.run()
              else action.run(escrito.trim())
            }}
          >
            {action.label}
          </button>
        ))}
        {campoQueEnvia !== undefined && (
          <RespostaNoAviso
            id={toast.id}
            texto={toast.text}
            resposta={campoQueEnvia}
            onEnviada={onResponder}
            classeDosBotoes={classeDosOutros}
            classeDoEnviar={classeDoEnviar}
          />
        )}
      </div>
    </>
  )
}

interface RespostaNoAvisoProps {
  /** O `id` do aviso: chave da resposta em curso, que sobrevive à linha. */
  id: string
  /** O texto do aviso: entra no nome do campo ("Resposta para Carla: Pergunta"). */
  texto: string
  resposta: ToastResposta
  onEnviada: () => void
  /** "Responder", "Cancelar" e as respostas prontas: a classe dos botões secundários de quem monta. */
  classeDosBotoes: string
  classeDoEnviar: string
}

/**
 * "Responder" dentro do aviso: o botão abre um campo na própria linha, com o
 * foco nele. Enter (ou "Enviar") manda e tira o aviso; Esc (ou "Cancelar")
 * fecha só o campo e devolve o foco ao botão — o aviso continua esperando.
 *
 * Campo aberto e texto vivem também em `RespostasEmCurso`: quando a pilha
 * troca de forma (aviso solto ↔ caixa) esta linha é desmontada e a nova
 * recomeça dali — aberta, com o rascunho, e com o foco se ele estava no campo.
 */
function RespostaNoAviso({ id, texto, resposta, onEnviada, classeDosBotoes, classeDoEnviar }: RespostaNoAvisoProps) {
  const memoria = useContext(RespostasEmCurso)
  const [aberta, setAberta] = useState(() => memoria.has(id))
  const [rascunho, setRascunho] = useState(() => memoria.get(id)?.rascunho ?? '')
  const botaoRef = useRef<HTMLButtonElement>(null)
  const campoRef = useRef<HTMLInputElement>(null)
  /** Para onde vai o foco no próximo abrir/fechar. */
  const focoPendente = useRef<'campo' | 'botao' | null>(null)

  useLayoutEffect(() => {
    const alvo = focoPendente.current
    focoPendente.current = null
    if (alvo === 'campo') campoRef.current?.focus()
    else if (alvo === 'botao') botaoRef.current?.focus()
  }, [aberta])

  // Na saída da linha o DOM ainda está montado: dá para saber se o foco estava
  // no campo. A linha nova lê isso ao montar — no commit, depois da saída da
  // antiga; no render ainda não daria, a antiga não tinha saído.
  useLayoutEffect(() => {
    const campo = campoRef
    if (memoria.get(id)?.focado === true) campo.current?.focus()
    return () => {
      const emCurso = memoria.get(id)
      if (emCurso === undefined) return
      memoria.set(id, { ...emCurso, focado: campo.current !== null && campo.current === document.activeElement })
    }
  }, [memoria, id])

  const abrir = () => {
    memoria.set(id, { rascunho, focado: false })
    focoPendente.current = 'campo'
    setAberta(true)
  }

  const fechar = () => {
    memoria.delete(id)
    focoPendente.current = 'botao'
    setAberta(false)
  }

  const escrever = (valor: string) => {
    memoria.set(id, { rascunho: valor, focado: false })
    setRascunho(valor)
  }

  const responderCom = (texto: string) => {
    memoria.delete(id)
    onEnviada()
    resposta.enviar(texto)
  }

  const enviar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const limpo = rascunho.trim()
    if (limpo === '') return
    responderCom(limpo)
  }

  if (!aberta) {
    return (
      <button ref={botaoRef} type="button" className={classeDosBotoes} onClick={abrir}>
        {resposta.rotulo}
      </button>
    )
  }

  return (
    <form className="lb-toast__reply" onSubmit={enviar}>
      <input
        ref={campoRef}
        type="text"
        className="lb-input lb-toast__reply-input"
        aria-label={`Resposta para ${texto}`}
        value={rascunho}
        maxLength={resposta.maxLength}
        onChange={(event) => escrever(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          // O Escape é deste campo: não fecha mais nada da tela junto.
          event.stopPropagation()
          fechar()
        }}
      />
      <button type="submit" className={classeDoEnviar} disabled={rascunho.trim() === ''}>
        Enviar
      </button>
      <button type="button" className={classeDosBotoes} onClick={fechar}>
        Cancelar
      </button>
      <RespostasProntas recentes={resposta.recentes?.() ?? []} onEscolher={responderCom} classeDosBotoes={classeDosBotoes} />
    </form>
  )
}

interface RespostasProntasProps {
  recentes: readonly string[]
  onEscolher: (texto: string) => void
  classeDosBotoes: string
}

/**
 * Os motivos recentes do "Não, porque…", um botão cada: o mestre repete o
 * motivo de agora há pouco num toque, sem redigitar. Sem nenhum, nada — um
 * grupo vazio só faria o leitor de tela anunciar um nome sem conteúdo.
 */
function RespostasProntas({ recentes, onEscolher, classeDosBotoes }: RespostasProntasProps) {
  if (recentes.length === 0) return null
  return (
    <div role="group" aria-label="Motivos recentes" className="lb-toast__recentes">
      {recentes.map((texto) => (
        <button key={texto} type="button" className={classeDosBotoes} onClick={() => onEscolher(texto)}>
          {texto}
        </button>
      ))}
    </div>
  )
}
