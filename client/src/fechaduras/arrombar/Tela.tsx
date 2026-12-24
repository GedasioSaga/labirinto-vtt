import { useCallback, useEffect, useRef, useState, type MouseEvent as EventoDoMouse, type PointerEvent as EventoDoPonteiro } from 'react'
import { alargarDoAtributo } from '../../lib/fechaduras/atributo'
import { useMaoDaDemonstracao } from '../demonstracao/useMaoDaDemonstracao'
import type { PropsDaTela } from '../tipos'
import { avancar, criarPartida, dentroDaZona, empurrar, posicaoDoMarcador, terminou, zonaDaVez, type EventoDoArrombar, type PartidaDoArrombar, type PassoDoArrombar } from './logica'
import { maoDoArrombar } from './mao'
import { tocarSomDoArrombar } from './som'
import './arrombar.css'

/**
 * A TELA DE ARROMBAR (docs/design/fechaduras/PLANO.md, tipo 6): a porta no
 * batente de pedra e a barra de força embaixo. O marcador vai e volta; empurrar
 * (clique, dedo, Espaço ou Enter) com ele dentro da zona clara é um golpe certo,
 * e a porta cede um pouco (a fresta de luz abre). Os golpes certos precisam vir
 * seguidos; errar gasta fôlego e a porta volta. A regra é a `logica.ts`; aqui
 * só o quadro, os gestos, o som e o movimento.
 */

/** O quadro mais longo que a regra anda de uma vez (aba escondida, engasgo): o marcador não pula. */
const QUADRO_MAX_MS = 100
/** Do último golpe (ou do último fôlego) até a moldura conferir: dá tempo de ver a porta abrir e ouvir o fim. */
const ESPERA_DO_FIM_MS = 700
/** Quanto a porta cede a cada golpe seguido (fração da largura que a fresta abre). */
const CEDE_POR_GOLPE = 0.03
/** A porta aberta, de lado no batente. */
const ABERTA = 0.16

// O desenho (viewBox 520 x 200): a parede de pedra, o vão e a porta de tábuas com cintas de ferro.
const LARGURA = 520
const VAO_X = 150
const VAO_Y = 16
const VAO_L = 220
const VAO_A = 184

