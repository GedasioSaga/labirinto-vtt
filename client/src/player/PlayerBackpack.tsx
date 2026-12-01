import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { quantidadeDe } from '../lib/items'
import { moedasLabel } from '../lib/troca'
import type { CarriedItem } from '../types/map'
import { emOrdemEstavel, quadradosDoComigo } from './comigo'
import { ImagemOuGlifo, slotLabel } from './DesenhoDoItem'
import { IconeDoJogador } from './IconeDoJogador'
import { INVENTORY_COLUMNS, gridMove, slotDescription, slotFallbackLine, type InventorySlot, type ItemTexts } from './inventario'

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

interface PlayerBackpackProps {
  /** O que as fichas do jogador carregam. */
  items: CarriedItem[]
  /** Fichas de colegas encostadas agora — as únicas a quem dá para passar um item. */
  colleagues: BackpackColleague[]
  onGive: (itemId: string, toTokenId: string) => void
  /** MOEDAS E TROCA: a bolsa que dá para pagar (a da ficha dele que mais tem). Ausente = zero. */
  moedas?: number
  /** "Pagar a…" um colega encostado. Ausente = sem o botão. */
  onPay?: (toTokenId: string, moedas: number) => void
  /**
   * ITEM QUE ILUMINA: as vagas que o jogador pode acender, pela ficha dona de
   * cada uma (vaga → ficha). Só as da ficha DELE (nunca a emprestada: o host
   * recusaria) e só item que ilumina. Ausente ou sem a vaga = sem o botão.
   */
  acendiveis?: ReadonlyMap<string, string>
  /** "Acender"/"Apagar": o mesmo `item.acender` do inventário e da ficha. */
  onAcender?: (tokenId: string, itemId: string, acesa: boolean) => void
  /** O "Ver": o texto que o mestre escreveu em cada item, a MESMA memória do inventário (`rememberItemTexts`). */
  itemTexts?: ItemTexts
}

/** Sem memória de textos: o "Ver" cai na linha do que dá para fazer com o item, como no inventário. */
const SEM_TEXTOS: ItemTexts = new Map()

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

/** O que está aberto embaixo do item escolhido: nada, os colegas do "Dar a…" ou o texto do "Ver". */
type Passo = 'nada' | 'dar' | 'ver'

/** Para onde o foco vai depois do próximo desenho (quem mudou a tela diz). */
type FocoDepois = 'acao' | 'quadrado' | 'dar' | 'ver'

/**
 * "Comigo": a mochila do jogador no painel, em GRADE DE ÍCONES (pedido do
 * dono, 01/12/2026). Um quadradinho por item, com o desenho (o mesmo do
 * inventário) e a quantidade no canto; o igual se junta ("Barra de Ouro ×2",
 * `quadradosDoComigo`). Tocar mostra o nome e só as ações que fazem sentido,
 * embaixo da grade: "Dar a…" (abre os colegas encostados; passa UM),
 * "Acender"/"Apagar" no item de luz da ficha dele e "Ver" (o texto do item).
 * A bolsa e o "Pagar a…" ficam no cabeçalho. As mensagens ao host são as de
 * sempre (`item.give`, `coins.give`, `item.acender`).
 *
 * Teclado: a grade é UMA parada do Tab; as setas andam (Home/End, Ctrl para
 * as pontas), Enter ou Espaço escolhe e leva às ações, Esc volta um passo.
 */
