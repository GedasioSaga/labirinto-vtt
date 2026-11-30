import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { NOME_DO_SELO_MAX } from '../../../lib/batalha/combate'
import { chaveDaCondicao, type CondicaoNaHabilidade } from '../../../lib/condicoes/modelo'
import { simboloDaCondicaoPropria } from '../../../lib/condicoesProprias'
import type { ConditionSymbol } from '../../../lib/tokenConditions'
import { simboloDoCatalogo } from '../../../lib/condicoes/catalogo'
import { ChevronDownIcon, SearchIcon } from '../../icons'
import { PastilhaDeCondicao } from '../../PastilhaDeCondicao'
import type { CatalogoDoSeletor, OpcaoDeCondicao } from '../editor/pecas/condicoesNoSeletor'
import './SeletorDeCondicao.css'

/**
 * O SELETOR DE CONDIÇÃO DO SELO (pedido de 29/11, print 92): no lugar do `<select>` simples, um botão com a
 * pastilha e o nome da condição escolhida, que abre um painel com busca e os grupos De fábrica, Do Mestre e Dos
 * jogadores (as pastilhas são as mesmas dos Livros e da batalha: `PastilhaDeCondicao`). A lista é a mesma do
 * `<select>` de antes (`useCatalogoDoSeletor`, a que `OpcoesDeCondicao` lia), com a "criada nesta habilidade" no
 * alto e o "Outro nome (sem regra)" no pé. Escolher grava o mesmo selo que o `<select>` gravava: quem decide o selo
 * é `PecasDoSelo`; este arquivo só escolhe.
 *
 * Teclado (combobox com lista, o molde de `EscolherFichaDeTeste`): Enter, Espaço, ↓ ou ↑ no botão abrem; o foco
 * nasce na busca; ↑ ↓ andam (`aria-activedescendant`), Home e End vão às pontas, PageUp e PageDown pulam, Enter
 * escolhe, Esc fecha sem trocar e devolve o foco ao botão, e Tab fecha seguindo a ordem a partir do botão. Aberto
 * pelo teclado, aparece parado (animação depois da tecla parece atraso); pelo ponteiro, cresce do botão.
 *
 * O painel sobe para a camada do topo (`popover`): o editor da habilidade é um `<dialog>` modal com corpo que rola e
 * `overflow: hidden`, que cortaria qualquer filho flutuante, e um portal para o `body` ficaria atrás do modal.
 * Navegador sem `popover` (e o jsdom dos testes): o painel abre no lugar, logo abaixo do botão.
 *
 * Os outros lugares que escolhem condição (pedido de 29/11: o "Pôr selo" da batalha, as peças "Se acertar", o fim da
 * forma e a peça Condição do item) usam este mesmo seletor. O que muda entre eles é o que a lista oferece além das
 * condições (o extra): o nome livre do selo, no pé (`onNomeLivre`), o "Nenhuma condição" de quem pode ficar sem, no
 * alto (`nenhuma`), ou nada; o texto do botão quando o guardado está fora da lista (`foraDaLista`); e a classe do
 * campo, para o botão vestir a dos vizinhos (`classeDoCampo`).
 */

