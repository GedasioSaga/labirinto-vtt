import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoDoPonteiro } from 'react'
import { useMaoDaDemonstracao } from '../demonstracao/useMaoDaDemonstracao'
import type { PropsDaTela } from '../tipos'
import { alinhado, avancar, criarPartida, girar, modulo, quantosAlinhados, terminou, type EventoDasRunas, type PartidaDasRunas, type PassoDasRunas, type Sentido } from './logica'
import { maoDasRunas } from './mao'
import { tocarSomDasRunas } from './som'
import './runas.css'

/**
 * A TELA DO SELO RÚNICO (docs/design/fechaduras/PLANO.md, tipo 5): a laje de
 * pedra com os anéis concêntricos. Girar um anel (botões ↺ ↻, as setas do
 * teclado ou arrastando o próprio anel) anda um passo; o vizinho preso vai
 * junto, um instante depois, e pisca, para o jogador descobrir a regra vendo.
 * A ᛟ de todos sob a marca de cima abre o selo. A regra é a `logica.ts`; aqui
 * só o desenho, os gestos, o som e o movimento.
 */

/** O quadro mais longo que o relógio anda de uma vez (aba escondida, engasgo). */
const QUADRO_MAX_MS = 100
/** Da coluna acesa até a moldura conferir: dá tempo de ver a laje assentar e ouvir. */
const ESPERA_DA_ABERTURA_MS = 1_000
const ESPERA_DA_FALHA_MS = 700
/** Arrastando o anel: passa um passo a cada 45°, depois de 30° (folga para a mão não tremer). */
const ARRASTO_PARA_GIRAR = 30
const PASSO_EM_GRAUS = 45

// O desenho (viewBox 300 x 300).
const CENTRO = 150
const RAIO_DO_MIOLO = 30
const RAIO_DE_FORA = 136
const SULCO = 3

/**
 * As runas entalhadas (traços numa caixa de 10 x 14). A 0 é a ᛟ do selo, a
 * mesma em todos os anéis; as outras mudam de ordem em cada anel.
 */
const ODAL = 'M5 0 L9.5 5 L1 14 M5 0 L0.5 5 L9 14'
const RUNAS = [
  'M3 0 V14 M3 4 L9 0 M3 8 L9 4', // ᚠ
  'M2 14 V0 L8 4 V14', // ᚢ
  'M3 0 V14 M3 4 L8 7 L3 10', // ᚦ
  'M3 0 V14 M3 0 L8 4 M3 5 L8 9', // ᚨ
  'M2 14 V0 L8 3.5 L2 7 L8 14', // ᚱ
  'M8 1 L2 7 L8 13', // ᚲ
  'M5 14 V0 M1 4 L5 0 L9 4', // ᛏ
]
/** A runa do selo no texto: desenhada, e não pela fonte (a ᛟ da fonte sai miúda e diferente da pedra). */
function IconeDaOdal() {
  return (
    <svg className="fch-runas__odal" viewBox="-1 -1 12 16" aria-hidden="true">
      <path d={ODAL} />
    </svg>
  )
}

const NOME_DO_SENTIDO: Readonly<Record<Sentido, string>> = { 1: 'para a direita', [-1]: 'para a esquerda' }

