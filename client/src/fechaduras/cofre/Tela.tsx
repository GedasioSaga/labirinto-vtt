import { memo, useCallback, useEffect, useRef, useState, type PointerEvent as EventoDoPonteiro } from 'react'
import { alargarDoAtributo } from '../../lib/fechaduras/atributo'
import { useMaoDaDemonstracao } from '../demonstracao/useMaoDaDemonstracao'
import type { PropsDaTela } from '../tipos'
import {
  apagarOUltimo,
  avancar,
  criarPartida,
  EMBALO,
  girar,
  NUMEROS_NO_DISCO,
  recomecarAsCegas,
  segurar,
  sentidoDaVez,
  soltar,
  terminou,
  type EventoDoCofre,
  type ModoDeGirar,
  type PartidaDoCofre,
  type PassoDoCofre,
  type Sentido,
} from './logica'
import { maoDoCofre } from './mao'
import { tocarSomDoCofre } from './som'
import './cofre.css'

/**
 * A TELA DO COFRE DE DISCO (docs/design/fechaduras/PLANO.md, tipo 4): a porta
 * de cofre com o disco de 40 números. Segurar (seta, botão ou arrastar o disco)
 * gira para o lado da vez; o anel em volta enche na meia volta (a roda pegou);
 * no número certo o disco treme, a luz da marca acende, o botão diz "Solte!" e
 * se ouve o clique. A regra é a `logica.ts`; aqui só o quadro, os gestos, o som
 * e o movimento.
 *
 * Sem o clique (21/12/2026, a porta do mestre com `clique: false`): nenhum som,
 * tremor, luz ou "Solte!" no número; o mostrador "Na marca" diz o número sob a
 * marca, e o jogador para nele pela pista. Com o clique, a tela é a de sempre.
 *
 * Às cegas (23/12/2026, o cofre do mapa): grava os números e manda a combinação
 * no "Tentar abrir" (`aoTentarSenha`); a resposta do mestre chega no `aviso`.
 */

/** O quadro mais longo que a regra anda de uma vez (aba escondida, engasgo): o relógio não pula. */
const QUADRO_MAX_MS = 100
/** Do último número (ou da última folga) até a moldura conferir: dá tempo de ver os ferrolhos e ouvir o fim. */
const ESPERA_DO_FIM_MS = 700
/** O aviso de contramão fica no botão por este tempo. */
const CONTRAMAO_MS = 900
/** O disco assenta no número do encaixe nesta transição (a do CSS, .cf-disco, é 180 ms). */
const ASSENTAR_MS = 200
/** O aviso do host que diz que a fechadura travou (net/fechaduraNoHost.ts): o disco para até fechar. */
const AVISO_DE_TRAVOU = /travou/i
/** A mão que gira para trás mais que isto (graus) ouve a catraca: uma vez por arrasto. */
const CONTRAMAO_DA_MAO_GRAUS = 20

// O desenho (viewBox 280 x 260): a placa, o anel do embalo, o aro, o disco e a marca.
const CX = 130
const CY = 130
const R_ANEL = 121
const R_ARO = 108
const R_FACE = 100
const CIRCUNFERENCIA_DO_ANEL = 2 * Math.PI * R_ANEL
const GRAUS_POR_NUMERO = 360 / NUMEROS_NO_DISCO

const NOME_DO_LADO: Readonly<Record<Sentido, string>> = { horario: 'direita', anti: 'esquerda' }
const SETA: Readonly<Record<Sentido, string>> = { horario: '↻', anti: '↺' }
const ROTULO_DO_BOTAO: Readonly<Record<Sentido, string>> = { horario: 'Direita ↻', anti: '↺ Esquerda' }
const TECLA_DO_LADO: Readonly<Record<string, Sentido>> = { ArrowRight: 'horario', ArrowLeft: 'anti' }

