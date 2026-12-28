import type { JSX } from 'react'

/** O PLACAR com todos os números do globo, acesos os que já saíram: no painel do mestre (keno e bingo) e na peça do bingo. */

interface PlacarDeBolasProps {
  classe: string
  quantas: number
  /** Na ordem em que saíram: a última acende mais forte. */
  sairam: readonly number[]
  /** Uma por fileira, na frente dos números dela. */
  letras?: readonly string[]
}

export function PlacarDeBolas({ classe, quantas, sairam, letras }: PlacarDeBolasProps): JSX.Element {
  const ultima = sairam.at(-1)
  const casa = (n: number): JSX.Element => <span key={n} data-saiu={sairam.includes(n) || undefined} data-ultima={n === ultima || undefined}>{n}</span>
  const porLetra = letras === undefined ? quantas : quantas / letras.length
  return (
    <div className={classe} role="img" aria-label={ultima === undefined ? 'Nenhuma bola saiu ainda' : `Saíram ${sairam.join(', ')}`}>
      {(letras ?? ['']).flatMap((letra, i) => [
        ...(letras === undefined ? [] : [<b key={letra} data-letra={letra}>{letra}</b>]),
        ...Array.from({ length: porLetra }, (_, k) => casa(i * porLetra + k + 1)),
      ])}
    </div>
  )
}
