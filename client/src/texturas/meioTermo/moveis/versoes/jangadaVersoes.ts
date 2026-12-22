/**
 * As outras versões da JANGADA (22/12/2026, item 16 do goal): o convés limpo, sem mastro, para a luta; a pequena, de
 * náufrago, com cinco toras achadas; e a que está se desmanchando, com duas toras já soltas na água.
 *
 * As toras, as amarras e os cabeços são os da peça (`jangada.ts`). A de náufrago não estica como as outras: ela tem cinco
 * toras em qualquer pegada, cresce só até 3,75 x 2,5 casas e fica no meio da água.
 */
import { hash } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import type { Cena } from '../motor'
import { G, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { barrilDeCima, ferroAzulado, levada, madeiraCrua, type Lugar } from '../apoioDosCaixotes'
import { curvaPor, deitadoNaPegada, dentro, ESCURO_DO_MAR, levarPonto, limitar, liso, madeiraDeMar, pontaPor, porCorda, porLasca, porTabua, type TonsDaMadeira } from '../apoioDoBarcoENavio'
import { porCinta, porTiraDeCorda, porTora } from '../mastroDeCima'
import { novoFeixe, porFeixe, porPanoRasgado, porRoloDeCorda, porTopoDeTora, type Tronco } from '../apoioDoBarcoAVela'
import { ALTURA_DA_JANGADA, amarrasDaBalsa, LUGAR_DO_MASTRO, LUGAR_DO_REMO, novaBalsa, panoDaJangada, porBalsa, porCabeco, porCabecos, porPeDoMastro, porRemoDeGoverno, porSombraNaAgua, type Balsa } from '../jangada'
import type { VersoesDesenhadas } from '.'

// ---------- sem mastro ----------

const RAIO_DO_FURO = 8.2

/** A carlinga vazia: o bloco furado onde o mastro entra. */
function porCarlinga(c: ContextoDoMovel, cena: Cena, b: Balsa, x: number): void {
  const { k, tons } = b
  porPeDoMastro(c, cena, b, x)
  porTabua(c, cena, tons, { ...dentro(b, x, 0, 0.03), a: 16 * k, b: 13.5 * k, sem: 37, tom: 3.9, alto: 0, projeta: { dist: 4 * k, forca: 0.42, suave: 1.3 } })
  const [mx, my] = levarPonto(b, x, 0)
  cena.partes.push(c.peca(elipse(mx, my, RAIO_DO_FURO * k, RAIO_DO_FURO * k), liso(tons.escada[1]), { bisel: 0.8, contorno: 0.3, recesso: { k: 3.4 * k, forca: 0.5 } }))
}

const montarSemMastro: MontarMovel = (c, cena) => {
  const b = novaBalsa(c, { sem: 19 })
  cena.corDoPiso = ESCURO_DO_MAR
  porBalsa(c, cena, b, amarrasDaBalsa(b, 19))
  porCabecos(c, cena, b, 75)
  porRemoDeGoverno(c, cena, b, -LUGAR_DO_REMO * b.hh, -0.09, 83)
  porCarlinga(c, cena, b, LUGAR_DO_MASTRO * b.hw)
  // O cabo que segurava o mastro, aduchado num canto e com a ponta solta.
  const doRolo: Ponto = [b.re + 34, 0.52 * b.hh]
  porRoloDeCorda(c, cena, { ...dentro(b, doRolo[0], doRolo[1], 0.4), raio: 13.5, vao: 3, fio: 3.8, sem: 13, alto: 0, projeta: { dist: 2.8, forca: 0.4, suave: 1.1 } })
  porCorda(c, cena, curvaPor([[12, 5], [20, 12], [31, 8], [41, 13], [50, 7]].map(([dx, dy]) => levarPonto(b, doRolo[0] + dx, doRolo[1] + dy)), 5), 1.8, { sem: 15, projeta: { dist: 1.6, forca: 0.38, suave: 0.8 } })
}

// ---------- a pequena, de náufrago ----------

/** Cinco toras de tamanhos diferentes: raio, começo, fim e quanto de casca (px na de 3 x 2 casas). */
const ACHADAS = [
  { raio: 10.2, de: -69, ate: 76, casca: 0.72 },
  { raio: 8.6, de: -80, ate: 61, casca: 0.24 },
  { raio: 11, de: -61, ate: 82, casca: 0.6 },
  { raio: 9.2, de: -76, ate: 66, casca: 0.2 },
  { raio: 10.6, de: -66, ate: 73, casca: 0.78 },
] as const
const FRESTA_DAS_ACHADAS = 2.6
const MAIOR_ESCALA = 1.25
/** O aro do barrilete: a jangada não tem ferragem, então o ferro velho é daqui. */
const FERRO_VELHO = ferroAzulado(liso([0x62, 0x5f, 0x5a]))

const montarNaufrago: MontarMovel = (c, cena) => {
  const l = deitadoNaPegada(c)
  const e = limitar(Math.min(l.hw / (1.5 * G), l.hh / G), 0.6, MAIOR_ESCALA)
  cena.corDoPiso = ESCURO_DO_MAR
  const alta = ACHADAS.reduce((soma, t) => soma + 2 * t.raio + FRESTA_DAS_ACHADAS, -FRESTA_DAS_ACHADAS)
  let y = -alta / 2
  const toras = ACHADAS.map((t, i): Tronco => {
    const tora = { y: (y + t.raio) * e, raio: t.raio * e, de: t.de * e, ate: t.ate * e, sem: 41 + i * 9, tom: 3 + 0.5 * (hash(i, 41, 2491) - 0.5), casca: t.casca, ...(i === 0 ? { flanco: -1 } : i === ACHADAS.length - 1 ? { flanco: 1 } : {}) }
    y += 2 * t.raio + FRESTA_DAS_ACHADAS
    return tora
  })
  const tons = madeiraDeMar(c.m.madeira, 0.42)
  const b: Balsa = { ...l, k: e, tons, feixe: novoFeixe(toras), re: -66 * e, vante: 72 * e }
  porBalsa(c, cena, b, [{ x: -43 * e, sem: 67, voltas: [3, 3, 3, 3, 3] }, { x: 46 * e, sem: 68, voltas: [3, 2, 3, 3, 3] }])
  // O que ele salvou: a manta rasgada, o barrilete de água e uma tábua que faz de remo.
  const pano = panoDaJangada(c)
  const manta = dentro(b, 2 * e, -26 * e, 0.13)
  const naManta = ([px, py]: readonly [number, number]): Ponto => [px * e, py * e]
  porPanoRasgado(c, cena, pano, { ...manta, trapos: [([[-26, 1], [-9, -2], [12, 0], [29, -3], [31, 11], [27, 22], [30, 35], [16, 37], [12, 31], [4, 39], [-10, 35], [-16, 41], [-27, 36], [-24, 24], [-29, 13]] as const).map(naManta)], furos: [[-13 * e, 20 * e, 3.4 * e]], sem: 43, dobra: 10 * e, projeta: { dist: 2.4, forca: 0.42, suave: 1.1 } })
  barrilDeCima(c, cena, { ...dentro(b, -24 * e, 24 * e, 0.5), raio: 11.5 * e, topo: 0, degrau: 16 * e, mad: madeiraCrua(c.m.madeira), aro: FERRO_VELHO, tom: 0.96, sem: 9 })
  porTabua(c, cena, tons, { ...dentro(b, 41 * e, 27 * e, -0.2), a: 38 * e, b: 4.4 * e, sem: 47, tom: 4.1, quebra: [0, 11 * e], alto: 0, projeta: { dist: 3.4, forca: 0.42, suave: 1.2 } })
  porCorda(c, cena, curvaPor([[46, 47], [53, 41], [50, 34], [58, 38], [66, 33]].map(([dx, dy]) => levarPonto(b, dx * e, dy * e)), 5), 1.6, { sem: 49, projeta: { dist: 1.4, forca: 0.38, suave: 0.8 } })
}

// ---------- desmanchando ----------

/** O mastro partido: dentes curtos, sem língua. Com uma lasca comprida na ponta, ele lia como tábua. */
const PONTA_DO_MASTRO = pontaPor([[-1, 0.55], [-0.7, 0.9], [-0.44, 0.2], [-0.2, 0.62], [0.06, 0], [0.34, 0.7], [0.6, 0.34], [0.8, 1], [1, 0.7]])
/** O trapo de vela que caiu com ele (px, com o mastro em y = 0) e onde a corda ainda o segura. */
const TRAPO = [[-22, 1], [2, -1], [26, 1], [47, 0], [52, 13], [47, 27], [51, 42], [38, 35], [30, 49], [20, 36], [7, 44], [1, 29], [-13, 33], [-16, 17], [-25, 12]] as const
const LACOS = [-17, 13, 42] as const

/** O mastro caído no convés: roliço, com o ferro da ponta, e a vela em trapos ainda amarrada nele. */
function porMastroCaido(c: ContextoDoMovel, cena: Cena, k: number, tons: TonsDaMadeira, lugar: Lugar): void {
  const a = 62 * k
  const raio = (t: number): number => (7.7 - 1.7 * t) * k
  porPanoRasgado(c, cena, panoDaJangada(c), { ...lugar, trapos: [TRAPO.map(([px, py]): Ponto => [px * k, py * k])], furos: [[18 * k, 20 * k, 3.6 * k]], sem: 57, dobra: 9.5 * k, projeta: { dist: 2.6, forca: 0.42, suave: 1.2 } })
  // As lascas claras do miolo, que saem da quebra.
  for (const [dy, comprida, larga, ang] of [[-3.4, 21, 4.6, 0.12], [2.6, 26, 4.2, -0.07], [5.2, 15, 3.4, -0.22]] as const) porLasca(c, cena, tons, dentro(lugar, -a + 3 * k, dy * k, Math.PI + ang), comprida * k, larga * k, 103 + Math.round(dy))
  porTora(c, cena, tons, { ...lugar, a, raio, sem: 95, tom: 3.7, quebra: { ponta: PONTA_DO_MASTRO, fundo: 9 * k, rachas: [[-0.3, 22 * k], [0.5, 14 * k]] }, projeta: { dist: 6 * k, forca: 0.44, suave: 1.8 } })
  LACOS.forEach((x, i) => porTiraDeCorda(c, cena, lugar, 0.95 * k, x * k, [-raio(0) - 0.8 * k, raio(0) + 2.4 * k], i === 1 ? 10 * k : 0, 61 + i * 7))
  porCinta(c, cena, FERRO_VELHO, lugar, a * 0.86, raio(0.86) + 0.4, 1.8 * k)
}
/** Quantas toras do lado de baixo já saíram do lugar: a grossa e três finas. */
const SAIRAM = 4

const montarDesmanchando: MontarMovel = (c, cena) => {
  const inteira = novaBalsa(c, { sem: 27, faltam: SAIRAM })
  const { hw, hh, re, vante, tons } = { ...inteira, tons: madeiraDeMar(c.m.madeira, 0.36) }
  const ficaram = inteira.feixe.toras
  // A última que ficou já escorregou das amarras.
  const escorrega = Math.min(17, hw * 0.1)
  const toras = ficaram.map((t, i): Tronco => (i === ficaram.length - 1 ? { ...t, y: t.y + 1.4, de: t.de - escorrega, ate: t.ate - escorrega } : t))
  const b: Balsa = { ...inteira, tons, feixe: novoFeixe(toras) }
  cena.corDoPiso = ESCURO_DO_MAR
  const beira = toras[toras.length - 1].y + toras[toras.length - 1].raio
  const meia = (vante - re) / 2
  // As duas soltas boiam na faixa que as outras deixaram, cada uma para um lado; a ponta anda os mesmos px na jangada comprida.
  const faixa = hh - beira
  const soltas = [
    { lugar: dentro(b, re + meia * 0.92, beira + faixa * 0.3, 11.3 / meia), tora: { y: 0, raio: 6.4, de: -meia * 0.72, ate: meia * 0.66, sem: 81, tom: 3.2, casca: 0.55 } },
    { lugar: dentro(b, re + meia * 1.08, beira + faixa * 0.74, -7.9 / meia), tora: { y: 0, raio: Math.min(11.6, faixa * 0.2), de: -meia * 0.86, ate: meia * 0.84, sem: 89, tom: 2.9, casca: 0.5, flanco: 1 } },
  ] as const
  const amarras = amarrasDaBalsa(b, 27)
  porBalsa(c, cena, b, amarras)
  amarras.forEach(({ x }, i) => {
    // A ponta partida, que ainda procura a tora que foi embora.
    const vira = i % 2 === 0 ? 1 : -1
    porCorda(c, cena, curvaPor([[0, -6], [1.5 * vira, 3], [7 * vira, 11], [2 * vira, 19], [9 * vira, 26 + 4 * i]].map(([dx, dy]) => levarPonto(b, x + dx, beira + dy)), 5), 1.6, { sem: 91 + i, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
  })
  // A grossa ainda leva a volta de corda que a prendia.
  const [, grossa] = soltas
  for (const { lugar, tora } of soltas) {
    const feixe = novoFeixe([tora])
    porSombraNaAgua(c, cena, levada(feixe.forma, lugar), ALTURA_DA_JANGADA * G * 0.7)
    porFeixe(c, cena, tons, feixe, lugar, tora === grossa.tora ? { amarras: [{ x: -meia * 0.34, sem: 95 }] } : {})
  }
  porCabecos(c, cena, b, 77)
  porCabeco(c, cena, grossa.lugar, tons, [meia * 0.5, 0], 79, true)
  // O mastro partiu rente e caiu atravessado no convés: ficou o toco no pé dele.
  const { k } = b
  const x = LUGAR_DO_MASTRO * hw
  const y = -0.3 * hh
  porPeDoMastro(c, cena, { ...b, ...dentro(b, 0, y) }, x)
  porTopoDeTora(c, cena, tons, levarPonto(b, x, y), 10 * k, 97, { dist: 4, forca: 0.42, suave: 1.4 })
  porMastroCaido(c, cena, k, tons, dentro(b, x - 88 * k, y + 42 * k, Math.PI - 0.37))
}

export const versoesDaJangada: VersoesDesenhadas = { semMastro: montarSemMastro, naufrago: montarNaufrago, desmanchando: montarDesmanchando }
