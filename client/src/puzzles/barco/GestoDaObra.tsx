/**
 * O GESTO SOBRE O BARCO (25/12/2026): um botão só, por cima da parte, que ouve a mão. No toque, cada batida vale no ponto da
 * vez; no risco, a mão passa pelos pontos e o que ela já passou fica. Com o teclado, Enter ou Espaço faz o próximo ponto: o
 * gesto nunca depende de mira nem de pressa. A linha que segue a mão anda direto no SVG, sem desenhar o painel de novo.
 */
import { useEffect, useMemo, useRef, type PointerEvent as ToqueDoReact } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { DesenhoDoBarco, ObraDoBarco } from '../tipos'
import { GESTO_DA_OBRA, NOME_DA_OBRA } from './barco'
import { ehPegar } from './carga'
import { noLugar, pontosDaObra } from './geometria'
import { passosDoRisco, passosDoToque, type Ponto } from './gesto'
import type { CantoETamanho } from './medidas'

/** A folga em volta dos pontos: a mão começa antes do primeiro e acaba depois do último. */
const FOLGA = 70
const RAIO_DO_PONTO = 17
/** O anel em volta da peça que espera no gancho. */
const RAIO_DE_PEGAR = 46

interface PropsDoGesto {
  barco: DesenhoDoBarco
  obra: ObraDoBarco
  passos: number
  /** `manda`: já vale pedir ao host (a batida, ou o risco que terminou ou soltou). */
  aoAndar: (passos: number, manda: boolean) => void
  /** Onde a mão está, a cada movimento do risco: a peça que ela leva a acompanha. `null` = largou. */
  aoLevar: (passos: number, mao: Ponto | null) => void
  /** Onde o painel guarda o cancelar: o Esc no meio do risco solta a mão, e não fecha o puzzle. */
  soltar: { current: (() => boolean) | null }
}

function caixaDos(pontos: readonly Ponto[]): CantoETamanho {
  const x = Math.min(...pontos.map((p) => p.x)) - FOLGA
  const y = Math.min(...pontos.map((p) => p.y)) - FOLGA
  return [x, y, Math.max(...pontos.map((p) => p.x)) + FOLGA - x, Math.max(...pontos.map((p) => p.y)) + FOLGA - y]
}

export function GestoDaObra({ barco, obra, passos, aoAndar, aoLevar, soltar }: PropsDoGesto) {
  const { jeito, passos: total, pedido, porVez = total } = GESTO_DA_OBRA[obra]
  /** Na ida e volta, só os pontos desta ida. */
  const daIda = Math.floor(passos / porVez) * porVez
  const fimDaIda = Math.min(total, daIda + porVez)
  const pontos = useMemo(() => pontosDaObra(barco, obra), [barco, obra])
  const caixa = useMemo(() => caixaDos(pontos), [pontos])
  const linha = useRef<SVGLineElement>(null)
  const mao = useRef<{ ponteiro: number; onde: Ponto; feitos: number } | null>(null)
  const dentro = ({ x, y }: Ponto): Ponto => ({ x: x - caixa[0], y: y - caixa[1] })
  const noQuadro = (evento: ToqueDoReact<HTMLButtonElement>): Ponto => {
    const tela = evento.currentTarget.getBoundingClientRect()
    return { x: caixa[0] + ((evento.clientX - tela.left) / tela.width) * caixa[2], y: caixa[1] + ((evento.clientY - tela.top) / tela.height) * caixa[3] }
  }
  /** A linha da mão sai do último ponto feito e vai até o dedo. */
  const riscar = (feitos: number, ate: Ponto | null) => {
    const el = linha.current
    if (el === null) return
    el.style.opacity = ate === null || feitos === 0 || feitos >= total ? '0' : '1'
    if (ate === null || feitos === 0) return
    const de = dentro(pontos[feitos - 1])
    const para = dentro(ate)
    el.setAttribute('x1', String(de.x))
    el.setAttribute('y1', String(de.y))
    el.setAttribute('x2', String(para.x))
    el.setAttribute('y2', String(para.y))
  }
  const andou = (de: Ponto, para: Ponto) => {
    const agora = mao.current
    if (agora === null) return
    const feitos = passosDoRisco(pontos, agora.feitos, de, para)
    agora.onde = para
    if (feitos > agora.feitos) {
      agora.feitos = feitos
      aoAndar(feitos, feitos === total)
    }
    aoLevar(feitos, para)
    riscar(feitos, para)
  }
  const largar = (): boolean => {
    const agora = mao.current
    mao.current = null
    riscar(0, null)
    if (agora === null) return false
    aoLevar(agora.feitos, null)
    if (agora.feitos > 0 && agora.feitos < total) aoAndar(agora.feitos, true)
    return true
  }
  const largarAgora = useRef(largar)
  useEffect(() => {
    largarAgora.current = largar
  })
  useEffect(() => {
    soltar.current = () => largarAgora.current()
    return () => {
      soltar.current = null
    }
  }, [soltar])

  return (
    <button
      type="button"
      className="qpz-bc__gesto"
      data-gesto={obra}
      data-jeito={jeito}
      data-passos={passos}
      style={noLugar(caixa)}
      aria-label={`${NOME_DA_OBRA[obra]}. ${pedido}: ${passos} de ${total}. Enter faz o próximo.`}
      onPointerDown={(evento) => {
        if (evento.button !== 0 || mao.current !== null) return
        const onde = noQuadro(evento)
        if (jeito === 'toque') {
          const feitos = passosDoToque(pontos, passos, onde)
          if (feitos > passos) aoAndar(feitos, true)
          return
        }
        evento.currentTarget.setPointerCapture(evento.pointerId)
        mao.current = { ponteiro: evento.pointerId, onde, feitos: passos }
        andou(onde, onde)
      }}
      onPointerMove={(evento) => {
        const agora = mao.current
        if (agora !== null && agora.ponteiro === evento.pointerId) andou(agora.onde, noQuadro(evento))
      }}
      onPointerUp={(evento) => mao.current?.ponteiro === evento.pointerId && largar()}
      onPointerCancel={(evento) => mao.current?.ponteiro === evento.pointerId && largar()}
      onClick={(evento) => {
        // `detail` 0: veio do Enter, do Espaço ou do leitor de tela; o clique da mão já valeu ao apertar.
        if (evento.detail === 0 && passos < total) aoAndar(passos + 1, true)
      }}
    >
      <svg viewBox={`0 0 ${caixa[2]} ${caixa[3]}`} aria-hidden="true">
        {jeito === 'risco' && <polyline className="qpz-bc__caminho" points={pontos.slice(Math.max(daIda, passos - 1), fimDaIda).map((p) => `${dentro(p).x},${dentro(p).y}`).join(' ')} />}
        <line ref={linha} className="qpz-bc__linha" data-obra={obra} style={{ opacity: 0 }} />
        {pontos.map((ponto, i) =>
          i < passos || i >= fimDaIda ? null : (
            <g key={i} transform={`translate(${dentro(ponto).x} ${dentro(ponto).y})`} className={classes('qpz-bc__ponto', i === passos && 'is-da-vez', ehPegar(obra, i) && 'is-de-pegar')}>
              <circle r={i !== passos ? RAIO_DO_PONTO - 5 : ehPegar(obra, i) ? RAIO_DE_PEGAR : RAIO_DO_PONTO + 13} />
              {i === passos && !ehPegar(obra, i) && <circle className="qpz-bc__miolo" r={RAIO_DO_PONTO - 6} />}
            </g>
          ),
        )}
      </svg>
    </button>
  )
}
