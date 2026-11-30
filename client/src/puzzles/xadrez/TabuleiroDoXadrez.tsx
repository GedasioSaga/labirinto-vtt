/**
 * A MESA DO ESTRATEGISTA (29/11, 4ª leva): o tabuleiro do xadrez com regras.
 * As casas são desenhadas uma vez num SVG parado; as peças são camadas do
 * tamanho de uma casa, postas por `transform` (o primeiro `translate` em % anda
 * casas inteiras, o segundo segue o dedo no arrasto), então andar e voltar são
 * transições que dá para interromper. Por cima, uma grade de botões, um por
 * casa, com foco que anda pelas setas (só uma casa entra no Tab).
 *
 * O lance do jogador aparece na hora (a previsão); a resposta das pretas chega
 * com a vista do host e entra depois de uma pausa, para dar a vez.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as EventoDePonteiro, type ReactNode, type RefObject } from 'react'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { AcabamentoDoXadrez, PecaDoXadrez, TipoDaPeca, XadrezNaVista } from '../tipos'
import { casaGuardada, comArtigo, contextoDaVista, destinosDaPeca, jeitoDoLance, LADO_DO_PASSO_DUPLO, NOME_DA_PECA, nomeDaCasa, nomeDaPeca, pecasDepoisDoLance, pedeEscolha, PROMOCOES, reiEmXeque } from './xadrez'
import { tocarSomDoXadrez } from './somDoXadrez'
import './xadrez.css'

const LARGURA_DO_QUADRO = 1600
const ALTURA_DO_QUADRO = 1000
const MESA = { x: 150, y: 110, lado: 850 }
const PAINEL = { x: 1090, y: 190, largura: 360 }
/** A previsão vale até a vista do host chegar (ou isto passar). */
const ESPERA_DA_VISTA_MS = 1600
/** A pausa entre o lance do jogador assentar (260 ms) e a resposta das pretas. */
const RESPOSTA_MS = 420
/** O deslize da peça (o `transition: transform 260ms` do CSS): o peão que promove vira a peça escolhida quando ele acaba. */
const ANDA_MS = 260
const TOQUE_PX = 6
const RECUSA_MS = 220
const CAIDA_MS = 240

const SETAS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] }

