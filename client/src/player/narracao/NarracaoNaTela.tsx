/**
 * A NARRAÇÃO NA TELA, na página de quem joga (26/12/2026): a fala do Narrador sobe no alto, fica o tempo de ler e some. Uma de
 * cada vez; não pega clique; desvia do placar, do canhão, da REAÇÃO e do cartão aberto (`oQueNaoCobrir.ts`). Sem lugar, ou com a
 * aba escondida, ela espera; passados 30 s, não sobe mais: está no chat.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { letraDaNarracaoPx, partesDaNarracao, tempoDaParteMs } from '../../regras/narracao'
import type { PlayerConnection } from '../playerConnection'
import { PANEL_SPACE_VAR } from '../PlayerPanel'
import { semVencidas, type NarracaoNaFila } from './filaDaNarracao'
import { lugarDaNarracao } from './lugarDaNarracao'
import { oQueNaoCobrir } from './oQueNaoCobrir'
import { tocarNarracao } from './somDaNarracao'
import './narracaoNaTela.css'

/** De quanto em quanto tempo a frase confere se algo abriu embaixo dela. */
const CONFERE_MS = 400
/** As mesmas durações de `narracaoNaTela.css`: a leitura conta depois da entrada, e a próxima espera a saída. */
const ENTRADA_MS = 480
const SAIDA_MS = 240
/** A linha mais comprida, em letras M da própria frase. */
const LINHA_EM = 25
/** O respiro dos dois lados da faixa (`.nr-frase`), em px. */
const RESPIRO_PX = 112
const MARGEM_PX = 24

const NENHUMA: readonly NarracaoNaFila[] = []

export type AcoesDaNarracao = Pick<PlayerConnection, 'narracaoApareceu' | 'narracaoAcabou'>

interface NarracaoNaTelaProps {
  narracoes: readonly NarracaoNaFila[] | undefined
  /** Um jogo por cima do mapa: o meio é o da tela inteira, e não o do mapa livre. */
  comJogo: boolean
  acoes: AcoesDaNarracao
}

export function NarracaoNaTela({ narracoes = NENHUMA, comJogo, acoes }: NarracaoNaTelaProps) {
  // Quem acaba de montar esta tela (voltou da espera) não sabe desde quando ela estava fora: vale "desde sempre".
  const semLugarDesde = useRef<number | null>(0)
  const [primeira] = narracoes
  return (
    <div className="nr-tela" role="status" aria-live="polite">
      {primeira !== undefined && <Frase key={primeira.id} fila={narracoes} frase={primeira} comJogo={comJogo} acoes={acoes} semLugarDesde={semLugarDesde} />}
    </div>
  )
}

/** A largura da tela e onde o mapa livre começa (depois do painel aberto). */
interface Area {
  largura: number
  desde: number
}

function areaDaTela(comJogo: boolean): Area {
  const painel = Number.parseFloat(document.documentElement.style.getPropertyValue(PANEL_SPACE_VAR))
  return { largura: window.innerWidth, desde: comJogo || !Number.isFinite(painel) ? 0 : painel }
}

interface FraseProps {
  fila: readonly NarracaoNaFila[]
  frase: NarracaoNaFila
  comJogo: boolean
  acoes: AcoesDaNarracao
  semLugarDesde: { current: number | null }
}

function Frase({ fila, frase, comJogo, acoes, semLugarDesde }: FraseProps) {
  const { id, texto, tela, subiu } = frase
  const caixa = useRef<HTMLDivElement>(null)
  const partes = useMemo(() => partesDaNarracao(texto, tela.letra), [texto, tela.letra])
  const [parte, setParte] = useState(0)
  const [saindo, setSaindo] = useState(false)
  const [area, setArea] = useState<Area>(() => areaDaTela(comJogo))
  // `anda` = mudou de lugar já na tela: desliza até lá. Sem isso, cada frase nasceria deslizando do canto.
  const [posto, setPosto] = useState({ x: 0, y: 0, cabe: false, anda: false })
  const naTela = posto.cabe && !saindo

  const conferir = useCallback(() => {
    const agora = performance.now()
    const ficam = semVencidas(fila, semLugarDesde.current, agora)
    if (ficam !== fila) for (const uma of fila) if (!ficam.includes(uma)) acoes.narracaoAcabou(uma.id)
    const nova = areaDaTela(comJogo)
    setArea((antes) => (antes.largura === nova.largura && antes.desde === nova.desde ? antes : nova))
    const no = caixa.current
    const obstaculos = no === null || document.hidden ? null : oQueNaoCobrir()
    const lugar =
      no === null || obstaculos === null
        ? null
        : lugarDaNarracao({ largura: nova.largura, altura: window.innerHeight }, { largura: no.offsetWidth, altura: no.offsetHeight }, obstaculos, nova.desde)
    semLugarDesde.current = lugar === null ? (semLugarDesde.current ?? agora) : null
    setPosto((antes) => {
      if (lugar === null) return antes.cabe ? { ...antes, cabe: false } : antes
      return antes.cabe && antes.x === lugar.x && antes.y === lugar.y ? antes : { ...lugar, cabe: true, anda: antes.cabe }
    })
  }, [fila, comJogo, acoes, semLugarDesde])

  useLayoutEffect(conferir, [conferir, parte, area])
  useEffect(() => {
    const relogio = window.setInterval(conferir, CONFERE_MS)
    window.addEventListener('resize', conferir)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      window.clearInterval(relogio)
      window.removeEventListener('resize', conferir)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [conferir])

  useEffect(() => {
    if (!naTela || subiu === true) return
    tocarNarracao(tela.som)
    acoes.narracaoApareceu(id)
  }, [naTela, subiu, tela.som, acoes, id])

  useEffect(() => {
    if (!naTela) return
    const lida = window.setTimeout(() => setSaindo(true), ENTRADA_MS + tempoDaParteMs(partes[parte] ?? '', tela.tempo))
    return () => window.clearTimeout(lida)
  }, [naTela, partes, parte, tela.tempo])

  useEffect(() => {
    if (!saindo) return
    const saiu = window.setTimeout(() => {
      if (parte + 1 >= partes.length) return acoes.narracaoAcabou(id)
      setParte(parte + 1)
      setSaindo(false)
      setPosto((antes) => ({ ...antes, cabe: false }))
    }, SAIDA_MS)
    return () => window.clearTimeout(saiu)
  }, [saindo, parte, partes.length, acoes, id])

  const letra = letraDaNarracaoPx(area.largura, tela.letra)
  const larguraMax = Math.min(LINHA_EM * letra + RESPIRO_PX, area.largura - area.desde - 2 * MARGEM_PX)
  return (
    <div ref={caixa} className="nr-lugar" data-anda={posto.anda || undefined} style={{ transform: `translate(${posto.x}px, ${posto.y}px)`, maxWidth: larguraMax }}>
      <div className="nr-frase" data-na-tela={naTela || undefined} data-saindo={saindo || undefined} style={{ fontSize: letra }}>
        <p className="nr-texto" dir="auto">
          {partes[parte]}
        </p>
        {frase.soParaEla === true && <p className="nr-so-ela">Só você lê</p>}
      </div>
    </div>
  )
}
