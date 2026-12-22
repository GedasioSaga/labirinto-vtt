import type { ReactNode } from 'react'
import type { IdDaArteNova } from '../lib/mobilia/doMovelDaArteNova/ids'
import { MOVEIS_DA_ARTE_NOVA } from '../lib/mobilia/doMovelDaArteNova/moveis'
import { linhasDosRiscos } from '../lib/mobilia/doMovelDaArteNova/riscos'

const MEIO_DA_GRADE = 12
const LADO_DO_DESENHO = 19

/**
 * O ícone de um móvel da arte nova (22/12/2026) na grade de 24 do `Icon`: os mesmos riscos do desenho provisório do
 * mapa, na proporção da peça. Uma peça tem um desenho de linhas só, e não dois.
 */
export function glifoDaArteNova(tipo: IdDaArteNova): ReactNode {
  const { tamanho, riscos } = MOVEIS_DA_ARTE_NOVA[tipo]
  const escala = LADO_DO_DESENHO / Math.max(tamanho.largura, tamanho.altura)
  const numero = (v: number) => String(Math.round((MEIO_DA_GRADE + v) * 100) / 100)
  const caminho = linhasDosRiscos(riscos, tamanho.largura * escala, tamanho.altura * escala)
    .map((pontos) => `M${pontos.map(([x, y]) => `${numero(x)} ${numero(y)}`).join('L')}`)
    .join('')
  return <path d={caminho} />
}
