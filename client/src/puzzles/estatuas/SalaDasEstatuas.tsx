/**
 * A GALERIA DAS ESTÁTUAS NO QUADRO DO PUZZLE (29/11, 2ª leva): o chão de pedra
 * por baixo (`BaseDasEstatuas`) e a sala que se mexe (`SalaDasEstatuas`): a
 * grade vista de cima, os pilares, as marcas gravadas, as estátuas em pé nos
 * pedestais e a coluna da direita com as contas e o Recomeçar.
 *
 * Mexer: clicar numa estátua mostra as setas para onde ela anda (só as que
 * dão); clicar na seta empurra. Arrastar a estátua para um lado também empurra,
 * e durante o arrasto a casa de destino acende (ou a estátua emperra, quando
 * não dá). No teclado: Tab escolhe a estátua, as setas empurram, Esc solta.
 * Com o "puxar" do mestre, a estátua vai para o lado pedido do jeito que der.
 *
 * A tela prevê o empurrão (`preverEmpurrao`) e o host confirma pela vista; o
 * empurrão de outra pessoa anda do mesmo jeito, com o nome dela. Sem
 * `onEmpurrar` (o editor, a miniatura), tudo é só para ver.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import { DIRECOES_DA_BOLINHA } from '../tipos'
import type { DirecaoDaBolinha, EstatuasNaVista } from '../tipos'
import { jeitoDeMover, NOME_DO_LADO_DA_ESTATUA, preverEmpurrao, vizinha } from './estatuas'
import { tocarSomDasEstatuas } from './somDasEstatuas'
import './estatuas.css'

/** O quadro do puzzle (as mesmas medidas das outras mecânicas) e onde a sala e a coluna moram nele. */
const LARGURA_DO_QUADRO = 1600
const ALTURA_DO_QUADRO = 1000
const SALA = { x: 150, y: 110, lado: 850 }
const PAINEL = { x: 1090, y: 210, largura: 360 }
/** A previsão cai se o host não chegar nela neste tempo (a recusa não muda a vista). */
const ESPERA_DA_VISTA_MS = 1600
/** O arrasto vira empurrão depois disto; antes, é um clique. */
const ARRASTO_PX = 26
const TOQUE_PX = 8
/** Quanto a estátua se inclina para o lado do arrasto, no máximo. */
const INCLINA_PX = 12
const EMPERRA_MS = 200
const NOME_MS = 1600

const TECLAS: Readonly<Record<string, DirecaoDaBolinha>> = { ArrowUp: 'cima', ArrowRight: 'direita', ArrowDown: 'baixo', ArrowLeft: 'esquerda' }

