/**
 * A SOMBRA PROJETADA NO QUADRO DO PUZZLE (28/11): a base fixa (a parede
 * apagada, a moldura, o bilhete e a bancada com os trilhos, `BaseDaSombra`) e o
 * que se mexe (`PainelDaSombra`): a luz do lampião na parede, as sombras, os
 * recortes nos trilhos, o lampião e a caixa de controles.
 *
 * Cada recorte é um controle deslizante (`role="slider"`): arrastar corre o
 * recorte casa a casa com a sombra junto, durante o gesto; tocar escolhe o
 * recorte e tocar de novo gira 45 graus; tocar no trilho leva o recorte da
 * fileira até ali. Com o foco, as setas para os lados correm, Home e End vão
 * às pontas, as setas para cima e para baixo (ou R) giram, Enter gira. O
 * teclado não anima. O lampião, quando corre, é outro controle igual, sem giro.
 *
 * A tela prevê o lance (sem o segredo: `preverNaVista`) e o host confirma pela
 * vista; se ele recusar, volta. O que cada outra pessoa mexeu por último fica
 * aceso, com o nome. Sem `onMexer` (o editor), tudo é só para ver.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import { ALVO_DA_LUZ, CASAS_DA_LUZ, CASAS_DO_TRILHO, GIROS_DA_SOMBRA } from '../tipos'
import type { FiguraDaSombra, MaterialDaSombra, SombraNaVista } from '../tipos'
import { ALTURA_DO_QUADRO, BANCADA_Y, BILHETE, CORES_DO_RECORTE, ESCALA_DO_RECORTE, LARGURA_DO_QUADRO, MEIO_X, MOLDURA, PASSO_NA_BANCADA, PE_DA_FILEIRA, SILHUETAS, TRILHO_DA_LUZ_Y, urlDaBaseDaSombra, urlDoLampiao } from './arte'
import { aumentoDaFileira, preverNaVista } from './sombra'
import { tocarSomDaSombra } from './somDaSombra'
import './sombra.css'

/** O lance previsto volta se a vista não mudar neste tempo (a recusa não muda a vista). */
const ESPERA_DA_VISTA_MS = 900
const TREMOR_MS = 260
/** Até aqui o gesto é um toque, não um arrasto (px). */
const FOLGA_DO_TOQUE = 6
/** O alvo de toque do recorte nunca fica mais estreito que isto (unidades do quadro, cerca de 60 px num quadro de 1100). */
const LARGURA_MIN_DO_ALVO = 90
/** O pino do recorte, entre o pé e o trilho. */
const PINO = 14
/** O lampião na bancada (a arte é 100 x 150). */
const LAMPIAO = { largura: 84, altura: 126 } as const

function px(valor: number): string {
  return `${((valor / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`
}
function py(valor: number): string {
  return `${((valor / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`
}
function caixa(x: number, y: number, largura: number, altura: number): CSSProperties {
  return { left: px(x), top: py(y), width: px(largura), height: py(altura) }
}

/** O nome do giro para o leitor de tela. */
function textoDoGiro(giro: number): string {
  return giro === 0 ? 'em pé' : `girado ${giro * 45} graus`
}

/** As cores (0 a 1) que o filtro da silhueta pinta na imagem do mestre. */
function rgb(hex: string): [number, number, number] {
  const valor = Number.parseInt(hex.slice(1), 16)
  return [((valor >> 16) & 255) / 255, ((valor >> 8) & 255) / 255, (valor & 255) / 255]
}

type Pintura = 'sombra' | 'carvao' | MaterialDaSombra

/**
 * A silhueta da figura, ou só a faixa `faixa` de `de` (o `viewBox` corta). Na
 * imagem do mestre, o que é escuro (ou o desenho num fundo transparente) vira
 * silhueta, por um filtro de cor.
 */