export function PlayerBackpack({ items, colleagues, onGive, moedas = 0, onPay, acendiveis, onAcender, itemTexts = SEM_TEXTOS }: PlayerBackpackProps) {
  const headingId = useId()
  const detalheId = useId()
  const [pagando, setPagando] = useState(false)
  // As vagas na ordem que a grade já mostrou: acender a tocha ou dar a primeira de duas Barras não troca ninguém de lugar.
  const ordem = useRef<readonly string[] | undefined>(undefined)
  const quadrados = useMemo(() => emOrdemEstavel(ordem.current, quadradosDoComigo(items)), [items])
  useEffect(() => {
    ordem.current = quadrados.flatMap((quadrado) => quadrado.itemIds)
  }, [quadrados])

  // O escolhido e o da parada do Tab são lembrados pelas VAGAS: o quadrado continua o mesmo
  // quando o estado dele muda (aceso, em uso) ou quando sai uma das vagas juntas.
  const [escolhida, setEscolhida] = useState<readonly string[] | null>(null)
  const [foco, setFoco] = useState<readonly string[] | null>(null)
  const [passo, setPasso] = useState<Passo>('nada')
  // Aberto pelo teclado: o detalhe entra sem movimento (resposta a tecla não anima).
  const [instante, setInstante] = useState(false)
  const escolhido = escolhida === null ? null : (quadrados.find((quadrado) => temVaga(quadrado, escolhida)) ?? null)
  const comFoco = foco ?? escolhida
  const indiceDoFoco = comFoco === null ? 0 : Math.max(0, quadrados.findIndex((quadrado) => temVaga(quadrado, comFoco)))

  const botoes = useRef(new Map<string, HTMLButtonElement>())
  const acaoRef = useRef<HTMLButtonElement>(null)
  const verRef = useRef<HTMLButtonElement>(null)
  const focarDepois = useRef<FocoDepois | null>(null)

  useEffect(() => {
    const alvo = focarDepois.current
    if (alvo === null) return
    focarDepois.current = null
    if (alvo === 'acao' || alvo === 'dar') acaoRef.current?.focus()
    else if (alvo === 'ver') verRef.current?.focus()
    else botoes.current.get(chaveDe(quadrados[indiceDoFoco]))?.focus()
  })

  // O item escolhido saiu da mochila (foi dado, o mestre tirou): o detalhe fecha, e o
  // foco que estava nele (e sumiu com ele) volta à grade em vez de cair no nada.
  useEffect(() => {
    if (escolhida === null || escolhido !== null) return
    setEscolhida(null)
    setPasso('nada')
    if (document.activeElement === null || document.activeElement === document.body) focarDepois.current = 'quadrado'
  }, [escolhida, escolhido])

  function escolher(quadrado: InventorySlot, via: 'toque' | 'teclado') {
    setFoco(quadrado.itemIds)
    const mesmo = escolhido !== null && chaveDe(escolhido) === chaveDe(quadrado)
    if (via === 'toque' && mesmo) {
      // Tocar de novo no escolhido fecha o detalhe: a grade volta a ser só a grade.
      setEscolhida(null)
      setPasso('nada')
      return
    }
    if (!mesmo) setPasso('nada')
    if (escolhido === null) setInstante(via === 'teclado')
    setEscolhida(quadrado.itemIds)
    if (via === 'teclado') focarDepois.current = 'acao'
  }

  function fecharDetalhe() {
    setEscolhida(null)
    setPasso('nada')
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

  // Esc dentro do detalhe: fecha o que o "Dar a…"/"Ver" abriu (o foco volta a quem abriu); senão, o detalhe.
  function onTeclaNoDetalhe(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (passo === 'nada') {
      fecharDetalhe()
      return
    }
    focarDepois.current = passo
    setPasso('nada')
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

  // O detalhe abre embaixo da grade, que pode estar no pé do painel: rola até ele ficar à vista
  // (sem deslizar quando veio do teclado ou com movimento reduzido).
  const detalheRef = useRef<HTMLDivElement>(null)
  const chaveDoEscolhido = escolhido === null ? null : chaveDe(escolhido)
  useEffect(() => {
    const caixa = detalheRef.current
    if (chaveDoEscolhido === null || caixa === null || typeof caixa.scrollIntoView !== 'function') return
    const suave = !instante && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    caixa.scrollIntoView({ block: 'nearest', behavior: suave ? 'smooth' : 'auto' })
  }, [chaveDoEscolhido, passo, instante])

  const linhas: InventorySlot[][] = []
  for (let at = 0; at < quadrados.length; at += colunas) linhas.push(quadrados.slice(at, at + colunas))

  return (
    <section ref={secaoRef} className="pp-section pp-bloco pp-comigo" aria-labelledby={headingId}>
      <div className="pp-comigo__topo">
        <h2 id={headingId} className="pp-heading">
          <span className="pp-bloco__med" aria-hidden="true">
            <IconeDoJogador nome="mochila" />
          </span>
          Comigo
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
                  <div key={chave} role="gridcell" aria-selected={escolhido !== null && chaveDe(escolhido) === chave} className="pp-comigo__vaga" data-acesa={acesa ? '' : undefined}>
                    <button
                      ref={(botao) => {
                        if (botao === null) botoes.current.delete(chave)
                        else botoes.current.set(chave, botao)
                      }}
                      type="button"
                      className="pp-comigo__quadrado"
                      tabIndex={at === indiceDoFoco ? 0 : -1}
                      title={quadrado.nome}
                      onClick={() => escolher(quadrado, 'toque')}
                      onKeyDown={(event) => onTeclaNoQuadrado(event, at)}
                    >
                      <ImagemOuGlifo slot={quadrado} className="pp-comigo__desenho" />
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
        <Detalhe
          id={detalheId}
          caixaRef={detalheRef}
          quadrado={escolhido}
          items={items}
          passo={passo}
          instante={instante}
          colleagues={colleagues}
          texto={textoDoVer(escolhido, itemTexts)}
          acaoRef={acaoRef}
          verRef={verRef}
          dono={escolhido.luz === undefined || onAcender === undefined ? undefined : acendiveis?.get(escolhido.luz.vagaId)}
          onPasso={(proximo) => setPasso((atual) => (atual === proximo ? 'nada' : proximo))}
          onGive={(tokenId) => {
            const primeiro = escolhido.itemIds[0]
            if (primeiro === undefined) return
            setPasso('nada')
            focarDepois.current = 'dar'
            onGive(primeiro, tokenId)
          }}
          onAcender={(tokenId, vagaId, acesa) => onAcender?.(tokenId, vagaId, acesa)}
          onKeyDown={onTeclaNoDetalhe}
        />
      )}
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

/** O "Ver": o texto do mestre (o do Acervo, ou o do pino que o jogador leu), senão o que dá para fazer com o item; e o efeito, quando há. */
function textoDoVer(quadrado: InventorySlot, itemTexts: ItemTexts): string {
  const texto = slotDescription(quadrado, itemTexts) ?? slotFallbackLine(quadrado)
  return quadrado.efeitoResumo === undefined ? texto : `${texto} ${quadrado.efeitoResumo}`
}

/** O que o "Dar a…" de um quadrado com mais de um passa: um só, ou a pilha da primeira vaga inteira. */
function dicaDoDar(quadrado: InventorySlot, items: readonly CarriedItem[]): string | null {
  const primeira = items.find((item) => item.id === quadrado.itemIds[0])
  const naVaga = primeira === undefined ? 1 : quantidadeDe(primeira)
  if (quadrado.quantidade <= 1) return null
  if (naVaga === quadrado.quantidade) return `Vão os ${naVaga} juntos.`
  return naVaga === 1 ? `Vai 1 de ${quadrado.quantidade}.` : `Vão ${naVaga} de ${quadrado.quantidade}.`
}

interface DetalheProps {
  id: string
  /** A caixa do detalhe, para rolar até ela quando abre no pé do painel. */
  caixaRef: RefObject<HTMLDivElement | null>
  quadrado: InventorySlot
  items: readonly CarriedItem[]
  passo: Passo
  instante: boolean
  colleagues: BackpackColleague[]
  texto: string
  acaoRef: RefObject<HTMLButtonElement | null>
  verRef: RefObject<HTMLButtonElement | null>
  /** A ficha DELE que leva o item de luz; ausente = sem "Acender" (não ilumina, ou é da emprestada). */
  dono: string | undefined
  onPasso: (passo: Exclude<Passo, 'nada'>) => void
  onGive: (toTokenId: string) => void
  onAcender: (tokenId: string, vagaId: string, acesa: boolean) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void
}

/** O item escolhido, embaixo da grade: o nome, a soma e só as ações que fazem sentido para ele. */
function Detalhe({ id, caixaRef, quadrado, items, passo, instante, colleagues, texto, acaoRef, verRef, dono, onPasso, onGive, onAcender, onKeyDown }: DetalheProps) {
  const luz = quadrado.luz
  const acesa = luz?.acesa === true
  const dica = dicaDoDar(quadrado, items)
  return (
    <div ref={caixaRef} id={id} role="group" aria-label={quadrado.nome} className="pp-comigo__detalhe" data-instante={instante ? '' : undefined} onKeyDown={onKeyDown}>
      <p className="pp-comigo__nome">
        <span className="pp-comigo__nome-texto">{quadrado.nome}</span>
        {quadrado.quantidade > 1 && <span className="pp-comigo__soma">×{quadrado.quantidade}</span>}
      </p>
      <div className="pp-comigo__acoes">
        <button ref={acaoRef} type="button" className="pp-button" aria-expanded={passo === 'dar'} onClick={() => onPasso('dar')}>
          Dar a…
        </button>
        {dono !== undefined && luz !== undefined && (
          <button
            type="button"
            className="pp-button"
            aria-label={`${acesa ? 'Apagar' : 'Acender'}: ${quadrado.nome}`}
            aria-pressed={acesa}
            onClick={() => onAcender(dono, luz.vagaId, !acesa)}
          >
            {acesa ? 'Apagar' : 'Acender'}
          </button>
        )}
        <button ref={verRef} type="button" className="pp-button" aria-expanded={passo === 'ver'} onClick={() => onPasso('ver')}>
          Ver
        </button>
      </div>
      {passo === 'dar' &&
        (colleagues.length === 0 ? (
          <p className="pp-empty pp-comigo__aberto">Ninguém encostado em você.</p>
        ) : (
          <div className="pp-comigo__aberto">
            {dica !== null && <p className="pp-comigo__dica">{dica}</p>}
            <ul className="pp-list pp-comigo__colegas" aria-label={`Dar ${quadrado.nome} a`}>
              {colleagues.map((colleague) => (
                <li key={colleague.tokenId}>
                  <button type="button" className="pp-button" onClick={() => onGive(colleague.tokenId)}>
                    {colleague.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      {passo === 'ver' && <p className="pp-comigo__texto pp-comigo__aberto">{texto}</p>}
    </div>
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