/** O painel nunca fica mais estreito que isto (o nome e a frase curta cabem numa linha). */
const LARGURA_MINIMA = 320
/** Respiro entre o botão e o painel: o dos menus do app. */
const FOLGA_DA_ANCORA = 4
/** O painel nunca encosta na borda da tela. */
const MARGEM_DA_TELA = 8
/** Cabem umas 8 linhas: mais alto que isto, o olho perde o botão de vista. */
const ALTURA_MAXIMA = 400
/** Com menos que isto embaixo do botão, e mais espaço em cima, o painel abre para cima. */
const ALTURA_MINIMA_ABAIXO = 260
/** PageUp e PageDown andam quase um painel visível. */
const PASSO_DE_PAGINA = 6
const TECLAS_DO_PAINEL: ReadonlySet<string> = new Set(['Escape', 'Tab', 'Enter', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'])
const TECLAS_QUE_ABREM: ReadonlySet<string> = new Set(['ArrowDown', 'ArrowUp'])
/** O navegador sobe o painel para a camada do topo; sem isto, ele abre no lugar. */
const COM_CAMADA_DO_TOPO = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function'

type AberturaDoPainel = 'ponteiro' | 'teclado'
type GrupoDoCatalogo = 'fabrica' | 'mestre' | 'jogadores'
type GrupoDoSeletor = 'nenhuma' | 'habilidade' | GrupoDoCatalogo | 'livre'

/**
 * O que a lista oferece além das condições: o nome livre do selo, no pé ("Outro nome (sem regra)", que aceita o nome
 * digitado); o "Nenhuma condição" de quem pode ficar sem, no alto (onde o `<select>` de antes o punha); ou nada.
 */
export type ExtraDaLista = 'nomeLivre' | 'nenhuma' | 'nada'

const GRUPOS_DO_CATALOGO: readonly GrupoDoCatalogo[] = ['fabrica', 'mestre', 'jogadores']
const TITULO_DO_GRUPO: Readonly<Record<GrupoDoSeletor, string>> = {
  nenhuma: 'Sem condição',
  habilidade: 'Nesta habilidade',
  fabrica: 'De fábrica',
  mestre: 'Do Mestre',
  jogadores: 'Dos jogadores',
  livre: 'Sem condição do catálogo',
}
/** Os grupos sem título visível (uma linha só, que se explica sozinha): o nome vai para o leitor de tela. */
const GRUPOS_SEM_TITULO: ReadonlySet<GrupoDoSeletor> = new Set(['nenhuma', 'livre'])
/** A chave da "criada nesta habilidade", a do "Outro nome" e a do "Nenhuma condição" (a das condições começa com "c:"). */
const CHAVE_DA_PROPRIA = 'propria'
const CHAVE_DO_LIVRE = 'livre'
const CHAVE_DA_NENHUMA = 'nenhuma'
const NOME_LIVRE = 'Outro nome (sem regra)'
const NOME_DA_NENHUMA = 'Nenhuma condição'
/** O botão quando nada está escolhido e a lista não tem o "Outro nome" nem o "Nenhuma". */
const SEM_ESCOLHA = 'Escolha uma condição'

/** O nome e a frase da linha do extra `nenhuma`: o de sempre, ou o de quem usa (o "Do zero" do Começar de). */
export interface TextoDaNenhuma {
  nome: string
  frase: string
}

const TEXTO_DA_NENHUMA: TextoDaNenhuma = { nome: NOME_DA_NENHUMA, frase: 'Não põe condição.' }

/** Uma linha do painel: uma condição do catálogo, a criada nesta habilidade, o nome fora do catálogo ou nenhuma. */
export type ItemDoSeletor =
  | { tipo: 'opcao'; chave: string; grupo: GrupoDoCatalogo; opcao: OpcaoDeCondicao }
  | { tipo: 'propria'; chave: string; grupo: 'habilidade'; propria: CondicaoNaHabilidade }
  /** `nome` = o que a busca digitou e vira o nome do selo; '' = escolher só tira a condição (o nome fica vazio). */
  | { tipo: 'livre'; chave: string; grupo: 'livre'; nome: string }
  /** Quem põe fica sem condição (as peças que podem não pôr nenhuma); o nome e a frase são os do `TextoDaNenhuma`. */
  | ({ tipo: 'nenhuma'; chave: string; grupo: 'nenhuma' } & TextoDaNenhuma)

/** O jogador de quem a criada veio ("Guardar no catálogo" de um pedido aprovado); `null` = do Mestre ou de fábrica. */
function jogadorDaOpcao(opcao: OpcaoDeCondicao): string | null {
  const { pastilha } = opcao.condicao
  return opcao.criada && pastilha.tipo === 'propria' && pastilha.condicao.origem !== undefined ? pastilha.condicao.origem.jogador : null
}

/** O grupo da condição, como as três abas de Livros › Condições: de fábrica, do Mestre (criada sem origem) ou de um jogador. */
export function grupoDaOpcao(opcao: OpcaoDeCondicao): GrupoDoCatalogo {
  if (!opcao.criada) return 'fabrica'
  return jogadorDaOpcao(opcao) === null ? 'mestre' : 'jogadores'
}

/** As palavras da busca, na régua do nome da condição (sem acento nem maiúscula). */
function palavrasDaBusca(busca: string): string[] {
  return chaveDaCondicao(busca)
    .split(' ')
    .filter((palavra) => palavra !== '')
}

/**
 * As linhas do painel, na ordem da tela: o "Nenhuma condição" (com o extra `nenhuma`), a criada nesta habilidade,
 * as do catálogo por grupo (negativas antes das positivas, como a lista de antes) e o "Outro nome" no pé (com o extra
 * `nomeLivre`, o padrão). A busca acha pelo nome e pela frase curta: cada palavra precisa aparecer em um dos dois. Com
 * texto que não é o nome de nenhuma, o "Outro nome" oferece usá-lo. O "Nenhuma" só fica na busca que casa com ele:
 * no alto, ele roubaria o Enter de quem buscou uma condição.
 */
export function itensDoSeletor(catalogo: CatalogoDoSeletor, propria: CondicaoNaHabilidade | undefined, busca: string, extra: ExtraDaLista = 'nomeLivre', textoDaNenhuma: TextoDaNenhuma = TEXTO_DA_NENHUMA): ItemDoSeletor[] {
  const palavras = palavrasDaBusca(busca)
  const casa = (texto: string) => {
    const chave = chaveDaCondicao(texto)
    return palavras.every((palavra) => chave.includes(palavra))
  }
  const itens: ItemDoSeletor[] = []
  if (extra === 'nenhuma' && casa(textoDaNenhuma.nome)) itens.push({ tipo: 'nenhuma', chave: CHAVE_DA_NENHUMA, grupo: 'nenhuma', ...textoDaNenhuma })
  if (propria !== undefined && casa(propria.nome)) itens.push({ tipo: 'propria', chave: CHAVE_DA_PROPRIA, grupo: 'habilidade', propria })
  for (const grupo of GRUPOS_DO_CATALOGO) {
    const doGrupo = catalogo.opcoes.filter((opcao) => grupoDaOpcao(opcao) === grupo && casa(`${opcao.nome} ${opcao.frase}`))
    const emOrdem = [...doGrupo.filter((opcao) => opcao.tipo !== 'positiva'), ...doGrupo.filter((opcao) => opcao.tipo === 'positiva')]
    for (const opcao of emOrdem) itens.push({ tipo: 'opcao', chave: `c:${opcao.condicao.id}`, grupo, opcao })
  }
  if (extra !== 'nomeLivre') return itens
  const digitado = busca.trim().slice(0, NOME_DO_SELO_MAX).trim()
  // O nome exato de uma condição não vira nome livre: ela mesma está na lista, logo acima.
  const ehDeUma = digitado !== '' && catalogo.opcoes.some((opcao) => chaveDaCondicao(opcao.nome) === chaveDaCondicao(digitado))
  itens.push({ tipo: 'livre', chave: CHAVE_DO_LIVRE, grupo: 'livre', nome: ehDeUma ? '' : digitado })
  return itens
}

// ---------------------------------------------------------------- posição

interface CaixaDaAncora {
  esquerda: number
  topo: number
  direita: number
  base: number
}

interface LugarDoPainel {
  esquerda: number
  largura: number
  /** Do alto da tela (abre para baixo) ou do pé da tela (abre para cima); o outro é `null`. */
  topo: number | null
  base: number | null
  alturaMaxima: number
}

/** Onde o painel abre: logo abaixo do botão, alinhado à esquerda dele; preso à tela e, sem espaço embaixo, para cima. */
export function lugarDoPainel(ancora: CaixaDaAncora, tela: { largura: number; altura: number }): LugarDoPainel {
  const largura = Math.max(0, Math.min(Math.max(LARGURA_MINIMA, ancora.direita - ancora.esquerda), tela.largura - 2 * MARGEM_DA_TELA))
  const esquerda = Math.max(MARGEM_DA_TELA, Math.min(ancora.esquerda, tela.largura - MARGEM_DA_TELA - largura))
  const abaixo = tela.altura - MARGEM_DA_TELA - (ancora.base + FOLGA_DA_ANCORA)
  const acima = ancora.topo - FOLGA_DA_ANCORA - MARGEM_DA_TELA
  if (abaixo < ALTURA_MINIMA_ABAIXO && acima > abaixo) {
    return { esquerda, largura, topo: null, base: tela.altura - ancora.topo + FOLGA_DA_ANCORA, alturaMaxima: Math.min(ALTURA_MAXIMA, acima) }
  }
  return { esquerda, largura, topo: ancora.base + FOLGA_DA_ANCORA, base: null, alturaMaxima: Math.min(ALTURA_MAXIMA, Math.max(0, abaixo)) }
}

function medirLugar(ancora: HTMLElement): LugarDoPainel {
  const caixa = ancora.getBoundingClientRect()
  const largura = document.documentElement.clientWidth || window.innerWidth
  const altura = document.documentElement.clientHeight || window.innerHeight
  return lugarDoPainel({ esquerda: caixa.left, topo: caixa.top, direita: caixa.right, base: caixa.bottom }, { largura, altura })
}

function mesmoLugar(a: LugarDoPainel, b: LugarDoPainel): boolean {
  return a.esquerda === b.esquerda && a.largura === b.largura && a.topo === b.topo && a.base === b.base && a.alturaMaxima === b.alturaMaxima
}

// ---------------------------------------------------------------- peças

/** A pastilha da condição, ou o círculo tracejado do nome fora do catálogo (sem desenho: não há condição). */
function Marca({ simbolo, tamanho }: { simbolo: ConditionSymbol | null; tamanho: 18 | 24 }) {
  if (simbolo === null) return <span className={`lb-cs-sel__vaga lb-cs-sel__vaga--${tamanho}`} aria-hidden="true" />
  return <PastilhaDeCondicao symbol={simbolo} tamanho={tamanho} />
}

function simboloDoItem(item: ItemDoSeletor): ConditionSymbol | null {
  if (item.tipo === 'opcao') return simboloDoCatalogo(item.opcao.condicao)
  return item.tipo === 'propria' ? simboloDaCondicaoPropria(item.propria) : null
}

function nomeDoItem(item: ItemDoSeletor): string {
  if (item.tipo === 'opcao') return item.opcao.nome
  if (item.tipo === 'propria') return item.propria.nome
  if (item.tipo === 'nenhuma') return item.nome
  return item.nome === '' ? NOME_LIVRE : `Usar “${item.nome}” como nome (sem regra)`
}

/** As etiquetas ao lado do nome: o que foge do comum (positiva, nova de fábrica, de que jogador). */
function etiquetasDoItem(item: ItemDoSeletor): { texto: string; tipo: 'positiva' | 'nova' | 'origem' }[] {
  if (item.tipo !== 'opcao') return []
  const etiquetas: { texto: string; tipo: 'positiva' | 'nova' | 'origem' }[] = []
  if (item.opcao.tipo === 'positiva') etiquetas.push({ texto: 'Positiva', tipo: 'positiva' })
  if (item.opcao.condicao.nova === true) etiquetas.push({ texto: 'Nova', tipo: 'nova' })
  const jogador = jogadorDaOpcao(item.opcao)
  if (jogador !== null) etiquetas.push({ texto: `De ${jogador}`, tipo: 'origem' })
  return etiquetas
}

function fraseDoItem(item: ItemDoSeletor): string {
  if (item.tipo === 'opcao') return item.opcao.frase
  if (item.tipo === 'livre') return 'Na carta aparece só o nome, sem regra nenhuma.'
  if (item.tipo === 'nenhuma') return item.frase
  return ''
}

/** O nome da linha para o leitor de tela: o nome e as etiquetas numa frase (a frase curta vai no `title`). */
function rotuloDoItem(item: ItemDoSeletor, escolhida: boolean): string {
  const partes = [nomeDoItem(item), ...etiquetasDoItem(item).map((etiqueta) => etiqueta.texto.toLocaleLowerCase('pt-BR'))]
  if (item.tipo === 'propria') partes.push('criada nesta habilidade')
  if (escolhida) partes.push('a escolhida')
  return partes.join(', ')
}

function Certo() {
  return (
    <svg className="lb-cs-sel__certo" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ---------------------------------------------------------------- o painel

interface PainelProps {
  id: string
  ancora: HTMLButtonElement
  abertura: AberturaDoPainel
  catalogo: CatalogoDoSeletor
  propria: CondicaoNaHabilidade | undefined
  extra: ExtraDaLista
  textoDaNenhuma: TextoDaNenhuma
  chaveDaEscolhida: string
  onEscolher: (item: ItemDoSeletor) => void
  onFechar: () => void
}

function PainelDoSeletor({ id, ancora, abertura, catalogo, propria, extra, textoDaNenhuma, chaveDaEscolhida, onEscolher, onFechar }: PainelProps) {
  const [busca, setBusca] = useState('')
  const [ativaChave, setAtivaChave] = useState<string>(chaveDaEscolhida)
  const [lugar, setLugar] = useState<LugarDoPainel>(() => medirLugar(ancora))
  const [noTopo, setNoTopo] = useState(COM_CAMADA_DO_TOPO)
  const painelRef = useRef<HTMLDivElement>(null)
  const buscaRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  // Na abertura, a escolhida aparece; depois, só o teclado rola até a ativa (pelo ponteiro ela já está sob ele).
  const rolarAteAtiva = useRef(true)
  const onFecharRef = useRef(onFechar)
  const listaId = useId()

  useLayoutEffect(() => {
    onFecharRef.current = onFechar
  })

  const itens = useMemo(() => itensDoSeletor(catalogo, propria, busca, extra, textoDaNenhuma), [catalogo, propria, busca, extra, textoDaNenhuma])
  const ativa = itens.find((item) => item.chave === ativaChave) ?? itens[0]
  const indiceAtivo = ativa === undefined ? -1 : itens.indexOf(ativa)
  const idDoItem = (indice: number) => `${listaId}-${indice}`
  const idDaAtiva = indiceAtivo < 0 ? undefined : idDoItem(indiceAtivo)
  const achadas = itens.filter((item) => item.tipo === 'opcao' || item.tipo === 'propria').length
  const total = catalogo.opcoes.length + (propria === undefined ? 0 : 1)
  const buscando = busca.trim() !== ''

  // Sobe para a camada do topo, por cima do editor modal; o foco nasce na busca.
  useLayoutEffect(() => {
    const painel = painelRef.current
    if (painel === null) return
    let subiu = false
    if (COM_CAMADA_DO_TOPO) {
      try {
        painel.showPopover()
        subiu = true
      } catch {
        // Não subiu: sem o atributo o painel abre no lugar (com ele e fechado, ficaria invisível).
        painel.removeAttribute('popover')
        setNoTopo(false)
      }
    }
    buscaRef.current?.focus({ preventScroll: true })
    return () => {
      if (subiu && painel.matches(':popover-open')) painel.hidePopover()
    }
  }, [])

  // Preso ao botão: a janela muda de tamanho e o editor rola sem levar o painel para longe dele.
  useLayoutEffect(() => {
    if (!noTopo) return
    const reposicionar = (evento?: Event) => {
      if (evento?.target instanceof Node && painelRef.current?.contains(evento.target)) return
      const novo = medirLugar(ancora)
      setLugar((atual) => (mesmoLugar(atual, novo) ? atual : novo))
    }
    reposicionar()
    window.addEventListener('resize', reposicionar)
    window.addEventListener('scroll', reposicionar, true)
    return () => {
      window.removeEventListener('resize', reposicionar)
      window.removeEventListener('scroll', reposicionar, true)
    }
  }, [ancora, noTopo])

  // O clique fora e o foco que sai fecham sem trocar. O botão fica de fora: o clique nele alterna o painel.
  useEffect(() => {
    const fecharSeForFora = (evento: Event) => {
      const alvo = evento.target
      if (!(alvo instanceof Node)) return
      if (painelRef.current?.contains(alvo) || ancora.contains(alvo)) return
      onFecharRef.current()
    }
    document.addEventListener('pointerdown', fecharSeForFora, true)
    document.addEventListener('focusin', fecharSeForFora)
    return () => {
      document.removeEventListener('pointerdown', fecharSeForFora, true)
      document.removeEventListener('focusin', fecharSeForFora)
    }
  }, [ancora])

  useLayoutEffect(() => {
    if (!rolarAteAtiva.current || idDaAtiva === undefined) return
    rolarAteAtiva.current = false
    document.getElementById(idDaAtiva)?.scrollIntoView?.({ block: 'nearest' })
  }, [idDaAtiva])

  function fecharDevolvendoFoco() {
    ancora.focus({ preventScroll: true })
    onFechar()
  }

  function escolher(item: ItemDoSeletor) {
    ancora.focus({ preventScroll: true })
    onEscolher(item)
    onFechar()
  }

  function ativarIndice(indice: number) {
    const item = itens[indice]
    if (item === undefined) return
    rolarAteAtiva.current = true
    setAtivaChave(item.chave)
  }

  function aoTeclar(evento: KeyboardEvent<HTMLDivElement>) {
    const tecla = evento.key
    if (!TECLAS_DO_PAINEL.has(tecla) || evento.nativeEvent.isComposing) return
    // Shift+Home/End selecionam o texto da busca: a tecla é do campo.
    if ((tecla === 'Home' || tecla === 'End') && evento.shiftKey) return
    // A tecla é deste painel: o editor não a recebe (e o Esc não fecha o editor inteiro).
    evento.stopPropagation()
    if (tecla === 'Tab') {
      // Sem `preventDefault`: com o foco de volta no botão, o Tab do navegador segue dali.
      fecharDevolvendoFoco()
      return
    }
    evento.preventDefault()
    if (tecla === 'Escape') {
      fecharDevolvendoFoco()
      return
    }
    const quantos = itens.length
    const atual = Math.max(0, indiceAtivo)
    switch (tecla) {
      case 'Enter':
        if (ativa !== undefined) escolher(ativa)
        return
      case 'ArrowDown':
        ativarIndice((atual + 1) % quantos)
        return
      case 'ArrowUp':
        ativarIndice((atual - 1 + quantos) % quantos)
        return
      case 'Home':
        ativarIndice(0)
        return
      case 'End':
        ativarIndice(quantos - 1)
        return
      case 'PageDown':
        ativarIndice(Math.min(quantos - 1, atual + PASSO_DE_PAGINA))
        return
      case 'PageUp':
        ativarIndice(Math.max(0, atual - PASSO_DE_PAGINA))
        return
    }
  }

  // Apertar numa linha ou num título não tira o foco da busca: o teclado continua valendo (a lista fica de fora,
  // porque ali o aperto pode ser na barra de rolagem).
  function manterFocoNaBusca(evento: MouseEvent<HTMLDivElement>) {
    if (evento.target === buscaRef.current || evento.target === listaRef.current) return
    evento.preventDefault()
  }

  const estilo: CSSProperties | undefined = noTopo
    ? { left: lugar.esquerda, width: lugar.largura, top: lugar.topo ?? undefined, bottom: lugar.base ?? undefined, maxHeight: lugar.alturaMaxima }
    : undefined

  // As linhas em blocos, um por grupo (o título só nos que têm linha).
  const blocos: { grupo: GrupoDoSeletor; itens: { item: ItemDoSeletor; indice: number }[] }[] = []
  itens.forEach((item, indice) => {
    const ultimo = blocos.at(-1)
    if (ultimo !== undefined && ultimo.grupo === item.grupo) ultimo.itens.push({ item, indice })
    else blocos.push({ grupo: item.grupo, itens: [{ item, indice }] })
  })

  return (
    <div
      ref={painelRef}
      id={id}
      className="lb-cs-sel__painel"
      role="dialog"
      aria-label="Escolher a condição"
      popover={COM_CAMADA_DO_TOPO ? 'manual' : undefined}
      data-abertura={abertura}
      data-lugar={noTopo ? 'topo' : 'no-lugar'}
      data-lado={noTopo && lugar.base !== null ? 'acima' : 'abaixo'}
      style={estilo}
      onKeyDown={aoTeclar}
      onMouseDown={manterFocoNaBusca}
    >
      <div className="lb-cs-sel__busca">
        <SearchIcon size={15} />
        <input
          ref={buscaRef}
          className="lb-cs-sel__campo"
          type="text"
          role="combobox"
          aria-label="Buscar condição"
          aria-expanded="true"
          aria-controls={listaId}
          aria-autocomplete="list"
          aria-activedescendant={idDaAtiva}
          placeholder="Buscar condição"
          autoComplete="off"
          spellCheck={false}
          maxLength={NOME_DO_SELO_MAX}
          value={busca}
          onChange={(evento) => {
            setBusca(evento.target.value)
            // Outra busca, outra lista: volta para a primeira linha, no alto.
            setAtivaChave('')
            listaRef.current?.scrollTo?.({ top: 0 })
          }}
        />
        <span className="lb-cs-sel__contador" aria-live="polite">
          {buscando ? `${achadas} de ${total}` : `${total} ${total === 1 ? 'condição' : 'condições'}`}
        </span>
      </div>
      {buscando && achadas === 0 && (
        <p className="lb-cs-sel__vazio" role="status">
          Nenhuma condição com “{busca.trim()}”. Busque pelo nome ou pelo que ela faz.
        </p>
      )}
      <div ref={listaRef} id={listaId} className="lb-cs-sel__lista" role="listbox" aria-label="Condições">
        {blocos.map((bloco) => (
          <div
            key={bloco.grupo}
            role="group"
            className={GRUPOS_SEM_TITULO.has(bloco.grupo) ? `lb-cs-sel__grupo lb-cs-sel__grupo--${bloco.grupo}` : 'lb-cs-sel__grupo'}
            aria-label={GRUPOS_SEM_TITULO.has(bloco.grupo) ? TITULO_DO_GRUPO[bloco.grupo] : undefined}
            aria-labelledby={GRUPOS_SEM_TITULO.has(bloco.grupo) ? undefined : `${listaId}-g-${bloco.grupo}`}
          >
            {!GRUPOS_SEM_TITULO.has(bloco.grupo) && (
              <div className="lb-cs-sel__titulo" id={`${listaId}-g-${bloco.grupo}`}>
                {TITULO_DO_GRUPO[bloco.grupo]}
              </div>
            )}
            {bloco.itens.map(({ item, indice }) => {
              const ehAtiva = indice === indiceAtivo
              const escolhida = item.chave === chaveDaEscolhida && !(item.tipo === 'livre' && item.nome !== '')
              const frase = fraseDoItem(item)
              return (
                <div
                  key={item.chave}
                  id={idDoItem(indice)}
                  role="option"
                  aria-selected={ehAtiva}
                  aria-label={rotuloDoItem(item, escolhida)}
                  title={frase === '' ? undefined : frase}
                  className="lb-cs-sel__opcao"
                  data-escolhida={escolhida || undefined}
                  data-chave={item.chave}
                  onPointerMove={() => {
                    if (!ehAtiva) setAtivaChave(item.chave)
                  }}
                  onClick={() => escolher(item)}
                >
                  <Marca simbolo={simboloDoItem(item)} tamanho={24} />
                  <span className="lb-cs-sel__nomes">
                    <span className="lb-cs-sel__nome">
                      <span className="lb-cs-sel__nome-texto">{nomeDoItem(item)}</span>
                      {etiquetasDoItem(item).map((etiqueta) => (
                        <span key={etiqueta.tipo} className="lb-cs-sel__etq" data-etq={etiqueta.tipo}>
                          {etiqueta.texto}
                        </span>
                      ))}
                    </span>
                    {frase !== '' && <span className="lb-cs-sel__frase">{frase}</span>}
                  </span>
                  {escolhida ? <Certo /> : <span aria-hidden="true" />}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- o botão

export interface SeletorDeCondicaoProps {
  /** O `id` do botão (o `<label htmlFor>` de quem usa aponta para ele). */
  id: string
  /** O `id` do rótulo (visível ou só para o leitor de tela): o nome do botão é o rótulo e a escolhida ("Condição Envenenado"). */
  rotuloId: string
  /** O `id` da frase que explica a escolhida, quando quem usa a mostra logo abaixo. */
  descricaoId?: string
  catalogo: CatalogoDoSeletor
  /** A condição da lista que o selo põe; `undefined` = fora da lista (a criada aqui, o nome livre ou nenhuma). */
  escolhida: OpcaoDeCondicao | undefined
  /** A condição criada nesta habilidade, quando é ela que o selo põe. */
  propria: CondicaoNaHabilidade | undefined
  /** Escolheu outra condição da lista (escolher a mesma só fecha). */
  onEscolher: (opcao: OpcaoDeCondicao) => void
  /** O texto do botão quando o guardado está fora da lista (o nome de antes, "Escolha uma condição…"); padrão: o do extra. */
  foraDaLista?: string
  /** A classe do campo dos vizinhos (`lb-pc__sel` na frase da peça, `bt-num` na janela da batalha); padrão: `lb-input`. */
  classeDoCampo?: 'lb-input' | 'lb-pc__sel' | 'bt-num'
  /**
   * O extra "Outro nome (sem regra)", no pé: o nome que a busca digitou, ou '' (o selo fica sem nome, para escrever
   * embaixo). Com ele, o `nenhuma` não vale (o selo sem condição é o de nome livre).
   */
  onNomeLivre?: (nome: string) => void
  /**
   * Com o `onNomeLivre`: nada escolhido ainda (o "Pôr selo" novo, sem nome). Nenhuma linha fica marcada e o painel abre
   * no alto; ausente = o nome guardado fora da lista é o "Outro nome" (conserto de 29/11: ele aparecia marcado com o
   * botão dizendo "Escolha uma condição…").
   */
  semEscolha?: boolean
  /**
   * O extra "Nenhuma condição", no alto: `escolhida` = é o que está guardado agora; `onEscolher` = quem põe fica sem.
   * `nome` e `frase` trocam o texto da linha (o "Do zero" do Começar de); ausentes = "Nenhuma condição".
   */
  nenhuma?: { escolhida: boolean; onEscolher: () => void; nome?: string; frase?: string }
}

export function SeletorDeCondicao({ id, rotuloId, descricaoId, catalogo, escolhida, propria, onEscolher, foraDaLista, classeDoCampo = 'lb-input', onNomeLivre, semEscolha = false, nenhuma }: SeletorDeCondicaoProps) {
  const [aberto, setAberto] = useState<{ abertura: AberturaDoPainel; ancora: HTMLButtonElement } | null>(null)
  const valorId = useId()
  const painelId = useId()
  const extra: ExtraDaLista = onNomeLivre !== undefined ? 'nomeLivre' : nenhuma !== undefined ? 'nenhuma' : 'nada'
  // Fora da lista, a marcada é a linha do extra que vale agora; o nome de antes (fora do catálogo) não marca nenhuma.
  const chaveDoExtra = extra === 'nomeLivre' ? (semEscolha ? '' : CHAVE_DO_LIVRE) : extra === 'nenhuma' && nenhuma?.escolhida === true ? CHAVE_DA_NENHUMA : ''
  const chaveDaEscolhida = propria !== undefined ? CHAVE_DA_PROPRIA : escolhida !== undefined ? `c:${escolhida.condicao.id}` : chaveDoExtra
  const simbolo = propria !== undefined ? simboloDaCondicaoPropria(propria) : escolhida !== undefined ? simboloDoCatalogo(escolhida.condicao) : null
  const nomeDaNenhuma = nenhuma?.nome ?? TEXTO_DA_NENHUMA.nome
  const fraseDaNenhuma = nenhuma?.frase ?? TEXTO_DA_NENHUMA.frase
  const textoDaNenhuma = useMemo((): TextoDaNenhuma => ({ nome: nomeDaNenhuma, frase: fraseDaNenhuma }), [nomeDaNenhuma, fraseDaNenhuma])
  const textoDoExtra = chaveDoExtra === CHAVE_DO_LIVRE ? NOME_LIVRE : chaveDoExtra === CHAVE_DA_NENHUMA ? nomeDaNenhuma : SEM_ESCOLHA

  const escolherItem = (item: ItemDoSeletor) => {
    if (item.tipo === 'opcao') {
      // A mesma condição não regrava: o ajuste, o prazo e as pilhas de agora ficam (o `<select>` de antes nem avisava).
      if (item.chave !== chaveDaEscolhida) onEscolher(item.opcao)
      return
    }
    if (item.tipo === 'nenhuma') {
      if (extra === 'nenhuma' && nenhuma !== undefined && !nenhuma.escolhida) nenhuma.onEscolher()
      return
    }
    if (item.tipo === 'livre' && onNomeLivre !== undefined && (item.nome !== '' || chaveDaEscolhida !== CHAVE_DO_LIVRE)) onNomeLivre(item.nome)
  }

  return (
    <span className="lb-cs-sel">
      <button
        type="button"
        id={id}
        className={`${classeDoCampo} lb-cs-sel__botao`}
        aria-haspopup="dialog"
        aria-expanded={aberto !== null}
        aria-controls={aberto === null ? undefined : painelId}
        aria-labelledby={`${rotuloId} ${valorId}`}
        aria-describedby={descricaoId}
        onClick={(evento) => {
          const ancora = evento.currentTarget
          // `detail` 0 = clique do teclado (Enter ou Espaço): o painel aparece parado.
          setAberto((atual) => (atual === null ? { abertura: evento.detail === 0 ? 'teclado' : 'ponteiro', ancora } : null))
        }}
        onKeyDown={(evento) => {
          if (!TECLAS_QUE_ABREM.has(evento.key) || aberto !== null) return
          evento.preventDefault()
          setAberto({ abertura: 'teclado', ancora: evento.currentTarget })
        }}
      >
        <Marca simbolo={simbolo} tamanho={18} />
        <span className="lb-cs-sel__valor" id={valorId}>
          {propria !== undefined ? propria.nome : escolhida !== undefined ? escolhida.nome : (foraDaLista ?? textoDoExtra)}
          {propria !== undefined && <span className="lb-cs-sel__extra"> (criada nesta habilidade)</span>}
        </span>
        <span className="lb-cs-sel__seta">
          <ChevronDownIcon size={14} />
        </span>
      </button>
      {aberto !== null && (
        <PainelDoSeletor
          id={painelId}
          ancora={aberto.ancora}
          abertura={aberto.abertura}
          catalogo={catalogo}
          propria={propria}
          extra={extra}
          textoDaNenhuma={textoDaNenhuma}
          chaveDaEscolhida={chaveDaEscolhida}
          onEscolher={escolherItem}
          onFechar={() => setAberto(null)}
        />
      )}
    </span>
  )
}
