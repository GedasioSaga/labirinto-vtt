/**
 * A VESTE de cada casa no estilo branco e azul: telhado reto, cúpula, cone, abóbada ou armazém, a altura e o que há no
 * terraço. Sai só do lugar da casa e das escolhas do estilo: a mesma casa tem a mesma cara para o mestre e a jogadora, e
 * trocar de estilo não mexe em nenhum lote.
 */
import { ruido, sorte } from '../contas.js'
import { estiloCompleto } from './escolhasDoEstilo.js'

/** O primeiro modelo que é armazém (ver `MODELOS` em cidade.js). */
const ARMAZENS = 12

const completos = new WeakMap()
/** O estilo do estado com todos os valores, guardado; `null` nas telhas. */
export function estiloDe(estado) {
  if (!estado.estilo) return null
  let feito = completos.get(estado.estilo)
  if (!feito) completos.set(estado.estilo, (feito = estiloCompleto(estado)))
  return feito
}

/** O que o pintor precisa saber do estilo, e nada além: é isto que vai no pacote da jogadora. */
export const tintasDoEstilo = ({ parede, tinta, pier }) => ({ parede, tinta, pier })

export function vesteDaCasa(estilo, { x, y, modelo, w, d }) {
  const q = (k) => sorte(131, Math.round(x * 8), Math.round(y * 8), k)
  const quadrada = Math.abs(w - d) <= 2
  const h = q(0)
  const cupula = estilo.cupulas * (quadrada ? 0.34 : 0.1)
  const cone = quadrada && Math.min(w, d) >= 5 ? estilo.cones * 0.36 : 0
  const abobada = estilo.abobadas * 0.36
  const forma = modelo >= ARMAZENS ? 'armazem' : h < cupula ? 'cupula' : h < cupula + cone ? 'cone' : h < cupula + cone + abobada ? 'abobada' : 'reto'
  // A encosta sobe e desce em ondas largas: a fileira de cima passa por cima da de baixo.
  const alto = 1.15 + (ruido(x * 0.045, y * 0.045) + 0.5) * 1.5 + q(1) * 0.55 + (forma === 'cone' ? 0.8 : forma === 'armazem' ? 0.3 : 0)
  return { forma, alto: Math.round(alto * 100) / 100, h: Math.floor(q(2) * 1e6), terraco: forma === 'reto' && q(3) < estilo.terracos * 1.1, faixa: q(4) < 0.4 }
}

/** O anexo baixo que enche o vão entre as casas. `jeito` é o número que ele já traz do quintal. */
export const vesteDoAnexo = (jeito) => ({ forma: jeito % 7 === 0 ? 'abobada' : 'reto', alto: 0.55 + (jeito % 10) / 22, h: jeito * 7919, terraco: jeito % 5 === 1, faixa: jeito % 4 === 0 })
