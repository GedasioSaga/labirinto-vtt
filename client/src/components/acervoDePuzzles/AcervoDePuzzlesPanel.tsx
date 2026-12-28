import { startTransition, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { escolherImagemDoItem, imagemDoItemDoBlob } from '../../lib/imagemDoItem'
import { cartaoCasa, grupoCasa, naOrdem, pecasQueCasam, placaQueEntra, type CartaoDoPuzzle, type GrupoDePecas, type OrdemDosPuzzles, type PecaAchada } from '../../puzzles/acervo/agrupar'
import type { PecaAPor } from '../../puzzles/acervo/espalhar'
import type { FichaComMochila } from '../../puzzles/acervo/ondeEsta'
import { urlDaPeca } from '../../puzzles/arte/pecas'
import { PECAS_DESENHADAS } from '../../puzzles/padroes'
import type { IdDaPecaDesenhada } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useAcervoDePuzzlesStore } from '../../stores/acervoDePuzzlesStore'
import { useArrastoDoAcervoDeItens, type Avaliacao } from '../arrastoDoAcervoDeItens'
import { CampoDeBusca, ehAtalhoDaBusca, palavrasDaBusca } from '../BuscaDoAcervoDeItens'
import type { AcervoDeItensPanelProps } from '../AcervoDeItensPanel'
import { Botao } from '../grimorio/Botao'
import { ChevronDownIcon } from '../icons'
import { ItemDoCatalogoDialog } from '../ItemDoCatalogoDialog'
import { ArteDoPuzzle } from './ArteDoPuzzle'
import { contar, contaDasPecas, ondeOPuzzleEsta } from './frases'
import { JogosDaFigura } from './JogosDaFigura'
import { useOsPuzzles } from './osPuzzles'
import { PecaNaLinha, type AcoesDaPeca } from './PecaNaLinha'
import { PuzzleAberto } from './PuzzleAberto'
import { avisarSaida } from './limpezaDosJogos'
import { guardarDesenhada } from './trazerDeVolta'
import './acervoDePuzzles.css'

/**
 * A ABA PUZZLES DO ACERVO (pedido do dono de 26/12/2026: "as peças do puzzles são tantas que eu fico perdido eu não sei
 * qual puzzle é qual"). Um cartão por puzzle, com a imagem dele pronto, quantas peças e em que mapa está; aberto, as
 * peças na ordem de encaixe, com o nome inteiro e onde está cada uma. As que servem a vários puzzles (brasões, joias,
 * chaves) ficam em grupos no fim. O agrupamento é de `puzzles/acervo/agrupar.ts`; nada aqui se grava, e nada vai ao
 * jogador.
 */
export interface AcervoDePuzzlesPanelProps extends Pick<AcervoDeItensPanelProps, 'alvos' | 'onDar' | 'onErro' | 'onSoltarNoMapa' | 'onPorNoCentro'> {
  /** As fichas da mesa, para dizer na mochila de quem a peça está. */
  fichas: readonly FichaComMochila[]
  /** Todas as peças de uma vez, em volta do centro da vista; devolve quantas entraram, `null` sem mapa. */
  onPorPecas: (pecas: readonly PecaAPor[], escondidas: boolean) => number | null
}

const ORDENS: readonly { valor: OrdemDosPuzzles; rotulo: string }[] = [
  { valor: 'aqui', rotulo: 'Neste mapa primeiro' },
  { valor: 'nome', rotulo: 'Nome (A–Z)' },
  { valor: 'recente', rotulo: 'Mais recente' },
]
const SEM_ALVO: Avaliacao = { t: 'ja-esta', texto: '' }
const nada = () => undefined
/** Quantos cartões cada parte desenha de saída: os outros entram em seguida, sem travar a abertura (60 puzzles davam 0,3 s). */
const PRIMEIROS_CARTOES = 8
/** Quantas peças a busca mostra de saída, para os puzzles não irem parar longe; as outras entram no botão. */
const PRIMEIRAS_PECAS = 8

