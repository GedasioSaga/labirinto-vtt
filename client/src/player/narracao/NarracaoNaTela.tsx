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
/**
 * Os jeitos da frase, do melhor para o que cabe: larga; rasa, em duas linhas (o cabeçalho de um jogo aberto); estreita (ao lado
 * da caixa REAÇÃO, no notebook); coluna (ao lado do tabuleiro, que vai de cima a baixo no notebook), e a mais fina, para a
 * letra grande do mestre. `letra` = parte da letra que o mestre escolheu; `linhaEm` = a linha mais comprida, em M dela.
 */
const JEITOS: readonly { letra: number; linhaEm: number }[] = [
  { letra: 1, linhaEm: 25 },
  { letra: 0.7, linhaEm: 44 },
  { letra: 0.85, linhaEm: 15 },
  { letra: 0.7, linhaEm: 13 },
  { letra: 0.7, linhaEm: 9 },
]
/** O respiro dos dois lados da faixa (`.nr-frase`), em M da letra. */
const RESPIRO_EM = 4.3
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

/** A largura das linhas como quebraram. A caixa do CSS guarda a linha inteira, mesmo com o texto equilibrado em linhas curtas. */
function larguraDasLinhas(no: HTMLElement): number {
  const trecho = document.createRange()
  return Array.from(no.querySelectorAll('p')).reduce((maior, p) => {
    trecho.selectNodeContents(p)
    return Math.max(maior, trecho.getBoundingClientRect().width)
  }, 0)
}

/** Põe a letra e a largura do jeito `qual` direto no elemento, para medir antes de pintar. A faixa fica do tamanho do texto. */
function vestir(no: HTMLElement, qual: number, area: Area, letraDoMestre: number): void {
  const { letra, linhaEm } = JEITOS[qual] ?? { letra: 1, linhaEm: 25 }
  const px = letraDaNarracaoPx(area.largura, letraDoMestre) * letra
  no.style.width = ''
  no.style.fontSize = `${px}px`
  no.style.maxWidth = `${Math.min((linhaEm + RESPIRO_EM) * px, area.largura - area.desde - 2 * MARGEM_PX)}px`
  // O px a mais: a largura quebrada em fração não pode derrubar a última palavra.
  no.style.width = `${Math.ceil(larguraDasLinhas(no) + RESPIRO_EM * px) + 1}px`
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
  /** O jeito de agora, e se ela está posta: na tela, não troca de jeito sem precisar. */
  const jeito = useRef({ qual: 0, posta: false })
  // `anda` = mudou de lugar já na tela: desliza até lá. Sem isso, cada frase nasceria deslizando do canto.
  const [posto, setPosto] = useState({ x: 0, y: 0, cabe: false, anda: false })
  const naTela = posto.cabe && !saindo

  const conferir = useCallback(() => {
    const agora = performance.now()
    const ficam = semVencidas(fila, semLugarDesde.current, agora)
    if (ficam !== fila) for (const uma of fila) if (!ficam.includes(uma)) acoes.narracaoAcabou(uma.id)
    const area = areaDaTela(comJogo)
    const no = caixa.current
    const obstaculos = document.hidden ? null : oQueNaoCobrir()
    const { qual: atual, posta } = jeito.current
    let lugar: { x: number; y: number } | null = null
    if (no !== null) {
      for (const qual of obstaculos === null ? [] : posta ? [atual, ...JEITOS.keys()] : JEITOS.keys()) {
        vestir(no, qual, area, tela.letra)
        lugar = lugarDaNarracao({ largura: area.largura, altura: window.innerHeight }, { largura: no.offsetWidth, altura: no.offsetHeight }, obstaculos ?? [], area.desde)
        jeito.current = { qual, posta: lugar !== null }
        if (lugar !== null) break
      }
      // Sem lugar ela some como estava, sem trocar de tamanho no caminho.
      if (lugar === null) {
        vestir(no, atual, area, tela.letra)
        jeito.current = { qual: atual, posta: false }
      }
    }
    semLugarDesde.current = lugar === null ? (semLugarDesde.current ?? agora) : null
    setPosto((antes) => {
      if (lugar === null) return antes.cabe ? { ...antes, cabe: false } : antes
      return antes.cabe && antes.x === lugar.x && antes.y === lugar.y ? antes : { ...lugar, cabe: true, anda: antes.cabe }
    })
  }, [fila, comJogo, acoes, semLugarDesde, tela.letra])

  useLayoutEffect(conferir, [conferir, parte])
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
      jeito.current.posta = false
      setPosto((antes) => ({ ...antes, cabe: false }))
    }, SAIDA_MS)
    return () => window.clearTimeout(saiu)
  }, [saindo, parte, partes.length, acoes, id])

  return (
    <div ref={caixa} className="nr-lugar" data-anda={posto.anda || undefined} style={{ transform: `translate(${posto.x}px, ${posto.y}px)` }}>
      <div className="nr-frase" data-na-tela={naTela || undefined} data-saindo={saindo || undefined}>
        <p className="nr-texto" dir="auto">
          {partes[parte]}
        </p>
        {frase.soParaEla === true && <p className="nr-so-ela">Só você lê</p>}
      </div>
    </div>
  )
}
