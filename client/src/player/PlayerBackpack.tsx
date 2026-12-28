import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { moedasLabel } from '../lib/troca'
import { casasParaSoltar, SOLTE_PERTO, type CasaDoMapa } from '../lib/soltarNaCasa'
import { movimentoReduzido } from '../lib/movimento'
import type { CarriedItem, MapData } from '../types/map'
import { fraseDoFeito } from './acoesDaMochila'
import { Actions, quantosDaVaga, useAcoesDaVaga, type MensagensDaVaga } from './AcoesDaVaga'
import { useArrastoAoMapa } from './ArrastoAoMapa'
import { emOrdemEstavel, quadradosDoComigo } from './comigo'
import { ImagemOuGlifo, slotLabel } from './DesenhoDoItem'
import { IconeDoJogador } from './IconeDoJogador'
import { INVENTORY_COLUMNS, gridMove, inventorySlots, type InventoryCharacter, type InventorySlot } from './inventario'

/** Um colega a quem dar: a ficha dele encostada numa das do jogador. */
export interface BackpackColleague {
  tokenId: string
  name: string
  /**
   * MOEDAS E TROCA: a bolsa que paga ESTE colega — a da ficha do jogador
   * encostada nele, que é a que o host cobra. Ausente = a bolsa do painel.
   */
  moedas?: number
}

interface PlayerBackpackProps extends Partial<Pick<MensagensDaVaga, 'onPedir' | 'onUsar' | 'notice'>> {
  /** O que as fichas do jogador carregam. */
  items: CarriedItem[]
  /** Fichas de colegas encostadas agora — as do "Pagar a…" do cabeçalho (e do "Dar a…" sem `fichas`). */
  colleagues: BackpackColleague[]
  onGive: (itemId: string, toTokenId: string) => void
  /** MOEDAS E TROCA: a bolsa que dá para pagar (a da ficha dele que mais tem). Ausente = zero. */
  moedas?: number
  /** "Pagar a…" um colega encostado. Ausente = sem o botão. */
  onPay?: (toTokenId: string, moedas: number) => void
  /** ITEM QUE ILUMINA, sem `fichas`: a ficha dona de cada vaga que ilumina (vaga → ficha). */
  acendiveis?: ReadonlyMap<string, string>
  /** "Acender"/"Apagar": o mesmo `item.acender` do inventário e da ficha. */
  onAcender?: (tokenId: string, itemId: string, acesa: boolean) => void
  /**
   * As fichas DELE como a tela grande as mostra (`inventoryCharacters`): a faixa age na ficha dona da
   * vaga escolhida, com os colegas e os NPCs encostados nela. Ausente = uma ficha só, montada destas props.
   */
  fichas?: InventoryCharacter[]
  /** O botão de expandir: abre a tela grande do Inventário (a mesma da tecla I). Ausente = sem o botão. */
  onExpandir?: (byKeyboard: boolean) => void
  /** O mapa da tela: onde o item arrastado pode cair. Ausente (ou sem `onPedir`) = sem arrastar ao mapa. */
  mapa?: Pick<MapData, 'width' | 'height' | 'grid' | 'walls' | 'tokens'> | null
}

/** A margem da ficha dos dois lados (`.pp-bloco > *`, 12 px cada): o que sobra é a largura da grade. */
const MARGEM_DA_FICHA = 24
/** O menor quadrado que ainda é um bom alvo de dedo, e o vão entre eles (`.pp-comigo__linha`). */
const QUADRADO_MINIMO = 56
const VAO = 6
/** No painel mais largo, 8 por fileira: mais que isso, o olho perde a linha. */
const COLUNAS_MAXIMAS = 8

/** Quantos quadrados de pelo menos 56 px cabem na largura, de 4 (as setas do inventário) a 8. */
function colunasQueCabem(largura: number): number {
  const cabem = Math.floor((largura + VAO) / (QUADRADO_MINIMO + VAO))
  return Math.min(COLUNAS_MAXIMAS, Math.max(INVENTORY_COLUMNS, cabem))
}

/** O foco volta à grade depois do próximo desenho (a faixa fechou). */
type FocoDepois = 'quadrado'

