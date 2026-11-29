import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type KeyboardEvent } from 'react'
import { catalogoDeCondicoes } from '../../lib/condicoes/catalogo'
import { entraNaBatalha } from '../../lib/livros/combate'
import { lerSaude } from '../../lib/livros/saude'
import { MOTOR_DRAGON_BALL, motorDoSistema } from '../../lib/motores'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { consertarItensAoAbrir } from '../../stores/itensNaFonte'
import { useCatalogoStore } from '../../stores/catalogoStore'
import { useCondicoesPropriasStore } from '../../stores/condicoesPropriasStore'
import { useIaStore } from '../../stores/iaStore'
import { useMundoDoLivroStore, usePersonagensDoMundo, type AbaDoMundo } from '../../stores/mundoDoLivroStore'
import { sistemaPorId, useRpgStore } from '../../stores/rpgStore'
import { IconeDaIa } from '../ia/icones'
import { ID_DO_TEXTO_DA_IA, PainelDaIa } from '../ia/PainelDaIa'
import { usePastaDoMundo } from './comum'
import { GavetaDaFicha } from './GavetaDaFicha'
import { IconeDoMundo, type NomeDoIconeDoMundo } from './icones'
import { PaginaAnotacoes } from './PaginaAnotacoes'
import { PaginaComparar } from './PaginaComparar'
import { PaginaItens } from './PaginaItens'
import { PaginaCondicoes } from './PaginaCondicoes'
import { TIPOS_DA_PAGINA } from '../../lib/livros/paginasDaBiblioteca'
import { PaginaJogadores } from './PaginaJogadores'
import { PaginaNpcs } from './PaginaNpcs'
import { PaginaSaude } from './PaginaSaude'
import '../FichaDePersonagem.css'
import './mundo.css'

/**
 * O MUNDO DE UM LIVRO DE REGRAS (M1, docs/planos/livros-de-regras-plano.md
 * §3): marcadores à esquerda, a página no meio e, desde a M4, o Assistente do
 * mestre na coluna da direita (components/ia/; em janela estreita vira gaveta
 * por cima da página). Lê o que está aberto em `useMundoDoLivroStore` e as fichas por
 * `usePersonagensDoMundo`; abre pela tela inicial (dentro da `LivrosScreen`)
 * ou por cima do editor (atalho no livro do mestre), em camada própria.
 * Porte fiel do protótipo aprovado (docs/design/livros-de-regras/).
 */
export interface MundoDoLivroProps {
  /** "Fechar" e Esc: quem montou decide para onde volta (a escolha do sistema, ou o mapa). */
  onFechar: () => void
}

/** Na ordem do protótipo (os capítulos do livro); a Arena de testes, que é ferramenta e não capítulo, fica por último. */
const MARCADORES: readonly { aba: AbaDoMundo; rotulo: string; icone: NomeDoIconeDoMundo }[] = [
  { aba: 'jogadores', rotulo: 'Jogadores', icone: 'jogadores' },
  { aba: 'npcs', rotulo: 'NPCs de combate', icone: 'npc' },
  { aba: 'comparar', rotulo: 'Comparar e balancear', icone: 'balanca' },
  { aba: 'saude', rotulo: 'Saúde da ficha', icone: 'saude' },
  // Fase 1 (docs/design/habilidades/SISTEMA.md §7): o antigo 'Itens e habilidades' virou duas páginas.
  { aba: 'itens', rotulo: 'Itens', icone: 'itens' },
  { aba: 'habilidades', rotulo: 'Habilidades', icone: 'habilidades' },
  // Itens refeitos (E4b): o catálogo de condições, quem está com cada uma e o Pôr condição.
  { aba: 'condicoes', rotulo: 'Condições', icone: 'condicoes' },
  { aba: 'anotacoes', rotulo: 'Anotações', icone: 'nota' },
  { aba: 'arena', rotulo: 'Arena de testes', icone: 'boneco' },
]

/**
 * A Arena de testes (docs/planos/batalha-arena-de-testes-plano.md) entra em
 * pedaço próprio: o palco Pixi dela e a batalha da arena só carregam quando o
 * marcador abre, sem pesar na abertura do editor.
 */
const PaginaArena = lazy(() => import('../arena/PaginaArena').then((modulo) => ({ default: modulo.PaginaArena })))