function Silhueta({ figura, imagem, faixa, de, pintura }: { figura: FiguraDaSombra; imagem: string | null; faixa: number; de: number; pintura: Pintura }) {
  const id = `sb${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const largura = 100 / de
  const material = pintura === 'madeira' || pintura === 'ferro' ? CORES_DO_RECORTE[pintura] : null
  const cheio = material !== null ? `url(#${id}-g)` : pintura === 'carvao' ? '#2b1d12' : '#000'
  const [r, g, b] = rgb(material?.claro ?? (pintura === 'carvao' ? '#2b1d12' : '#000000'))
  return (
    <svg viewBox={`${faixa * largura} 0 ${largura} 100`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        {material !== null && (
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={material.escuro} />
            <stop offset="1" stopColor={material.claro} />
          </linearGradient>
        )}
        {figura === 'imagem' && (
          <filter id={`${id}-f`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={`0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} -0.6 -1.2 -0.2 1.4 0`} />
            <feComponentTransfer>
              <feFuncA type="linear" slope="3" intercept="-1" />
            </feComponentTransfer>
          </filter>
        )}
      </defs>
      {figura === 'imagem' ? (
        imagem !== null && <image href={imagem} x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" filter={`url(#${id}-f)`} />
      ) : (
        <>
          <path d={SILHUETAS[figura]} fill={cheio} />
          {material !== null && <path d={SILHUETAS[figura]} fill="none" stroke={material.borda} strokeWidth={0.9 / Math.max(1, de / 2)} opacity="0.55" />}
        </>
      )}
    </svg>
  )
}

/** A parede apagada, a moldura, o bilhete e a bancada: a arte do quadro, por baixo da camada. */
export function BaseDaSombra({ sombra }: { sombra: SombraNaVista }) {
  return (
    <div className="qpz__arte qpz-sb-base">
      <img src={urlDaBaseDaSombra(sombra.pecas.length, sombra.luzMove)} alt="" draggable={false} />
    </div>
  )
}

interface Arrasto {
  ponteiro: number
  alvo: number
  x0: number
  casa0: number
  mexeu: boolean
  /** Já era o escolhido antes do toque (o foco do toque escolhe sozinho, então isto é lido no apertar). */
  jaEscolhido: boolean
}

export interface PropsDaBancada {
  sombra: SombraNaVista
  resolvido: boolean
  /** Ausente = só para ver (o editor e o resumo). */
  onMexer?: (alvo: number, casa: number | undefined, giro: number | undefined) => void
  /** O nome de quem olha: o que ele mesmo mexeu não leva o nome. */
  eu?: string
  /** Onde a tela do jogador pendura o teclado da bancada; ausente = os controles ouvem as teclas eles mesmos. */
  teclado?: RefObject<TecladoDoControle | null>
}

export function PainelDaSombra({ sombra, resolvido, onMexer, eu, teclado }: PropsDaBancada) {
  const resolverImagem = useImagemDaMesa()
  const imagem = sombra.figura === 'imagem' ? resolverImagem(sombra.imagem) : null
  const interativo = onMexer !== undefined && !resolvido
  const raiz = useRef<HTMLDivElement>(null)
  const arrasto = useRef<Arrasto | null>(null)
  const total = sombra.pecas.length
  const largura = MOLDURA.lado / total

  // O lance previsto (a sombra já vai); cai sozinho quando a vista muda ou quando a espera acaba.
  const [previsto, setPrevisto] = useState<{ base: SombraNaVista; vista: SombraNaVista } | null>(null)
  const vista = previsto !== null && previsto.base === sombra ? previsto.vista : sombra
  useEffect(() => {
    if (previsto === null || previsto.base !== sombra) return
    const espera = window.setTimeout(() => setPrevisto(null), ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [previsto, sombra])

  const [escolhido, setEscolhido] = useState(0)
  const alvoEscolhido = escolhido === ALVO_DA_LUZ && !sombra.luzMove ? 0 : Math.min(escolhido, total - 1)
  const [instantaneo, setInstantaneo] = useState(false)
  const [tremendo, setTremendo] = useState<number | null>(null)
  useEffect(() => {
    if (tremendo === null) return
    const fim = window.setTimeout(() => setTremendo(null), TREMOR_MS)
    return () => window.clearTimeout(fim)
  }, [tremendo])

  const casaDe = (alvo: number) => (alvo === ALVO_DA_LUZ ? vista.luz : (vista.pecas[alvo]?.casa ?? 0))
  const casasDe = (alvo: number) => (alvo === ALVO_DA_LUZ ? CASAS_DA_LUZ : CASAS_DO_TRILHO)

  const mexer = (alvo: number, casa: number | undefined, giro: number | undefined, doTeclado: boolean) => {
    if (!interativo || onMexer === undefined) return
    const nova = preverNaVista(vista, alvo, casa, giro)
    if (nova === vista) return
    setInstantaneo(doTeclado)
    setPrevisto({ base: sombra, vista: nova })
    tocarSomDaSombra(alvo === ALVO_DA_LUZ ? 'luz' : casa === undefined ? 'gira' : 'corre', sombra.material)
    onMexer(alvo, casa, giro)
  }
  const correr = (alvo: number, passo: number, doTeclado: boolean) => {
    const casa = casaDe(alvo) + passo
    if (casa < 0 || casa >= casasDe(alvo)) {
      setTremendo(alvo)
      tocarSomDaSombra('ponta', sombra.material)
      return
    }
    mexer(alvo, casa, undefined, doTeclado)
  }
  const girar = (alvo: number, passo: number, doTeclado: boolean) => {
    if (alvo === ALVO_DA_LUZ) return
    mexer(alvo, undefined, ((vista.pecas[alvo]?.giro ?? 0) + passo + GIROS_DA_SOMBRA) % GIROS_DA_SOMBRA, doTeclado)
  }

  /** As teclas valem para o escolhido (o foco escolhe). Devolve se a tecla era da bancada. */
  const tecla = (evento: KeyboardEvent): boolean => {
    if (!interativo || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const fora = evento.target instanceof Element && evento.target !== document.body && raiz.current !== null && !raiz.current.contains(evento.target)
    if (fora) return false
    const alvo = alvoEscolhido
    if (evento.key === 'ArrowLeft') correr(alvo, -1, true)
    else if (evento.key === 'ArrowRight') correr(alvo, 1, true)
    else if (evento.key === 'Home') mexer(alvo, 0, undefined, true)
    else if (evento.key === 'End') mexer(alvo, casasDe(alvo) - 1, undefined, true)
    else if (evento.key === 'ArrowUp' || evento.key === 'r' || evento.key === 'Enter' || evento.key === ' ') girar(alvo, 1, true)
    else if (evento.key === 'ArrowDown' || evento.key === 'R') girar(alvo, -1, true)
    else return false
    evento.preventDefault()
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

  /** A casa sob o ponteiro, no trilho de `alvo`. */
  const casaNoPonto = (alvo: number, clienteX: number): number => {
    const quadro = raiz.current?.getBoundingClientRect()
    if (quadro === undefined || quadro.width === 0) return casaDe(alvo)
    const x = ((clienteX - quadro.left) / quadro.width) * LARGURA_DO_QUADRO
    const meio = (casasDe(alvo) - 1) / 2
    return Math.max(0, Math.min(casasDe(alvo) - 1, Math.round((x - MEIO_X) / PASSO_NA_BANCADA + meio)))
  }
  const apertar = (evento: EventoDePonteiro<HTMLElement>, alvo: number) => {
    if (!interativo || arrasto.current !== null || evento.button !== 0) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arrasto.current = { ponteiro: evento.pointerId, alvo, x0: evento.clientX, casa0: casaDe(alvo), mexeu: false, jaEscolhido: alvoEscolhido === alvo }
  }
  const mover = (evento: EventoDePonteiro<HTMLElement>) => {
    const gesto = arrasto.current
    if (gesto === null || gesto.ponteiro !== evento.pointerId) return
    if (!gesto.mexeu && Math.abs(evento.clientX - gesto.x0) < FOLGA_DO_TOQUE) return
    gesto.mexeu = true
    const casa = casaNoPonto(gesto.alvo, evento.clientX)
    if (casa !== casaDe(gesto.alvo)) mexer(gesto.alvo, casa, undefined, false)
  }
  const soltar = (evento: EventoDePonteiro<HTMLElement>, cancelou: boolean) => {
    const gesto = arrasto.current
    if (gesto === null || gesto.ponteiro !== evento.pointerId) return
    arrasto.current = null
    if (cancelou || gesto.mexeu) return
    // Um toque: o primeiro escolhe, o segundo gira.
    if (!gesto.jaEscolhido) setEscolhido(gesto.alvo)
    else girar(gesto.alvo, 1, false)
  }
  /** Tocar no trilho leva o recorte da fileira até a casa tocada. */
  const tocarNoTrilho = (evento: EventoDePonteiro<HTMLElement>, alvo: number) => {
    if (!interativo || evento.button !== 0) return
    setEscolhido(alvo)
    const casa = casaNoPonto(alvo, evento.clientX)
    if (casa !== casaDe(alvo)) mexer(alvo, casa, undefined, false)
  }

  const acesas = new Map(sombra.ultimas.filter((ultima) => ultima.por !== '' && ultima.por !== eu).map((ultima) => [ultima.peca, ultima.por]))
  const ultima = sombra.ultimas.at(-1)
  const leitor = ultima === undefined ? '' : `${ultima.por === eu ? 'Você mexeu' : `${ultima.por} mexeu`} ${ultima.peca === ALVO_DA_LUZ ? 'no lampião' : `no recorte ${ultima.peca + 1}`}.`
  const meioDaLuz = (CASAS_DA_LUZ - 1) / 2
  const xDaLuz = MEIO_X + (vista.luz - meioDaLuz) * PASSO_NA_BANCADA
  const nomeDo = (alvo: number) => (alvo === ALVO_DA_LUZ ? 'Lampião' : `Recorte ${alvo + 1}`)
  const naPonta = { esquerda: casaDe(alvoEscolhido) === 0, direita: casaDe(alvoEscolhido) === casasDe(alvoEscolhido) - 1 }

  return (
    <div
      ref={raiz}
      className={classes('qpz-sb', resolvido && 'is-resolvido', !interativo && 'is-parado')}
      data-material={sombra.material}
      data-instantaneo={instantaneo || undefined}
      style={{ '--sb-luz-x': `${((xDaLuz / LARGURA_DO_QUADRO) * 100).toFixed(2)}%` } as CSSProperties}
      role="group"
      aria-label={interativo ? `Bancada com ${total} ${total === 1 ? 'recorte' : 'recortes'}${sombra.luzMove ? ' e um lampião que corre' : ''}: gire e corra os recortes até a sombra formar a figura` : 'Bancada da sombra projetada'}
    >
      {/* A luz do lampião na parede, e a moldura que acende quando a figura fecha. */}
      <div className="qpz-sb__luz" style={caixa(0, 0, LARGURA_DO_QUADRO, BANCADA_Y)} aria-hidden="true" />
      <div className="qpz-sb__moldura" style={caixa(MOLDURA.x - 16, MOLDURA.y - 16, MOLDURA.lado + 32, MOLDURA.lado + 32)} aria-hidden="true" />

      {/* As sombras: cada faixa no lugar dela na moldura, mais o desvio, girada como o recorte. */}
      {vista.pecas.map((peca, i) => (
        <div
          key={`sombra-${i}`}
          className="qpz-sb__sombra"
          data-sombra={i}
          style={{
            ...caixa(MOLDURA.x + i * largura, MOLDURA.y, largura, MOLDURA.lado),
            transform: `translateX(${((peca.desvio / largura) * 100).toFixed(2)}%) rotate(${peca.giro * 45}deg)`,
            '--sb-borda': (aumentoDaFileira(peca.fileira) - 1).toFixed(2),
          } as CSSProperties}
          aria-hidden="true"
        >
          <Silhueta figura={sombra.figura} imagem={imagem} faixa={i} de={total} pintura="sombra" />
        </div>
      ))}

      {/* O bilhete: a figura pronta a carvão e as linhas por onde ela foi cortada. */}
      <div className="qpz-sb__bilhete" style={caixa(BILHETE.x + 30, BILHETE.y + 34, BILHETE.largura - 60, BILHETE.largura - 60)} aria-hidden="true">
        <Silhueta figura={sombra.figura} imagem={imagem} faixa={0} de={1} pintura="carvao" />
        {Array.from({ length: total - 1 }, (_, i) => (
          <span key={i} className="qpz-sb__corte" style={{ left: `${(((i + 1) / total) * 100).toFixed(2)}%` }} />
        ))}
      </div>

      {/* Os trilhos: tocar leva o recorte da fileira até ali. */}
      {vista.pecas.map((peca, i) => (
        <div key={`trilho-${i}`} className="qpz-sb__trilho" style={caixa(MEIO_X - 3.6 * PASSO_NA_BANCADA, (PE_DA_FILEIRA[peca.fileira] ?? 676) - 12, 7.2 * PASSO_NA_BANCADA, 36)} onPointerDown={(evento) => tocarNoTrilho(evento, i)} aria-hidden="true" />
      ))}

      {/* Os recortes, do fundo para a frente. */}
      {vista.pecas
        .map((peca, i) => ({ peca, i }))
        .sort((a, b) => a.peca.fileira - b.peca.fileira)
        .map(({ peca, i }) => {
          const pe = PE_DA_FILEIRA[peca.fileira] ?? 676
          const desenho = { largura: largura * ESCALA_DO_RECORTE, altura: MOLDURA.lado * ESCALA_DO_RECORTE }
          const alvoLargura = Math.max(LARGURA_MIN_DO_ALVO, desenho.largura + 16)
          const deOutro = acesas.get(i)
          return (
            <div
              key={`recorte-${i}`}
              className={classes('qpz-sb__recorte', alvoEscolhido === i && interativo && 'is-escolhido', tremendo === i && 'is-preso', deOutro !== undefined && 'is-de-outro')}
              style={{ ...caixa(MEIO_X - alvoLargura / 2, pe - desenho.altura - PINO, alvoLargura, desenho.altura + PINO), transform: `translateX(${(((peca.casa - (CASAS_DO_TRILHO - 1) / 2) * PASSO_NA_BANCADA) / alvoLargura) * 100}%)`, zIndex: 2 + peca.fileira }}
              data-recorte={i}
              role="slider"
              tabIndex={onMexer !== undefined ? 0 : -1}
              aria-label={`${nomeDo(i)}, fileira ${4 - peca.fileira} a contar do lampião`}
              aria-orientation="horizontal"
              aria-valuemin={1}
              aria-valuemax={CASAS_DO_TRILHO}
              aria-valuenow={peca.casa + 1}
              aria-valuetext={`casa ${peca.casa + 1} de ${CASAS_DO_TRILHO}, ${textoDoGiro(peca.giro)}`}
              aria-disabled={!interativo || undefined}
              onFocus={() => setEscolhido(i)}
              onPointerDown={(evento) => apertar(evento, i)}
              onPointerMove={mover}
              onPointerUp={(evento) => soltar(evento, false)}
              onPointerCancel={(evento) => soltar(evento, true)}
              onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLDivElement>) => void tecla(evento.nativeEvent) : undefined}
            >
              <span className="qpz-sb__pino" aria-hidden="true" />
              <span className="qpz-sb__corpo" style={{ width: `${((desenho.largura / alvoLargura) * 100).toFixed(2)}%`, height: `${((desenho.altura / (desenho.altura + PINO)) * 100).toFixed(2)}%`, transform: `rotate(${peca.giro * 45}deg)` }} aria-hidden="true">
                <Silhueta figura={sombra.figura} imagem={imagem} faixa={i} de={total} pintura={sombra.material} />
              </span>
              {deOutro !== undefined && !resolvido && (
                <span className="qpz-sb__quem" aria-hidden="true">
                  {deOutro}
                </span>
              )}
            </div>
          )
        })}

      {/* O lampião: a gaiola, o vidro e a chama que tremula; quando corre, é um controle como os recortes. */}
      <div
        className={classes('qpz-sb__lampiao', sombra.luzMove && 'is-movel', alvoEscolhido === ALVO_DA_LUZ && interativo && 'is-escolhido', tremendo === ALVO_DA_LUZ && 'is-preso', acesas.has(ALVO_DA_LUZ) && 'is-de-outro')}
        style={{ ...caixa(MEIO_X - LAMPIAO.largura / 2, TRILHO_DA_LUZ_Y + 32 - LAMPIAO.altura, LAMPIAO.largura, LAMPIAO.altura), transform: `translateX(${(((vista.luz - meioDaLuz) * PASSO_NA_BANCADA) / LAMPIAO.largura) * 100}%)` }}
        {...(sombra.luzMove
          ? {
              role: 'slider',
              tabIndex: onMexer !== undefined ? 0 : -1,
              'aria-label': 'Lampião',
              'aria-orientation': 'horizontal' as const,
              'aria-valuemin': 1,
              'aria-valuemax': CASAS_DA_LUZ,
              'aria-valuenow': vista.luz + 1,
              'aria-valuetext': `casa ${vista.luz + 1} de ${CASAS_DA_LUZ}`,
              'aria-disabled': !interativo || undefined,
              onFocus: () => setEscolhido(ALVO_DA_LUZ),
              onPointerDown: (evento: EventoDePonteiro<HTMLDivElement>) => apertar(evento, ALVO_DA_LUZ),
              onPointerMove: mover,
              onPointerUp: (evento: EventoDePonteiro<HTMLDivElement>) => soltar(evento, false),
              onPointerCancel: (evento: EventoDePonteiro<HTMLDivElement>) => soltar(evento, true),
              onKeyDown: teclado === undefined ? (evento: EventoDeTecla<HTMLDivElement>) => void tecla(evento.nativeEvent) : undefined,
            }
          : { 'aria-hidden': true })}
      >
        <span className="qpz-sb__brilho" aria-hidden="true" />
        <img src={urlDoLampiao()} alt="" draggable={false} />
        <span className="qpz-sb__chama" aria-hidden="true" />
        {acesas.get(ALVO_DA_LUZ) !== undefined && !resolvido && (
          <span className="qpz-sb__quem" aria-hidden="true">
            {acesas.get(ALVO_DA_LUZ)}
          </span>
        )}
      </div>

      {/* Os controles do escolhido: correr e girar, com alvo de 44 px. */}
      {onMexer !== undefined && (
        <div className="qpz-sb__controles" style={{ left: px(1292), top: py(BANCADA_Y + 40), width: px(276) }}>
          {resolvido ? (
            <p className="qpz-sb__titulo">A figura fechou.</p>
          ) : (
            <>
              <p className="qpz-sb__titulo">{nomeDo(alvoEscolhido)}</p>
              <div className="qpz-sb__botoes">
                <button type="button" className="qpz-sb__botao" aria-label={`Correr ${nomeDo(alvoEscolhido).toLowerCase()} para a esquerda`} aria-disabled={naPonta.esquerda || undefined} title={naPonta.esquerda ? 'Já está na ponta do trilho' : undefined} onClick={(evento) => correr(alvoEscolhido, -1, evento.detail === 0)}>
                  <span aria-hidden="true">◀</span>
                </button>
                <button type="button" className="qpz-sb__botao" aria-label={`Correr ${nomeDo(alvoEscolhido).toLowerCase()} para a direita`} aria-disabled={naPonta.direita || undefined} title={naPonta.direita ? 'Já está na ponta do trilho' : undefined} onClick={(evento) => correr(alvoEscolhido, 1, evento.detail === 0)}>
                  <span aria-hidden="true">▶</span>
                </button>
                <button type="button" className="qpz-sb__botao" aria-label="Girar para a esquerda" disabled={alvoEscolhido === ALVO_DA_LUZ} onClick={(evento) => girar(alvoEscolhido, -1, evento.detail === 0)}>
                  <span aria-hidden="true">↺</span>
                </button>
                <button type="button" className="qpz-sb__botao" aria-label="Girar para a direita" disabled={alvoEscolhido === ALVO_DA_LUZ} onClick={(evento) => girar(alvoEscolhido, 1, evento.detail === 0)}>
                  <span aria-hidden="true">↻</span>
                </button>
              </div>
              <p className="qpz-sb__dica">{alvoEscolhido === ALVO_DA_LUZ ? 'O lampião não gira: só corre.' : 'Toque num recorte para escolher; de novo, gira.'}</p>
            </>
          )}
        </div>
      )}
      <span className="qpz-sb__leitor" aria-live="polite">
        {leitor}
      </span>
    </div>
  )
}
