import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoDoPonteiro } from 'react'
import { alargarDoAtributo } from '../../lib/fechaduras/atributo'
import { useMaoDaDemonstracao } from '../demonstracao/useMaoDaDemonstracao'
import type { PropsDaTela } from '../tipos'
import { tremer } from '../tremor'
import { apertar, avancar, criarPartida, soltar, terminou, type EventoDoLockPick, type PartidaDoLockPick, type PassoDoLockPick } from './logica'
import { maoDoLockPick } from './mao'
import { tocarSomDoLockPick } from './som'
import './lockpick.css'

/**
 * A TELA DO LOCK PICK (docs/design/fechaduras/PLANO.md, tipo 1): o corte da
 * fechadura de madeira e latão, um pino por vez. Segurar (mouse, dedo ou
 * Espaço) ergue o pino; ao estalar ele brilha e o botão diz "Solte!"; soltar
 * ali trava. Passar do ponto derruba o pino e gasta uma folga. A regra é a
 * `logica.ts`; aqui só o quadro, os gestos, o som e o movimento.
 */

/** O quadro mais longo que a regra anda de uma vez (aba escondida, engasgo): o relógio não pula. */
const QUADRO_MAX_MS = 100
/** Do último pino (ou da última folga) até a moldura conferir: dá tempo de ver e ouvir o fim. */
const ESPERA_DO_FIM_MS = 700

// O desenho (viewBox 520 x 220): o corpo, o cilindro, a linha de corte e o curso do pino.
const LARGURA = 520
const LINHA_DE_CORTE = 100
const BASE_DO_PINO = 166
const CURSO = 60
const ALTURA_DO_PINO = 78
const LARGURA_DO_PINO = 20
const TOPO_DA_CAMARA = 26