function noQuadro(x: number, y: number, largura: number, altura?: number): CSSProperties {
  return {
    left: `${((x / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    top: `${((y / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`,
    width: `${((largura / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`,
    ...(altura !== undefined ? { height: `${((altura / ALTURA_DO_QUADRO) * 100).toFixed(3)}%` } : {}),
  }
}

function dominante(dx: number, dy: number): DirecaoDaBolinha {
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : dy > 0 ? 'baixo' : 'cima'
}

/** Onde a peça da casa fica na sala: a casa é uma fração da grade, e o `translate` em % anda casas inteiras. */
function naCasa(casa: number, lado: number): CSSProperties {
  return { width: `${(100 / lado).toFixed(4)}%`, height: `${(100 / lado).toFixed(4)}%`, transform: `translate(${(casa % lado) * 100}%, ${Math.floor(casa / lado) * 100}%)`, zIndex: Math.floor(casa / lado) + 2 }
}

function lugarDaCasa(casa: number, lado: number): string {
  return `linha ${Math.floor(casa / lado) + 1}, coluna ${(casa % lado) + 1}`
}

/**
 * As estátuas são iguais, mas cada uma é a mesma de antes na tela: quando só
 * uma sai de uma casa e entra noutra, ela anda; no resto (o Recomeçar, o
 * mestre mexendo), as que ficaram ficam e as outras pulam para o lugar novo.
 */
function reconciliar(antes: readonly number[], agora: readonly number[]): number[] {
  if (antes.length !== agora.length) return [...agora]
  const ficam = new Set(agora)
  const saiu = antes.filter((casa) => !ficam.has(casa))
  const doAntes = new Set(antes)
  const entrou = agora.filter((casa) => !doAntes.has(casa))
  if (saiu.length === 0) return [...antes]
  let i = 0
  return antes.map((casa) => (ficam.has(casa) ? casa : (entrou[i++] ?? casa)))
}

/** O fundo da galeria (a parede escura e o rodapé de pedra em volta da sala), também a arte da miniatura. */
export const URL_DO_FUNDO_DAS_ESTATUAS = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}"><defs><radialGradient id="l" cx="36%" cy="54%" r="70%"><stop offset="0" stop-color="#2b241d"/><stop offset="1" stop-color="#0d0a08"/></radialGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4036"/><stop offset="1" stop-color="#2a231c"/></linearGradient></defs><rect width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}" fill="url(#l)"/><g fill="none" stroke="#3a3128" stroke-width="2" opacity="0.6">${Array.from({ length: 9 }, (_, i) => `<path d="M${1040 + i * 64} 0V${ALTURA_DO_QUADRO}"/>`).join('')}</g><rect x="${SALA.x - 22}" y="${SALA.y - 22}" width="${SALA.lado + 44}" height="${SALA.lado + 44}" rx="6" fill="url(#b)"/><rect x="${SALA.x - 22}" y="${SALA.y - 22}" width="${SALA.lado + 44}" height="${SALA.lado + 44}" rx="6" fill="none" stroke="#6b5c4a" stroke-width="2"/><rect x="${SALA.x - 4}" y="${SALA.y - 4}" width="${SALA.lado + 8}" height="${SALA.lado + 8}" fill="#120e0b"/></svg>`,
)}`

/** A parede e o rodapé por baixo da sala: a arte do quadro, por baixo da camada. */
export function BaseDasEstatuas() {
  return (
    <div className="qpz__arte qpz-es-base">
      <img src={URL_DO_FUNDO_DAS_ESTATUAS} alt="" draggable={false} />
    </div>
  )
}

/** O chão: lajes de tom variado, o rejunte, as marcas gravadas e a sombra dos pilares (tudo parado, desenhado uma vez). */
function ChaoDaSala({ vista, prefixo }: { vista: EstatuasNaVista; prefixo: string }) {
  const { lado } = vista
  const total = lado * lado
  const lajes = Array.from({ length: total }, (_, casa) => {
    // O tom de cada laje sai da casa, para não piscar entre as vistas.
    const tom = ((casa * 7919) % 13) / 13
    return <rect key={casa} x={(casa % lado) * 100 + 2} y={Math.floor(casa / lado) * 100 + 2} width="96" height="96" rx="3" fill={`url(#${prefixo}-laje)`} opacity={(0.82 + tom * 0.18).toFixed(3)} />
  })
  return (
    <svg className="qpz-es__chao" viewBox={`0 0 ${lado * 100} ${lado * 100}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${prefixo}-laje`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3d352d" />
          <stop offset="1" stopColor="#2c251f" />
        </linearGradient>
        <radialGradient id={`${prefixo}-marca`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#f6dd8f" />
          <stop offset="0.55" stopColor="#c99a3e" />
          <stop offset="1" stopColor="#6f5320" />
        </radialGradient>
        <linearGradient id={`${prefixo}-marmore`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f7f3ea" />
          <stop offset="0.55" stopColor="#d9d2c4" />
          <stop offset="1" stopColor="#8f887b" />
        </linearGradient>
        <linearGradient id={`${prefixo}-bronze`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c39a5c" />
          <stop offset="0.5" stopColor="#8a6638" />
          <stop offset="1" stopColor="#4a361d" />
        </linearGradient>
        <linearGradient id={`${prefixo}-pedra`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7d7366" />
          <stop offset="0.5" stopColor="#5d554b" />
          <stop offset="1" stopColor="#38322b" />
        </linearGradient>
      </defs>
      <rect width={lado * 100} height={lado * 100} fill="#17130f" />
      {lajes}
      {vista.marcas.map((casa) => {
        const cx = (casa % lado) * 100 + 50
        const cy = Math.floor(casa / lado) * 100 + 50
        return (
          <g key={casa} className="qpz-es__marca" data-marca={casa}>
            <circle cx={cx} cy={cy} r="38" fill="#1f1a15" />
            <circle cx={cx} cy={cy} r="36" fill="none" stroke={`url(#${prefixo}-marca)`} strokeWidth="5" />
            <circle cx={cx} cy={cy} r="27" fill="none" stroke="#9a7a3a" strokeWidth="1.5" strokeDasharray="4 5" />
            {/* O brasão gravado: um sol de oito raios em latão. */}
            <g stroke="#b8913f" strokeWidth="3" strokeLinecap="round">
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i * Math.PI) / 4
                return <line key={i} x1={cx + Math.cos(a) * 9} y1={cy + Math.sin(a) * 9} x2={cx + Math.cos(a) * 18} y2={cy + Math.sin(a) * 18} />
              })}
            </g>
            <circle cx={cx} cy={cy} r="6" fill={`url(#${prefixo}-marca)`} />
          </g>
        )
      })}
    </svg>
  )
}

/** Uma estátua de pé no pedestal, vista de cima e um pouco de frente: a figura de manto com a ânfora no quadril. */
function FiguraDaEstatua({ prefixo, material }: { prefixo: string; material: EstatuasNaVista['material'] }) {
  const corpo = `url(#${prefixo}-${material === 'bronze' ? 'bronze' : 'marmore'})`
  const vinco = material === 'bronze' ? '#3d2c17' : '#9e978a'
  return (
    <svg className="qpz-es__sprite" viewBox="0 0 100 160" aria-hidden="true" focusable="false">
      <ellipse cx="50" cy="150" rx="40" ry="8" fill="rgba(0, 0, 0, 0.5)" />
      <rect x="15" y="112" width="70" height="16" rx="2" fill={`url(#${prefixo}-pedra)`} />
      <rect x="15" y="126" width="70" height="22" rx="2" fill="#3b342c" />
      <path d="M15 127h70" stroke="#8a7f70" strokeWidth="1.5" />
      <path d="M35 114c-3-18-1-36 5-50-3-6-1-13 4-16h12c5 3 7 10 4 16 6 14 8 32 5 50z" fill={corpo} />
      <path d="M44 66c-2 14-2 30 0 46M55 66c3 13 4 28 3 46" fill="none" stroke={vinco} strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
      <ellipse cx="64" cy="80" rx="9" ry="11" fill={corpo} />
      <path d="M58 70h12" stroke={vinco} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M40 60c6 8 14 12 22 14" fill="none" stroke={corpo} strokeWidth="6" strokeLinecap="round" />
      <circle cx="50" cy="38" r="10" fill={corpo} />
      <path d="M41 35c2-7 15-9 18 0" fill="none" stroke={vinco} strokeWidth="2" strokeLinecap="round" />
      {material === 'bronze' && <path d="M38 96c4 4 10 5 15 3M57 40c2 2 3 5 2 8" fill="none" stroke="#6f8f78" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />}
    </svg>
  )
}

/** Um pilar de pedra: a base, o fuste canelado e o capitel, mais alto que as estátuas. */
function Pilar({ prefixo }: { prefixo: string }) {
  return (
    <svg className="qpz-es__sprite" viewBox="0 0 100 160" aria-hidden="true" focusable="false">
      <ellipse cx="54" cy="150" rx="42" ry="9" fill="rgba(0, 0, 0, 0.55)" />
      <rect x="14" y="128" width="72" height="22" rx="2" fill="#3a332b" />
      <rect x="14" y="122" width="72" height="8" rx="2" fill={`url(#${prefixo}-pedra)`} />
      <rect x="26" y="26" width="48" height="98" fill={`url(#${prefixo}-pedra)`} />
      <path d="M36 28v94M46 28v94M56 28v94M66 28v94" stroke="#2f2923" strokeWidth="2" opacity="0.7" />
      <rect x="18" y="12" width="64" height="16" rx="2" fill={`url(#${prefixo}-pedra)`} />
      <rect x="22" y="4" width="56" height="9" rx="2" fill="#7d7366" />
    </svg>
  )
}

export interface PropsDaSala {
  estatuas: EstatuasNaVista
  resolvido: boolean
  /** Ausente = só para ver (o editor, a miniatura). */
  onEmpurrar?: (casa: number, direcao: DirecaoDaBolinha, puxar: boolean) => void
  /** O Recomeçar do jogador: as estátuas voltam ao começo. */
  onRecomecar?: () => void
  /** O nome de quem olha: o que ele mesmo empurrou não leva o nome. */
  eu?: string
  /** Onde a tela do jogador pendura o teclado da sala; ausente = as estátuas ouvem as teclas elas mesmas. */
  teclado?: RefObject<TecladoDoControle | null>
  /** Na lista "Meus puzzles": sem a coluna e sem movimento. */
  miniatura?: boolean
}

export function SalaDasEstatuas({ estatuas, resolvido, onEmpurrar, onRecomecar, eu, teclado, miniatura = false }: PropsDaSala) {
  const interativo = onEmpurrar !== undefined && !resolvido && !miniatura
  const prefixo = useId().replace(/:/g, '')
  const salaRef = useRef<HTMLDivElement>(null)

  // A previsão vale enquanto o host não chegou neste empurrão (ele confirma pela vista).
  const [previsto, setPrevisto] = useState<EstatuasNaVista | null>(null)
  const vista = previsto !== null && previsto.empurroes > estatuas.empurroes ? previsto : estatuas
  useEffect(() => {
    if (previsto === null) return
    const espera = window.setTimeout(() => setPrevisto(null), ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [previsto])

  // Cada estátua é a mesma de antes: a que saiu de uma casa é a que entrou na outra.
  const ordemAntes = useRef<number[]>(vista.casas)
  const ordem = reconciliar(ordemAntes.current, vista.casas)
  useLayoutEffect(() => {
    ordemAntes.current = ordem
  })

  const [escolhida, setEscolhida] = useState<number | null>(null)
  const escolhidaAgora = interativo && escolhida !== null && vista.casas.includes(escolhida) ? escolhida : null
  const [emperrada, setEmperrada] = useState<{ casa: number; direcao: DirecaoDaBolinha; vez: number } | null>(null)
  const [falado, setFalado] = useState('')
  const [arrasto, setArrasto] = useState<{ casa: number; dx: number; dy: number; direcao: DirecaoDaBolinha | null } | null>(null)

  // Os sons: a pedra arrasta quando as casas mudam; assenta quando a estátua cai numa marca; a porta quando resolve.
  const casasTocadas = useRef(vista.casas.join(','))
  useEffect(() => {
    const agora = vista.casas.join(',')
    if (agora === casasTocadas.current) return
    const antes = new Set(casasTocadas.current.split(',').map(Number))
    casasTocadas.current = agora
    if (miniatura) return
    tocarSomDasEstatuas('arrasta')
    const naMarca = vista.casas.some((casa) => !antes.has(casa) && vista.marcas.includes(casa))
    if (!naMarca) return
    const assenta = window.setTimeout(() => tocarSomDasEstatuas('marca'), 240)
    return () => window.clearTimeout(assenta)
  }, [vista.casas, vista.marcas, miniatura])
  const jaResolvido = useRef(resolvido)
  useEffect(() => {
    if (resolvido && !jaResolvido.current && !miniatura) tocarSomDasEstatuas('abriu')
    jaResolvido.current = resolvido
  }, [resolvido, miniatura])

  // O nome de quem empurrou fica um pouco na estátua que andou.
  const ultima = vista.ultima
  const doOutro = ultima !== null && ultima.por !== '' && ultima.por !== eu ? ultima : null
  const [nomeVisivel, setNomeVisivel] = useState(false)
  useEffect(() => {
    if (doOutro === null) return
    setNomeVisivel(true)
    const some = window.setTimeout(() => setNomeVisivel(false), NOME_MS)
    return () => window.clearTimeout(some)
  }, [doOutro?.de, doOutro?.para, doOutro?.por, vista.empurroes, doOutro])

  const emperrar = (casa: number, direcao: DirecaoDaBolinha) => {
    setEmperrada((antes) => ({ casa, direcao, vez: (antes?.vez ?? 0) + 1 }))
    setFalado(`A estátua da ${lugarDaCasa(casa, vista.lado)} não anda ${NOME_DO_LADO_DA_ESTATUA[direcao]}: falta espaço na frente ou atrás.`)
    tocarSomDasEstatuas('travou')
  }

  const empurrar = (casa: number, direcao: DirecaoDaBolinha) => {
    if (!interativo || onEmpurrar === undefined) return
    const feito = preverEmpurrao(vista, casa, direcao)
    if (feito === null) {
      emperrar(casa, direcao)
      return
    }
    const para = vizinha(casa, direcao, vista.lado) ?? casa
    setPrevisto(feito.vista)
    setEscolhida(para)
    setFalado(`Estátua ${feito.puxar ? 'puxada' : 'empurrada'} ${NOME_DO_LADO_DA_ESTATUA[direcao]}, para a ${lugarDaCasa(para, vista.lado)}${vista.marcas.includes(para) ? ', sobre a marca' : ''}.`)
    onEmpurrar(casa, direcao, feito.puxar)
  }

  // O teclado: as setas empurram a estátua escolhida (sem nenhuma, escolhem a primeira); Esc solta.
  const tecla = (evento: KeyboardEvent): boolean => {
    if (!interativo) return false
    if (evento.key === 'Escape' && escolhidaAgora !== null) {
      setEscolhida(null)
      return true
    }
    const direcao = TECLAS[evento.key]
    if (direcao === undefined) return false
    evento.preventDefault()
    if (evento.repeat) return true
    const casa = escolhidaAgora ?? vista.casas[0]
    if (casa === undefined) return false
    if (escolhidaAgora === null) {
      setEscolhida(casa)
      return true
    }
    empurrar(casa, direcao)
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

  // O foco acompanha a estátua escolhida (ela muda de botão quando anda).
  useEffect(() => {
    if (escolhidaAgora === null || !interativo) return
    const botao = salaRef.current?.querySelector<HTMLButtonElement>(`[data-estatua="${escolhidaAgora}"]`)
    if (botao !== null && botao !== undefined && document.activeElement !== botao && (document.activeElement === document.body || salaRef.current?.contains(document.activeElement) === true)) botao.focus({ preventScroll: true })
  }, [escolhidaAgora, interativo])

  // O arrasto: passou do limite, a casa de destino acende (ou a estátua emperra) e soltar empurra. Pouco movimento é um clique.
  const gesto = useRef<{ id: number; casa: number; x0: number; y0: number; eraEscolhida: boolean } | null>(null)
  const apertar = (evento: EventoDePonteiro<HTMLButtonElement>, casa: number) => {
    if (!interativo || evento.button !== 0 || gesto.current !== null) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    // O foco (que escolhe) chega depois do apertar: guardar agora se ela já era a escolhida, para o clique soltar.
    gesto.current = { id: evento.pointerId, casa, x0: evento.clientX, y0: evento.clientY, eraEscolhida: escolhidaAgora === casa }
  }
  const mover = (evento: EventoDePonteiro<HTMLButtonElement>) => {
    const g = gesto.current
    if (g === null || g.id !== evento.pointerId) return
    const dx = evento.clientX - g.x0
    const dy = evento.clientY - g.y0
    if (Math.hypot(dx, dy) < TOQUE_PX) return
    const direcao = Math.hypot(dx, dy) >= ARRASTO_PX ? dominante(dx, dy) : null
    setArrasto({ casa: g.casa, dx, dy, direcao })
  }
  const soltar = (evento: EventoDePonteiro<HTMLButtonElement>, cancelou: boolean) => {
    const g = gesto.current
    if (g === null || g.id !== evento.pointerId) return
    gesto.current = null
    const solto = arrasto
    setArrasto(null)
    if (cancelou) return
    if (solto === null || solto.casa !== g.casa) {
      setEscolhida(g.eraEscolhida ? null : g.casa)
      return
    }
    if (solto.direcao !== null) empurrar(g.casa, solto.direcao)
  }

  const jeitoPara = (casa: number, direcao: DirecaoDaBolinha) => jeitoDeMover(vista.casas, casa, direcao, vista, vista.puxar)
  const destinoDoArrasto = arrasto?.direcao != null && jeitoPara(arrasto.casa, arrasto.direcao) !== null ? vizinha(arrasto.casa, arrasto.direcao, vista.lado) : null
  const noLugar = vista.casas.filter((casa) => vista.marcas.includes(casa)).length
  const total = vista.marcas.length
  const empurroes = `${vista.empurroes} ${vista.empurroes === 1 ? 'empurrão' : 'empurrões'}`
  const naoAnda = escolhidaAgora !== null && DIRECOES_DA_BOLINHA.every((direcao) => jeitoPara(escolhidaAgora, direcao) === null)
  const podeRecomecar = onRecomecar !== undefined && !resolvido && !miniatura
  const quem = doOutro !== null && nomeVisivel ? `${doOutro.por} ${doOutro.puxou ? 'puxou' : 'empurrou'} uma estátua.` : null

  return (
    <div className={classes('qpz-es', resolvido && 'is-resolvido', !interativo && 'is-parado', miniatura && 'is-miniatura', vista.presa && 'is-presa')} data-material={vista.material}>
      <div
        ref={salaRef}
        className="qpz-es__sala"
        style={noQuadro(SALA.x, SALA.y, SALA.lado, SALA.lado)}
        role="group"
        aria-label={interativo ? `Galeria, ${vista.lado} por ${vista.lado}: empurre as estátuas até ${total === 1 ? 'a marca' : `as ${total} marcas`} do chão` : `Galeria, ${vista.lado} por ${vista.lado}`}
      >
        <ChaoDaSala vista={vista} prefixo={prefixo} />
        {destinoDoArrasto !== null && <span className="qpz-es__destino" style={naCasa(destinoDoArrasto, vista.lado)} aria-hidden="true" />}
        {vista.pilares.map((casa) => (
          <span key={`p${casa}`} className="qpz-es__peca qpz-es__pilar" style={naCasa(casa, vista.lado)} data-pilar={casa} aria-hidden="true">
            <Pilar prefixo={prefixo} />
          </span>
        ))}
        {ordem.map((casa, i) => {
          const naMarca = vista.marcas.includes(casa)
          const escolhidaAqui = escolhidaAgora === casa
          const arrastando = arrasto !== null && arrasto.casa === casa
          const emperra = emperrada !== null && emperrada.casa === casa ? emperrada : null
          const inclina: CSSProperties | undefined = arrastando
            ? { transform: `translate(${Math.max(-INCLINA_PX, Math.min(INCLINA_PX, arrasto.dx * 0.25)).toFixed(1)}px, ${Math.max(-INCLINA_PX, Math.min(INCLINA_PX, arrasto.dy * 0.25)).toFixed(1)}px)` }
            : undefined
          const doNome = doOutro !== null && nomeVisivel && doOutro.para === casa
          return (
            <button
              key={i}
              type="button"
              className={classes('qpz-es__peca', 'qpz-es__estatua', naMarca && 'is-na-marca', escolhidaAqui && 'is-escolhida', arrastando && 'is-arrastando', doNome && 'is-do-outro')}
              style={naCasa(casa, vista.lado)}
              data-estatua={casa}
              tabIndex={interativo ? 0 : -1}
              aria-label={`Estátua na ${lugarDaCasa(casa, vista.lado)}${naMarca ? ', sobre a marca' : ''}`}
              aria-pressed={interativo ? escolhidaAqui : undefined}
              aria-disabled={!interativo || undefined}
              onPointerDown={(evento) => apertar(evento, casa)}
              onPointerMove={mover}
              onPointerUp={(evento) => soltar(evento, false)}
              onPointerCancel={(evento) => soltar(evento, true)}
              onFocus={() => interativo && setEscolhida(casa)}
              onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLButtonElement>) => void tecla(evento.nativeEvent) : undefined}
            >
              <span className="qpz-es__aro" aria-hidden="true" />
              <span key={emperra === null ? 'f' : `f${emperra.vez}`} className={classes('qpz-es__figura', emperra !== null && `is-emperra-${emperra.direcao}`)} style={inclina} aria-hidden="true">
                <FiguraDaEstatua prefixo={prefixo} material={vista.material} />
              </span>
              {doNome && (
                <span key={`${doOutro.para}-${vista.empurroes}`} className="qpz-es__nome" aria-hidden="true">
                  {doOutro.por}
                </span>
              )}
            </button>
          )
        })}
        {interativo &&
          escolhidaAgora !== null &&
          arrasto === null &&
          DIRECOES_DA_BOLINHA.map((direcao) => {
            const jeito = jeitoPara(escolhidaAgora, direcao)
            const para = vizinha(escolhidaAgora, direcao, vista.lado)
            if (jeito === null || para === null) return null
            return (
              <button
                key={`${escolhidaAgora}-${direcao}`}
                type="button"
                className={`qpz-es__seta qpz-es__seta--${direcao}`}
                style={naCasa(para, vista.lado)}
                aria-label={`${jeito === 'puxar' ? 'Puxar' : 'Empurrar'} a estátua ${NOME_DO_LADO_DA_ESTATUA[direcao]}`}
                onClick={() => empurrar(escolhidaAgora, direcao)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M6 15l6-6 6 6" />
                </svg>
              </button>
            )
          })}
      </div>

      {onEmpurrar !== undefined && !miniatura && (
        <div className="qpz-es__painel" style={noQuadro(PAINEL.x, PAINEL.y, PAINEL.largura)}>
          <p className="qpz-es__titulo">{resolvido ? 'Toda marca tem a sua estátua.' : vista.presa ? 'Uma estátua travou.' : 'Ponha uma estátua em cada marca'}</p>
          <p className="qpz-es__contas">
            {noLugar} de {total} no lugar, {empurroes}
          </p>
          {!resolvido && (
            <ul className="qpz-es__regras">
              <li>Para empurrar, a casa da frente e a de trás (onde você fica) precisam estar livres.</li>
              {vista.puxar && <li>Também dá para puxar: a estátua vem para o seu lado.</li>}
              <li>Estátua num canto não volta: o Recomeçar põe a sala como estava.</li>
            </ul>
          )}
          {naoAnda && !resolvido && <p className="qpz-es__aviso">Esta estátua não anda para lado nenhum agora.</p>}
          {podeRecomecar && (
            <button
              type="button"
              className={classes('qpz-es__recomecar', vista.presa && 'is-chamando')}
              onClick={() => {
                setPrevisto(null)
                setEscolhida(null)
                onRecomecar?.()
              }}
            >
              Recomeçar a sala
            </button>
          )}
          {quem !== null && !resolvido && <p className="qpz-es__quem">{quem}</p>}
          {!resolvido && <p className="qpz-es__dica">Clique numa estátua e depois na seta, ou arraste-a. No teclado: Tab escolhe, as setas empurram, Esc solta.</p>}
        </div>
      )}
      <span className="qpz-es__leitor" aria-live="polite">
        {falado}
      </span>
      {emperrada !== null && <Desemperra vez={emperrada.vez} onFim={() => setEmperrada(null)} />}
    </div>
  )
}

/** Tira a marca de emperrada depois da sacudida (a mesma sacudida pode voltar na próxima tentativa). */
function Desemperra({ vez, onFim }: { vez: number; onFim: () => void }) {
  const fim = useRef(onFim)
  useEffect(() => {
    fim.current = onFim
  })
  useEffect(() => {
    const espera = window.setTimeout(() => fim.current(), movimentoReduzido() ? 0 : EMPERRA_MS + 40)
    return () => window.clearTimeout(espera)
  }, [vez])
  return null
}