/**
 * "Inventário" no painel do jogador (pedido do dono de 04/12/2026: o "Comigo" vira o Inventário). Uma
 * GRADE DE ÍCONES (01/12): um quadrado por item, só o desenho, com a quantidade e o E de equipado sempre
 * no mesmo canto; o igual se junta ("Barra de Ouro ×2", `quadradosDoComigo`). Tocar mostra o nome e,
 * na faixa de baixo, as MESMAS ações da tela grande (`AcoesDaVaga.tsx`): Equipar ou Guardar,
 * Recarregar, Jogar, Usar, Acender, "Dar a…" (colega ou NPC encostado; ao NPC, o mestre aprova) e
 * "Largar". No cabeçalho, a bolsa, o "Pagar a…" e o botão de expandir com a tecla I, que abre a tela
 * grande. Arrastar o quadrado até o mapa larga o item na casa onde soltar, até 1 casa da ficha
 * (`ArrastoAoMapa.tsx`); mais longe, ele volta e a linha de status diz "Solte perto da sua ficha.".
 *
 * Teclado: a grade é UMA parada do Tab; as setas andam (Home/End, Ctrl para as pontas), Enter ou
 * Espaço escolhe e leva às ações, Esc volta um passo. O caminho sem arrasto é o "Largar" da faixa.
 */