function formatarTempo(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** O anel 1 é o do centro; o último, o da borda. */
function nomeDoAnel(anel: number, total: number): string {
  if (anel === 0) return 'Anel 1 · centro'
  if (anel === total - 1) return `Anel ${total} · borda`
  return `Anel ${anel + 1}`
}

/** A geometria de cada anel: o meio da faixa e a largura. */
function faixaDoAnel(anel: number, total: number): { interno: number; externo: number; meio: number; largura: number } {
  const largura = (RAIO_DE_FORA - RAIO_DO_MIOLO) / total
  const interno = RAIO_DO_MIOLO + anel * largura + SULCO / 2
  const externo = RAIO_DO_MIOLO + (anel + 1) * largura - SULCO / 2
  return { interno, externo, meio: (interno + externo) / 2, largura: externo - interno }
}

/** Uma coroa (o anel de pedra), como um caminho com furo. */
function coroa(interno: number, externo: number): string {
  const circulo = (r: number) => `M${CENTRO - r} ${CENTRO} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`
  return `${circulo(externo)} ${circulo(interno)}`
}

function anuncioDe(passo: PassoDasRunas, girado: number, sentido: Sentido): string {
  const p = passo.partida
  const n = p.config.aneis
  if (passo.eventos.includes('abriu')) return 'Todas as runas do selo estão na marca. O selo abriu.'
  const outros = passo.movidos
    .filter((j) => j !== girado)
    .map((j) => `anel ${j + 1} (${andouJunto(passo, girado, j) ? 'junto' : 'ao contrário'})`)
  const junto = outros.length > 0 ? ` Andou também: ${outros.join(', ')}.` : ''
  return `Anel ${girado + 1} ${NOME_DO_SENTIDO[sentido]}.${junto} Runas do selo na marca: ${quantosAlinhados(p.posicoes)} de ${n}.`
}

/** O vizinho andou no mesmo sentido do anel girado? */
function andouJunto(passo: PassoDasRunas, girado: number, vizinho: number): boolean {
  const { config } = passo.partida
  if (vizinho === girado + 1) return config.arrastaFora === 1
  if (vizinho === girado - 1) return config.arrastaDentro === 1
  return config.fecha === 1
}

function anuncioDoFim(eventos: readonly EventoDasRunas[]): string | null {
  if (eventos.includes('falhou')) return 'O tempo acabou. As runas apagaram.'
  return null
}

export default function TelaDeRunas({ fechadura, semente, reduzido, aoTerminar, demonstracao = false }: PropsDaTela) {
  const [partida, setPartida] = useState(() => criarPartida(fechadura, semente))
  const [selecionado, setSelecionado] = useState(() => partida.config.aneis - 1)
  const [ultimo, setUltimo] = useState<{ anel: number; movidos: readonly number[] } | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const partidaRef = useRef(partida)
  const selecionadoRef = useRef(selecionado)
  selecionadoRef.current = selecionado
  const svgRef = useRef<SVGSVGElement>(null)
  const realces = useRef<(SVGPathElement | null)[]>([])
  const aoTerminarRef = useRef(aoTerminar)
  const fimAgendado = useRef<number | null>(null)
  const arrasto = useRef<{ anel: number; angulo: number; acumulado: number; ponteiro: number } | null>(null)

  useEffect(() => {
    aoTerminarRef.current = aoTerminar
  }, [aoTerminar])

  const agendarFim = useCallback((p: PartidaDasRunas) => {
    if (!terminou(p) || fimAgendado.current !== null) return
    const venceu = p.fase === 'aberta'
    fimAgendado.current = window.setTimeout(() => aoTerminarRef.current({ tipo: venceu ? 'venceu' : 'falhou' }), venceu ? ESPERA_DA_ABERTURA_MS : ESPERA_DA_FALHA_MS)
  }, [])

  useEffect(() => () => {
    if (fimAgendado.current !== null) window.clearTimeout(fimAgendado.current)
  }, [])

  /** O vizinho que foi junto pisca (opacidade: fica também no movimento reduzido). */
  const piscar = useCallback((aneis: readonly number[]) => {
    for (const j of aneis) {
      const alvo = realces.current[j]
      if (alvo === null || alvo === undefined || typeof alvo.animate !== 'function') continue
      alvo.animate([{ opacity: 0.35 }, { opacity: 0 }], { duration: 320, delay: 40, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    }
  }, [])

  const girarAnel = useCallback(
    (anel: number, sentido: Sentido) => {
      const passo = girar(partidaRef.current, anel, sentido)
      if (passo.partida === partidaRef.current) return
      const p = passo.partida
      partidaRef.current = p
      setPartida(p)
      setUltimo({ anel, movidos: passo.movidos })
      setAnuncio(anuncioDe(passo, anel, sentido))
      const arrastados = passo.movidos.filter((j) => j !== anel)
      piscar(arrastados)
      if (passo.eventos.includes('abriu')) tocarSomDasRunas('abriu')
      else {
        tocarSomDasRunas('giro')
        if (arrastados.length > 0) tocarSomDasRunas('arrasto')
        if (passo.eventos.includes('alinhou')) tocarSomDasRunas('alinhou')
      }
      agendarFim(p)
    },
    [agendarFim, piscar],
  )

  useMaoDaDemonstracao(demonstracao, maoDasRunas, () => partidaRef.current, ({ anel, sentido }) => {
    setSelecionado(anel)
    girarAnel(anel, sentido)
  })

  // O relógio do jogo: um quadro por vez, parado antes do primeiro giro e depois do fim.
  useEffect(() => {
    let id = 0
    let antes: number | null = null
    const quadro = (agora: number) => {
      const dt = antes === null ? 0 : Math.min(QUADRO_MAX_MS, agora - antes)
      antes = agora
      const p = partidaRef.current
      if (p.comecou && !terminou(p) && dt > 0) {
        const passo = avancar(p, dt)
        partidaRef.current = passo.partida
        setPartida(passo.partida)
        const texto = anuncioDoFim(passo.eventos)
        if (texto !== null) {
          setAnuncio(texto)
          tocarSomDasRunas('falhou')
        }
        agendarFim(passo.partida)
      }
      id = window.requestAnimationFrame(quadro)
    }
    id = window.requestAnimationFrame(quadro)
    return () => window.cancelAnimationFrame(id)
  }, [agendarFim])

  // Teclado: ↑ ↓ escolhem o anel (↑ = para fora), ← → giram o escolhido. Fora de outro campo. Em captura e sem
  // propagar: a seta tratada aqui não chega aos atalhos do mapa que está por trás da moldura.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.altKey || evento.ctrlKey || evento.metaKey) return
      const alvo = evento.target
      if (alvo instanceof HTMLElement && alvo.closest('input, textarea, select, [contenteditable="true"]') !== null) return
      const n = partidaRef.current.config.aneis
      if (evento.key === 'ArrowUp' || evento.key === 'ArrowDown') {
        evento.preventDefault()
        evento.stopPropagation()
        setSelecionado((s) => Math.max(0, Math.min(n - 1, s + (evento.key === 'ArrowUp' ? 1 : -1))))
      } else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
        evento.preventDefault()
        evento.stopPropagation()
        girarAnel(selecionadoRef.current, evento.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [girarAnel])

  /** Onde o ponteiro está, em graus a partir do topo (horário) e no raio do desenho. */
  const lerPonteiro = (evento: EventoDoPonteiro<SVGSVGElement>): { angulo: number; raio: number } | null => {
    const svg = svgRef.current
    if (svg === null) return null
    const caixa = svg.getBoundingClientRect()
    if (caixa.width === 0) return null
    const escala = 300 / caixa.width
    const x = (evento.clientX - caixa.left) * escala - CENTRO
    const y = (evento.clientY - caixa.top) * escala - CENTRO
    return { angulo: (Math.atan2(x, -y) * 180) / Math.PI, raio: Math.hypot(x, y) }
  }

  const aoApertarNoSelo = (evento: EventoDoPonteiro<SVGSVGElement>) => {
    if (evento.button !== 0 || arrasto.current !== null || terminou(partidaRef.current)) return
    const lido = lerPonteiro(evento)
    if (lido === null) return
    const n = partidaRef.current.config.aneis
    const anel = Math.floor((lido.raio - RAIO_DO_MIOLO) / ((RAIO_DE_FORA - RAIO_DO_MIOLO) / n))
    if (anel < 0 || anel >= n) return
    setSelecionado(anel)
    arrasto.current = { anel, angulo: lido.angulo, acumulado: 0, ponteiro: evento.pointerId }
    evento.currentTarget.setPointerCapture(evento.pointerId)
  }

  const aoMoverNoSelo = (evento: EventoDoPonteiro<SVGSVGElement>) => {
    const atual = arrasto.current
    if (atual === null || evento.pointerId !== atual.ponteiro) return
    const lido = lerPonteiro(evento)
    if (lido === null) return
    let delta = lido.angulo - atual.angulo
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    atual.angulo = lido.angulo
    atual.acumulado += delta
    while (atual.acumulado >= ARRASTO_PARA_GIRAR) {
      girarAnel(atual.anel, 1)
      atual.acumulado -= PASSO_EM_GRAUS
    }
    while (atual.acumulado <= -ARRASTO_PARA_GIRAR) {
      girarAnel(atual.anel, -1)
      atual.acumulado += PASSO_EM_GRAUS
    }
  }

  const aoSoltarNoSelo = (evento: EventoDoPonteiro<SVGSVGElement>) => {
    if (arrasto.current?.ponteiro === evento.pointerId) arrasto.current = null
  }

  const { config, posicoes } = partida
  const n = config.aneis
  const acabou = terminou(partida)
  const naMarca = quantosAlinhados(posicoes)
  const restante = config.limiteMs - partida.tempoMs
  const ordemDosBotoes = Array.from({ length: n }, (_, k) => n - 1 - k)
  return (
    <div className="fch-runas" data-fase={partida.fase} data-reduzido={reduzido} data-aneis={n}>
      <div className="fch-runas__placar">
        <span className="fch-runas__contagem" role="img" aria-label={`Runas do selo na marca: ${naMarca} de ${n}`}>
          <IconeDaOdal /> na marca
          {posicoes.map((p, i) => (
            <i key={i} className="fch-runas__pip" data-aceso={alinhado(p)} aria-hidden="true" />
          ))}
        </span>
        <span className="fch-runas__relogio" data-parado={!partida.comecou} data-pouco={partida.comecou && !acabou && restante < 10_000}>
          {formatarTempo(restante)}
        </span>
      </div>

      <div className="fch-runas__mesa">
        <svg
          ref={svgRef}
          className="fch-runas__selo"
          viewBox="0 0 300 300"
          role="img"
          aria-label={`Selo de pedra com ${n} anéis. Runas do selo na marca: ${naMarca} de ${n}.`}
          onPointerDown={aoApertarNoSelo}
          onPointerMove={aoMoverNoSelo}
          onPointerUp={aoSoltarNoSelo}
          onPointerCancel={aoSoltarNoSelo}
          onLostPointerCapture={aoSoltarNoSelo}
        >
          <rect className="rn-laje" x="4" y="4" width="292" height="292" rx="22" />
          <circle className="rn-sulco" cx={CENTRO} cy={CENTRO} r={RAIO_DE_FORA + 4} />
          {posicoes.map((posicao, anel) => {
            const faixa = faixaDoAnel(anel, n)
            const escala = Math.min(1.25, faixa.largura / 15)
            const arrastado = ultimo !== null && ultimo.anel !== anel && ultimo.movidos.includes(anel)
            const naMarcaAgora = alinhado(posicao)
            return (
              <g key={anel} className="rn-anel" data-anel={anel} data-selecionado={anel === selecionado} data-alinhado={naMarcaAgora} data-par={anel % 2 === 0}>
                <g className="rn-anel__giro" style={{ transform: `rotate(${posicao * PASSO_EM_GRAUS}deg)`, transitionDelay: arrastado ? '40ms' : '0ms' }}>
                  <path className="rn-anel__pedra" d={coroa(faixa.interno, faixa.externo)} fillRule="evenodd" />
                  {Array.from({ length: 8 }, (_, k) => {
                    const chave = k === 0
                    const desenho = chave ? ODAL : RUNAS[(k - 1 + anel * 3) % RUNAS.length]
                    return (
                      <path
                        key={k}
                        className={chave ? 'rn-runa rn-runa--chave' : 'rn-runa'}
                        d={desenho}
                        transform={`rotate(${k * PASSO_EM_GRAUS} ${CENTRO} ${CENTRO}) translate(${CENTRO - 5 * escala} ${CENTRO - faixa.meio - 7 * escala}) scale(${escala})`}
                      />
                    )
                  })}
                </g>
                <path
                  ref={(el) => {
                    realces.current[anel] = el
                  }}
                  className="rn-anel__realce"
                  d={coroa(faixa.interno, faixa.externo)}
                  fillRule="evenodd"
                />
              </g>
            )
          })}
          <rect className="rn-coluna" x={CENTRO - 13} y={CENTRO - RAIO_DE_FORA} width="26" height={RAIO_DE_FORA - RAIO_DO_MIOLO + 2} rx="6" />
          <path className="rn-marca" d={`M${CENTRO - 9} ${CENTRO - RAIO_DE_FORA - 11} h18 l-9 10 z`} />
          <g className="rn-miolo">
            <circle cx={CENTRO} cy={CENTRO} r={RAIO_DO_MIOLO - 4} />
            <path className="rn-miolo__odal" d={ODAL} transform={`translate(${CENTRO - 7.5} ${CENTRO - 10.5}) scale(1.5)`} />
          </g>
        </svg>

        <ul className="fch-runas__aneis" aria-label="Anéis do selo">
          {ordemDosBotoes.map((anel) => (
            <li key={anel} className="fch-runas__linha" data-selecionado={anel === selecionado} data-alinhado={alinhado(posicoes[anel])} data-anel={anel} data-posicao={modulo(posicoes[anel])}>
              <button
                type="button"
                className="fch-runas__girar"
                data-anel={anel}
                data-sentido={-1}
                aria-label={`Girar o ${nomeDoAnel(anel, n)} para a esquerda`}
                disabled={acabou}
                onFocus={() => setSelecionado(anel)}
                onClick={() => {
                  setSelecionado(anel)
                  girarAnel(anel, -1)
                }}
              >
                ↺
              </button>
              <span className="fch-runas__nome">
                <i className="fch-runas__pip" data-aceso={alinhado(posicoes[anel])} aria-hidden="true" />
                {nomeDoAnel(anel, n)}
              </span>
              <button
                type="button"
                className="fch-runas__girar"
                data-anel={anel}
                data-sentido={1}
                aria-label={`Girar o ${nomeDoAnel(anel, n)} para a direita`}
                disabled={acabou}
                onFocus={() => setSelecionado(anel)}
                onClick={() => {
                  setSelecionado(anel)
                  girarAnel(anel, 1)
                }}
              >
                ↻
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="fch-runas__dica">
        Gire os anéis até a runa do selo <IconeDaOdal /> de cada um ficar sob a marca de cima. A pedra é antiga: repare no que se mexe junto.
        {!partida.comecou && ' O relógio começa no primeiro giro.'} <span className="fch-runas__teclas">Teclado: ↑ ↓ escolhem o anel, ← → giram.</span>
      </p>
      <p className="fch-runas__anuncio" aria-live="polite">
        {anuncio}
      </p>
    </div>
  )
}