function formatarTempo(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function rotuloDoBotao(p: PartidaDoLockPick, segurando: boolean): string {
  if (p.fase === 'aberta') return 'Aberta'
  if (p.fase === 'falhou') return 'Não deu'
  if (p.fase === 'subindo') return p.noPonto ? 'Solte!' : 'Segurando…'
  if (p.fase === 'travando') return 'Travou!'
  if (p.fase === 'escorregando') return 'Passou do ponto'
  if (p.fase === 'voltando') return 'Soltou cedo'
  return segurando ? 'Solte e segure de novo' : 'Segure para erguer o pino'
}

function anuncioDe(eventos: readonly EventoDoLockPick[], p: PartidaDoLockPick): string | null {
  const folgas = p.config.escorregoesMax - p.escorregoes
  if (eventos.includes('abriu')) return 'Todos os pinos travaram. A fechadura gira.'
  if (eventos.includes('falhou')) return p.motivo === 'tempo' ? 'O tempo acabou.' : 'Sem folga: o lock pick entortou.'
  if (eventos.includes('travou')) return `Pino ${p.atual} travou.`
  if (eventos.includes('escorregou')) return `Passou do ponto. ${folgas === 1 ? 'Resta 1 folga' : `Restam ${folgas} folgas`}.`
  return null
}

/** O estalo (o corpo) e o escorregão (a gazua): o tremor comum das fechaduras (`../tremor.ts`), medido em `tremor.test.ts`. */
export const TREMOR_DO_ESTALO = { deslocamentos: [1.5, -1.5], duracaoMs: 140 } as const
export const TREMOR_DO_ESCORREGAO = { deslocamentos: [3, -3], duracaoMs: 140 } as const

export default function TelaDeLockPick({ fechadura, semente, reduzido, aoTerminar, atributo, demonstracao = false }: PropsDaTela) {
  const [partida, setPartida] = useState(() => criarPartida(fechadura, semente, { alargar: alargarDoAtributo(atributo) }))
  const [segurando, setSegurando] = useState(false)
  const [anuncio, setAnuncio] = useState('')
  const partidaRef = useRef(partida)
  const segurandoRef = useRef(false)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const corpoRef = useRef<SVGGElement>(null)
  const gazuaRef = useRef<SVGGElement>(null)
  const aoTerminarRef = useRef(aoTerminar)
  const fimAgendado = useRef<number | null>(null)

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  const aplicar = useCallback(
    ({ partida: p, eventos }: PassoDoLockPick) => {
      if (p === partidaRef.current) return
      partidaRef.current = p
      setPartida(p)
      if (eventos.length === 0) return
      const texto = anuncioDe(eventos, p)
      if (texto !== null) setAnuncio(texto)
      if (eventos.includes('abriu')) tocarSomDoLockPick('abriu')
      else if (eventos.includes('falhou')) tocarSomDoLockPick('falhou')
      else if (eventos.includes('escorregou')) tocarSomDoLockPick('escorregou')
      else if (eventos.includes('travou')) tocarSomDoLockPick('travou')
      if (eventos.includes('ponto') && !eventos.includes('escorregou')) {
        tocarSomDoLockPick('ponto')
        tremer(corpoRef.current, reduzido, TREMOR_DO_ESTALO.deslocamentos, TREMOR_DO_ESTALO.duracaoMs)
      }
      if (eventos.includes('escorregou')) tremer(gazuaRef.current, reduzido, TREMOR_DO_ESCORREGAO.deslocamentos, TREMOR_DO_ESCORREGAO.duracaoMs)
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

  // O relógio do jogo: um quadro por vez, parado antes do primeiro toque e depois do fim.
  useEffect(() => {
    let id = 0
    let antes: number | null = null
    const quadro = (agora: number) => {
      const dt = antes === null ? 0 : Math.min(QUADRO_MAX_MS, agora - antes)
      antes = agora
      const p = partidaRef.current
      if (p.comecou && !terminou(p) && dt > 0) aplicar(avancar(p, dt))
      id = window.requestAnimationFrame(quadro)
    }
    id = window.requestAnimationFrame(quadro)
    return () => window.cancelAnimationFrame(id)
  }, [aplicar])

  const comecarASegurar = useCallback(() => {
    if (segurandoRef.current) return
    segurandoRef.current = true
    setSegurando(true)
    aplicar(apertar(partidaRef.current))
  }, [aplicar])

  const pararDeSegurar = useCallback(() => {
    if (!segurandoRef.current) return
    segurandoRef.current = false
    setSegurando(false)
    aplicar(soltar(partidaRef.current))
  }, [aplicar])

  useMaoDaDemonstracao(demonstracao, maoDoLockPick, () => partidaRef.current, (gesto) => (gesto === 'apertar' ? comecarASegurar() : pararDeSegurar()))

  // Espaço segura em qualquer lugar da moldura (menos noutro controle); Enter, com o foco no botão.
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
      if (!evento.repeat) comecarASegurar()
    }
    const sobe = (evento: KeyboardEvent) => {
      if (!ehDoJogo(evento)) return
      evento.preventDefault()
      pararDeSegurar()
    }
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    window.addEventListener('blur', pararDeSegurar)
    return () => {
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
      window.removeEventListener('blur', pararDeSegurar)
    }
  }, [comecarASegurar, pararDeSegurar])

  const aoApertar = (evento: EventoDoPonteiro<HTMLButtonElement>) => {
    if (evento.button !== 0) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    comecarASegurar()
  }

  const { config, pinos } = partida
  const acabou = terminou(partida)
  const folgas = config.escorregoesMax - partida.escorregoes
  const restante = config.limiteMs - partida.tempoMs
  const passo = (LARGURA - 112) / (pinos.length + 1)
  const xDaCamara = (i: number) => 56 + passo * (i + 1)
  const daVez = Math.min(partida.atual, pinos.length - 1)
  const alturaDaVez = partida.fase === 'aberta' ? 0 : partida.altura
  return (
    <div className="fch-lockpick" data-fase={partida.fase} data-no-ponto={partida.noPonto} data-reduzido={reduzido}>
      <div className="fch-lockpick__placar">
        <span>
          Pino <b>{Math.min(partida.atual + 1, pinos.length)}</b> de {pinos.length}
        </span>
        <span className="fch-lockpick__folgas" role="img" aria-label={`Folga do lock pick: ${folgas} de ${config.escorregoesMax}`}>
          Folga
          {Array.from({ length: config.escorregoesMax }, (_, i) => (
            <i key={i} className="fch-lockpick__folga" data-gasta={i >= folgas} aria-hidden="true" />
          ))}
        </span>
        <span className="fch-lockpick__relogio" data-parado={!partida.comecou} data-pouco={partida.comecou && restante < 10_000}>
          {formatarTempo(restante)}
        </span>
      </div>

      <svg className="fch-lockpick__desenho" viewBox={`0 0 ${LARGURA} 220`} role="img" aria-label={`Fechadura de pinos: ${partida.atual} de ${pinos.length} travados.`}>
        <rect className="lp-madeira" x="0" y="0" width={LARGURA} height="220" rx="12" />
        {[38, 84, 133, 178].map((y, i) => (
          <path key={y} className="lp-veio" d={`M0 ${y} C 140 ${y + (i % 2 ? 6 : -5)}, 360 ${y + (i % 2 ? -4 : 7)}, ${LARGURA} ${y + 2}`} />
        ))}
        <g ref={corpoRef}>
          <rect className="lp-corpo" x="36" y="18" width="448" height="168" rx="16" />
          <rect className="lp-cilindro" x="52" y={LINHA_DE_CORTE} width="416" height="80" rx="10" />
          <line className="lp-corte" x1="52" x2="468" y1={LINHA_DE_CORTE} y2={LINHA_DE_CORTE} />
          <rect className="lp-fenda" x="52" y={BASE_DO_PINO} width="416" height="10" rx="3" />
          <g className="lp-trinco" data-recolhido={partida.fase === 'aberta'}>
            <rect className="lp-lingueta" x="470" y="58" width="46" height="24" rx="4" />
          </g>
          {pinos.map((pino, i) => {
            const cx = xDaCamara(i)
            const travado = i < partida.atual
            const ehDaVez = i === daVez && !travado
            const subida = travado ? pino.alvo * CURSO : ehDaVez ? alturaDaVez * CURSO : 0
            const base = BASE_DO_PINO - subida
            const topo = base - ALTURA_DO_PINO
            const molas = Array.from({ length: 9 }, (_, k) => `${cx + (k % 2 === 0 ? -7 : 7)},${TOPO_DA_CAMARA + 2 + ((topo - TOPO_DA_CAMARA - 4) * k) / 8}`).join(' ')
            const estado = travado ? 'travado' : ehDaVez && partida.fase === 'escorregando' ? 'escorregou' : ehDaVez && partida.noPonto ? 'ponto' : ehDaVez ? 'davez' : 'parado'
            return (
              <g key={i} className="lp-pino" data-estado={estado}>
                <rect className="lp-camara" x={cx - 14} y={TOPO_DA_CAMARA} width="28" height={BASE_DO_PINO - TOPO_DA_CAMARA + 2} rx="5" />
                <polyline className="lp-mola" points={molas} />
                {travado ? (
                  <>
                    <rect className="lp-motor" x={cx - LARGURA_DO_PINO / 2} y={topo - 2} width={LARGURA_DO_PINO} height={LINHA_DE_CORTE - topo} rx="4" />
                    <rect className="lp-chave" x={cx - LARGURA_DO_PINO / 2} y={LINHA_DE_CORTE + 1} width={LARGURA_DO_PINO} height={base - LINHA_DE_CORTE - 1} rx="4" />
                  </>
                ) : (
                  <rect className="lp-pilha" x={cx - LARGURA_DO_PINO / 2} y={topo} width={LARGURA_DO_PINO} height={ALTURA_DO_PINO} rx="5" />
                )}
                <g className="lp-estalo" aria-hidden="true">
                  <path d={`M${cx - 22} ${LINHA_DE_CORTE - 8} l-8 -6 M${cx + 22} ${LINHA_DE_CORTE - 8} l8 -6 M${cx - 24} ${LINHA_DE_CORTE + 2} h-9 M${cx + 24} ${LINHA_DE_CORTE + 2} h9`} />
                </g>
                <circle className="lp-luz" cx={cx} cy="202" r="5" data-acesa={travado} data-davez={ehDaVez && !acabou} />
              </g>
            )
          })}
        </g>
        <g ref={gazuaRef}>
          <g className="lp-gazua" style={{ transform: `translateX(${xDaCamara(daVez) - 60}px)` }}>
            <path className="lp-gazua__haste" d={`M-460 ${BASE_DO_PINO + 5} H44 L54 ${BASE_DO_PINO + 5}`} />
            <path className="lp-gazua__ponta" d={`M50 ${BASE_DO_PINO + 6} q8 0 10 -6`} style={{ transform: `translateY(${-alturaDaVez * CURSO}px)` }} />
          </g>
        </g>
        <path className="lp-tensor" d={`M8 ${BASE_DO_PINO - 2} h40 v16`} />
      </svg>

      <button
        ref={botaoRef}
        type="button"
        className="fch-lockpick__erguer"
        data-segurando={segurando}
        data-no-ponto={partida.noPonto}
        disabled={acabou}
        onPointerDown={aoApertar}
        onPointerUp={pararDeSegurar}
        onPointerCancel={pararDeSegurar}
        onLostPointerCapture={pararDeSegurar}
        onContextMenu={(evento) => evento.preventDefault()}
      >
        {rotuloDoBotao(partida, segurando)}
      </button>
      <p className="fch-lockpick__dica">
        Segure (mouse, dedo ou Espaço) e solte quando o pino <b>estalar e brilhar</b>. Soltar cedo não custa nada; passar do ponto gasta uma folga. Sem olhar, ouça o estalo: é ele o sinal.
        {!partida.comecou && ' O relógio começa no primeiro toque.'}
      </p>
      <p className="fch-lockpick__anuncio" aria-live="polite">
        {anuncio}
      </p>
    </div>
  )
}
