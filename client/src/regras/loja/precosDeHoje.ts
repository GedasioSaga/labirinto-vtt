import { mercadoriaDeAgora, precoEmMoedas, semPreco } from '../../lib/loja'
import type { Pin } from '../../types/map'
import { comAsMudadas } from './escolhas'
import { precoDaEtiqueta } from './precos'

const MEXEM_NO_PRECO = ['eventos', 'escassez', 'novidade'] as const

/**
 * O pino com a etiqueta de HOJE em cada mercadoria: as notícias, a falta e a novidade já na conta. É por ela que o cartão de antes da vitrine
 * lê e cobra. Nenhuma dessas regras ligada: o MESMO pino.
 */
export function pinoComPrecosDeHoje(pin: Pin): Pin {
  const { loja, vitrine } = pin
  if (!Array.isArray(loja) || vitrine === undefined) return pin
  const regras = comAsMudadas(vitrine.regras)
  if (!MEXEM_NO_PRECO.some((chave) => regras[chave].liga)) return pin
  const mundo = { regras, loja: { noticias: vitrine.noticias ?? [] } }
  return {
    ...pin,
    loja: loja.map((item) => {
      const preco = precoEmMoedas(item)
      if (preco === null || semPreco(item)) return item
      const hoje = precoDaEtiqueta(mundo, { preco, qtd: item.estoque ?? Number.POSITIVE_INFINITY, comum: item.comum ?? item.estoque ?? 1, novidade: item.novidade === true, coisa: { tipo: mercadoriaDeAgora(item).acervo?.categoria ?? '' } })
      return { ...item, preco: String(hoje) }
    }),
  }
}
