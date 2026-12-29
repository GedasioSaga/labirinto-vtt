/**
 * A CONFERÊNCIA DA CIDADE (P30): as faltas de um bairro, por uma conta à parte da que põe as casas. Tudo zero = pronta.
 * Só os testes e as medidas usam.
 */
import type { CenaDaCidade } from './terreno'
import { trechosDasRuas } from './terreno'
import { Blocos, caixaDosPontos, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, retangulosSeTocam, type Cantos } from './contas'
import { COR, MODELO, cantosDaCasa } from './modelos'
import type { CasaLeve } from '../../types/mapa/cidade'

export interface FaltasDaCidade {
  casas: number
  sobrepostas: number
  naRua: number
  noBarrado: number
  /** Casas com a frente a mais de 1 casa da grade da rua mais perto. */
  longeDaRua: number
  repetidas: number
}

export function conferir(cena: CenaDaCidade): FaltasDaCidade {
  const faltas: FaltasDaCidade = { casas: cena.casas.length, sobrepostas: 0, naRua: 0, noBarrado: 0, longeDaRua: 0, repetidas: 0 }
  const ruas = trechosDasRuas(cena.ruas)
  const perto = new Blocos<{ casa: CasaLeve; P: Cantos }>(16)
  for (const casa of cena.casas) {
    const P = cantosDaCasa(casa)
    const caixa = caixaDosPontos(P, 1)
    for (const outra of perto.perto(caixa)) {
      if (retangulosSeTocam(P, outra.P)) faltas.sobrepostas += 1
      if (outra.casa[MODELO] === casa[MODELO] && outra.casa[COR] === casa[COR] && retangulosSeTocam(P, outra.P, 2)) faltas.repetidas += 1
    }
    perto.por(caixa, { casa, P })
    if (ruas.perto(caixa).some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r)) faltas.naRua += 1
    if (pisaNoBarrado(cena, P)) faltas.noBarrado += 1
    const x = (P[2][0] + P[3][0]) / 2
    const y = (P[2][1] + P[3][1]) / 2
    const frente = Math.min(Infinity, ...ruas.perto([x - 2, y - 2, x + 2, y + 2]).map((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r))
    if (frente > 1) faltas.longeDaRua += 1
  }
  return faltas
}

function pisaNoBarrado(cena: CenaDaCidade, P: Cantos): boolean {
  const naLinha = cena.barrado.linhas.some(({ p, r }) => {
    const linha = p.length === 1 ? [p[0], p[0]] : p
    return linha.some((b, i) => i > 0 && distanciaDoRetangulo(P, linha[i - 1], b) < r - 1e-6)
  })
  return naLinha || cena.barrado.areas.some(({ p }) => P.some(([x, y]) => dentroDoContorno(p, x, y)))
}