export function AcervoDePuzzlesPanel({ alvos, onDar, onErro, onSoltarNoMapa, onPorNoCentro, fichas, onPorPecas }: AcervoDePuzzlesPanelProps) {
  const tituloId = useId()
  const raizRef = useRef<HTMLElement>(null)
  const buscaRef = useRef<HTMLInputElement>(null)
  /** O cartão de onde se entrou: o foco volta a ele. */
  const voltarAoCartao = useRef<string | null>(null)
  const puzzles = useOsPuzzles(fichas)
  const { busca, ordem, aberto, dentroDe, lendoMapas, buscar, ordenar, abrir } = useAcervoDePuzzlesStore()
  const aviso = useAcervoDeItensStore((estado) => estado.aviso)
  const categorias = useAcervoDeItensStore((estado) => estado.categorias)
  const itens = useAcervoDeItensStore((estado) => estado.itens)
  const [itemAberto, setItemAberto] = useState<string | null>(null)
  const erro = (mensagem: string) => onErro?.(mensagem)

  const arrasto = useArrastoDoAcervoDeItens({ raiz: raizRef, podeOrganizar: false, soltarNoMapa: onSoltarNoMapa, avaliar: () => SEM_ALVO, soltarNaPasta: nada, abrirAoParar: nada })
  const acoes: AcoesDaPeca = {
    abrir: (item) => setItemAberto(item.id),
    arrastar: (evento, item) => arrasto.comecar(evento, { tipo: 'item', item }),
    engolirClique: arrasto.engolirClique,
    porNoCentro: onPorNoCentro,
  }

  const palavras = useMemo(() => palavrasDaBusca(busca), [busca])
  const buscando = palavras.length > 0
  const todos = useMemo(() => [...puzzles.montados, ...puzzles.semPeca, ...puzzles.orfaos, ...puzzles.prontos], [puzzles])
  const figura = dentroDe === null ? undefined : todos.find((cartao) => cartao.id === dentroDe)
  const cartaoAberto = aberto === null ? undefined : (figura?.jogos?.find((jogo) => jogo.id === aberto) ?? todos.find((cartao) => cartao.id === aberto))
  const item = itemAberto === null ? undefined : itens.find((candidato) => candidato.id === itemAberto)

  const voltar = () => {
    voltarAoCartao.current = aberto
    abrir(figura?.id ?? null)
  }
  // O cartão aberto acabou (os jogos dele saíram do acervo): a lista volta, e o foco não se perde com o botão que sumiu.
  const sumiu = aberto !== null && cartaoAberto === undefined
  useEffect(() => {
    if (!sumiu) return
    abrir(null)
    buscaRef.current?.focus()
  }, [sumiu, abrir])

  const tecla = (evento: KeyboardEvent<HTMLElement>) => {
    if (!(evento.target instanceof Node) || !evento.currentTarget.contains(evento.target)) return
    if (buscaRef.current === null || !ehAtalhoDaBusca(evento)) return
    // O Ctrl+F não abre a busca da página, e o "/" não vira texto.
    evento.preventDefault()
    evento.stopPropagation()
    buscaRef.current.focus()
    buscaRef.current.select()
  }

  // No painel pronto, a placa apagada dá lugar a outra da mesma arte: sem dizer, parecia que nada tinha saído.
  const apagar = async (apagado: ItemDoCatalogo) => {
    const entra = cartaoAberto === undefined ? null : placaQueEntra(cartaoAberto, apagado.id)
    const desfazer = await useAcervoDeItensStore.getState().apagarItens(new Set([apagado.id]))
    avisarSaida(`“${apagado.nome}” saiu do acervo.${entra === null ? '' : ` “${entra.nome}” entrou no lugar dela neste painel.`}`, desfazer, erro)
  }

  const janelaDoItem = item !== undefined && (
    <ItemDoCatalogoDialog
      key={item.id}
      item={item}
      novo={false}
      categorias={categorias}
      alvos={alvos}
      onSalvar={(salvo: ItemDoCatalogo) => useAcervoDeItensStore.getState().salvarItem(salvo)}
      onApagar={() => apagar(item)}
      onDar={(alvo, quantidade) => onDar(item, alvo, quantidade)}
      onClose={() => setItemAberto(null)}
      imagemDoBlob={imagemDoItemDoBlob}
      escolherImagem={escolherImagemDoItem}
    />
  )

  if (cartaoAberto?.jogos !== undefined) {
    return (
      <section className="lb-section pza" ref={raizRef} aria-label="Jogos de peças de uma figura">
        <JogosDaFigura key={cartaoAberto.id} cartao={cartaoAberto} fichas={fichas} focoNo={voltarAoCartao} onErro={erro} onVoltar={voltar} />
      </section>
    )
  }
  if (cartaoAberto !== undefined) {
    return (
      <section className="lb-section pza" ref={raizRef} aria-label="Puzzle aberto">
        <PuzzleAberto key={cartaoAberto.id} cartao={cartaoAberto} acoes={acoes} porNoMapa={onPorPecas} onErro={erro} onVoltar={voltar} voltaPara={figura?.nome} />
        {janelaDoItem}
        {arrasto.fantasma}
      </section>
    )
  }

  return (
    <section className="lb-section pza" ref={raizRef} aria-labelledby={tituloId} onKeyDown={tecla}>
      <h2 id={tituloId} className="lb-eyebrow">
        Puzzles
      </h2>
      <div className="lb-acervo__busca" role="search">
        <CampoDeBusca
          campoRef={buscaRef}
          inicial={busca}
          nome="Buscar puzzle"
          placeholder="Buscar puzzle, peça, mapa"
          dica="Busca no nome do puzzle, das peças e do mapa (Ctrl+F ou /, com o foco no acervo)"
          onMudar={buscar}
          onDescer={() => focarNoPrimeiro(raizRef)}
        />
      </div>
      <label className="lb-itens__ordem">
        <span className="lb-label">Ordenar</span>
        <select className="lb-input" value={ordem} onChange={(evento) => ordenar(ORDENS.find(({ valor }) => valor === evento.target.value)?.valor ?? 'aqui')}>
          {ORDENS.map(({ valor, rotulo }) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </select>
      </label>
      {aviso !== null && (
        <p className="lb-acervo__aviso" role="status">
          {aviso}
        </p>
      )}
      <Lista puzzles={puzzles} palavras={palavras} busca={busca} ordem={ordem} lendoMapas={lendoMapas} acoes={acoes} buscando={buscando} focoNo={voltarAoCartao} onErro={erro} />
      {janelaDoItem}
      {arrasto.fantasma}
    </section>
  )
}

function focarNoPrimeiro(raiz: RefObject<HTMLElement | null>): boolean {
  const primeiro = raiz.current?.querySelector<HTMLElement>('.pza-cartao, .pza-peca__abrir')
  primeiro?.focus()
  return primeiro != null
}

interface PropsDaLista {
  puzzles: ReturnType<typeof useOsPuzzles>
  palavras: readonly string[]
  busca: string
  ordem: OrdemDosPuzzles
  buscando: boolean
  lendoMapas: boolean
  acoes: AcoesDaPeca
  focoNo: RefObject<string | null>
  onErro: (mensagem: string) => void
}

function Lista({ puzzles, palavras, busca, ordem, buscando, lendoMapas, acoes, focoNo, onErro }: PropsDaLista) {
  const que = (cartoes: readonly CartaoDoPuzzle[]) => naOrdem(cartoes.filter((cartao) => cartaoCasa(cartao, palavras)), ordem)
  const montados = que(puzzles.montados)
  const semPeca = que(puzzles.semPeca)
  const orfaos = que(puzzles.orfaos)
  const prontos = que(puzzles.prontos)
  const prontosComPeca = prontos.filter((cartao) => cartao.recente >= 0)
  const prontosSemPeca = prontos.filter((cartao) => cartao.recente < 0)
  const grupos = puzzles.grupos.flatMap((grupo) => grupoCasa(grupo, palavras) ?? [])
  const noMapa = (onde: (cartao: CartaoDoPuzzle) => boolean) => montados.filter(onde)
  const aqui = (cartao: CartaoDoPuzzle) => cartao.mapas.some((mapa) => mapa.aqui)
  const secoes: { titulo: string; cartoes: readonly CartaoDoPuzzle[] }[] =
    ordem === 'aqui'
      ? [
          { titulo: 'Neste mapa', cartoes: noMapa(aqui) },
          { titulo: 'Em outros mapas', cartoes: noMapa((cartao) => cartao.mapas.length > 0 && !aqui(cartao)) },
          { titulo: 'Meus puzzles, ainda fora dos mapas', cartoes: noMapa((cartao) => cartao.mapas.length === 0) },
          { titulo: 'Peças sem puzzle', cartoes: orfaos },
        ]
      : [{ titulo: 'Seus puzzles', cartoes: que([...puzzles.montados, ...puzzles.orfaos]) }]
  const puzzlesAchados = [...montados, ...semPeca, ...orfaos, ...prontos]
  // Quem busca uma peça quer a peça: as que casam vêm soltas, antes dos puzzles, e cada uma sai uma vez. Do grupo sobram os desenhos ainda fora do acervo.
  const deVarios = !buscando ? [] : grupos.flatMap((grupo) => grupo.pecas.map((peca) => ({ peca, de: grupo.nome })))
  const idsDeVarios = new Set(deVarios.map(({ peca }) => peca.itemId))
  const pecas = [...pecasQueCasam(puzzlesAchados, palavras).filter(({ peca }) => !idsDeVarios.has(peca.itemId)), ...deVarios]
  const gruposNaLista: readonly GrupoDePecas[] = !buscando ? grupos : grupos.flatMap((grupo) => (grupo.desenhos.length === 0 ? [] : [{ ...grupo, pecas: [] }]))
  const pecasAchadas = pecas.length + gruposNaLista.reduce((soma, { desenhos }) => soma + desenhos.length, 0)
  const nadaSeu = puzzles.montados.length + puzzles.orfaos.length + puzzles.semPeca.length === 0
  const contas = [...(pecasAchadas === 0 ? [] : [contar(pecasAchadas, 'peça', 'peças')]), ...(puzzlesAchados.length === 0 ? [] : [contar(puzzlesAchados.length, 'puzzle', 'puzzles')])]
  const resultado = !buscando ? '' : contas.length === 0 ? `Nada com “${busca.trim()}”.` : contas.join(' e ')
  const prontosARecolher = buscando ? [] : prontosSemPeca

  return (
    <>
      {/* Sempre montado: o leitor de tela só anuncia um `status` que já estava na página. */}
      <p className="lb-acervo__resultado" role="status">
        {resultado}
      </p>
      {nadaSeu && !buscando && <p className="gr-nota">Nenhum puzzle montado ainda. Escolha uma arte em “Prontos para usar” e toque em “Abrir o puzzle”.</p>}
      {pecas.length > 0 && <PecasAchadas key={busca} pecas={pecas} acoes={acoes} />}
      {secoes.map(({ titulo, cartoes }) => (
        <Secao key={titulo} titulo={titulo}>
          {cartoes.length === 0 ? null : <Cartoes cartoes={cartoes} focoNo={focoNo} />}
        </Secao>
      ))}
      {lendoMapas && <p className="gr-nota">Procurando puzzles nos outros mapas…</p>}
      {semPeca.length > 0 && (
        <Recolhivel id="sem-peca" titulo={contar(semPeca.length, 'puzzle não pede peça', 'puzzles não pedem peça')} sempreAberto={buscando}>
          <Cartoes cartoes={semPeca} focoNo={focoNo} />
        </Recolhivel>
      )}
      <Secao titulo="Prontos para usar">
        {prontos.length === 0 ? null : (
          <>
            <Cartoes cartoes={buscando ? prontos : prontosComPeca} focoNo={focoNo} />
            {prontosARecolher.length > 0 && (
              <Recolhivel id="prontos" titulo={`Mais ${contar(prontosARecolher.length, 'arte do programa', 'artes do programa')}`} sempreAberto={nadaSeu && prontosComPeca.length === 0}>
                <Cartoes cartoes={prontosARecolher} focoNo={focoNo} />
              </Recolhivel>
            )}
          </>
        )}
      </Secao>
      <Secao titulo="Peças que servem a vários puzzles">
        {gruposNaLista.length === 0 ? null : gruposNaLista.map((grupo) => <Grupo key={grupo.id} grupo={grupo} aberto={buscando} acoes={acoes} onErro={onErro} />)}
      </Secao>
    </>
  )
}

function PecasAchadas({ pecas, acoes }: { pecas: readonly PecaAchada[]; acoes: AcoesDaPeca }) {
  const [todas, setTodas] = useState(false)
  const sobram = todas ? 0 : pecas.length - PRIMEIRAS_PECAS
  return (
    <Secao titulo="Peças">
      <ul className="pza-pecas">
        {(todas ? pecas : pecas.slice(0, PRIMEIRAS_PECAS)).map(({ peca, de }) => (
          <PecaNaLinha key={peca.itemId} peca={peca} de={de} acoes={acoes} />
        ))}
      </ul>
      {sobram > 0 && (
        <Botao tamanho="p" variante="fantasma" onClick={() => setTodas(true)}>
          Mostrar mais {contar(sobram, 'peça', 'peças')}
        </Botao>
      )}
    </Secao>
  )
}

/** Um título e o que há nele; sem nada, nem o título aparece. */
function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  if (children === null) return null
  return (
    <section className="pza-secao" aria-labelledby={id}>
      <h3 id={id} className="pza-titulo">
        {titulo}
      </h3>
      {children}
    </section>
  )
}

function Cartoes({ cartoes, focoNo }: { cartoes: readonly CartaoDoPuzzle[]; focoNo: RefObject<string | null> }) {
  const idBase = useId()
  const [todos, setTodos] = useState(false)
  useEffect(() => startTransition(() => setTodos(true)), [])
  return (
    <ul className="pza-cartoes">
      {(todos ? cartoes : cartoes.slice(0, PRIMEIROS_CARTOES)).map((cartao, i) => (
        <li key={cartao.id}>
          <button
            type="button"
            className="pza-cartao"
            // Voltando de um puzzle aberto, o foco (e a rolagem) cai no cartão dele.
            ref={(botao) => {
              if (botao === null || focoNo.current !== cartao.id) return
              focoNo.current = null
              botao.focus()
            }}
            onClick={() => useAcervoDePuzzlesStore.getState().abrir(cartao.id)}
          >
            <ArteDoPuzzle cartao={cartao} prefixo={`${idBase}${i}`} />
            <span className="pza-cartao__texto">
              <span className="pza-cartao__nome">{cartao.nome}</span>
              <span className="pza-cartao__conta">{contaDasPecas(cartao)}</span>
              <span className="pza-cartao__onde">{ondeOPuzzleEsta(cartao)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Uma parte que abre e fecha; na busca fica aberta, sem mexer no que o mestre deixou. */
function Recolhivel({ id, titulo, conta, sempreAberto, children }: { id: string; titulo: string; conta?: number; sempreAberto: boolean; children: ReactNode }) {
  const corpo = useId()
  const aberta = useAcervoDePuzzlesStore((estado) => estado.abertas.has(id)) || sempreAberto
  return (
    <div className="pza-parte">
      <button type="button" className="pza-parte__topo" aria-expanded={aberta} aria-controls={aberta ? corpo : undefined} disabled={sempreAberto} onClick={() => useAcervoDePuzzlesStore.getState().alternar(id)}>
        <ChevronDownIcon size={14} />
        <span className="pza-parte__nome">{titulo}</span>
        {conta !== undefined && <span className="pza-parte__conta">{conta}</span>}
      </button>
      {aberta && (
        <div id={corpo} className="pza-parte__corpo">
          {children}
        </div>
      )}
    </div>
  )
}

function Grupo({ grupo, aberto, acoes, onErro }: { grupo: GrupoDePecas; aberto: boolean; acoes: AcoesDaPeca; onErro: (mensagem: string) => void }) {
  // Na busca as peças dele já saíram na lista de cima, e o que sobra aqui são os desenhos: a conta diria 0.
  return (
    <Recolhivel id={`grupo-${grupo.id}`} titulo={grupo.nome} conta={aberto ? undefined : grupo.pecas.length} sempreAberto={aberto}>
      {grupo.pecas.length > 0 && (
        <ul className="pza-pecas">
          {grupo.pecas.map((peca) => (
            <PecaNaLinha key={peca.itemId} peca={peca} acoes={acoes} />
          ))}
        </ul>
      )}
      {grupo.desenhos.length > 0 && (
        <>
          <p className="gr-nota">Do programa, ainda fora do acervo. Toque para guardar.</p>
          <ul className="pza-desenhos">
            {grupo.desenhos.map((desenho) => (
              <Desenho key={desenho} desenho={desenho} onErro={onErro} />
            ))}
          </ul>
        </>
      )}
    </Recolhivel>
  )
}

function Desenho({ desenho, onErro }: { desenho: IdDaPecaDesenhada; onErro: (mensagem: string) => void }) {
  const [guardando, setGuardando] = useState(false)
  const { nome } = PECAS_DESENHADAS[desenho]
  const guardar = async () => {
    setGuardando(true)
    try {
      await guardarDesenhada(desenho)
    } catch (erro) {
      onErro(erro instanceof Error ? erro.message : String(erro))
      setGuardando(false)
    }
  }
  return (
    <li>
      <button type="button" className="pza-desenho" aria-label={`Guardar ${nome} no acervo`} aria-busy={guardando} disabled={guardando} onClick={() => void guardar()}>
        <img src={urlDaPeca(desenho)} alt="" draggable={false} />
        <span>{nome}</span>
      </button>
    </li>
  )
}
