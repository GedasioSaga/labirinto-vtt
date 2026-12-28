import { useEffect, useRef, useState } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import { tocarSomDasCartas } from './somDasCartas'

/**
 * O tempo de pensar de quem está na vez: um anel que esvazia, com os segundos dentro. Nos 10 finais ele muda de cor e,
 * na vez desta tela, avisa por som e por leitor de tela. O host manda quanto falta a cada estado novo, e a conta segue
 * daqui; com a mesa parada, ela para.
 */

/** Marcado quando o estado chega, e não quando o anel aparece: guardar e reabrir a janela não devolve tempo. */
export interface TempoDaVez {
  restaMs: number
  /** Em `performance.now()`. */
  acabaEm: number
}

export interface PropsDoAnel {
  /** Sem ele, a vez não tem prazo e o anel não aparece. */
  tempo: TempoDaVez | undefined
  totalMs: number | null
  parada: boolean
  /** É a vez desta tela. */
  minha?: boolean
}

const OLHAR_MS = 250
const SEGUNDOS_FINAIS = 10
/** Um tique ao entrar nos 10 finais e um em cada um dos três últimos segundos. */
const TIQUES: ReadonlySet<number> = new Set([SEGUNDOS_FINAIS, 3, 2, 1])
const RAIO = 15
const VOLTA = 2 * Math.PI * RAIO

const segundosDe = (tempo: TempoDaVez | undefined, parada: boolean): number =>
  tempo === undefined ? 0 : Math.max(0, Math.ceil((parada ? tempo.restaMs : tempo.acabaEm - performance.now()) / 1000))

export function AnelDoTempo({ tempo, totalMs, parada, minha = false }: PropsDoAnel) {
  const [segundos, setSegundos] = useState(() => segundosDe(tempo, parada))
  const tocado = useRef<number | null>(null)

  useEffect(() => {
    const olhar = (): void => setSegundos(segundosDe(tempo, parada))
    olhar()
    if (parada || tempo === undefined) return undefined
    const relogio = window.setInterval(olhar, OLHAR_MS)
    return () => window.clearInterval(relogio)
  }, [tempo, parada])

  useEffect(() => {
    if (!minha || parada || tempo === undefined || tocado.current === segundos) return
    tocado.current = segundos
    if (TIQUES.has(segundos)) tocarSomDasCartas('relogio')
  }, [minha, parada, tempo, segundos])

  if (tempo === undefined || totalMs === null) return null
  const acabando = segundos <= SEGUNDOS_FINAIS
  return (
    <span className={classes('pq-anel', acabando && 'pq-anel--acabando', minha && 'pq-anel--meu')}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r={RAIO} className="pq-anel-trilho" />
        <circle cx="18" cy="18" r={RAIO} className="pq-anel-resto" transform="rotate(-90 18 18)" strokeDasharray={VOLTA} strokeDashoffset={VOLTA * (1 - Math.min(1, (segundos * 1000) / totalMs))} />
      </svg>
      <span className="pq-anel-numero" aria-hidden="true">
        {segundos}
      </span>
      {minha && (
        <span className="jm-so-leitor" role="status">
          {acabando && segundos > 0 ? `Faltam ${SEGUNDOS_FINAIS} segundos ou menos para jogar.` : ''}
        </span>
      )}
    </span>
  )
}
