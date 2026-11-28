/**
 * O LABIRINTO DA BOLINHA NO QUADRO DO PUZZLE (28/11): a mesa por baixo
 * (`BaseDaBolinha`) e o que se mexe (`PainelDaBolinha`): a caixa que inclina, a
 * bolinha que rola, a coluna dos controles e a legenda.
 *
 * Inclinar: as setas do teclado (ou W, A, S e D), os quatro botões da coluna,
 * arrastar (ou dar um peteleco) na caixa para um lado, ou tocar na caixa do lado
 * para onde a bolinha deve ir. A bolinha rola com física de passo fixo
 * (`fisica.ts`) até a casa que a regra do host dá, pintada só por `transform`, a
 * cada quadro, fora do React. Enquanto ela rola, a próxima inclinação espera
 * (uma só) e nada mais vai pelo fio. O teclado e o movimento reduzido andam de
 * casa em casa, sem rolar e sem inclinar a caixa.
 *
 * A tela prevê a inclinação (`preverInclinacao`) e o host confirma pela vista;
 * a inclinação de outra pessoa rola do mesmo jeito, com o nome dela. Sem
 * `onInclinar` (o editor), tudo é só para ver.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import { DIRECOES_DA_BOLINHA } from '../tipos'
import type { BolinhaNaVista, DirecaoDaBolinha } from '../tipos'
import { ALTURA_DO_QUADRO, BOLA_NA_CASA, BORDA, CAIXA, CENTRO_NA_BOLA, LADO_DO_FUNDO, LARGURA_DO_QUADRO, LEGENDA, PAINEL, centroDaCasa, urlDaBola, urlDaCaixa, urlDaMesaDaBolinha } from './arte'
import { labirintoDaVista, NOME_DA_DIRECAO, paradaDaRolagem, preverInclinacao, rolar, textoDasInclinacoes, textoDoTempo, type FimDaRolagem, type Rolagem } from './bolinha'
import { filaDasInclinacoes, MS_POR_CASA_REDUZIDO, MS_POR_CASA_TECLADO, posicaoNaTrajetoria, posicaoPorCasas, trajetoriaDaRolagem, type Trajetoria } from './fisica'
import { tocarRolagem, tocarSomDaBolinha } from './somDaBolinha'
import './bolinha.css'

/** A previsão cai se o host não chegar nela neste tempo (a recusa não muda a vista). */
const ESPERA_DA_VISTA_MS = 1600
const QUEDA_MS = 260
const VOLTA_MS = 200
const ENCOSTA_MS = 180
/** Um arrasto vira inclinação depois disto (px); até aqui é um toque. */
const ARRASTO_PX = 22
const TOQUE_PX = 8
/** A esfera ocupa 80% da arte da bola (raio 40 de 100). */
const ESFERA_NA_ARTE = 0.8

type Origem = 'ponteiro' | 'teclado'
interface Pedido {
  direcao: DirecaoDaBolinha
  origem: Origem
}

interface Animacao {
  inicio: number
  x0: number
  y0: number
  dx: number
  dy: number
  comprimento: number
  trajetoria: Trajetoria | null
  msPorCasa: number
  fim: FimDaRolagem
  destino: number
  fase: 'rola' | 'cai' | 'volta'
  reduzido: boolean
}

const TECLAS: Readonly<Record<string, DirecaoDaBolinha>> = { ArrowUp: 'cima', ArrowRight: 'direita', ArrowDown: 'baixo', ArrowLeft: 'esquerda', w: 'cima', d: 'direita', s: 'baixo', a: 'esquerda', W: 'cima', D: 'direita', S: 'baixo', A: 'esquerda' }

function noQuadro(x: number, y: number, largura: number): CSSProperties {
  return { left: `${((x / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`, top: `${((y / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`, width: `${((largura / LARGURA_DO_QUADRO) * 100).toFixed(3)}%` }
}
function naCaixa(valor: number): string {
  return `${((valor / CAIXA.lado) * 100).toFixed(3)}%`
}

function dominante(dx: number, dy: number): DirecaoDaBolinha {
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : dy > 0 ? 'baixo' : 'cima'
}

/** A mesa escura por baixo da caixa: a arte do quadro, por baixo da camada. */
export function BaseDaBolinha() {
  return (
    <div className="qpz__arte qpz-bl-base">
      <img src={urlDaMesaDaBolinha()} alt="" draggable={false} />
    </div>
  )
}