export function PlayerBackpack(props: PlayerBackpackProps) {
  const { items, colleagues, onGive, moedas = 0, onPay, acendiveis, onAcender, fichas, onExpandir, mapa, onPedir, onUsar, notice } = props
  const headingId = useId()
  const detalheId = useId()
  const [pagando, setPagando] = useState(false)
  // As vagas na ordem que a grade já mostrou: acender a tocha ou dar a primeira de duas Barras não troca ninguém de lugar.
  const ordem = useRef<readonly string[] | undefined>(undefined)
  const quadrados = useMemo(() => emOrdemEstavel(ordem.current, quadradosDoComigo(items)), [items])
  useEffect(() => {
    ordem.current = quadrados.flatMap((quadrado) => quadrado.itemIds)
  }, [quadrados])

  // Sem as fichas da tela grande (o painel solto dos testes), uma ficha só com tudo o que ele carrega.
  const personagens = useMemo(() => fichas ?? fichasDasProps(items, colleagues, moedas, acendiveis), [fichas, items, colleagues, moedas, acendiveis])

  // O escolhido e o da parada do Tab são lembrados pelas VAGAS: o quadrado continua o mesmo
  // quando o estado dele muda (aceso, em uso) ou quando sai uma das vagas juntas.
  const [escolhida, setEscolhida] = useState<readonly string[] | null>(null)
  const [foco, setFoco] = useState<readonly string[] | null>(null)
  // Aberto pelo teclado: a faixa entra sem movimento (resposta a tecla não anima).
  const [instante, setInstante] = useState(false)
  const escolhido = escolhida === null ? null : (quadrados.find((quadrado) => temVaga(quadrado, escolhida)) ?? null)
  const comFoco = foco ?? escolhida
  const indiceDoFoco = comFoco === null ? 0 : Math.max(0, quadrados.findIndex((quadrado) => temVaga(quadrado, comFoco)))

  // A faixa age na VAGA da ficha dona (a primeira do quadrado), como a tela grande: dar ou largar a Barra
  // de um quadrado "×2" passa uma das duas.
  const dono = escolhido === null ? undefined : donoDaVaga(personagens, escolhido.itemIds[0])
  const vaga = escolhido === null || dono === undefined ? undefined : dono.slots.find((slot) => slot.itemIds.includes(escolhido.itemIds[0] ?? ''))

  const botoes = useRef(new Map<string, HTMLButtonElement>())
  const vagaRef = useRef<HTMLButtonElement | null>(null)
  vagaRef.current = escolhido === null ? null : (botoes.current.get(chaveDe(escolhido)) ?? null)
  const focarDepois = useRef<FocoDepois | null>(null)

  const acoes = useAcoesDaVaga({
    characters: personagens,
    character: dono,
    selected: vaga,
    vagaRef,
    onGive: (itemId, toTokenId) => {
      onGive(itemId, toTokenId)
      return true
    },
    onPay: (toTokenId, quanto) => {
      if (onPay === undefined) return false
      onPay(toTokenId, quanto)
      return true
    },
    onAcender:
      onAcender === undefined
        ? undefined
        : (tokenId, vagaId, acesa) => {
            // Sem `fichas`, a ficha dona da luz vem de `acendiveis` (a do jogador; a emprestada o host recusa).
            onAcender(fichas === undefined ? (acendiveis?.get(vagaId) ?? tokenId) : tokenId, vagaId, acesa)
            return true
          },
    onPedir,
    onUsar,
    notice,
  })

  useEffect(() => {
    const alvo = focarDepois.current
    if (alvo === null) return
    focarDepois.current = null
    botoes.current.get(chaveDe(quadrados[indiceDoFoco]))?.focus()
  })

  // O item escolhido saiu da mochila (foi dado, largado, o mestre tirou): a faixa fecha, e o foco que
  // estava nela (e sumiu com ela) volta à grade em vez de cair no nada.
  useEffect(() => {
    if (escolhida === null || escolhido !== null) return
    setEscolhida(null)
    if (document.activeElement === null || document.activeElement === document.body) focarDepois.current = 'quadrado'
  }, [escolhida, escolhido])

  function escolher(quadrado: InventorySlot, via: 'toque' | 'teclado') {
    setFoco(quadrado.itemIds)
    const mesmo = escolhido !== null && chaveDe(escolhido) === chaveDe(quadrado)
    if (via === 'toque' && mesmo) {
      // Tocar de novo no escolhido fecha a faixa: a grade volta a ser só a grade.
      setEscolhida(null)
      acoes.irAoInicio()
      return
    }
    if (!mesmo) acoes.irAoInicio()
    if (escolhido === null) setInstante(via === 'teclado')
    setEscolhida(quadrado.itemIds)
    // Pelo teclado, o foco vai à ação que o Enter da tela grande escolhe (a principal que vale).
    if (via === 'teclado') acoes.focusNext.current = 'acao'
  }

  function fecharDetalhe() {
    setEscolhida(null)
    acoes.irAoInicio()
    focarDepois.current = 'quadrado'
  }

  function onTeclaNoQuadrado(event: ReactKeyboardEvent<HTMLButtonElement>, at: number) {
    const quadrado = quadrados[at]
    if (quadrado === undefined) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      escolher(quadrado, 'teclado')
      return
    }
    if (event.key === 'Escape' && escolhida !== null) {
      event.preventDefault()
      event.stopPropagation()
      fecharDetalhe()
      return
    }
    const proximo = gridMove(at, event.key, quadrados.length, event.ctrlKey || event.metaKey, colunas)
    if (proximo === null) return
    event.preventDefault()
    const alvo = quadrados[proximo]
    if (alvo === undefined) return
    setFoco(alvo.itemIds)
    botoes.current.get(chaveDe(alvo))?.focus()
  }

  // Esc dentro da faixa: fecha a pergunta aberta (o foco volta à ação); senão, a faixa.
  function onTeclaNoDetalhe(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (acoes.step.kind === 'idle') {
      fecharDetalhe()
      return
    }
    acoes.back()
  }

  // ARRASTAR AO MAPA: as casas até 1 da ficha dona da vaga, pela régua que o host confere de novo.
  const arrasto = useArrastoAoMapa({
    casasDe: (quadrado) => {
      if (mapa === undefined || mapa === null || onPedir === undefined) return null
      const ficha = donoDaVaga(personagens, quadrado.itemIds[0])
      const token = ficha === undefined ? undefined : mapa.tokens.find((t) => t.id === ficha.tokenId)
      return token === undefined ? null : { casas: casasParaSoltar(mapa, token), grid: mapa.grid }
    },
    onSoltar: (quadrado, casa) => soltarNaCasa(quadrado, casa),
    onLonge: () => acoes.avisar(SOLTE_PERTO),
  })

  /** O item arrastado cai na casa: a vaga inteira da ficha dona (a pilha vai toda; parte dela, pelo "Largar"). */
  function soltarNaCasa(quadrado: InventorySlot, casa: CasaDoMapa) {
    const vagaId = quadrado.itemIds[0]
    const ficha = donoDaVaga(personagens, vagaId)
    const daFicha = ficha?.slots.find((slot) => slot.itemIds.includes(vagaId ?? ''))
    if (onPedir === undefined || ficha === undefined || daFicha === undefined || vagaId === undefined) return
    const quantidade = quantosDaVaga(daFicha)
    acoes.pedir(
      onPedir({ type: 'mochila.soltar', tokenId: ficha.tokenId, vagaId, quantidade, col: casa.col, row: casa.row }),
      `Largando ${daFicha.nome}…`,
      fraseDoFeito('largar', daFicha.nome, quantidade),
    )
  }

  // Quantos quadrados cabem por fileira na largura da ficha (de 4 a 8): no painel largo a grade
  // ocupa a largura em vez de deixar um vão à direita, e 20 itens cabem em 3 fileiras.
  const secaoRef = useRef<HTMLElement>(null)
  const [colunas, setColunas] = useState(INVENTORY_COLUMNS)
  useLayoutEffect(() => {
    const secao = secaoRef.current
    if (secao === null || typeof ResizeObserver === 'undefined') return
    const medir = () => setColunas(colunasQueCabem(secao.clientWidth - MARGEM_DA_FICHA))
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(secao)
    return () => observador.disconnect()
  }, [])

  // A faixa abre embaixo da grade, que pode estar no pé do painel: rola até ela ficar à vista
  // (sem deslizar quando veio do teclado ou com movimento reduzido).
  const detalheRef = useRef<HTMLDivElement>(null)
  const chaveDoEscolhido = escolhido === null ? null : chaveDe(escolhido)
  useEffect(() => {
    const caixa = detalheRef.current
    if (chaveDoEscolhido === null || caixa === null || typeof caixa.scrollIntoView !== 'function') return
    const suave = !instante && !movimentoReduzido()
    caixa.scrollIntoView({ block: 'nearest', behavior: suave ? 'smooth' : 'auto' })
  }, [chaveDoEscolhido, acoes.step, instante])

  const linhas: InventorySlot[][] = []
  for (let at = 0; at < quadrados.length; at += colunas) linhas.push(quadrados.slice(at, at + colunas))

  return (
    <section ref={secaoRef} className="pp-section pp-bloco pp-comigo" aria-labelledby={headingId}>
      <div className="pp-comigo__topo">
        <h2 id={headingId} className="pp-heading">
          <span className="pp-bloco__med" aria-hidden="true">
            <IconeDoJogador nome="mochila" />
          </span>
          Inventário
        </h2>
        {moedas > 0 && (
          <span className="pp-comigo__bolsa">
            <span className="pp-comigo__bolsa-rotulo">Bolsa</span> <span className="pp-comigo__bolsa-valor">{moedas}</span>
            <span className="pp-sr-only"> {moedas === 1 ? 'moeda' : 'moedas'}</span>
          </span>
        )}
        {moedas > 0 && onPay !== undefined && (
          <button type="button" className="pp-button pp-comigo__pagar" aria-expanded={pagando} onClick={() => setPagando((atual) => !atual)}>
            Pagar a…
          </button>
        )}
        {onExpandir !== undefined && (
          <button
            type="button"
            className="pp-button pp-comigo__expandir"
            aria-label="Abrir o inventário"
            aria-haspopup="dialog"
            aria-keyshortcuts="I"
            title="Abrir o inventário (I)"
            // `detail` 0 = Enter/Espaço: quem veio pelo teclado não espera animação (como o botão de antes, na barra).
            onClick={(event) => onExpandir(event.detail === 0)}
          >
            <kbd className="pp-bag__key pp-comigo__tecla" aria-hidden="true">
              I
            </kbd>
            <IconeExpandir />
          </button>
        )}
      </div>
      {pagando && moedas > 0 && onPay !== undefined && (
        <PagarA
          moedas={moedas}
          colleagues={colleagues}
          onPay={(tokenId, quanto) => {
            setPagando(false)
            onPay(tokenId, quanto)
          }}
        />
      )}
      {quadrados.length === 0 ? (
        <p className="pp-empty">{moedas > 0 ? 'Nenhum item com você.' : 'Nada com você.'}</p>
      ) : (
        <div
          className="pp-comigo__grade"
          role="grid"
          aria-label="Itens com você"
          aria-describedby={escolhido === null ? undefined : detalheId}
          style={{ '--pp-comigo-colunas': colunas } as CSSProperties}
        >
          {linhas.map((linha, l) => (
            <div key={l} className="pp-comigo__linha" role="row">
              {linha.map((quadrado, c) => {
                const at = l * colunas + c
                const acesa = quadrado.luz?.acesa === true
                const chave = chaveDe(quadrado)
                return (
                  <div
                    key={chave}
                    role="gridcell"
                    aria-selected={escolhido !== null && chaveDe(escolhido) === chave}
                    className="pp-comigo__vaga"
                    data-acesa={acesa ? '' : undefined}
                    data-arrastando={arrasto.arrastando === quadrado.itemIds[0] ? '' : undefined}
                  >
                    <button
                      ref={(botao) => {
                        if (botao === null) botoes.current.delete(chave)
                        else botoes.current.set(chave, botao)
                      }}
                      type="button"
                      className="pp-comigo__quadrado"
                      tabIndex={at === indiceDoFoco ? 0 : -1}
                      title={quadrado.nome}
                      onClick={() => {
                        if (arrasto.engolirClique()) return
                        escolher(quadrado, 'toque')
                      }}
                      onPointerDown={(event) => arrasto.comecar(event, quadrado)}
                      onKeyDown={(event) => onTeclaNoQuadrado(event, at)}
                    >
                      {/* O desenho mora numa caixa fixa no meio do quadrado: imagem alta ou larga fica contida e centrada. */}
                      <span className="pp-comigo__arte" aria-hidden="true">
                        <ImagemOuGlifo slot={quadrado} className="pp-comigo__desenho" />
                      </span>
                      <span className="pp-sr-only">{slotLabel(quadrado)}</span>
                      {quadrado.quantidade > 1 && (
                        <span className="pp-comigo__qtd" aria-hidden="true">
                          {quadrado.quantidade}
                        </span>
                      )}
                      {/* ITEM QUE ILUMINA: aceso, a luz anda com a ficha (`lib/luzDoItem.ts`); o ponto morno diz de relance. */}
                      {acesa && <span className="pp-comigo__chama" aria-hidden="true" />}
                      {quadrado.equipado && (
                        <span className="pp-comigo__eq" aria-hidden="true">
                          E
                        </span>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
      {escolhido !== null && (
        <div
          ref={detalheRef}
          id={detalheId}
          role="group"
          aria-label={escolhido.nome}
          className="pp-comigo__detalhe"
          data-instante={instante ? '' : undefined}
          onKeyDown={onTeclaNoDetalhe}
        >
          <p className="pp-comigo__nome">
            <span className="pp-comigo__nome-texto">{escolhido.nome}</span>
            {escolhido.quantidade > 1 && <span className="pp-comigo__soma">×{escolhido.quantidade}</span>}
          </p>
          {acoes.props !== null && <Actions {...acoes.props} rotuloDoDar="Dar a…" />}
        </div>
      )}
      {/* Fora da faixa: o "Você largou…" fica à vista depois que o item sai da grade (e a faixa fecha com ele). */}
      <p className={acoes.erro ? 'pp-comigo__status pp-comigo__status--erro' : 'pp-comigo__status'} role="status" aria-live="polite">
        {acoes.statusText}
      </p>
      {arrasto.camada}
    </section>
  )
}

/** O quadrado na tela: a primeira vaga dele (única no mapa), que não muda quando o estado do item muda. */
function chaveDe(quadrado: InventorySlot | undefined): string {
  return quadrado?.itemIds[0] ?? quadrado?.key ?? ''
}

/** O quadrado tem alguma destas vagas. */
function temVaga(quadrado: InventorySlot, ids: readonly string[]): boolean {
  return quadrado.itemIds.some((id) => ids.includes(id))
}

/** A ficha DELE que carrega esta vaga. */
function donoDaVaga(personagens: readonly InventoryCharacter[], vagaId: string | undefined): InventoryCharacter | undefined {
  return vagaId === undefined ? undefined : personagens.find((ficha) => ficha.slots.some((slot) => slot.itemIds.includes(vagaId)))
}

/**
 * Sem as fichas da tela grande: uma ficha com o que ele carrega e os colegas do painel. O item de luz que
 * não está em `acendiveis` é de ficha emprestada (ajudante, NPC): vai numa segunda ficha, não editável,
 * e fica sem o "Acender", como na tela grande (o host recusaria).
 */
function fichasDasProps(items: CarriedItem[], colleagues: readonly BackpackColleague[], moedas: number, acendiveis: ReadonlyMap<string, string> | undefined): InventoryCharacter[] {
  const emprestado = (item: CarriedItem): boolean => item.luz !== undefined && acendiveis !== undefined && !acendiveis.has(item.id)
  const proprios = fichaDasProps('', items.filter((item) => !emprestado(item)), colleagues, moedas, true)
  const deOutra = items.filter(emprestado)
  return deOutra.length === 0 ? [proprios] : [proprios, fichaDasProps('emprestada', deOutra, colleagues, 0, false)]
}

function fichaDasProps(tokenId: string, items: CarriedItem[], colleagues: readonly BackpackColleague[], moedas: number, editable: boolean): InventoryCharacter {
  return {
    tokenId,
    name: '',
    photo: null,
    color: '',
    editable,
    condition: { kind: 'hidden' },
    conditions: [],
    condicoesProprias: [],
    slots: inventorySlots({ mochila: items }),
    moedas,
    colleagues: colleagues.map((colleague) => ({ tokenId: colleague.tokenId, name: colleague.name, payers: [] })),
    limiteDeArmas: null,
  }
}

/** Duas setas para fora, nos cantos: "abrir em tela grande". O traço fino dos ícones da barra. */
function IconeExpandir(): ReactNode {
  return (
    <svg className="pp-comigo__expandir-icone" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
    </svg>
  )
}

interface PagarAProps {
  moedas: number
  colleagues: BackpackColleague[]
  onPay: (toTokenId: string, moedas: number) => void
}

/**
 * O que o "Pagar a…" do cabeçalho abre: um campo de quantas moedas (começa
 * em 1) e um botão por colega encostado. Valor fora de 1..bolsa não oferece
 * colega; o colega cuja ficha encostada não tem o valor aparece sem botão,
 * dizendo quanto ela tem — o host recusaria.
 */
function PagarA({ moedas, colleagues, onPay }: PagarAProps) {
  const fieldId = useId()
  const [valor, setValor] = useState('1')
  const quanto = Number(valor)
  const valido = Number.isInteger(quanto) && quanto >= 1 && quanto <= moedas
  return (
    <div className="pp-troca__pagar pp-comigo__pagando">
      <label htmlFor={fieldId}>Quantas moedas</label>{' '}
      <input id={fieldId} type="number" inputMode="numeric" min={1} max={moedas} step={1} value={valor} onChange={(event) => setValor(event.target.value)} />
      {!valido ? (
        <p className="pp-empty" role="alert">
          Use um número inteiro de 1 a {moedas}
        </p>
      ) : colleagues.length === 0 ? (
        <p className="pp-empty">Ninguém encostado em você.</p>
      ) : (
        <ul className="pp-list" aria-label="Pagar a">
          {colleagues.map((colleague) => {
            const pagaDele = colleague.moedas ?? moedas
            return (
              <li key={colleague.tokenId}>
                {quanto > pagaDele ? (
                  <span className="pp-empty">
                    {colleague.name}: a sua ficha ao lado dele tem {moedasLabel(pagaDele)}
                  </span>
                ) : (
                  <button type="button" className="pp-button" aria-label={`Pagar ${moedasLabel(quanto)} a ${colleague.name}`} onClick={() => onPay(colleague.tokenId, quanto)}>
                    {colleague.name}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
