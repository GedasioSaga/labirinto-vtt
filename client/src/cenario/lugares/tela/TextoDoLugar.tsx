import { useEffect, useMemo, useRef } from 'react'
import { letrasEm, planejarDatilografia } from '../../revelacao/tempo'
import { DURACAO_COMBINADA_S, REPOUSO } from '../dados'

/** O texto não termina antes disto, mesmo na animação mais curta: abaixo ninguém acompanha a escrita. */
const ESCREVE_POR_S = 4.2
/** O fim combinado é o da animação com o texto junto; a última letra chega um pouco antes. */
const FOLGA_DO_FIM_S = 0.1

export function fimDoTexto(duracaoS: number): number {
  return duracaoS <= DURACAO_COMBINADA_S ? Math.min(Math.max(duracaoS, ESCREVE_POR_S), DURACAO_COMBINADA_S) - FOLGA_DO_FIM_S : duracaoS * REPOUSO
}

interface TextoDoLugarProps {
  texto: string
  /** A faixa que a cena deixou livre para ele. */
  faixa: { onde: 'direita' | 'baixo'; parte: number }
  duracaoS: number
  /** A animação começou: antes disto nada se escreve. */
  tocando: boolean
  inteiro: boolean
  aoTerminar: () => void
}

/** O texto do pino, letra por letra, na faixa que é só dele. Quem usa leitor de tela recebe tudo de uma vez. */
export function TextoDoLugar({ texto, faixa, duracaoS, tocando, inteiro, aoTerminar }: TextoDoLugarProps) {
  const rolagemRef = useRef<HTMLDivElement>(null)
  const feitoRef = useRef<HTMLSpanElement>(null)
  const faltaRef = useRef<HTMLSpanElement>(null)
  const aoTerminarRef = useRef(aoTerminar)
  aoTerminarRef.current = aoTerminar
  const plano = useMemo(() => planejarDatilografia(texto, duracaoS * 0.5, fimDoTexto(duracaoS)), [texto, duracaoS])

  useEffect(() => {
    const [rolagem, feito, falta] = [rolagemRef.current, feitoRef.current, faltaRef.current]
    if (rolagem === null || feito === null || falta === null) return
    // As letras são as do plano, e não `texto.length`: um emoji ocupa dois lugares no texto e é uma letra só.
    const total = plano.letras.length
    const escrever = (letras: number): void => {
      feito.textContent = plano.letras.slice(0, letras).join('')
      falta.textContent = plano.letras.slice(letras).join('')
    }
    if (inteiro) {
      escrever(total)
      aoTerminarRef.current()
      return
    }
    escrever(0)
    if (!tocando) return
    let quadro = 0
    let inicio = 0
    let letras = 0
    const andar = (agora: number): void => {
      if (inicio === 0) inicio = agora
      const novas = letrasEm(plano, (agora - inicio) / 1000)
      if (novas !== letras) {
        letras = novas
        escrever(letras)
        // A linha que está sendo escrita fica à vista quando o texto é maior que a faixa.
        const alem = feito.offsetTop + feito.offsetHeight - rolagem.clientHeight
        if (alem > rolagem.scrollTop) rolagem.scrollTop = alem
      }
      if (letras >= total) aoTerminarRef.current()
      else quadro = requestAnimationFrame(andar)
    }
    quadro = requestAnimationFrame(andar)
    return () => cancelAnimationFrame(quadro)
  }, [plano, tocando, inteiro])

  const tamanho = `${faixa.parte * 100}%`
  return (
    <div className="lb-lugar__faixa" data-onde={faixa.onde} data-aberta={tocando || inteiro} style={faixa.onde === 'direita' ? { width: tamanho } : { height: tamanho }}>
      <div ref={rolagemRef} className="lb-lugar__papel" tabIndex={0} role="region" aria-label="Texto do lugar">
        <p className="lb-lugar__texto" aria-hidden="true">
          <span ref={feitoRef} />
          <span ref={faltaRef} className="lb-lugar__falta" />
        </p>
        <p className="lb-lugar__leitor">{texto}</p>
      </div>
    </div>
  )
}