export interface PropsDaCaixa {
  bolinha: BolinhaNaVista
  resolvido: boolean
  /** Ausente = só para ver (o editor e o resumo). */
  onInclinar?: (direcao: DirecaoDaBolinha) => void
  /** O Recomeçar do jogador (só aparece quando o mestre deixa). */
  onRecomecar?: () => void
  /** O nome de quem olha: o que ele mesmo inclinou não leva o nome. */
  eu?: string
  /** Onde a tela do jogador pendura o teclado da caixa; ausente = a caixa ouve as teclas ela mesma. */
  teclado?: RefObject<TecladoDoControle | null>
}

export function PainelDaBolinha({ bolinha, resolvido, onInclinar, onRecomecar, eu, teclado }: PropsDaCaixa) {
  const interativo = onInclinar !== undefined && !resolvido
  const raiz = useRef<HTMLDivElement>(null)
  const caixaRef = useRef<HTMLDivElement>(null)
  const bolaRef = useRef<HTMLDivElement>(null)
  const labirinto = labirintoDaVista(bolinha)
  const passo = LADO_DO_FUNDO / bolinha.lado
  const largura = (passo * BOLA_NA_CASA) / ESFERA_NA_ARTE

  // A previsão vale enquanto o host não chegou nesta inclinação; o "zerado" (o relógio daqui acabou, ou o Recomeçar) vale até a próxima vista.
  const [previsto, setPrevisto] = useState<BolinhaNaVista | null>(null)
  const [zerado, setZerado] = useState<{ base: BolinhaNaVista; motivo: 'tempo' | 'recomeco' } | null>(null)
  const [aviso, setAviso] = useState('')
  const [encostada, setEncostada] = useState<DirecaoDaBolinha | null>(null)
  const base = previsto !== null && previsto.inclinacoes > bolinha.inclinacoes ? previsto : bolinha
  const vista: BolinhaNaVista =
    zerado !== null && zerado.base === base && !resolvido ? { ...base, casa: base.inicio, restaMs: null, ultima: null, esgotados: base.esgotados + (zerado.motivo === 'tempo' ? 1 : 0) } : base

  useEffect(() => {
    if (previsto === null) return
    if (previsto.inclinacoes <= bolinha.inclinacoes) {
      setPrevisto(null)
      return
    }
    const espera = window.setTimeout(() => setPrevisto(null), ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [previsto, bolinha])
  useEffect(() => {
    if (encostada === null) return
    const fim = window.setTimeout(() => setEncostada(null), ENCOSTA_MS)
    return () => window.clearTimeout(fim)
  }, [encostada])

  // O que os gestos e o quadro a quadro leem (os de agora, sem esperar outro render).
  const anima = useRef<Animacao | null>(null)
  const quadro = useRef(0)
  const mostrada = useRef(bolinha.casa)
  const nVisto = useRef(bolinha.ultima?.n ?? bolinha.inclinacoes)
  const fila = useRef(filaDasInclinacoes<Pedido>())
  const agora = useRef({ vista, lado: bolinha.lado, passo, largura, interativo, resolvido, onInclinar })

  function pintar(x: number, y: number, escala = 1, opacidade = 1): void {
    const bola = bolaRef.current
    if (bola === null) return
    const g = agora.current
    const tx = ((BORDA + (x + 0.5) * g.passo - CENTRO_NA_BOLA * g.largura) / g.largura) * 100
    const ty = ((BORDA + (y + 0.5) * g.passo - CENTRO_NA_BOLA * g.largura) / g.largura) * 100
    bola.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${escala.toFixed(3)})`
    bola.style.opacity = opacidade.toFixed(3)
  }
  function pintarCasa(casa: number, escala = 1, opacidade = 1): void {
    const lado = agora.current.lado
    pintar(casa % lado, Math.floor(casa / lado), escala, opacidade)
  }
  function pintarParada(): void {
    const { vista: v, resolvido: r } = agora.current
    mostrada.current = v.casa
    if (r && v.casa === v.saida) pintarCasa(v.saida, 0.7, 0.88)
    else pintarCasa(v.casa)
  }

  function textoDoFim(a: Animacao): string {
    if (a.fim === 'saiu') return 'A bolinha caiu na saída.'
    if (a.fim === 'caiu') return `A bolinha caiu num buraco e ${agora.current.vista.aoCair === 'comeco' ? 'voltou ao começo' : 'voltou para onde estava'}.`
    return `A bolinha rolou ${a.comprimento} ${a.comprimento === 1 ? 'casa' : 'casas'} e parou.`
  }

  function quadroDaAnimacao(instante: number): void {
    const a = anima.current
    if (a === null) return
    const t = (instante - a.inicio) / 1000
    if (a.fase === 'rola') {
      const s = a.trajetoria !== null ? posicaoNaTrajetoria(a.trajetoria, t) : posicaoPorCasas(a.comprimento, t, a.msPorCasa)
      pintar(a.x0 + a.dx * s, a.y0 + a.dy * s)
      const duracao = a.trajetoria !== null ? a.trajetoria.duracaoS : (a.comprimento * a.msPorCasa) / 1000
      if (t >= duracao) {
        if (a.fim === 'parou') {
          terminar()
          return
        }
        a.fase = 'cai'
        a.inicio = instante
      }
    } else if (a.fase === 'cai') {
      const k = Math.min(1, (instante - a.inicio) / QUEDA_MS)
      const x = a.x0 + a.dx * a.comprimento
      const y = a.y0 + a.dy * a.comprimento
      // Na saída a bolinha assenta no copo de latão e fica (desacelera); no buraco ela cai acelerando, como a gravidade, e some.
      if (a.fim === 'saiu') {
        const assenta = 1 - (1 - k) * (1 - k)
        pintar(x, y, a.reduzido ? 0.7 : 1 - 0.3 * assenta, 1 - 0.12 * assenta)
      } else {
        const queda = k * k
        pintar(x, y, a.reduzido ? 1 : 1 - 0.5 * queda, 1 - queda)
      }
      if (k >= 1) {
        if (a.fim === 'saiu') {
          // A caixa destrava quando a bolinha assenta no copo (e não quando o host respondeu, no começo da rolagem).
          tocarSomDaBolinha('acerto')
          terminar()
          return
        }
        a.fase = 'volta'
        a.inicio = instante
        tocarSomDaBolinha('volta')
      }
    } else {
      // Reaparece no começo: de 0,9 e transparente até o tamanho cheio, desacelerando (nada surge do nada).
      const k = Math.min(1, (instante - a.inicio) / VOLTA_MS)
      const volta = 1 - (1 - k) ** 3
      pintarCasa(a.destino, a.reduzido ? 1 : 0.9 + 0.1 * volta, volta)
      if (k >= 1) {
        terminar()
        return
      }
    }
    quadro.current = requestAnimationFrame(quadroDaAnimacao)
  }

  function animar(rolagem: Rolagem, destino: number, direcao: DirecaoDaBolinha, origem: Origem): void {
    cancelAnimationFrame(quadro.current)
    const lado = agora.current.lado
    const de = rolagem.caminho[0] ?? destino
    const ate = rolagem.caminho.at(-1) ?? destino
    const comprimento = Math.max(1, rolagem.caminho.length - 1)
    const reduzido = movimentoReduzido()
    const porCasas = reduzido || origem === 'teclado'
    const trajetoria = porCasas ? null : trajetoriaDaRolagem(comprimento, rolagem.fim === 'parou')
    const msPorCasa = reduzido ? MS_POR_CASA_REDUZIDO : MS_POR_CASA_TECLADO
    const x0 = de % lado
    const y0 = Math.floor(de / lado)
    anima.current = { inicio: performance.now(), x0, y0, dx: ((ate % lado) - x0) / comprimento, dy: (Math.floor(ate / lado) - y0) / comprimento, comprimento, trajetoria, msPorCasa, fim: rolagem.fim, destino, fase: 'rola', reduzido }
    // A caixa inclina para o lado (só no gesto: o teclado e o movimento reduzido não inclinam).
    if (!porCasas) caixaRef.current?.setAttribute('data-inclina', direcao)
    tocarRolagem(agora.current.vista.material, trajetoria !== null ? trajetoria.chegadaS : (comprimento * msPorCasa) / 1000, rolagem.fim)
    quadro.current = requestAnimationFrame(quadroDaAnimacao)
  }

  function terminar(): void {
    const a = anima.current
    anima.current = null
    caixaRef.current?.removeAttribute('data-inclina')
    if (a !== null) {
      mostrada.current = a.destino
      setAviso(textoDoFim(a))
    }
    const proxima = fila.current.parou()
    if (proxima !== null) {
      comecar(proxima)
      return
    }
    // Nada na fila: se o host já disse outra casa (outra pessoa inclinou junto, alguém recomeçou), a bolinha vai para lá.
    if (mostrada.current !== agora.current.vista.casa || agora.current.resolvido) pintarParada()
  }

  function encostar(direcao: DirecaoDaBolinha): void {
    setEncostada(direcao)
    setAviso('A bolinha já está encostada desse lado.')
    tocarSomDaBolinha('encosta')
  }

  function comecar(pedido: Pedido): void {
    const { vista: atual, onInclinar: mandar } = agora.current
    const feito = preverInclinacao(atual, pedido.direcao)
    if (feito === null || mandar === undefined) {
      encostar(pedido.direcao)
      const proxima = fila.current.parou()
      if (proxima !== null) comecar(proxima)
      return
    }
    setPrevisto(feito.vista)
    // A próxima inclinação da fila já prevê daqui, antes do render.
    agora.current = { ...agora.current, vista: feito.vista }
    nVisto.current = feito.vista.inclinacoes
    mandar(pedido.direcao)
    if (mostrada.current !== atual.casa) pintarCasa(atual.casa)
    animar(feito.rolagem, paradaDaRolagem(feito.rolagem, labirintoDaVista(atual), atual.aoCair), pedido.direcao, pedido.origem)
  }

  function pedir(direcao: DirecaoDaBolinha, origem: Origem): void {
    if (!agora.current.interativo) return
    const vai = fila.current.pedir({ direcao, origem })
    if (vai !== null) comecar(vai)
  }

  /** A bolinha volta ao começo na tela (o relógio daqui zerou, ou o Recomeçar). */
  function voltarAoComeco(motivo: 'tempo' | 'recomeco'): void {
    cancelAnimationFrame(quadro.current)
    fila.current.limpar()
    caixaRef.current?.removeAttribute('data-inclina')
    const atual = agora.current.vista
    setZerado({ base, motivo })
    setAviso(motivo === 'tempo' ? 'O tempo acabou: a bolinha voltou ao começo.' : 'A bolinha voltou ao começo.')
    tocarSomDaBolinha('volta')
    anima.current = { inicio: performance.now(), x0: 0, y0: 0, dx: 0, dy: 0, comprimento: 0, trajetoria: null, msPorCasa: 0, fim: 'parou', destino: atual.inicio, fase: 'volta', reduzido: movimentoReduzido() }
    quadro.current = requestAnimationFrame(quadroDaAnimacao)
  }

  // Depois de cada render (antes de pintar): o que os gestos leem, a inclinação de outra pessoa (rola de onde saiu) e a bolinha parada no lugar.
  useLayoutEffect(() => {
    agora.current = { vista, lado: bolinha.lado, passo, largura, interativo, resolvido, onInclinar }
    if (!interativo) fila.current.limpar()
    const ultima = bolinha.ultima
    if (ultima !== null && ultima.n > nVisto.current) {
      nVisto.current = ultima.n
      const rolagem = rolar(labirinto, ultima.de, ultima.direcao)
      if (rolagem.caminho.length > 1) {
        pintarCasa(ultima.de)
        animar(rolagem, bolinha.casa, ultima.direcao, 'ponteiro')
        return
      }
    }
    if (anima.current === null) pintarParada()
  })
  useEffect(() => () => cancelAnimationFrame(quadro.current), [])

  /** As teclas: setas e W, A, S, D (segurar não repete). Devolve se a tecla era da caixa. */
  const tecla = (evento: KeyboardEvent): boolean => {
    if (!interativo || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const fora = evento.target instanceof Element && evento.target !== document.body && raiz.current !== null && !raiz.current.contains(evento.target)
    const direcao = TECLAS[evento.key]
    if (fora || direcao === undefined) return false
    evento.preventDefault()
    if (!evento.repeat) pedir(direcao, 'teclado')
    return true
  }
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

  // O arrasto e o peteleco na caixa: passou do limite, inclina para o lado dominante (uma vez por gesto). O toque leva a bolinha para o lado tocado.
  const gesto = useRef<{ id: number; x0: number; y0: number; foi: boolean } | null>(null)
  const apertar = (evento: EventoDePonteiro<HTMLDivElement>) => {
    if (!interativo || evento.button !== 0 || gesto.current !== null) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    gesto.current = { id: evento.pointerId, x0: evento.clientX, y0: evento.clientY, foi: false }
  }
  const mover = (evento: EventoDePonteiro<HTMLDivElement>) => {
    const g = gesto.current
    if (g === null || g.id !== evento.pointerId || g.foi) return
    const dx = evento.clientX - g.x0
    const dy = evento.clientY - g.y0
    if (Math.hypot(dx, dy) < ARRASTO_PX) return
    g.foi = true
    pedir(dominante(dx, dy), 'ponteiro')
  }
  const soltar = (evento: EventoDePonteiro<HTMLDivElement>, cancelou: boolean) => {
    const g = gesto.current
    if (g === null || g.id !== evento.pointerId) return
    gesto.current = null
    if (cancelou || g.foi || Math.hypot(evento.clientX - g.x0, evento.clientY - g.y0) > TOQUE_PX) return
    const caixa = caixaRef.current?.getBoundingClientRect()
    if (caixa === undefined || caixa.width === 0) return
    const escala = caixa.width / CAIXA.lado
    const centro = centroDaCasa(mostrada.current, bolinha.lado)
    const dx = evento.clientX - (caixa.left + centro.x * escala)
    const dy = evento.clientY - (caixa.top + centro.y * escala)
    if (Math.hypot(dx, dy) < passo * 0.45 * escala) return
    pedir(dominante(dx, dy), 'ponteiro')
  }

  const quem = vista.ultima !== null && vista.ultima.por !== '' && vista.ultima.por !== eu ? `${vista.ultima.por} inclinou ${NOME_DA_DIRECAO[vista.ultima.direcao]}.` : null
  const saida = centroDaCasa(vista.saida, vista.lado)
  const rota = vista.rota
  const quedas = vista.quedas === 0 ? '' : ` · ${vista.quedas} ${vista.quedas === 1 ? 'queda' : 'quedas'}`
  const podeRecomecar = vista.recomecar && onRecomecar !== undefined && !resolvido
  const noComeco = vista.casa === vista.inicio && vista.restaMs === null

  return (
    <div ref={raiz} className={classes('qpz-bl', resolvido && 'is-resolvido', !interativo && 'is-parado')} data-material={vista.material}>
      <div
        ref={caixaRef}
        className="qpz-bl__caixa"
        style={{ left: `${((CAIXA.x / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`, top: `${((CAIXA.y / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`, width: `${((CAIXA.lado / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`, height: `${((CAIXA.lado / ALTURA_DO_QUADRO) * 100).toFixed(3)}%` }}
        role="group"
        aria-label={interativo ? `Caixa do labirinto, ${vista.lado} por ${vista.lado}: incline para a bolinha rolar até a saída${vista.buracos.length > 0 ? ', sem cair nos buracos' : ''}` : `Caixa do labirinto, ${vista.lado} por ${vista.lado}`}
        tabIndex={interativo && teclado === undefined ? 0 : undefined}
        onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLDivElement>) => void tecla(evento.nativeEvent) : undefined}
        onPointerDown={apertar}
        onPointerMove={mover}
        onPointerUp={(evento) => soltar(evento, false)}
        onPointerCancel={(evento) => soltar(evento, true)}
      >
        <img className="qpz-bl__labirinto" src={urlDaCaixa(labirinto, vista.material)} alt="" draggable={false} />
        <span className="qpz-bl__brilho" style={{ left: naCaixa(saida.x - passo * 0.7), top: naCaixa(saida.y - passo * 0.7), width: naCaixa(passo * 1.4), height: naCaixa(passo * 1.4) }} aria-hidden="true" />
        {rota !== undefined && rota.length > 1 && (
          <svg className="qpz-bl__rota" viewBox={`0 0 ${CAIXA.lado} ${CAIXA.lado}`} aria-hidden="true">
            <polyline points={rota.map((casa) => `${centroDaCasa(casa, vista.lado).x.toFixed(1)},${centroDaCasa(casa, vista.lado).y.toFixed(1)}`).join(' ')} />
            {rota.slice(1, -1).map((casa, i) => (
              <g key={`${casa}-${i}`}>
                <circle cx={centroDaCasa(casa, vista.lado).x} cy={centroDaCasa(casa, vista.lado).y} r={Math.max(10, passo * 0.2)} />
                <text x={centroDaCasa(casa, vista.lado).x} y={centroDaCasa(casa, vista.lado).y} dy="0.36em">
                  {i + 1}
                </text>
              </g>
            ))}
          </svg>
        )}
        <div ref={bolaRef} className={classes('qpz-bl__bola', encostada !== null && `is-encosta-${encostada}`)} style={{ width: naCaixa(largura) }} aria-hidden="true">
          <img src={urlDaBola()} alt="" draggable={false} />
        </div>
      </div>

      <div className="qpz-bl__legenda" style={noQuadro(LEGENDA.x, LEGENDA.y, LEGENDA.largura)} aria-hidden="true">
        <p>
          <span className="qpz-bl__icone qpz-bl__icone--saida" />
          Saída
        </p>
        {vista.buracos.length > 0 && (
          <p>
            <span className="qpz-bl__icone qpz-bl__icone--buraco" />
            Buraco: {vista.aoCair === 'comeco' ? 'volta ao começo' : 'volta para onde estava'}
          </p>
        )}
        <p>
          <span className="qpz-bl__icone qpz-bl__icone--comeco" />
          Começo
        </p>
      </div>

      {onInclinar !== undefined && (
        <div className="qpz-bl__painel" style={noQuadro(PAINEL.x, PAINEL.y, PAINEL.largura)}>
          <p className="qpz-bl__titulo">{resolvido ? 'A bolinha caiu na saída.' : 'Incline a caixa'}</p>
          {!resolvido && (
            <div className="qpz-bl__cruz" role="group" aria-label="Inclinar a caixa">
              {DIRECOES_DA_BOLINHA.map((direcao) => (
                <button key={direcao} type="button" className={`qpz-bl__seta qpz-bl__seta--${direcao}`} aria-label={`Inclinar ${NOME_DA_DIRECAO[direcao]}`} onClick={(evento) => pedir(direcao, evento.detail === 0 ? 'teclado' : 'ponteiro')}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M6 15l6-6 6 6" />
                  </svg>
                </button>
              ))}
            </div>
          )}
          <p className="qpz-bl__contas">
            {textoDasInclinacoes(vista.inclinacoes)}
            {quedas}
          </p>
          {vista.tempo > 0 && !resolvido && <Relogio restaMs={vista.restaMs} tempo={vista.tempo} onZerou={() => voltarAoComeco('tempo')} />}
          {podeRecomecar && (
            <button
              type="button"
              className="qpz-bl__recomecar"
              aria-disabled={noComeco || undefined}
              title={noComeco ? 'A bolinha já está no começo' : undefined}
              onClick={() => {
                if (noComeco || onRecomecar === undefined) return
                voltarAoComeco('recomeco')
                onRecomecar()
              }}
            >
              Recomeçar
            </button>
          )}
          {quem !== null && !resolvido && <p className="qpz-bl__quem">{quem}</p>}
          {!resolvido && <p className="qpz-bl__dica">Setas do teclado, ou arraste na caixa para o lado.</p>}
        </div>
      )}
      <span className="qpz-bl__leitor" aria-live="polite">
        {aviso}
      </span>
    </div>
  )
}

/** O relógio da tentativa: a barra que esvazia e os segundos; zerou, a bolinha volta ao começo (o host faz o mesmo na próxima inclinação). */
function Relogio({ restaMs, tempo, onZerou }: { restaMs: number | null; tempo: number; onZerou: () => void }) {
  const [falta, setFalta] = useState(restaMs ?? tempo * 1000)
  const zerou = useRef(onZerou)
  useEffect(() => {
    zerou.current = onZerou
  })
  useEffect(() => {
    if (restaMs === null) {
      setFalta(tempo * 1000)
      return
    }
    const prazo = performance.now() + restaMs
    setFalta(restaMs)
    const intervalo = window.setInterval(() => {
      const resta = Math.max(0, prazo - performance.now())
      setFalta(resta)
      if (resta === 0) {
        window.clearInterval(intervalo)
        zerou.current()
      }
    }, 250)
    return () => window.clearInterval(intervalo)
  }, [restaMs, tempo])
  const segundos = Math.ceil(falta / 1000)
  const texto = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
  return (
    <div className={classes('qpz-bl__relogio', restaMs !== null && 'is-correndo', restaMs !== null && falta <= 10_000 && 'is-pouco')} role="timer" aria-label={restaMs === null ? `${textoDoTempo(tempo)} por tentativa, contados da primeira inclinação` : `Faltam ${segundos} segundos`}>
      <span className="qpz-bl__ampulheta" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, falta / (tempo * 1000))).toFixed(4)})` }} />
      </span>
      <span className="qpz-bl__tempo" aria-hidden="true">
        {texto}
      </span>
    </div>
  )
}
