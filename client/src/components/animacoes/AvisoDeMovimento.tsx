import { useEffect, useState, useSyncExternalStore } from 'react'
import { avisoDeMovimentoVisto, definirMovimento, escolhaDeMovimento, marcarAvisoDeMovimentoVisto, nomeDoSistema, ouvirMovimento, sistemaReduz } from '../../lib/movimento'
import './animacoes.css'

/** A TV não tem ninguém para responder: o aviso dela sai sozinho. */
const TEMPO_NA_TV_MS = 20_000

/**
 * Se o aviso cabe nesta abertura da página, decidido na primeira vez que a tela pergunta (`null` = ainda não). Fica fora do
 * componente porque ir ao editor e voltar ao menu é a mesma abertura: sem resposta ele continua; respondido, não volta.
 */
let cabeNestaAbertura: boolean | null = null

function cabeAgora(): boolean {
  cabeNestaAbertura ??= sistemaReduz() && escolhaDeMovimento() === 'sistema' && !avisoDeMovimentoVisto()
  return cabeNestaAbertura
}

interface AvisoDeMovimentoProps {
  /** Classes dos botões "Ligar as animações" e "Deixar assim": cada página usa os seus. */
  botoes: readonly [ligar: string, deixar: string]
  /** Onde a opção mora, para completar "Dá para trocar depois ...". Ausente = a página não tem a opção (a TV). */
  trocarDepois?: string
  /** Por cima da página, no alto (o jogador e a TV), em vez de no meio do conteúdo. */
  porCima?: boolean
  /** Tela da mesa: sai em 20 s e volta a cada abertura, até alguém responder. */
  naTv?: boolean
}

/**
 * O AVISO DE UMA VEZ SÓ (pedido do dono de 01/10/2026: "não tô vendo nenhuma animação"): o sistema desta pessoa pede menos
 * movimento e ela nunca escolheu. Não rouba o foco nem se anuncia por cima do resto: é uma pergunta que pode esperar.
 */
export function AvisoDeMovimento({ botoes, trocarDepois, porCima = false, naTv = false }: AvisoDeMovimentoProps) {
  const escolha = useSyncExternalStore(ouvirMovimento, escolhaDeMovimento)
  const reduz = useSyncExternalStore(ouvirMovimento, sistemaReduz)
  const [saiu, setSaiu] = useState(false)
  const aparece = cabeAgora() && !saiu && escolha === 'sistema' && reduz

  useEffect(() => {
    if (!aparece) return undefined
    if (!naTv) {
      marcarAvisoDeMovimentoVisto()
      return undefined
    }
    const relogio = window.setTimeout(() => setSaiu(true), TEMPO_NA_TV_MS)
    return () => window.clearTimeout(relogio)
  }, [aparece, naTv])

  if (!aparece) return null

  function responder(ligar: boolean): void {
    cabeNestaAbertura = false
    marcarAvisoDeMovimentoVisto()
    if (ligar) definirMovimento('ligadas')
    setSaiu(true)
  }

  const cartao = (
    <section className="lb-mov-aviso" aria-label="Animações desligadas">
      <div className="lb-mov-aviso__texto">
        <p className="lb-mov-aviso__titulo">O seu {nomeDoSistema()} está com as animações desligadas, então o Labirinto fica quase parado.</p>
        {trocarDepois !== undefined && <p className="lb-mov-aviso__depois">Dá para trocar depois {trocarDepois}.</p>}
      </div>
      <div className="lb-mov-aviso__acoes">
        <button type="button" className={botoes[0]} onClick={() => responder(true)}>
          Ligar as animações
        </button>
        <button type="button" className={botoes[1]} onClick={() => responder(false)}>
          Deixar assim
        </button>
      </div>
    </section>
  )
  return porCima ? <div className="lb-mov-porcima">{cartao}</div> : cartao
}