function formatarTempo(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const doisDigitos = (n: number): string => String(n).padStart(2, '0')

function anuncioDe(eventos: readonly EventoDoCofre[], antes: PartidaDoCofre, p: PartidaDoCofre): string | null {
  const folgas = p.config.escapadasMax - p.escapadas
  const restam = folgas === 1 ? 'Resta 1 folga' : `Restam ${folgas} folgas`
  if (eventos.includes('gravou')) {
    const numero = `Gravou o ${doisDigitos(p.combinacao[p.atual - 1])}.`
    return p.fase === 'pronta' ? `${numero} Agora tente abrir.` : `${numero} Agora gire para a ${NOME_DO_LADO[sentidoDaVez(p)]}.`
  }
  if (eventos.includes('abriu')) return 'Os números encaixaram. Os ferrolhos correm.'
  if (eventos.includes('falhou')) return p.motivo === 'tempo' ? 'O tempo acabou.' : 'Sem folga: o mecanismo travou.'
  if (eventos.includes('encaixou')) return `Encaixou o ${doisDigitos(p.combinacao[p.atual - 1])}. Agora gire para a ${NOME_DO_LADO[sentidoDaVez(p)]}.`
  if (eventos.includes('escapou')) return `O número escapou. ${restam}: segure mais uma volta.`
  if (eventos.includes('errou')) return `Não era esse número. ${restam}: dê meia volta.`
  if (eventos.includes('soltou')) return antes.embalo < EMBALO ? 'Soltou antes de a roda pegar: dê meia volta de novo.' : 'Soltou antes do clique: dê meia volta de novo.'
  if (eventos.includes('contramao')) return `Este número gira para a ${NOME_DO_LADO[sentidoDaVez(p)]} ${SETA[sentidoDaVez(p)]}.`
  if (eventos.includes('pegou')) return p.clica ? 'A roda pegou. Escute o clique.' : 'A roda pegou. Pare no número e solte.'
  return null
}

/** O vai e volta de cada trecho do tremor: curva de seno (um ease-out na animação inteira espremeria o tremor nos primeiros 20 ms). */
const PENDULO = 'cubic-bezier(0.37, 0, 0.63, 1)'

/** Um tremor curto (WAAPI: não refaz o React e é interrompível). Movimento reduzido: nada. */
function tremer(alvo: Element | null, reduzido: boolean, amplitude: number): void {
  if (alvo === null || reduzido || typeof alvo.animate !== 'function') return
  alvo.animate(
    [
      { transform: 'translateX(0)', easing: PENDULO },
      { transform: `translateX(${amplitude}px)`, easing: PENDULO },
      { transform: `translateX(${-amplitude}px)`, easing: PENDULO },
      { transform: `translateX(${amplitude / 2}px)`, easing: PENDULO },
      { transform: 'translateX(0)' },
    ],
    { duration: 140, easing: 'linear' },
  )
}

/** O ângulo do ponteiro em volta do centro do disco, em graus (horário +, como a tela). */
function anguloDoPonteiro(svg: SVGSVGElement, x: number, y: number): number {
  const caixa = svg.getBoundingClientRect()
  const escala = caixa.width / 280
  return (Math.atan2(y - (caixa.top + CY * escala), x - (caixa.left + CX * escala)) * 180) / Math.PI
}

/** A face do disco: 40 marcas e os números de 5 em 5. Fixa (memo): só o giro do grupo muda a cada quadro. */
const FaceDoDisco = memo(function FaceDoDisco() {
  return (
    <>
      <circle className="cf-face" cx={CX} cy={CY} r={R_FACE} />
      {Array.from({ length: NUMEROS_NO_DISCO }, (_, n) => {
        const grande = n % 5 === 0
        // O número n fica a n marcas no sentido anti-horário: girar para a direita sobe o número sob a marca.
        const angulo = -n * GRAUS_POR_NUMERO
        return (
          <g key={n} transform={`rotate(${angulo} ${CX} ${CY})`}>
            <line className={grande ? 'cf-marca cf-marca--grande' : 'cf-marca'} x1={CX} x2={CX} y1={CY - R_FACE + 4} y2={CY - R_FACE + (grande ? 16 : 10)} />
            {grande && (
              <text className="cf-numero" x={CX} y={CY - R_FACE + 33} textAnchor="middle">
                {n}
              </text>
            )}
          </g>
        )
      })}
      <circle className="cf-pegador" cx={CX} cy={CY} r={42} />
      <circle className="cf-serrilha" cx={CX} cy={CY} r={37} />
      <circle className="cf-miolo" cx={CX} cy={CY} r={20} />
      <line className="cf-risco" x1={CX} x2={CX} y1={CY - 34} y2={CY - 22} />
    </>
  )
})

export default function TelaDeCofre({ fechadura, semente, reduzido, aoTerminar, aoTentarSenha, aviso, atributo, asCegas, demonstracao = false }: PropsDaTela) {
  const [partida, setPartida] = useState(() => criarPartida(fechadura, semente, { alargar: alargarDoAtributo(atributo), asCegas }))
  /** Às cegas: o mestre está conferindo a combinação que saiu. */
  const [conferindo, setConferindo] = useState(false)
  const avisoVisto = useRef(aviso?.id ?? 0)
  const [anuncio, setAnuncio] = useState('')
  /** O lado que está sendo segurado (botão, seta ou mão), para o botão afundar. */
  const [ladoSegurado, setLadoSegurado] = useState<Sentido | null>(null)
  const [contramao, setContramao] = useState<Sentido | null>(null)
  /** Logo depois do encaixe o disco assenta no número (volta o que andou depois do clique) com uma transição curta. */
  const [assentando, setAssentando] = useState(false)
  const partidaRef = useRef(partida)
  const seguraRef = useRef<{ lado: Sentido; origem: 'botao' | 'tecla' | 'mao'; tecla?: string } | null>(null)
  const maoRef = useRef<{ angulo: number; acumulado: number; pico: number; avisou: boolean } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const tremorRef = useRef<SVGGElement>(null)
  const aoTerminarRef = useRef(aoTerminar)
  const fimAgendado = useRef<number | null>(null)
  const contramaoAgendada = useRef<number | null>(null)
  const assentoAgendado = useRef<number | null>(null)

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  const avisarContramao = useCallback((lado: Sentido) => {
    setContramao(lado)
    if (contramaoAgendada.current !== null) window.clearTimeout(contramaoAgendada.current)
    contramaoAgendada.current = window.setTimeout(() => setContramao(null), CONTRAMAO_MS)
  }, [])

  const aplicar = useCallback(
    ({ partida: p, eventos }: PassoDoCofre) => {
      const antes = partidaRef.current
      if (p !== antes) {
        partidaRef.current = p
        setPartida(p)
      }
      if (eventos.length === 0) return
      const texto = anuncioDe(eventos, antes, p)
      if (texto !== null) setAnuncio(texto)
      if ((eventos.includes('encaixou') || eventos.includes('gravou')) && !reduzido) {
        setAssentando(true)
        if (assentoAgendado.current !== null) window.clearTimeout(assentoAgendado.current)
        assentoAgendado.current = window.setTimeout(() => setAssentando(false), ASSENTAR_MS)
      }
      if (eventos.includes('abriu')) tocarSomDoCofre('abriu')
      else if (eventos.includes('falhou')) tocarSomDoCofre('falhou')
      else if (eventos.includes('encaixou') || eventos.includes('gravou')) tocarSomDoCofre('encaixou')
      // Sem o clique, o número errado soa e treme como o número que escapa: gastou uma folga.
      else if (eventos.includes('escapou') || eventos.includes('errou')) tocarSomDoCofre('escapou')
      else if (eventos.includes('contramao')) tocarSomDoCofre('contramao')
      if (eventos.includes('pegou')) tocarSomDoCofre('pegou')
      if (eventos.includes('clique')) {
        tocarSomDoCofre('clique')
        tremer(tremorRef.current, reduzido, 1.5)
      }
      if (eventos.includes('escapou') || eventos.includes('errou') || eventos.includes('contramao')) tremer(tremorRef.current, reduzido, 2.5)
      if (terminou(p) && fimAgendado.current === null) {
        seguraRef.current = null
        setLadoSegurado(null)
        const fim = p.fase === 'aberta' ? 'venceu' : 'falhou'
        fimAgendado.current = window.setTimeout(() => aoTerminarRef.current({ tipo: fim }), ESPERA_DO_FIM_MS)
      }
    },
    [reduzido],
  )

  useEffect(
    () => () => {
      if (fimAgendado.current !== null) window.clearTimeout(fimAgendado.current)
      if (contramaoAgendada.current !== null) window.clearTimeout(contramaoAgendada.current)
      if (assentoAgendado.current !== null) window.clearTimeout(assentoAgendado.current)
    },
    [],
  )

  // O relógio do jogo: um quadro por vez, parado antes do primeiro giro e depois do fim.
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

  /** Começa a segurar para um lado. Na contramão a catraca avisa e nada gira. */
  const comecar = useCallback(
    (lado: Sentido, origem: 'botao' | 'tecla' | 'mao', modo: ModoDeGirar, tecla?: string): boolean => {
      if (seguraRef.current !== null || terminou(partidaRef.current)) return false
      const passo = segurar(partidaRef.current, lado, modo)
      aplicar(passo)
      if (passo.eventos.includes('contramao')) {
        avisarContramao(lado)
        return false
      }
      seguraRef.current = { lado, origem, tecla }
      setAssentando(false)
      setLadoSegurado(lado)
      return true
    },
    [aplicar, avisarContramao],
  )

  const parar = useCallback(() => {
    if (seguraRef.current === null) return
    seguraRef.current = null
    maoRef.current = null
    setLadoSegurado(null)
    aplicar(soltar(partidaRef.current))
  }, [aplicar])

  useMaoDaDemonstracao(demonstracao, maoDoCofre, () => partidaRef.current, (gesto) => (gesto === 'soltar' ? parar() : comecar(gesto, 'botao', 'motor')))

  // Às cegas, a resposta do mestre chega como aviso: a combinação errada volta ao começo; a trava para o disco.
  useEffect(() => {
    if (aviso === null || aviso.id === avisoVisto.current) return
    avisoVisto.current = aviso.id
    if (!partidaRef.current.cega) return
    const travou = AVISO_DE_TRAVOU.test(aviso.texto)
    const p: PartidaDoCofre = travou ? { ...partidaRef.current, fase: 'falhou', segurando: null } : recomecarAsCegas(partidaRef.current)
    partidaRef.current = p
    setPartida(p)
    setConferindo(false)
    tocarSomDoCofre(travou ? 'falhou' : 'escapou')
    tremer(tremorRef.current, reduzido, 2.5)
  }, [aviso, reduzido])

  const mandar = (): void => {
    const p = partidaRef.current
    if (p.fase !== 'pronta' || conferindo) return
    setConferindo(true)
    aoTentarSenha(p.combinacao.join('-'))
  }

  const apagar = (): void => {
    const p = apagarOUltimo(partidaRef.current)
    partidaRef.current = p
    setPartida(p)
    setAnuncio('')
  }

  // As setas seguram em qualquer lugar da moldura (menos num campo); Espaço e Enter, com o foco num dos botões.
  useEffect(() => {
    const ladoDaTecla = (evento: KeyboardEvent): Sentido | null => {
      const alvo = evento.target
      if (evento.key === ' ' || evento.key === 'Enter') {
        const lado = alvo instanceof HTMLElement ? alvo.dataset.cofreLado : undefined
        return lado === 'horario' || lado === 'anti' ? lado : null
      }
      const lado = TECLA_DO_LADO[evento.key]
      if (lado === undefined) return null
      if (alvo instanceof HTMLElement && alvo.closest('input, textarea, select, [contenteditable="true"]') !== null) return null
      return lado
    }
    const desce = (evento: KeyboardEvent) => {
      const lado = ladoDaTecla(evento)
      if (lado === null) return
      evento.preventDefault()
      if (!evento.repeat) comecar(lado, 'tecla', 'motor', evento.key)
    }
    const sobe = (evento: KeyboardEvent) => {
      const segura = seguraRef.current
      if (segura === null || segura.origem !== 'tecla' || segura.tecla !== evento.key) return
      evento.preventDefault()
      parar()
    }
    window.addEventListener('keydown', desce)
    window.addEventListener('keyup', sobe)
    window.addEventListener('blur', parar)
    return () => {
      window.removeEventListener('keydown', desce)
      window.removeEventListener('keyup', sobe)
      window.removeEventListener('blur', parar)
    }
  }, [comecar, parar])

  const aoApertarBotao = (lado: Sentido) => (evento: EventoDoPonteiro<HTMLButtonElement>) => {
    if (evento.button !== 0) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    comecar(lado, 'botao', 'motor')
  }

  // A mão no disco: gira só para o lado da vez (catraca); o que volta não conta até passar de novo do ponto mais longe.
  const aoPegarODisco = (evento: EventoDoPonteiro<SVGCircleElement>) => {
    const svg = svgRef.current
    if (evento.button !== 0 || svg === null) return
    const lado = sentidoDaVez(partidaRef.current)
    if (!comecar(lado, 'mao', 'mao')) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    maoRef.current = { angulo: anguloDoPonteiro(svg, evento.clientX, evento.clientY), acumulado: 0, pico: 0, avisou: false }
  }

  const aoArrastarODisco = (evento: EventoDoPonteiro<SVGCircleElement>) => {
    const mao = maoRef.current
    const svg = svgRef.current
    const segura = seguraRef.current
    if (mao === null || svg === null || segura === null) return
    const angulo = anguloDoPonteiro(svg, evento.clientX, evento.clientY)
    let delta = angulo - mao.angulo
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    mao.angulo = angulo
    mao.acumulado += segura.lado === 'horario' ? delta : -delta
    if (mao.acumulado > mao.pico) {
      const giro = (mao.acumulado - mao.pico) / GRAUS_POR_NUMERO
      mao.pico = mao.acumulado
      aplicar(girar(partidaRef.current, giro))
    } else if (!mao.avisou && mao.pico - mao.acumulado > CONTRAMAO_DA_MAO_GRAUS) {
      mao.avisou = true
      tocarSomDoCofre('contramao')
      tremer(tremorRef.current, reduzido, 2.5)
      avisarContramao(segura.lado === 'horario' ? 'anti' : 'horario')
    }
  }

  const { config, combinacao, clica, cega } = partida
  const acabou = terminou(partida)
  const pronta = partida.fase === 'pronta'
  const naMarca = Math.round(partida.posicao) % NUMEROS_NO_DISCO
  const vez = sentidoDaVez(partida)
  const folgas = config.escapadasMax - partida.escapadas
  const restante = config.limiteMs - partida.tempoMs
  const dica = fechadura.dica?.trim() ?? ''
  const pegou = partida.segurando !== null && partida.embalo >= EMBALO
  const noClique = partida.janelaMs !== null
  const encheu = partida.segurando === null ? 0 : partida.embalo / EMBALO
  const estadoDaRoda = acabou
    ? partida.fase === 'aberta'
      ? 'Destrancado'
      : 'Travou'
    : pronta
      ? conferindo
        ? 'Conferindo…'
        : 'Combinação pronta'
    : noClique
      ? 'Solte!'
      : pegou
        ? clica
          ? 'Escute o clique…'
          : 'Pare no número e solte'
        : partida.segurando !== null
          ? 'Pegando a roda…'
          : 'Segure para girar'
  const rotulo = (lado: Sentido): string => {
    if (contramao === lado) return 'Outro lado'
    if (ladoSegurado === lado && noClique) return 'Solte!'
    return ROTULO_DO_BOTAO[lado]
  }
  return (
    <div className="fch-cofre" data-fase={partida.fase} data-no-clique={noClique} data-reduzido={reduzido}>
      <div className="fch-cofre__placar">
        <span>
          Número <b>{Math.min(partida.atual + 1, combinacao.length)}</b> de {combinacao.length}
        </span>
        {!cega && (
          <>
            <span className="fch-cofre__folgas" role="img" aria-label={`Folga do cofre: ${folgas} de ${config.escapadasMax}`}>
              Folga
              {Array.from({ length: config.escapadasMax }, (_, i) => (
                <i key={i} className="fch-cofre__folga" data-gasta={i >= folgas} aria-hidden="true" />
              ))}
            </span>
            <span className="fch-cofre__relogio" data-parado={!partida.comecou} data-pouco={partida.comecou && restante < 10_000}>
              {formatarTempo(restante)}
            </span>
          </>
        )}
      </div>

      <div className="fch-cofre__mesa">
        <figure className="fch-cofre__porta">
          <svg ref={svgRef} className="fch-cofre__desenho" viewBox="0 0 280 260" role="img" aria-label={`Disco do cofre no ${naMarca}. ${partida.atual} de ${combinacao.length} números encaixados.`}>
            <rect className="cf-placa" x="1" y="1" width="258" height="258" rx="14" />
            {[
              [16, 16],
              [244, 16],
              [16, 244],
              [244, 244],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} className="cf-rebite" cx={x} cy={y} r="4.5" />
            ))}
            <g className="cf-ferrolhos" data-recolhido={partida.fase === 'aberta'}>
              <rect className="cf-ferrolho" x="252" y="70" width="26" height="16" rx="3" />
              <rect className="cf-ferrolho" x="252" y="174" width="26" height="16" rx="3" />
            </g>
            <g ref={tremorRef}>
              <circle className="cf-anel-trilho" cx={CX} cy={CY} r={R_ANEL} />
              <circle
                className="cf-anel"
                data-pegou={pegou}
                cx={CX}
                cy={CY}
                r={R_ANEL}
                strokeDasharray={CIRCUNFERENCIA_DO_ANEL}
                strokeDashoffset={CIRCUNFERENCIA_DO_ANEL * (1 - encheu)}
                transform={vez === 'horario' ? `rotate(-90 ${CX} ${CY})` : `rotate(-90 ${CX} ${CY}) scale(1 -1) translate(0 ${-2 * CY})`}
              />
              <circle className="cf-aro" cx={CX} cy={CY} r={R_ARO} />
              <g className="cf-disco" data-assentando={assentando} style={{ transform: `rotate(${(partida.inicio + partida.giroTotal) * GRAUS_POR_NUMERO}deg)` }}>
                <FaceDoDisco />
              </g>
              <circle
                className="cf-pega-mao"
                cx={CX}
                cy={CY}
                r={R_ARO}
                onPointerDown={aoPegarODisco}
                onPointerMove={aoArrastarODisco}
                onPointerUp={parar}
                onPointerCancel={parar}
                onLostPointerCapture={parar}
              />
            </g>
            <path className="cf-indice" d={`M${CX - 8} 4 H${CX + 8} L${CX} 20 Z`} />
            <circle className="cf-luz" cx={CX + 22} cy="11" r="4.5" data-acesa={noClique} />
          </svg>
          <figcaption className="fch-cofre__roda" data-pegou={pegou} data-no-clique={noClique}>
            {estadoDaRoda}
          </figcaption>
        </figure>

        <div className="fch-cofre__lado">
          {!clica && (
            // A face só escreve de 5 em 5: sem o clique, o número sob a marca vem grande aqui. Não é região viva
            // (mudaria a cada quadro); o nome do disco já diz o número a quem usa leitor de tela.
            <p className="fch-cofre__marca">
              Na marca: <b>{doisDigitos(naMarca)}</b>
            </p>
          )}
          <div className="fch-cofre__combinacao" role="img" aria-label={`Combinação: ${combinacao.map((n, i) => (i < partida.atual ? doisDigitos(n) : 'vazio')).join(', ')}`}>
            {combinacao.map((n, i) => {
              const sentido: Sentido = i % 2 === 0 ? 'horario' : 'anti'
              const cheio = i < partida.atual
              return (
                <span key={i} className="fch-cofre__casa" data-cheia={cheio} data-davez={i === partida.atual && !acabou} aria-hidden="true">
                  {cheio ? (
                    <b key={`n${n}`} className="fch-cofre__digito">
                      {doisDigitos(n)}
                    </b>
                  ) : (
                    <b className="fch-cofre__vazio">––</b>
                  )}
                  <small>{SETA[sentido]}</small>
                </span>
              )
            })}
          </div>
          <p className="fch-cofre__vez">
            {acabou ? (
              partida.fase === 'aberta' ? (
                'Destrancado.'
              ) : (
                'Travou.'
              )
            ) : pronta ? (
              conferindo ? 'O mestre está conferindo.' : 'Confira os números e tente abrir.'
            ) : (
              <>
                Gire para a <b>{NOME_DO_LADO[vez]} {SETA[vez]}</b>
              </>
            )}
          </p>
          <div className="fch-cofre__botoes">
            {(['anti', 'horario'] as const).map((lado) => (
              <button
                key={lado}
                type="button"
                className="fch-cofre__girar"
                data-cofre-lado={lado}
                data-vez={lado === vez && !acabou && !pronta}
                data-segurando={ladoSegurado === lado}
                data-solte={ladoSegurado === lado && noClique}
                data-contramao={contramao === lado}
                disabled={acabou || pronta}
                onPointerDown={aoApertarBotao(lado)}
                onPointerUp={parar}
                onPointerCancel={parar}
                onLostPointerCapture={parar}
                onContextMenu={(evento) => evento.preventDefault()}
              >
                {rotulo(lado)}
              </button>
            ))}
          </div>
          {cega && (
            <div className="fch-cofre__botoes">
              <button type="button" className="fch-cofre__girar" disabled={partida.atual === 0 || acabou || conferindo} onClick={apagar}>
                Apagar o último
              </button>
              <button type="button" className="fch-cofre__girar fch-cofre__tentar" data-vez={pronta && !conferindo} disabled={!pronta || conferindo} onClick={mandar}>
                Tentar abrir
              </button>
            </div>
          )}
        </div>
      </div>

      {cega && dica !== '' && (
        <p className="fch-cofre__pista">
          <b>Dica</b> {dica}
        </p>
      )}

      {cega ? (
        <p className="fch-cofre__dica">
          Segure o botão, a seta (← →) ou arraste o disco para o lado da vez. Depois de <b>meia volta</b> a roda pega: <b>pare com a marca no número</b> e solte para gravar. Passou do número? Use Apagar o último.
        </p>
      ) : clica ? (
        <p className="fch-cofre__dica">
          Segure o botão, a seta (← →) ou arraste o disco para o lado da vez. Depois de <b>meia volta</b> a roda pega: solte no <b>clique</b>, quando o disco tremer e a luz acender. Soltar cedo só custa meia volta; segurar
          demais gasta uma folga. Sem olhar, ouça o clique: é ele o sinal.
          {!partida.comecou && ' O relógio começa no primeiro giro.'}
        </p>
      ) : (
        <p className="fch-cofre__dica">
          Segure o botão, a seta (← →) ou arraste o disco para o lado da vez. Depois de <b>meia volta</b> a roda pega: <b>pare com a marca no número</b> e solte. Este cofre não clica: o número certo vem da pista que vocês
          acharam. Soltar cedo só custa meia volta; soltar no número errado gasta uma folga.
          {!partida.comecou && ' O relógio começa no primeiro giro.'}
        </p>
      )}
      <p className="fch-cofre__anuncio" aria-live="polite">
        {anuncio}
      </p>
    </div>
  )
}