function noQuadro(x: number, y: number, largura: number, altura?: number): CSSProperties {
  return {
    left: `${((x / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    top: `${((y / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`,
    width: `${((largura / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    ...(altura !== undefined ? { height: `${((altura / ALTURA_DO_QUADRO) * 100).toFixed(3)}%` } : {}),
  }
}

function naCasa(casa: number, lado: number, dx = 0, dy = 0): CSSProperties {
  return { width: `${(100 / lado).toFixed(4)}%`, height: `${(100 / lado).toFixed(4)}%`, transform: `translate(${(casa % lado) * 100}%, ${Math.floor(casa / lado) * 100}%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` }
}

/** A coluna da escolha da promoção: quatro casas, descendo da casa de chegada (posta por left/top, para o transform ficar livre para a entrada). */
function naColuna(casa: number, lado: number): CSSProperties {
  const linha = Math.min(Math.floor(casa / lado), lado - PROMOCOES.length)
  return { left: `${(((casa % lado) * 100) / lado).toFixed(4)}%`, top: `${((linha * 100) / lado).toFixed(4)}%`, width: `${(100 / lado).toFixed(4)}%`, height: `${((PROMOCOES.length * 100) / lado).toFixed(4)}%` }
}

/** O lance em palavras: "torre para a4", "roque pequeno", "peão vira cavalo em e8". */
function descreverLance(tipo: TipoDaPeca | undefined, de: number, para: number, lado: number, promove: TipoDaPeca | undefined, comOrigem = false): string {
  const dx = (para % lado) - (de % lado)
  const origem = comOrigem ? ` de ${nomeDaCasa(de, lado)}` : ''
  if (tipo === 'rei' && Math.abs(dx) === 2) return dx > 0 ? 'roque pequeno' : 'roque grande'
  if (promove !== undefined) return `peão${origem} vira ${NOME_DA_PECA[promove]} em ${nomeDaCasa(para, lado)}`
  return `${tipo === undefined ? 'peça' : NOME_DA_PECA_CURTO(tipo)}${origem} para ${nomeDaCasa(para, lado)}`
}

// ------------------------------------------------------------------ a arte

const CORES: Readonly<Record<AcabamentoDoXadrez, { clara: string; escura: string; branca: [string, string]; preta: [string, string]; contornoBranca: string; contornoPreta: string; moldura: [string, string]; filete: string; letra: string }>> = {
  nogueira: { clara: '#d8b98b', escura: '#6b4428', branca: ['#fff8e8', '#cbb48c'], preta: ['#4a3b31', '#120d0b'], contornoBranca: '#3a2816', contornoPreta: '#d6b071', moldura: ['#4b2e1a', '#24150b'], filete: '#c99a3e', letra: '#f1dfb8' },
  // A escura mais clara que o ônix: a peça preta na casa escura precisa do corpo, não só do filete, para se ler preta.
  pedra: { clara: '#e4ded2', escura: '#5a5664', branca: ['#fbfaf6', '#bdb6a8'], preta: ['#2a2730', '#060508'], contornoBranca: '#2f2c33', contornoPreta: '#c3ccd4', moldura: ['#38353d', '#17161b'], filete: '#b9c2ca', letra: '#e9e6ee' },
}

/** O fundo da mesa (a madeira escura em volta do tabuleiro, com a moldura e os cantos de latão), também a arte da miniatura. */
export function urlDoFundoDoXadrez(acabamento: AcabamentoDoXadrez): string {
  const c = CORES[acabamento]
  const m = 30
  const canto = (x: number, y: number) => `<rect x="${x - 16}" y="${y - 16}" width="32" height="32" rx="4" fill="${c.filete}" opacity="0.85"/><circle cx="${x}" cy="${y}" r="5" fill="${c.moldura[1]}"/>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}"><defs><radialGradient id="l" cx="34%" cy="52%" r="72%"><stop offset="0" stop-color="#2a221b"/><stop offset="1" stop-color="#0c0907"/></radialGradient><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.moldura[0]}"/><stop offset="1" stop-color="${c.moldura[1]}"/></linearGradient></defs><rect width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}" fill="url(#l)"/><rect x="${MESA.x - m - 18}" y="${MESA.y - m - 18}" width="${MESA.lado + 2 * (m + 18)}" height="${MESA.lado + 2 * (m + 18)}" rx="10" fill="rgba(0,0,0,0.45)"/><rect x="${MESA.x - m}" y="${MESA.y - m}" width="${MESA.lado + 2 * m}" height="${MESA.lado + 2 * m}" rx="8" fill="url(#m)"/><rect x="${MESA.x - 6}" y="${MESA.y - 6}" width="${MESA.lado + 12}" height="${MESA.lado + 12}" fill="none" stroke="${c.filete}" stroke-width="3"/>${canto(MESA.x - m + 4, MESA.y - m + 4)}${canto(MESA.x + MESA.lado + m - 4, MESA.y - m + 4)}${canto(MESA.x - m + 4, MESA.y + MESA.lado + m - 4)}${canto(MESA.x + MESA.lado + m - 4, MESA.y + MESA.lado + m - 4)}</svg>`,
  )}`
}

/** A madeira e a moldura por baixo do tabuleiro: a arte do quadro, por baixo da camada. */
export function BaseDoXadrez({ acabamento = 'nogueira' }: { acabamento?: AcabamentoDoXadrez }) {
  return (
    <div className="qpz__arte qpz-xz-base">
      <img src={urlDoFundoDoXadrez(acabamento)} alt="" draggable={false} />
    </div>
  )
}

/** As casas, as letras e números da borda e as marcas (parado, desenhado uma vez por posição). */
function CasasDaMesa({ vista, prefixo }: { vista: XadrezNaVista; prefixo: string }) {
  const { lado } = vista
  const c = CORES[vista.acabamento]
  const casas = Array.from({ length: lado * lado }, (_, casa) => {
    const x = casa % lado
    const y = Math.floor(casa / lado)
    const clara = (x + y) % 2 === 0
    return <rect key={casa} x={x * 100} y={y * 100} width="100" height="100" fill={clara ? c.clara : c.escura} />
  })
  return (
    <svg className="qpz-xz__casas" viewBox={`0 0 ${lado * 100} ${lado * 100}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${prefixo}-veio`} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor="#fff" stopOpacity="0.07" />
          <stop offset="0.5" stopColor="#000" stopOpacity="0.06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      {casas}
      <rect width={lado * 100} height={lado * 100} fill={`url(#${prefixo}-veio)`} />
      {Array.from({ length: lado }, (_, i) => (
        <g key={`r${i}`} className="qpz-xz__coord">
          <text x={6} y={i * 100 + 20} fill={i % 2 === 0 ? c.escura : c.clara}>
            {lado - i}
          </text>
          <text x={i * 100 + 92} y={lado * 100 - 7} textAnchor="end" fill={(i + lado - 1) % 2 === 0 ? c.escura : c.clara}>
            {'abcdefgh'[i]}
          </text>
        </g>
      ))}
      {vista.marcas.map((marca) => {
        const cx = (marca.casa % lado) * 100 + 50
        const cy = Math.floor(marca.casa / lado) * 100 + 50
        return (
          <g key={marca.casa} className="qpz-xz__marca" data-marca={marca.casa} data-tipo={marca.tipo}>
            <circle cx={cx} cy={cy} r="40" fill="none" stroke={c.filete} strokeWidth="4" />
            <circle cx={cx} cy={cy} r="33" fill="none" stroke={c.filete} strokeWidth="1.5" strokeDasharray="5 6" opacity="0.8" />
            <g transform={`translate(${cx - 30} ${cy - 30}) scale(0.6)`} opacity="0.42">
              <FormaDaPeca tipo={marca.tipo} corpo={c.filete} contorno="none" />
            </g>
          </g>
        )
      })}
    </svg>
  )
}

/** As formas das peças (desenho nosso, de frente, no viewBox 0 0 100 100). */
function FormaDaPeca({ tipo, corpo, contorno }: { tipo: TipoDaPeca; corpo: string; contorno: string }) {
  const base = <path d="M24 88h52v-6c0-3-2-5-5-5H29c-3 0-5 2-5 5z" />
  const tracos: Record<TipoDaPeca, ReactNode> = {
    peao: (
      <>
        {base}
        <path d="M36 77c1-11 6-17 9-22h10c3 5 8 11 9 22z" />
        <path d="M39 55h22l-3-6H42z" />
        <circle cx="50" cy="38" r="12" />
      </>
    ),
    torre: (
      <>
        {base}
        <path d="M33 77l3-34h28l3 34z" />
        <path d="M29 43V22h9v7h7v-7h10v7h7v-7h9v21z" />
        <path d="M36 50h28" fill="none" />
      </>
    ),
    bispo: (
      <>
        {base}
        <path d="M35 77c2-13 6-21 9-27h12c3 6 7 14 9 27z" />
        <path d="M40 50h20l-2-5H42z" />
        <path d="M50 14c11 9 15 17 13 25-2 6-7 8-13 8s-11-2-13-8c-2-8 2-16 13-25z" />
        <path d="M55 23l-9 13" fill="none" />
        <circle cx="50" cy="11" r="4" />
      </>
    ),
    cavalo: (
      <>
        {base}
        <path d="M30 77c0-13 5-21 12-28-6 3-12 5-16 1-3-3-2-8 1-11l15-15c2-7 6-11 12-11l2 7c11 5 17 17 15 31-1 9-4 17-4 26z" />
        <circle cx="45" cy="30" r="2.6" fill={contorno === 'none' ? corpo : contorno} stroke="none" />
        <path d="M62 22c5 6 7 14 6 22" fill="none" />
      </>
    ),
    dama: (
      <>
        {base}
        <path d="M33 77c3-15 7-24 10-32h14c3 8 7 17 10 32z" />
        <path d="M30 31l9 15h22l9-15-12 8-8-15-8 15z" />
        <circle cx="30" cy="29" r="4" />
        <circle cx="40" cy="21" r="4" />
        <circle cx="50" cy="16" r="4.5" />
        <circle cx="60" cy="21" r="4" />
        <circle cx="70" cy="29" r="4" />
      </>
    ),
    rei: (
      <>
        {base}
        <path d="M33 77c3-15 7-24 10-32h14c3 8 7 17 10 32z" />
        <path d="M34 45l-3-17 11 8 8-13 8 13 11-8-3 17z" />
        {/* O remate do rei é um sol pequeno, a marca desta mesa. */}
        <circle cx="50" cy="13" r="6" />
        <path d="M50 3v4M50 19v4M40 13h4M56 13h4" fill="none" />
      </>
    ),
  }
  return (
    <g fill={corpo} stroke={contorno} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      {tracos[tipo]}
    </g>
  )
}

function DesenhoDaPeca({ peca, acabamento, prefixo }: { peca: Pick<PecaDoXadrez, 'tipo' | 'cor'>; acabamento: AcabamentoDoXadrez; prefixo: string }) {
  const c = CORES[acabamento]
  const branca = peca.cor === 'branca'
  return (
    <svg className="qpz-xz__desenho" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <ellipse cx="50" cy="90" rx="30" ry="5" fill="rgba(0, 0, 0, 0.35)" />
      <FormaDaPeca tipo={peca.tipo} corpo={`url(#${prefixo}-${branca ? 'branca' : 'preta'})`} contorno={branca ? c.contornoBranca : c.contornoPreta} />
    </svg>
  )
}

/** A peça sozinha, com as cores dela (a grade de montar do editor). */
export function IconeDaPeca({ peca, acabamento }: { peca: Pick<PecaDoXadrez, 'tipo' | 'cor'>; acabamento: AcabamentoDoXadrez }) {
  const prefixo = useId().replace(/:/g, '')
  const c = CORES[acabamento]
  const cores = peca.cor === 'branca' ? c.branca : c.preta
  return (
    <svg className="qpz-xz__icone" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${prefixo}-${peca.cor}`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stopColor={cores[0]} />
          <stop offset="1" stopColor={cores[1]} />
        </linearGradient>
      </defs>
      <FormaDaPeca tipo={peca.tipo} corpo={`url(#${prefixo}-${peca.cor})`} contorno={peca.cor === 'branca' ? c.contornoBranca : c.contornoPreta} />
    </svg>
  )
}

// ------------------------------------------------------------------ a identidade das peças (para a que andou andar)

interface PecaNaTela extends PecaDoXadrez {
  id: number
  /**
   * A promoção (30/11, 2ª leva): `andando` = o peão ainda desliza até a casa
   * de chegada e aparece como peão; `virou` = assentou e acabou de virar a
   * peça escolhida (a figura entra uma vez). Com movimento reduzido, nenhum:
   * a troca é direta.
   */
  promocao?: 'andando' | 'virou'
}

/** Cada peça é a mesma de antes: a que ficou fica; a que saiu de uma casa e entrou noutra (da mesma cor) anda; a que sumiu caiu. */
function reconciliar(antes: readonly PecaNaTela[], agora: readonly PecaDoXadrez[], novoId: () => number, animar = false): { pecas: PecaNaTela[]; caidas: PecaNaTela[] } {
  const sobra = [...antes]
  const pecas: (PecaNaTela | null)[] = agora.map((p) => {
    const i = sobra.findIndex((a) => a.casa === p.casa && a.cor === p.cor && a.tipo === p.tipo)
    return i < 0 ? null : { ...p, id: (sobra.splice(i, 1)[0] as PecaNaTela).id }
  })
  const resolvidas = agora.map((p, k) => {
    const ja = pecas[k]
    if (ja !== null && ja !== undefined) return ja
    // O peão que vira dama (ou a peça da escolha) é o mesmo peão.
    const i = sobra.findIndex((a) => a.cor === p.cor && (a.tipo === p.tipo || (a.tipo === 'peao' && PROMOCOES.includes(p.tipo))))
    if (i < 0) return { ...p, id: novoId() }
    const era = sobra.splice(i, 1)[0] as PecaNaTela
    return { ...p, id: era.id, ...(animar && era.tipo === 'peao' && p.tipo !== 'peao' ? { promocao: 'andando' as const } : {}) }
  })
  return { pecas: resolvidas, caidas: sobra }
}

// ------------------------------------------------------------------ o tabuleiro

export interface PropsDoTabuleiro {
  xadrez: XadrezNaVista
  resolvido: boolean
  /** Ausente = só para ver (o editor, a miniatura). `promove` = a peça da promoção à escolha. */
  onLance?: (de: number, para: number, promove?: TipoDaPeca) => void
  /** O Recomeçar do jogador: as peças voltam ao começo. */
  onRecomecar?: () => void
  /** O nome de quem olha: o que ele mesmo jogou aparece como "Você". */
  eu?: string
  /** Onde a tela do jogador pendura o teclado do tabuleiro; ausente = as casas ouvem as teclas elas mesmas. */
  teclado?: RefObject<TecladoDoControle | null>
  /** Na lista "Meus puzzles": sem a coluna e sem movimento. */
  miniatura?: boolean
}

export function TabuleiroDoXadrez({ xadrez, resolvido, onLance, onRecomecar, eu, teclado, miniatura = false }: PropsDoTabuleiro) {
  const prefixo = useId().replace(/:/g, '')
  const mesaRef = useRef<HTMLDivElement>(null)
  const { lado } = xadrez
  const parada = xadrez.estado === 'afogado' || xadrez.estado === 'perdeu'

  // A previsão do lance do jogador e a pausa antes da resposta das pretas.
  const [previsto, setPrevisto] = useState<{ pecas: PecaDoXadrez[]; lances: number } | null>(null)
  useEffect(() => {
    if (previsto === null) return
    const espera = window.setTimeout(() => setPrevisto(null), ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [previsto])
  const [revelado, setRevelado] = useState(xadrez.lances)
  const antesDaResposta = xadrez.ultima?.antes ?? null
  const esperandoResposta = xadrez.lances > revelado && antesDaResposta !== null
  useEffect(() => {
    if (xadrez.lances === revelado) return
    if (xadrez.lances < revelado || antesDaResposta === null || miniatura) {
      setRevelado(xadrez.lances)
      return
    }
    const espera = window.setTimeout(() => setRevelado(xadrez.lances), RESPOSTA_MS)
    return () => window.clearTimeout(espera)
  }, [xadrez.lances, revelado, antesDaResposta, miniatura])
  const pecas = previsto !== null && previsto.lances > xadrez.lances ? previsto.pecas : esperandoResposta ? antesDaResposta : xadrez.pecas
  const pensando = (previsto !== null && previsto.lances > xadrez.lances) || esperandoResposta
  const interativo = onLance !== undefined && !resolvido && !miniatura && !parada
  const comVez = interativo && !pensando

  // Cada peça é a mesma de antes (a que andou anda; a capturada cai).
  const proximoId = useRef(1)
  const naTelaAntes = useRef<PecaNaTela[]>([])
  const chaveAgora = pecas.map((p) => `${p.casa}${p.cor}${p.tipo}`).join(',')
  const [naTela, setNaTela] = useState<{ chave: string; pecas: PecaNaTela[]; caidas: PecaNaTela[] }>(() => {
    const feito = reconciliar([], pecas, () => proximoId.current++)
    return { chave: chaveAgora, pecas: feito.pecas, caidas: [] }
  })
  if (naTela.chave !== chaveAgora) {
    const feito = reconciliar(naTela.pecas, pecas, () => proximoId.current++, !miniatura && !movimentoReduzido())
    setNaTela({ chave: chaveAgora, pecas: feito.pecas, caidas: miniatura ? [] : feito.caidas })
  }
  // O peão que promove assenta (o deslize de ANDA_MS) e só então vira a peça escolhida.
  const promovendo = naTela.pecas.some((p) => p.promocao === 'andando')
  useEffect(() => {
    if (!promovendo) return
    const assenta = window.setTimeout(() => setNaTela((antes) => ({ ...antes, pecas: antes.pecas.map((p) => (p.promocao === 'andando' ? { ...p, promocao: 'virou' } : p)) })), ANDA_MS)
    return () => window.clearTimeout(assenta)
  }, [promovendo])
  useEffect(() => {
    if (naTela.caidas.length === 0) return
    const some = window.setTimeout(() => setNaTela((antes) => ({ ...antes, caidas: [] })), CAIDA_MS)
    return () => window.clearTimeout(some)
  }, [naTela.caidas])

  // Os sons: o toque da peça (o das pretas mais grave), a captura, o xeque e o mate.
  useLayoutEffect(() => {
    const antes = naTelaAntes.current
    naTelaAntes.current = naTela.pecas
    if (miniatura || antes.length === 0) return
    const mudou = naTela.pecas.filter((p) => !antes.some((a) => a.id === p.id && a.casa === p.casa))
    // Um lance mexe uma peça; o roque, duas (o rei e a torre): um toque só.
    if (mudou.length < 1 || mudou.length > 2) return
    const quem = (mudou.find((p) => p.tipo === 'rei') ?? mudou[0]) as PecaNaTela
    tocarSomDoXadrez(naTela.caidas.length > 0 ? 'captura' : quem.cor === 'preta' ? 'resposta' : 'lance')
    const xeque = reiEmXeque(naTela.pecas, lado, quem.cor === 'branca' ? 'preta' : 'branca')
    if (!xeque) return
    const toca = window.setTimeout(() => tocarSomDoXadrez('xeque'), 160)
    return () => window.clearTimeout(toca)
  }, [naTela, lado, miniatura])
  const jaResolvido = useRef(resolvido)
  useEffect(() => {
    if (resolvido && !jaResolvido.current && !miniatura) tocarSomDoXadrez('mate')
    jaResolvido.current = resolvido
  }, [resolvido, miniatura])

  // A mesa com as regras, o roque e o en passant que o host mandou.
  const posicao = contextoDaVista(xadrez)
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const daCasa = (casa: number) => pecas.find((p) => p.casa === casa)
  const escolhidaAgora = comVez && escolhida !== null && daCasa(escolhida)?.cor === 'branca' ? escolhida : null
  const destinos = escolhidaAgora === null ? [] : destinosDaPeca(pecas, posicao, escolhidaAgora)
  const guardadas = escolhidaAgora === null || xadrez.objetivo !== 'marcas' ? [] : Array.from({ length: lado * lado }, (_, c) => c).filter((c) => casaGuardada(pecas, posicao, escolhidaAgora, c))
  // A escolha da promoção aberta: o lance que a pediu e se veio do teclado (aí sem animação de entrada).
  const [promocao, setPromocao] = useState<{ de: number; para: number; teclado: boolean } | null>(null)
  const [focoDaPromo, setFocoDaPromo] = useState(0)
  const promocaoAgora = comVez && promocao !== null && daCasa(promocao.de)?.tipo === 'peao' ? promocao : null
  const [cursor, setCursor] = useState<number>(() => pecas.find((p) => p.cor === 'branca')?.casa ?? 0)
  const focarCursor = useRef(false)
  const [falado, setFalado] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [recusa, setRecusa] = useState<{ casa: number; vez: number } | null>(null)
  const [arrasto, setArrasto] = useState<{ de: number; dx: number; dy: number; sobre: number | null } | null>(null)

  useEffect(() => {
    if (recusa === null) return
    const fim = window.setTimeout(() => setRecusa(null), movimentoReduzido() ? 0 : RECUSA_MS + 40)
    return () => window.clearTimeout(fim)
  }, [recusa])

  // O que a vista do host traz de novo vira fala (o lance de quem jogou e a resposta das pretas).
  const faladoDaVez = useRef(xadrez.lances)
  useEffect(() => {
    if (xadrez.lances === faladoDaVez.current || esperandoResposta || miniatura) return
    faladoDaVez.current = xadrez.lances
    const ultima = xadrez.ultima
    if (ultima === null) return
    const final = xadrez.pecas
    const quemJogou = ultima.por === '' || ultima.por === eu ? 'Você' : ultima.por
    const mexida = (ultima.antes ?? final).find((p) => p.casa === ultima.para)
    const partes = [`${quemJogou}: ${descreverLance(mexida?.tipo, ultima.de, ultima.para, lado, ultima.promove)}.`]
    if (ultima.resposta !== null) {
      const dela = final.find((p) => p.casa === ultima.resposta?.para)
      const quem = xadrez.objetivo === 'marcas' ? 'Sentinela' : 'Pretas'
      partes.push(`${quem}: ${descreverLance(dela?.tipo, ultima.resposta.de, ultima.resposta.para, lado, ultima.resposta.promove, true)}.`)
    }
    if (resolvido) partes.push(xadrez.objetivo === 'mate' ? 'Xeque-mate.' : 'Toda marca tem a sua peça.')
    else if (reiEmXeque(final, lado, 'branca')) partes.push('Seu rei está em xeque.')
    else if (reiEmXeque(final, lado, 'preta')) partes.push('Xeque.')
    setFalado(partes.join(' '))
  }, [xadrez.lances, xadrez.ultima, xadrez.pecas, xadrez.objetivo, esperandoResposta, resolvido, eu, lado, miniatura])

  const recusar = (casa: number, texto: string) => {
    setRecusa((antes) => ({ casa, vez: (antes?.vez ?? 0) + 1 }))
    setAviso(texto)
    setFalado(texto)
    tocarSomDoXadrez('recusa')
  }

  const jogar = (de: number, para: number, promove?: TipoDaPeca, porTeclado = false) => {
    if (!comVez || onLance === undefined) return
    const peca = daCasa(de)
    if (peca === undefined) return
    // O peão que chega ao fim com a promoção à escolha: primeiro a escolha da peça, depois o lance.
    if (promove === undefined && pedeEscolha(pecas, posicao, de, para)) {
      setPromocao({ de, para, teclado: porTeclado })
      setFocoDaPromo(0)
      setAviso(null)
      setFalado(`O peão chega a ${nomeDaCasa(para, lado)}: escolha a peça. Dama, torre, bispo ou cavalo; as setas mudam, Enter escolhe, Esc desiste.`)
      return
    }
    setPromocao(null)
    setPrevisto({ pecas: pecasDepoisDoLance(pecas, posicao, { de, para, ...(promove !== undefined ? { promove } : {}) }), lances: xadrez.lances + 1 })
    setEscolhida(null)
    setAviso(null)
    setCursor(para)
    onLance(de, para, promove)
  }

  const escolherPromocao = (tipo: TipoDaPeca) => {
    if (promocaoAgora === null) return
    if (promocaoAgora.teclado) focarCursor.current = true
    jogar(promocaoAgora.de, promocaoAgora.para, tipo)
  }
  const desistirDaPromocao = () => {
    if (promocaoAgora === null) return
    setPromocao(null)
    setCursor(promocaoAgora.de)
    focarCursor.current = true
    setFalado('A promoção ficou para depois: o peão continua escolhido.')
  }

  const ativar = (casa: number, porTeclado = false) => {
    if (!comVez) return
    setCursor(casa)
    if (escolhidaAgora !== null && destinos.includes(casa)) {
      jogar(escolhidaAgora, casa, undefined, porTeclado)
      return
    }
    const aqui = daCasa(casa)
    if (escolhidaAgora !== null && guardadas.includes(casa)) {
      const peca = daCasa(escolhidaAgora)
      recusar(escolhidaAgora, `${peca === undefined ? 'A peça' : capitalizar(comArtigo(peca.tipo))} não para em ${nomeDaCasa(casa, lado)}: a casa está guardada por uma sentinela.`)
      return
    }
    if (aqui?.cor === 'branca') {
      setAviso(null)
      setEscolhida(escolhidaAgora === casa ? null : casa)
      if (escolhidaAgora !== casa) {
        const quantos = destinosDaPeca(pecas, posicao, casa).length
        setFalado(`${capitalizar(nomeDaPeca(aqui))} em ${nomeDaCasa(casa, lado)} escolhido${aqui.tipo === 'dama' || aqui.tipo === 'torre' ? 'a' : ''}: ${quantos === 0 ? 'não tem lance agora' : `${quantos} ${quantos === 1 ? 'casa' : 'casas'} para ir`}.`)
      }
      return
    }
    if (escolhidaAgora !== null) {
      const peca = daCasa(escolhidaAgora)
      const xeque = peca !== undefined && reiEmXeque(pecas, lado, 'branca')
      recusar(escolhidaAgora, `${peca === undefined ? 'A peça' : capitalizar(comArtigo(peca.tipo))} não vai para ${nomeDaCasa(casa, lado)}${xeque ? ': o seu rei está em xeque' : ''}.`)
    }
  }

  // O teclado: as setas andam pelas casas, Enter e Espaço escolhem e jogam (pelo clique do botão), Esc solta.
  const tecla = (evento: KeyboardEvent): boolean => {
    if (miniatura || onLance === undefined) return false
    // Com a escolha da promoção aberta, as teclas são dela: as setas andam pelas peças, Enter escolhe, Esc desiste.
    if (promocaoAgora !== null) {
      if (evento.key === 'Escape') {
        desistirDaPromocao()
        return true
      }
      const passo = evento.key === 'ArrowUp' || evento.key === 'ArrowLeft' ? -1 : evento.key === 'ArrowDown' || evento.key === 'ArrowRight' ? 1 : 0
      if (passo !== 0) {
        evento.preventDefault()
        setFocoDaPromo((antes) => (antes + passo + PROMOCOES.length) % PROMOCOES.length)
        return true
      }
      if ((evento.key === 'Enter' || evento.key === ' ') && !(document.activeElement instanceof HTMLElement && document.activeElement.dataset.promove !== undefined)) {
        evento.preventDefault()
        escolherPromocao(PROMOCOES[focoDaPromo] ?? 'dama')
        return true
      }
      return false
    }
    if (evento.key === 'Escape') {
      if (escolhidaAgora === null) return false
      setEscolhida(null)
      setCursor(escolhidaAgora)
      focarCursor.current = true
      return true
    }
    const seta = SETAS[evento.key]
    if (seta !== undefined) {
      evento.preventDefault()
      const x = Math.min(lado - 1, Math.max(0, (cursor % lado) + seta[0]))
      const y = Math.min(lado - 1, Math.max(0, Math.floor(cursor / lado) + seta[1]))
      setCursor(y * lado + x)
      focarCursor.current = true
      return true
    }
    // Enter e Espaço sem o foco numa casa (o teclado pendurado na tela): agem na casa do cursor.
    if ((evento.key === 'Enter' || evento.key === ' ') && !(document.activeElement instanceof HTMLElement && document.activeElement.dataset.casa !== undefined)) {
      evento.preventDefault()
      ativar(cursor, true)
      focarCursor.current = true
      return true
    }
    return false
  }
  // A escolha aberta (ou a seta que mudou de peça) leva o foco à peça da vez.
  useEffect(() => {
    if (promocaoAgora === null) return
    mesaRef.current?.querySelector<HTMLButtonElement>(`[data-promove="${PROMOCOES[focoDaPromo] ?? 'dama'}"]`)?.focus({ preventScroll: true })
  }, [promocaoAgora, focoDaPromo])
  const teclaAgora = useRef(tecla)
  useEffect(() => {
    teclaAgora.current = tecla
  })
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => teclaAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])
  useEffect(() => {
    if (!focarCursor.current || promocaoAgora !== null) return
    focarCursor.current = false
    mesaRef.current?.querySelector<HTMLButtonElement>(`[data-casa="${cursor}"]`)?.focus({ preventScroll: true })
  })

  // O arrasto: a peça segue o ponteiro, a casa de baixo acende (ou mostra que não dá) e soltar joga; fora de casa boa, ela volta.
  const gesto = useRef<{ id: number; de: number; x0: number; y0: number; andou: boolean } | null>(null)
  const engoleClique = useRef(false)
  const casaDoPonteiro = (x: number, y: number): number | null => {
    const caixa = mesaRef.current?.getBoundingClientRect()
    if (caixa === undefined || caixa.width === 0) return null
    const cx = Math.floor(((x - caixa.left) / caixa.width) * lado)
    const cy = Math.floor(((y - caixa.top) / caixa.height) * lado)
    return cx < 0 || cy < 0 || cx >= lado || cy >= lado ? null : cy * lado + cx
  }
  const apertar = (evento: EventoDePonteiro<HTMLButtonElement>, casa: number) => {
    if (!comVez || evento.button !== 0 || gesto.current !== null || daCasa(casa)?.cor !== 'branca') return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    gesto.current = { id: evento.pointerId, de: casa, x0: evento.clientX, y0: evento.clientY, andou: false }
  }
  const mover = (evento: EventoDePonteiro<HTMLButtonElement>) => {
    const g = gesto.current
    if (g === null || g.id !== evento.pointerId) return
    const dx = evento.clientX - g.x0
    const dy = evento.clientY - g.y0
    if (!g.andou && Math.hypot(dx, dy) < TOQUE_PX) return
    if (!g.andou) {
      g.andou = true
      setEscolhida(g.de)
    }
    setArrasto({ de: g.de, dx, dy, sobre: casaDoPonteiro(evento.clientX, evento.clientY) })
  }
  const soltar = (evento: EventoDePonteiro<HTMLButtonElement>, cancelou: boolean) => {
    const g = gesto.current
    if (g === null || g.id !== evento.pointerId) return
    gesto.current = null
    const solto = arrasto
    setArrasto(null)
    if (!g.andou) return
    engoleClique.current = true
    if (cancelou || solto === null || solto.sobre === null || solto.sobre === g.de) return
    if (destinosDaPeca(pecas, posicao, g.de).includes(solto.sobre)) jogar(g.de, solto.sobre)
    else ativar(solto.sobre)
  }

  const ultima = xadrez.ultima
  const marcadas = new Set<number>(ultima === null ? [] : [ultima.de, ultima.para])
  const respondidas = new Set<number>(ultima === null || ultima.resposta === null || esperandoResposta ? [] : [ultima.resposta.de, ultima.resposta.para])
  const xequeBranco = reiEmXeque(pecas, lado, 'branca')
  const xequePreto = reiEmXeque(pecas, lado, 'preta')
  const sobre = arrasto?.sobre ?? null
  const sobreBoa = sobre !== null && arrasto !== null && sobre !== arrasto.de && destinos.includes(sobre)
  const sobreRuim = sobre !== null && arrasto !== null && sobre !== arrasto.de && !destinos.includes(sobre)
  const noLugar = xadrez.marcas.filter((m) => pecas.some((p) => p.casa === m.casa && p.cor === 'branca' && p.tipo === m.tipo)).length
  const podeRecomecar = onRecomecar !== undefined && !resolvido && !miniatura
  const chama = xadrez.estado === 'escapou' || parada
  const titulo = resolvido
    ? xadrez.objetivo === 'mate'
      ? 'Xeque-mate.'
      : 'Toda marca tem a sua peça.'
    : xadrez.estado === 'afogado'
      ? 'Afogado: empate.'
      : xadrez.estado === 'perdeu'
        ? 'Suas peças levaram mate.'
        : xadrez.estado === 'escapou'
          ? xadrez.objetivo === 'mate'
            ? 'O rei preto escapou.'
            : 'Daqui as peças não chegam.'
          : xadrez.objetivo === 'mate'
            ? 'Dê xeque-mate no rei preto'
            : 'Leve cada peça à sua marca'
  const minimo = xadrez.minimo === null ? '' : xadrez.objetivo === 'mate' ? `Mate em ${xadrez.minimo}` : `Resolve em ${xadrez.minimo}`
  const lances = `${xadrez.lances} ${xadrez.lances === 1 ? 'lance feito' : 'lances feitos'}`
  const deOutro = ultima !== null && ultima.por !== '' && ultima.por !== eu ? ultima.por : null
  const textoDaUltima = ultima === null ? null : textoDoLance(ultima, xadrez.pecas, lado, deOutro, esperandoResposta, xadrez.objetivo)

  return (
    <div
      className={classes('qpz-xz', resolvido && 'is-resolvido', !interativo && 'is-parado', miniatura && 'is-miniatura', pensando && 'is-pensando')}
      data-acabamento={xadrez.acabamento}
      data-objetivo={xadrez.objetivo}
      data-regras={JSON.stringify(xadrez.regras ?? {})}
      data-direitos={xadrez.direitos ?? 0}
      data-en-passant={xadrez.enPassant ?? -1}
    >
      <div
        ref={mesaRef}
        className="qpz-xz__mesa"
        style={noQuadro(MESA.x, MESA.y, MESA.lado, MESA.lado)}
        role="group"
        aria-label={interativo ? `Tabuleiro ${lado} por ${lado}: ${xadrez.objetivo === 'mate' ? 'as brancas jogam e dão mate' : 'leve as peças brancas às marcas'}` : `Tabuleiro ${lado} por ${lado}`}
      >
        <svg width="0" height="0" className="qpz-xz__defs" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`${prefixo}-branca`} x1="0" y1="0" x2="1" y2="0.6">
              <stop offset="0" stopColor={CORES[xadrez.acabamento].branca[0]} />
              <stop offset="1" stopColor={CORES[xadrez.acabamento].branca[1]} />
            </linearGradient>
            <linearGradient id={`${prefixo}-preta`} x1="0" y1="0" x2="1" y2="0.6">
              <stop offset="0" stopColor={CORES[xadrez.acabamento].preta[0]} />
              <stop offset="1" stopColor={CORES[xadrez.acabamento].preta[1]} />
            </linearGradient>
          </defs>
        </svg>
        <CasasDaMesa vista={xadrez} prefixo={prefixo} />
        {[...marcadas].map((casa) => (
          <span key={`u${casa}`} className="qpz-xz__rastro" style={naCasa(casa, lado)} aria-hidden="true" />
        ))}
        {[...respondidas].map((casa) => (
          <span key={`r${casa}`} className="qpz-xz__rastro is-das-pretas" style={naCasa(casa, lado)} aria-hidden="true" />
        ))}
        {escolhidaAgora !== null && <span className="qpz-xz__escolha" style={naCasa(escolhidaAgora, lado)} aria-hidden="true" />}
        {sobreBoa && <span className="qpz-xz__alvo" style={naCasa(sobre, lado)} aria-hidden="true" />}
        {sobreRuim && <span className="qpz-xz__alvo is-ruim" style={naCasa(sobre, lado)} aria-hidden="true" />}
        {naTela.caidas.map((p) => (
          <span key={`c${p.id}`} className="qpz-xz__peca is-caindo" style={naCasa(p.casa, lado)} aria-hidden="true">
            <DesenhoDaPeca peca={p} acabamento={xadrez.acabamento} prefixo={prefixo} />
          </span>
        ))}
        {naTela.pecas.map((p) => {
          const arrastada = arrasto !== null && arrasto.de === p.casa
          const emXeque = p.tipo === 'rei' && ((p.cor === 'branca' && xequeBranco) || (p.cor === 'preta' && xequePreto))
          const recusada = recusa !== null && recusa.casa === p.casa
          return (
            <span
              key={p.id}
              className={classes('qpz-xz__peca', `is-${p.cor}`, arrastada && 'is-arrastada', emXeque && 'is-em-xeque', escolhidaAgora === p.casa && 'is-escolhida')}
              style={naCasa(p.casa, lado, arrastada ? arrasto.dx : 0, arrastada ? arrasto.dy : 0)}
              data-peca={`${p.cor}-${p.tipo}`}
              data-casa-da-peca={p.casa}
              aria-hidden="true"
            >
              <span key={recusada ? `r${recusa.vez}` : p.promocao === 'virou' ? 'v' : 'f'} className={classes('qpz-xz__figura', recusada && 'is-recusada', p.promocao === 'virou' && 'is-virou')}>
                <DesenhoDaPeca peca={p.promocao === 'andando' ? { ...p, tipo: 'peao' } : p} acabamento={xadrez.acabamento} prefixo={prefixo} />
              </span>
            </span>
          )
        })}
        {destinos.map((casa) => (
          <span key={`d${casa}`} className={classes('qpz-xz__ponto', (daCasa(casa) !== undefined || (escolhidaAgora !== null && jeitoDoLance(pecas, lado, escolhidaAgora, casa) === 'en-passant')) && 'is-captura')} style={naCasa(casa, lado)} aria-hidden="true" />
        ))}
        {guardadas.map((casa) => (
          <span key={`g${casa}`} className="qpz-xz__guardada" style={naCasa(casa, lado)} aria-hidden="true" />
        ))}
        {!miniatura && (
          <div className="qpz-xz__casas-botoes">
            {Array.from({ length: lado * lado }, (_, casa) => {
              const aqui = daCasa(casa)
              const marca = xadrez.marcas.find((m) => m.casa === casa)
              const partes = [nomeDaCasa(casa, lado), aqui === undefined ? 'vazia' : nomeDaPeca(aqui)]
              if (marca !== undefined) partes.push(`marca ${NOME_DA_MARCA(marca.tipo)}`)
              if (escolhidaAgora === casa) partes.push('escolhida')
              if (destinos.includes(casa) && escolhidaAgora !== null) partes.push(TEXTO_DO_DESTINO[jeitoDoLance(pecas, lado, escolhidaAgora, casa)](aqui))
              if (guardadas.includes(casa)) partes.push('guardada')
              return (
                <button
                  key={casa}
                  type="button"
                  className="qpz-xz__casa"
                  style={naCasa(casa, lado)}
                  data-casa={casa}
                  tabIndex={onLance !== undefined && casa === cursor ? 0 : -1}
                  aria-label={partes.join(', ')}
                  aria-disabled={!comVez || undefined}
                  onPointerDown={(evento) => apertar(evento, casa)}
                  onPointerMove={mover}
                  onPointerUp={(evento) => soltar(evento, false)}
                  onPointerCancel={(evento) => soltar(evento, true)}
                  onFocus={() => setCursor(casa)}
                  onClick={(evento) => {
                    if (engoleClique.current) {
                      engoleClique.current = false
                      return
                    }
                    // detail 0 = o clique veio do Enter ou do Espaço (o teclado).
                    ativar(casa, evento.detail === 0)
                  }}
                  onKeyDown={teclado === undefined ? (evento) => void tecla(evento.nativeEvent) : undefined}
                />
              )
            })}
          </div>
        )}
        {promocaoAgora !== null && (
          <>
            <button type="button" className="qpz-xz__promo-fundo" tabIndex={-1} aria-label="Desistir da promoção" onClick={desistirDaPromocao} data-teclado={promocaoAgora.teclado || undefined} />
            <div className="qpz-xz__promo" role="group" aria-label={`O peão chega a ${nomeDaCasa(promocaoAgora.para, lado)}: escolha a peça`} style={naColuna(promocaoAgora.para, lado)} data-teclado={promocaoAgora.teclado || undefined}>
              {PROMOCOES.map((tipo, i) => (
                <button
                  key={tipo}
                  type="button"
                  className="qpz-xz__promo-opcao"
                  data-promove={tipo}
                  tabIndex={i === focoDaPromo ? 0 : -1}
                  aria-label={`Virar ${NOME_DA_PECA[tipo]}`}
                  onClick={() => escolherPromocao(tipo)}
                  onFocus={() => setFocoDaPromo(i)}
                  onKeyDown={teclado === undefined ? (evento) => void tecla(evento.nativeEvent) : undefined}
                >
                  <DesenhoDaPeca peca={{ tipo, cor: 'branca' }} acabamento={xadrez.acabamento} prefixo={prefixo} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {onLance !== undefined && !miniatura && (
        <div className="qpz-xz__painel" style={noQuadro(PAINEL.x, PAINEL.y, PAINEL.largura)}>
          <p className="qpz-xz__titulo">{titulo}</p>
          <p className="qpz-xz__contas">
            {minimo !== '' && <span>{minimo}, no mínimo</span>}
            <span>{xadrez.objetivo === 'marcas' ? `${noLugar} de ${xadrez.marcas.length} no lugar, ${lances}` : lances}</span>
          </p>
          {textoDaUltima !== null && <p className={classes('qpz-xz__ultima', deOutro !== null && 'is-de-outro')}>{textoDaUltima}</p>}
          {pensando && !resolvido && <p className="qpz-xz__vez">As pretas pensam…</p>}
          {!pensando && xequeBranco && !resolvido && <p className="qpz-xz__aviso">Seu rei está em xeque: tire-o do ataque.</p>}
          {aviso !== null && !resolvido && <p className="qpz-xz__aviso">{aviso}</p>}
          {promocaoAgora !== null && <p className="qpz-xz__aviso">O peão chegou ao fim: escolha no tabuleiro a peça em que ele vira.</p>}
          {!resolvido && (
            <ul className="qpz-xz__regras">
              {regrasEmPalavras(xadrez, lado).map((linha) => (
                <li key={linha}>{linha}</li>
              ))}
            </ul>
          )}
          {podeRecomecar && (
            <button
              type="button"
              className={classes('qpz-xz__recomecar', chama && 'is-chamando')}
              onClick={() => {
                setPrevisto(null)
                setEscolhida(null)
                setPromocao(null)
                setAviso(null)
                onRecomecar?.()
              }}
            >
              Recomeçar o tabuleiro
            </button>
          )}
          {!resolvido && <p className="qpz-xz__dica">Clique numa peça branca e depois na casa, ou arraste-a. No teclado: as setas andam pelas casas, Enter escolhe e joga, Esc solta.</p>}
        </div>
      )}
      <span className="qpz-xz__leitor" aria-live="polite">
        {falado}
      </span>
    </div>
  )
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

function NOME_DA_PECA_CURTO(tipo: TipoDaPeca): string {
  return { rei: 'rei', dama: 'dama', torre: 'torre', bispo: 'bispo', cavalo: 'cavalo', peao: 'peão' }[tipo]
}

function NOME_DA_MARCA(tipo: TipoDaPeca): string {
  return `${tipo === 'dama' || tipo === 'torre' ? 'da' : 'do'} ${NOME_DA_PECA_CURTO(tipo)}`
}

/** "Você: torre para a4 · Pretas: rei para b1" (ou o nome de quem jogou; o roque e a promoção pelo nome). */
function textoDoLance(ultima: NonNullable<XadrezNaVista['ultima']>, pecas: readonly PecaDoXadrez[], lado: number, deOutro: string | null, esperando: boolean, objetivo: XadrezNaVista['objetivo']): string {
  const mexida = (ultima.antes ?? pecas).find((p) => p.casa === ultima.para)
  const quem = deOutro ?? 'Você'
  const branco = `${quem}: ${descreverLance(mexida?.tipo, ultima.de, ultima.para, lado, ultima.promove)}`
  if (ultima.resposta === null || esperando) return branco
  const dela = pecas.find((p) => p.casa === ultima.resposta?.para)
  return `${branco} · ${objetivo === 'marcas' ? 'Sentinela' : 'Pretas'}: ${descreverLance(dela?.tipo, ultima.resposta.de, ultima.resposta.para, lado, ultima.resposta.promove)}`
}

/** O que a casa de destino diz ao leitor de tela, pelo jeito do lance. */
const TEXTO_DO_DESTINO: Readonly<Record<ReturnType<typeof jeitoDoLance>, (aqui: PecaDoXadrez | undefined) => string>> = {
  'roque-pequeno': () => 'roque pequeno aqui',
  'roque-grande': () => 'roque grande aqui',
  'en-passant': () => 'captura en passant aqui',
  promocao: (aqui) => (aqui === undefined ? 'o peão chega ao fim aqui' : `captura ${comArtigo(aqui.tipo)} e chega ao fim`),
  captura: (aqui) => (aqui === undefined ? 'pode ir aqui' : `captura ${comArtigo(aqui.tipo)}`),
  lance: () => 'pode ir aqui',
}

/** As regras da mesa em palavras, para a coluna do jogador (as que valem nesta partida). */
function regrasEmPalavras(xadrez: XadrezNaVista, lado: number): string[] {
  const r = xadrez.regras ?? {}
  const duplo = r.passoDuplo === true && lado >= LADO_DO_PASSO_DUPLO
  const peao = `O peão anda uma casa${duplo ? ' (duas, saindo da segunda fileira)' : ''} e, no fim do tabuleiro, vira ${r.promocao === 'escolha' ? 'a peça que você escolher' : 'dama'}.`
  const linhas = [`Cada peça anda como no xadrez. ${peao}`]
  const extras = [...(duplo && r.enPassant === true && xadrez.objetivo === 'mate' ? ['en passant'] : []), ...(r.roque === true ? ['roque (o rei anda duas casas para o lado da torre do canto, se nenhum dos dois andou)'] : [])]
  if (extras.length > 0) linhas.push(`${extras.length === 1 ? 'Vale' : 'Valem'} o ${extras.join(' e o ')}.`)
  if (xadrez.objetivo === 'mate') linhas.push('As pretas respondem a cada lance seu, com a melhor defesa.')
  else if (r.sentinelasAndam === true) linhas.push('As pretas são sentinelas e guardam as casas que atacam. Depois de cada lance seu, anda a que pode chegar mais perto da peça que você mexeu (nunca para numa marca). Ninguém captura.')
  else linhas.push('As pretas são sentinelas: não andam e guardam as casas que atacam. Ninguém captura.')
  return linhas
}