function formatarTempo(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function rotuloDoBotao(p: PartidaDoArrombar, naZona: boolean): string {
  if (p.fase === 'aberta') return 'Cedeu!'
  if (p.fase === 'falhou') return p.motivo === 'tempo' ? 'O tempo acabou' : 'Sem fôlego'
  return naZona ? 'Agora!' : 'Empurrar'
}

const textoDosFolegos = (n: number): string => (n === 1 ? 'Resta 1 fôlego' : `Restam ${n} fôlegos`)

function anuncioDe(eventos: readonly EventoDoArrombar[], p: PartidaDoArrombar): string | null {
  if (eventos.includes('abriu')) return 'A porta cedeu.'
  if (eventos.includes('falhou')) return p.motivo === 'tempo' ? 'O tempo acabou.' : 'Sem fôlego. A porta aguentou.'
  if (eventos.includes('acertou')) return `Golpe certo: ${p.seguidos} de ${p.config.golpes}. A zona mudou de lugar.`
  if (eventos.includes('errou')) return `Fora da zona. ${textoDosFolegos(p.config.folegoMax - p.folegoGasto)}; os golpes voltam a zero.`
  return null
}

/**
 * Um tremor curto (WAAPI: não refaz o React e é interrompível). Cada trecho tem
 * a sua curva de seno, para o vai e volta não se espremer no começo (a medida
 * da Senha e do Cofre achou esse defeito num ease-out na animação inteira).
 * Movimento reduzido: nada.
 */
function tremer(alvo: Element | null, reduzido: boolean, amplitude: number): void {
  if (alvo === null || reduzido || typeof alvo.animate !== 'function') return
  const seno = 'cubic-bezier(0.37, 0, 0.63, 1)'
  alvo.animate(
    [
      { transform: 'translateX(0)', easing: seno },
      { transform: `translateX(${amplitude}px)`, offset: 0.2, easing: seno },
      { transform: `translateX(${-amplitude * 0.7}px)`, offset: 0.5, easing: seno },
      { transform: `translateX(${amplitude * 0.35}px)`, offset: 0.78, easing: seno },
      { transform: 'translateX(0)' },
    ],
    { duration: 170 },
  )
}

export default function TelaDeArrombar({ fechadura, semente, reduzido, aoTerminar, atributo, demonstracao = false }: PropsDaTela) {
  const [partida, setPartida] = useState(() => criarPartida(fechadura, semente, { alargar: alargarDoAtributo(atributo) }))
  const [anuncio, setAnuncio] = useState('')
  const partidaRef = useRef(partida)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const portaRef = useRef<SVGGElement>(null)
  const barraRef = useRef<HTMLDivElement>(null)
  const aoTerminarRef = useRef(aoTerminar)
  const fimAgendado = useRef<number | null>(null)

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  const aplicar = useCallback(
    ({ partida: p, eventos }: PassoDoArrombar) => {
      if (p === partidaRef.current) return
      partidaRef.current = p
      setPartida(p)
      if (eventos.length === 0) return
      const texto = anuncioDe(eventos, p)
      if (texto !== null) setAnuncio(texto)
      if (eventos.includes('abriu')) tocarSomDoArrombar('abriu')
      else if (eventos.includes('falhou')) tocarSomDoArrombar('falhou')
      else if (eventos.includes('acertou')) tocarSomDoArrombar('golpe')
      else if (eventos.includes('errou')) tocarSomDoArrombar('baque')
      // G3b: a contagem de quem não vê ("um, dois, JÁ"). Só som: falar a cada passada calaria o resto no leitor de tela.
      else if (eventos.includes('aviso')) tocarSomDoArrombar('zona')
      else if (eventos.includes('quase')) tocarSomDoArrombar('quase')
      if (eventos.includes('acertou') && !eventos.includes('abriu')) tremer(portaRef.current, reduzido, 2)
      if (eventos.includes('errou')) tremer(barraRef.current, reduzido, 3)
      if (terminou(p) && fimAgendado.current === null) {
        const fim = p.fase === 'aberta' ? 'venceu' : 'falhou'
        fimAgendado.current = window.setTimeout(() => aoTerminarRef.current({ tipo: fim }), ESPERA_DO_FIM_MS)
      }
    },
    [reduzido],
  )

  useEffect(() => () => {
    if (fimAgendado.current !== null) window.clearTimeout(fimAgendado.current)
  }, [])

  // O relógio do jogo: o marcador anda desde o começo (dá para ler o ritmo) e para no fim.
  useEffect(() => {
    let id = 0
    let antes: number | null = null
    const quadro = (agora: number) => {
      const dt = antes === null ? 0 : Math.min(QUADRO_MAX_MS, agora - antes)
      antes = agora
      const p = partidaRef.current
      if (!terminou(p) && dt > 0) aplicar(avancar(p, dt))
      id = window.requestAnimationFrame(quadro)
    }
    id = window.requestAnimationFrame(quadro)
    return () => window.cancelAnimationFrame(id)
  }, [aplicar])

  const empurrarAgora = useCallback(() => aplicar(empurrar(partidaRef.current)), [aplicar])

  useMaoDaDemonstracao(demonstracao, maoDoArrombar, () => partidaRef.current, empurrarAgora)

  // Espaço empurra em qualquer lugar da moldura (menos noutro controle); Enter, com o foco no botão.
  useEffect(() => {
    const ehDoJogo = (evento: KeyboardEvent): boolean => {
      const alvo = evento.target
      if (evento.key === 'Enter') return alvo === botaoRef.current
      if (evento.key !== ' ') return false
      if (!(alvo instanceof HTMLElement) || alvo === botaoRef.current) return true
      return alvo.closest('button, input, textarea, select, a, [contenteditable="true"]') === null
    }
    const desce = (evento: KeyboardEvent) => {
      if (!ehDoJogo(evento)) return
      evento.preventDefault()
      if (!evento.repeat) empurrarAgora()
    }
    // Soltar o Espaço num botão o "clica": o empurrão já saiu no keydown.
    const sobe = (evento: KeyboardEvent) => {
      if (ehDoJogo(evento)) evento.preventDefault()
    }
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    return () => {
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
    }
  }, [empurrarAgora])

  // O empurrão sai no APERTAR (pointerdown): no clique inteiro chegaria tarde para a zona.
  const aoApertar = (evento: EventoDoPonteiro<HTMLButtonElement>) => {
    if (evento.button !== 0) return
    empurrarAgora()
  }
  // Ativação sem ponteiro (leitor de tela, acesso por voz): o clique chega com detail 0.
  const aoClicar = (evento: EventoDoMouse<HTMLButtonElement>) => {
    if (evento.detail === 0) empurrarAgora()
  }

  const { config } = partida
  const acabou = terminou(partida)
  const zona = zonaDaVez(partida)
  const marcador = posicaoDoMarcador(partida)
  const naZona = partida.fase === 'pronto' && dentroDaZona(partida)
  const folegos = config.folegoMax - partida.folegoGasto
  const restante = config.limiteMs - partida.tempoMs
  const cede = partida.fase === 'aberta' ? ABERTA : 1 - partida.seguidos * CEDE_POR_GOLPE
  const avisos = [fechadura.barulho !== false ? 'Arrombar faz barulho: o mestre fica sabendo.' : null, fechadura.cansaS !== undefined ? `Se a porta aguentar, a ficha descansa ${fechadura.cansaS} s.` : null].filter((t) => t !== null)
  return (
    <div className="fch-arrombar" data-fase={partida.fase} data-na-zona={naZona} data-ultimo={partida.ultimo ?? 'nenhum'} data-reduzido={reduzido}>
      <div className="fch-arrombar__placar">
        <span className="fch-arrombar__contas" role="img" aria-label={`Golpes seguidos: ${partida.seguidos} de ${config.golpes}`}>
          Golpes
          {Array.from({ length: config.golpes }, (_, i) => (
            <i key={i} className="fch-arrombar__golpe" data-certo={i < partida.seguidos} aria-hidden="true" />
          ))}
        </span>
        <span className="fch-arrombar__contas" role="img" aria-label={`Fôlego: ${folegos} de ${config.folegoMax}`}>
          Fôlego
          {Array.from({ length: config.folegoMax }, (_, i) => (
            <i key={i} className="fch-arrombar__folego" data-gasto={i >= folegos} aria-hidden="true" />
          ))}
        </span>
        <span className="fch-arrombar__relogio" data-parado={!partida.comecou} data-pouco={partida.comecou && restante < 10_000}>
          {formatarTempo(restante)}
        </span>
      </div>

      <svg className="fch-arrombar__desenho" viewBox={`0 0 ${LARGURA} 200`} role="img" aria-label={partida.fase === 'aberta' ? 'A porta cedeu e abriu.' : `Porta trancada: ${partida.seguidos} de ${config.golpes} golpes seguidos.`}>
        <rect className="ar-parede" x="0" y="0" width={LARGURA} height="200" rx="12" />
        {[40, 82, 124, 166].map((y, i) => (
          <path key={y} className="ar-junta" d={`M0 ${y} H${VAO_X - 22} M${VAO_X + VAO_L + 22} ${y} H${LARGURA} ${i % 2 ? `M60 ${y - 42} V${y}` : `M96 ${y - 42} V${y}`} ${i % 2 ? `M${LARGURA - 70} ${y - 42} V${y}` : `M${LARGURA - 104} ${y - 42} V${y}`}`} />
        ))}
        <rect className="ar-batente" x={VAO_X - 14} y={VAO_Y - 12} width={VAO_L + 28} height={VAO_A + 12} rx="6" />
        <rect className="ar-luz" x={VAO_X} y={VAO_Y} width={VAO_L} height={VAO_A} />
        <g ref={portaRef}>
          <g className="ar-porta" style={{ transform: `scaleX(${cede})` }}>
            <rect className="ar-tabua" x={VAO_X} y={VAO_Y} width={VAO_L} height={VAO_A} rx="2" />
            {[1, 2, 3].map((k) => (
              <line key={k} className="ar-fresta-da-tabua" x1={VAO_X + (VAO_L * k) / 4} x2={VAO_X + (VAO_L * k) / 4} y1={VAO_Y + 2} y2={VAO_Y + VAO_A - 2} />
            ))}
            {[VAO_Y + 30, VAO_Y + VAO_A - 46].map((y) => (
              <g key={y}>
                <rect className="ar-cinta" x={VAO_X} y={y} width={VAO_L} height="16" rx="2" />
                {[0.08, 0.36, 0.64, 0.92].map((f) => (
                  <circle key={f} className="ar-rebite" cx={VAO_X + VAO_L * f} cy={y + 8} r="3" />
                ))}
              </g>
            ))}
            <rect className="ar-espelho" x={VAO_X + VAO_L - 48} y={VAO_Y + 82} width="34" height="40" rx="4" />
            <circle className="ar-buraco" cx={VAO_X + VAO_L - 31} cy={VAO_Y + 98} r="4" />
            <rect className="ar-buraco" x={VAO_X + VAO_L - 33} y={VAO_Y + 98} width="4" height="12" rx="1" />
          </g>
        </g>
      </svg>

      <div ref={barraRef} className="fch-arrombar__barra" role="img" aria-label={`Barra de força: a zona vai de ${Math.round(zona.ini * 100)}% a ${Math.round(zona.fim * 100)}%; o marcador está em ${Math.round(marcador * 100)}%.`}>
        <div className="fch-arrombar__curso">
          <div className="fch-arrombar__faixa fch-arrombar__faixa--zona" style={{ transform: `translateX(${zona.ini * 100}%)` }}>
            <div className="fch-arrombar__zona" style={{ width: `${partida.largura * 100}%` }} />
          </div>
          <div className="fch-arrombar__faixa" style={{ transform: `translateX(${marcador * 100}%)` }}>
            <div className="fch-arrombar__marcador" />
          </div>
        </div>
      </div>

      <button
        ref={botaoRef}
        type="button"
        className="fch-arrombar__empurrar"
        data-na-zona={naZona}
        data-recuo={partida.fase === 'recuo'}
        disabled={acabou}
        onPointerDown={aoApertar}
        onClick={aoClicar}
        onContextMenu={(evento) => evento.preventDefault()}
      >
        {rotuloDoBotao(partida, naZona)}
      </button>
      <p className="fch-arrombar__dica">
        Empurre (clique, toque, Espaço ou Enter) quando o marcador passar pela <b>zona clara</b>. {config.golpes} golpes certos <b>seguidos</b> abrem; errar gasta fôlego e zera os golpes. Sem olhar, ouça o rangido: a madeira range duas vezes, e o tempo seguinte é a hora de empurrar.
        {!partida.comecou && ' O relógio começa no primeiro empurrão.'}
        {avisos.length > 0 && ` ${avisos.join(' ')}`}
      </p>
      <p className="fch-arrombar__anuncio" aria-live="polite">
        {anuncio}
      </p>
    </div>
  )
}