/** O Comparar do Dragon Ball (components/dbt/mundo/) só baixa quando um mundo dele abre: o do One Piece nunca carrega. */
const CompararDBT = lazy(() => import('../dbt/mundo/CompararDBT').then((modulo) => ({ default: modulo.CompararDBT })))

/** A Arena de testes do Dragon Ball (components/dbt/arena/, motor próprio), no mesmo marcador: só baixa no mundo dele. */
const PaginaArenaDBT = lazy(() => import('../dbt/arena/PaginaArenaDBT').then((modulo) => ({ default: modulo.PaginaArenaDBT })))

/** A camada cheia da luta da arena (One Piece ou Dragon Ball): com ela aberta, o Esc não fecha o mundo atrás (ver `TelaDaArena`). */
const SELETOR_DA_ARENA = '.ar-tela, .dba-tela'

const ABAS_SO_DO_MOTOR_PADRAO: readonly AbaDoMundo[] = ['saude', 'itens', 'habilidades', 'condicoes']

const idDaAba = (aba: AbaDoMundo): string => `mu-aba-${aba}`
const ID_DA_PAGINA = 'mu-pagina'

export function MundoDoLivro({ onFechar }: MundoDoLivroProps) {
  const aberto = useMundoDoLivroStore((state) => state.aberto)
  const aba = useMundoDoLivroStore((state) => state.aba)
  const erro = useMundoDoLivroStore((state) => state.erro)
  const comparando = useMundoDoLivroStore((state) => state.comparar.length)
  const personagens = usePersonagensDoMundo()
  const biblioteca = useRpgStore((state) => state.biblioteca)
  const bibliotecaLida = useRpgStore((state) => state.bibliotecaLida)
  const pasta = usePastaDoMundo(aberto?.pastaId)
  const sistema = aberto === null ? undefined : sistemaPorId(biblioteca, aberto.sistemaId)
  const dragonBall = motorDoSistema(sistema) === MOTOR_DRAGON_BALL
  /**
   * Saúde da ficha e Itens e habilidades leem os campos do motor padrão (One
   * Piece): no Dragon Ball os marcadores somem (NPCs, Comparar e a Arena de
   * testes têm versão própria).
   */
  const marcadores = dragonBall ? MARCADORES.filter((marcador) => !ABAS_SO_DO_MOTOR_PADRAO.includes(marcador.aba)) : MARCADORES
  /** As entradas do catálogo deste livro (para o número do marcador Itens); `null` = o catálogo deste livro ainda não abriu. */
  const catalogoDoLivro = useCatalogoStore((state) => (aberto !== null && state.sistemaId === aberto.sistemaId ? state.itens : null))
  /** As habilidades do mestre e as do livro (perícias, vantagens, desvantagens): o número do marcador Habilidades. */
  const habilidadesNoCatalogo = useCatalogoStore((state) =>
    aberto !== null && state.sistemaId === aberto.sistemaId ? state.itens.filter((item) => TIPOS_DA_PAGINA.habilidades.includes(item.tipo)).length + state.doLivro.length : null,
  )
  /** As coisas do Acervo do app, que a página Itens lista junto (Fase 1). */
  const doAcervo = useAcervoDeItensStore((state) => state.itens)
  /** O número do marcador Condições: o da lista da página (`catalogoDeCondicoes`, as de fábrica e as criadas). */
  const criadas = useCondicoesPropriasStore((state) => state.catalogo)
  const condicoesNoCatalogo = useMemo(() => catalogoDeCondicoes(criadas).length, [criadas])
  /**
   * O número do marcador Itens: o mesmo da lista. A arma ou o item do livro ligado a uma coisa do Acervo é a
   * mesma coisa (`semARegraRepetida`): conta uma vez, pela do Acervo.
   */
  const itensNaPagina = useMemo(() => {
    if (catalogoDoLivro === null) return null
    const idsDoAcervo = new Set(doAcervo.map((coisa) => coisa.id))
    const soltas = catalogoDoLivro.filter((entrada) => TIPOS_DA_PAGINA.itens.includes(entrada.tipo) && (entrada.acervoId === undefined || !idsDoAcervo.has(entrada.acervoId)))
    return soltas.length + doAcervo.length
  }, [catalogoDoLivro, doAcervo])
  /** Quantos campos a batalha não lê (o número do marcador Saúde da ficha, em latão quando há). */
  const naoLidos = useMemo(
    () => (personagens === null || sistema === undefined || dragonBall ? null : lerSaude(personagens, sistema).achados.filter((achado) => achado.leitura.estado === 'naoLe').length),
    [personagens, sistema, dragonBall],
  )
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const marcadoresRef = useRef<HTMLDivElement>(null)
  const fitaRef = useRef<HTMLSpanElement>(null)
  const fitaPosta = useRef(false)
  /** A troca veio das setas: a fita pula sem deslizar (movimento em ação de teclado só atrasa). */
  const trocaPeloTeclado = useRef(false)
  const iaAberta = useIaStore((state) => state.aberta)
  const abrirIaRef = useRef<HTMLButtonElement>(null)
  const iaAbertaAntes = useRef(iaAberta)

  useEffect(() => {
    void useRpgStore.getState().carregarBiblioteca()
    tituloRef.current?.focus()
  }, [])

  // O catálogo do livro abre com o mundo (o número do marcador já aparece); a página Itens usa o mesmo.
  useEffect(() => {
    if (sistema !== undefined && useCatalogoStore.getState().sistemaId !== sistema.id) void useCatalogoStore.getState().abrir(sistema)
  }, [sistema])

  // O Acervo de itens também (a página Itens o lista): é do app, e o mundo aberto pela tela inicial ainda não o leu.
  useEffect(() => {
    if (!useAcervoDeItensStore.getState().podeGravar) void useAcervoDeItensStore.getState().recarregar()
  }, [])

  // A cópia da arma no cartão da aba Armas não é mais consertada ao abrir: o Atacar lê a mochila (ITENS REFEITOS E6a, E7).
  const pastaLida = useMundoDoLivroStore((state) => state.daPasta !== null)

  // Itens numa fonte só (F6): com a pasta e o Acervo lidos, a cópia de item ligada que divergiu volta ao Acervo (uma vez por abertura).
  const acervoLido = useAcervoDeItensStore((state) => state.podeGravar)
  useEffect(() => {
    if (pastaLida && acervoLido) void consertarItensAoAbrir()
  }, [pastaLida, acervoLido])

  // A fita de latão vai até o marcador aberto: a primeira vez sem deslizar, depois a cada troca (e se a lombada encolher).
  useLayoutEffect(() => {
    const colocar = (animar: boolean): boolean => {
      const fita = fitaRef.current
      const marcador = marcadoresRef.current?.querySelector<HTMLElement>(`#${idDaAba(aba)}`)
      if (fita === null || marcador === null || marcador === undefined) return false
      fita.classList.toggle('mu-fita--parada', !animar)
      fita.style.transform = `translateY(${marcador.offsetTop}px)`
      fita.style.height = `${marcador.offsetHeight}px`
      return true
    }
    if (colocar(fitaPosta.current && !trocaPeloTeclado.current)) fitaPosta.current = true
    trocaPeloTeclado.current = false
    const aoRedimensionar = () => colocar(false)
    window.addEventListener('resize', aoRedimensionar)
    return () => window.removeEventListener('resize', aoRedimensionar)
  }, [aba])

  // O assistente fechou com o foco dentro dele (o foco caiu no corpo): volta para o botão "Assistente", que reabre.
  useEffect(() => {
    const fechou = iaAbertaAntes.current && !iaAberta
    iaAbertaAntes.current = iaAberta
    if (fechou && (document.activeElement === document.body || document.activeElement === null)) abrirIaRef.current?.focus()
  }, [iaAberta])

  // Esc com o foco fora do mundo (no corpo da página): fecha também. Com uma janela aberta por cima, é dela.
  useEffect(() => {
    const aoTeclar = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.activeElement !== document.body && document.activeElement !== null) return
      if (useMundoDoLivroStore.getState().fichaAberta !== null || document.querySelector('.mu-modal-fundo') !== null || document.querySelector(SELETOR_DA_ARENA) !== null) return
      onFechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onFechar])

  if (aberto === null) return null
  const nomeDoSistema = sistema?.nome ?? aberto.sistemaId
  const contagem: Record<AbaDoMundo, number | null> = {
    jogadores: personagens === null ? null : personagens.filter((personagem) => personagem.tipo === 'jogador').length,
    npcs: personagens === null ? null : personagens.filter((personagem) => personagem.tipo === 'npc' && entraNaBatalha(personagem)).length,
    // As fichas escolhidas para comparar; nenhuma = sem número.
    comparar: comparando === 0 ? null : comparando,
    saude: naoLidos,
    itens: itensNaPagina,
    habilidades: habilidadesNoCatalogo,
    // O mesmo número da lista da página (as de fábrica e as criadas). Antes contava as fichas com alguma condição
    // agora, e a aba dizia "Condições 0" com a lista cheia (PENDENCIAS do rework, nº 21).
    condicoes: condicoesNoCatalogo,
    anotacoes: personagens === null ? null : personagens.filter((personagem) => (personagem.notaDoMestre ?? '').trim().length > 0).length,
    // A Arena de testes não tem contagem.
    arena: null,
  }

  const trocarAba = (nova: AbaDoMundo, focar: boolean) => {
    trocaPeloTeclado.current = focar
    useMundoDoLivroStore.getState().trocarAba(nova)
    const pagina = document.getElementById(ID_DA_PAGINA)
    if (pagina !== null) pagina.scrollTop = 0
    if (focar) document.getElementById(idDaAba(nova))?.focus()
  }

  const aoTeclarNosMarcadores = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = marcadores.findIndex((marcador) => marcador.aba === aba)
    let j: number | null = null
    if (event.key === 'ArrowDown') j = (i + 1) % marcadores.length
    else if (event.key === 'ArrowUp') j = (i - 1 + marcadores.length) % marcadores.length
    else if (event.key === 'Home') j = 0
    else if (event.key === 'End') j = marcadores.length - 1
    const destino = j === null ? undefined : marcadores[j]
    if (destino === undefined) return
    event.preventDefault()
    trocarAba(destino.aba, true)
  }

  /** Nenhuma tecla do mundo vale como atalho do editor atrás dele; Esc fecha (a janela aberta por cima trata o dela antes). */
  const aoTeclar = (event: KeyboardEvent<HTMLElement>) => {
    event.stopPropagation()
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault()
      onFechar()
    }
  }

  let pagina
  if (erro !== null) {
    pagina = (
      <div className="mu-pg">
        <div className="mu-vazio mu-vazio--erro" role="alert">
          <p>Não deu para ler os personagens da pasta: {erro}.</p>
          <button type="button" className="mu-bt mu-bt--p" onClick={() => void useMundoDoLivroStore.getState().recarregar()}>
            Tentar de novo
          </button>
        </div>
      </div>
    )
  } else if (personagens === null || (sistema === undefined && !bibliotecaLida)) {
    pagina = (
      <div className="mu-pg" aria-busy="true">
        <p className="mu-pg-nota">Lendo as fichas da pasta…</p>
      </div>
    )
  } else if (sistema === undefined) {
    pagina = (
      <div className="mu-pg">
        <div className="mu-vazio">
          <p>O sistema {aberto.sistemaId} não está neste computador. Importe-o em Configurações do mapa, na grade de sistemas, para trabalhar com as fichas dele aqui.</p>
        </div>
      </div>
    )
  } else if (aba === 'jogadores') {
    pagina = <PaginaJogadores personagens={personagens} sistema={sistema} mapas={pasta?.mapas ?? null} />
  } else if (aba === 'comparar' && dragonBall) {
    pagina = (
      <Suspense
        fallback={
          <div className="mu-pg" aria-busy="true">
            <p className="mu-pg-nota">Abrindo o Comparar…</p>
          </div>
        }
      >
        <CompararDBT personagens={personagens} />
      </Suspense>
    )
  } else if (aba === 'comparar') {
    pagina = <PaginaComparar personagens={personagens} sistema={sistema} onVerSaude={() => trocarAba('saude', false)} />
  } else if (aba === 'saude' && !dragonBall) {
    pagina = <PaginaSaude personagens={personagens} sistema={sistema} />
  } else if ((aba === 'itens' || aba === 'habilidades') && !dragonBall) {
    // A chave pela aba: trocar de página começa a busca e o filtro do zero (as duas são o mesmo componente).
    pagina = <PaginaItens key={aba} personagens={personagens} sistema={sistema} pagina={aba} />
  } else if (aba === 'condicoes' && !dragonBall) {
    pagina = <PaginaCondicoes personagens={personagens} sistema={sistema} />
  } else if (aba === 'anotacoes') {
    pagina = <PaginaAnotacoes personagens={personagens} />
  } else if (aba === 'arena' && dragonBall) {
    pagina = (
      <Suspense
        fallback={
          <div className="mu-pg" aria-busy="true">
            <p className="mu-pg-nota">Abrindo a arena…</p>
          </div>
        }
      >
        <PaginaArenaDBT personagens={personagens} sistema={sistema} sistemaId={aberto.sistemaId} />
      </Suspense>
    )
  } else if (aba === 'arena') {
    pagina = (
      <Suspense
        fallback={
          <div className="mu-pg" aria-busy="true">
            <p className="mu-pg-nota">Abrindo a arena…</p>
          </div>
        }
      >
        <PaginaArena personagens={personagens} sistema={sistema} sistemaId={aberto.sistemaId} />
      </Suspense>
    )
  } else {
    pagina = <PaginaNpcs personagens={personagens} sistema={sistema} />
  }

  /** O assistente precisa do sistema e das fichas lidas: sem eles (lendo, erro, sistema ausente) a coluna nem aparece. */
  const assistente = erro === null && personagens !== null && sistema !== undefined ? { sistema, personagens } : null

  /** "Assistente": abre a coluna com o foco já na caixa da pergunta (no quadro seguinte, quando ela existe). */
  const abrirAssistente = () => {
    useIaStore.getState().abrir()
    requestAnimationFrame(() => document.getElementById(ID_DO_TEXTO_DA_IA)?.focus())
  }

  return (
    <section
      className="lb-mundo"
      aria-label={`Mundo do livro de regras ${nomeDoSistema}`}
      onKeyDown={aoTeclar}
      data-ia={assistente === null ? undefined : iaAberta ? 'aberto' : 'fechado'}
    >
      <aside className="mu-lombada" aria-label={`Livro de regras ${nomeDoSistema}`}>
        <div className="mu-selo">
          <span className="mu-selo__med" aria-hidden="true">
            <IconeDoMundo nome="bussola" />
          </span>
          <div className="mu-selo__txt">
            <h1 className="mu-selo__nome" ref={tituloRef} tabIndex={-1}>
              {nomeDoSistema}
            </h1>
            <p className="mu-selo__tipo" title={pasta?.nome}>
              {pasta === null ? 'Mundo do livro de regras' : `Campanha: ${pasta.nome}`}
            </p>
          </div>
        </div>
        <div className="mu-marcadores" ref={marcadoresRef}>
          <span className="mu-fita mu-fita--parada" ref={fitaRef} aria-hidden="true" />
          <div role="tablist" aria-orientation="vertical" aria-label="Partes do livro" onKeyDown={aoTeclarNosMarcadores}>
            {marcadores.map((marcador) => {
              const ativo = marcador.aba === aba
              const n = contagem[marcador.aba]
              const alerta = marcador.aba === 'saude' && n !== null && n > 0
              return (
                <button
                  key={marcador.aba}
                  type="button"
                  role="tab"
                  className="mu-marcador"
                  id={idDaAba(marcador.aba)}
                  aria-selected={ativo}
                  aria-controls={ID_DA_PAGINA}
                  tabIndex={ativo ? 0 : -1}
                  onClick={() => trocarAba(marcador.aba, false)}
                >
                  <IconeDoMundo nome={marcador.icone} />
                  <span>{marcador.rotulo}</span>
                  <span
                    className={alerta ? 'mu-marcador__n mu-marcador__n--alerta' : 'mu-marcador__n'}
                    title={alerta ? `${n} ${n === 1 ? 'campo que o app não lê' : 'campos que o app não lê'}` : undefined}
                  >
                    {n === null ? '' : n}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="mu-pe">
          <button type="button" className="mu-bt mu-bt--fantasma" onClick={onFechar}>
            <IconeDoMundo nome="voltar" />
            <span>{aberto.origem === 'editor' ? 'Voltar ao mapa' : 'Outros livros'}</span>
          </button>
        </div>
      </aside>

      <div className="mu-pagina" id={ID_DA_PAGINA} role="tabpanel" tabIndex={0} aria-labelledby={idDaAba(aba)}>
        {pagina}
      </div>

      {assistente !== null &&
        (iaAberta ? (
          <PainelDaIa pastaId={aberto.pastaId} sistema={assistente.sistema} personagens={assistente.personagens} />
        ) : (
          <button ref={abrirIaRef} type="button" className="mu-bt mu-bt--latao ia-abrir" aria-controls="ia-painel" aria-expanded={false} onClick={abrirAssistente}>
            <IconeDaIa nome="ia" />
            Assistente
          </button>
        ))}

      <GavetaDaFicha sistema={sistema} sistemaId={aberto.sistemaId} />
    </section>
  )
}
