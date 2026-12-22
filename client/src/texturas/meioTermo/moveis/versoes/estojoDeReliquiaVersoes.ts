/**
 * As VERSÕES do estojo (22/12/2026, item 16, família Tesouro): a 1ª, fechado e lacrado, é o desenho de
 * `../estojoDeReliquia.ts`.
 *
 * - `aberto`: a tampa saiu e ficou deitada ao lado; o pergaminho enrolado aparece meio para fora, com a beira solta.
 * - `noNicho`: o estojo fechado dentro de três blocos de pedra em U, o esconderijo na parede ou no altar. O tamanho natural
 *   dele é 2 x 1,2 casas: na pegada de partida ele vem reduzido, inteiro.
 * - `vazio`: alguém chegou antes. A boca preta, a tampa de pé no chão, com o fundo para baixo, e o lacre em dois pedaços.
 */
import type { Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { caixa, elipse, menos, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import { claridade, inclinacaoDoRolo, liso, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { coisaEm, type Coisa } from '../apoioDasMiudezasDeMesa'
import { conter } from '../apoioDoTesouro'
import { ESCURO_DA_PEDRA } from '../apoioDasReferencias'
import { bloco, porPedraTalhada, porPedrisco, tonsDaRuina } from '../apoioDaRuinaDePedra'
import { DENTRO_DO_TUBO, ESCURO_DO_ESTOJO, metalLiso, PEGADA_DO_ESTOJO, porCinta, porCouro, porEstojoFechado, porTampa, RAIO_DA_TAMPA, RAIO_DO_TUBO, sombraDoTubo } from '../estojoDeReliquia'
import type { VersoesDesenhadas } from '.'

const PERGAMINHO: Rgb = [0xdf, 0xd3, 0xb5]
const TINTA: Rgb = [0x8d, 0x76, 0x5c]

/** A boca do tubo: o aro de couro grosso e o escuro de dentro, vistos um nada de frente. */
function porBoca(coisa: Coisa, x: number): void {
  coisa.por(elipse(x, 0, 2.6, RAIO_DO_TUBO), liso([0x7c, 0x6b, 0x64]), { tabua: 0, bisel: 0.4, contorno: 0.2, semente: 21 })
  coisa.por(elipse(x + 0.35, 0, 1.8, RAIO_DO_TUBO - 1.3), DENTRO_DO_TUBO, { tabua: 0, bisel: 0, contorno: 0.2, semente: 22, recesso: { k: 0.6, forca: 0.4 } })
}

/** O estojo aberto à direita, com o couro até `x1`. */
function porAberto(c: ContextoDoMovel, coisa: Coisa, x1: number): void {
  const metal = metalLiso(c)
  sombraDoTubo(coisa, -20, x1)
  porCouro(coisa, { x0: -15, x1, sem: 33 })
  porCinta(coisa, metal, -8.2, 35)
  porCinta(coisa, metal, x1 - 3.4, 36)
  porTampa(coisa, metal, -14, -1, 37)
}

// ---------- aberto, com o rolo ----------

const RAIO_DO_PERGAMINHO = 5.2

function montarAberto(c: ContextoDoMovel, cena: Cena): void {
  // A tampa primeiro: deitada para lá do tubo, com a boca virada um nada para cima.
  const solta = coisaEm(c, cena, { x: 13.2, y: -5.6, ang: 0.66, k: 0.84 })
  solta.sombra(caixa(-4.5, -RAIO_DA_TAMPA, 4.5, RAIO_DA_TAMPA, 2), 8)
  porTampa(solta, metalLiso(c), -3.4, 1, 41)
  solta.por(elipse(-4, 0, 1.7, RAIO_DA_TAMPA + 0.5), metalLiso(c), { tabua: 0, bisel: 0.5, contorno: 0.24, tom: 1.05, semente: 42 })
  solta.por(elipse(-4.2, 0, 1, RAIO_DA_TAMPA - 0.7), DENTRO_DO_TUBO, { tabua: 0, bisel: 0, contorno: 0.1, semente: 43 })

  const coisa = coisaEm(c, cena, { x: -1.6, y: 3.6, ang: 0.07, k: 0.94 })
  const { por, luz, pintada } = coisa
  porAberto(c, coisa, 5)
  porBoca(coisa, 5)
  // O pergaminho: a folha solta que abriu embaixo, o rolo e a ponta com a espiral.
  const folha = poligono([[6, 1.2], [19.6, 1.6], [20.4, 7.4], [16, 8.6], [11.4, 7.6], [7, 8.2]])
  coisa.sombra(folha, 2)
  por(folha, liso(PERGAMINHO), { tabua: 0, bisel: 0.4, contorno: 0.2, tom: 0.95, semente: 45, textura: pintada((px, py, s, escala) => {
    s[3] += 0.12 * ruido(px * 0.2, py * 0.2) + claridade(luz, 0, 0.05 * (py - 5))
    for (const [y, ate] of [[5.6, 17.6], [6.9, 14.6]] as const) if (px > 8.6 && px < ate) tingir(s, TINTA, 0.5 * traco(py - y - 0.2 * Math.sin(px), 0.34, escala))
  }) })
  const r = RAIO_DO_PERGAMINHO
  coisa.sombra(caixa(5, -r, 19.5, r, 0.6), 6)
  por(caixa(5.4, -r, 19.8, r, 0.6), liso(PERGAMINHO), { tabua: 0, bisel: 0, contorno: 0.2, semente: 47, projeta: { dist: 2, forca: 0.38, suave: 0.9 }, textura: pintada((px, py, s, escala) => {
    s[3] += claridade(luz, 0, inclinacaoDoRolo(py / r) * 0.86) * 0.8 - 0.06 + 0.08 * ruido(px * 0.16, py * 0.5)
    // A sombra da boca no começo do rolo, e a beira da última volta.
    s[3] -= 0.34 * Math.max(0, 1 - (px - 5.4) / 3) + 0.24 * traco(py - r * 0.42 - 0.2 * Math.sin(px * 0.5), 0.4, escala)
  }) })
  por(elipse(19.8, 0, 1.7, r), liso([0xc9, 0xb9, 0x94]), { tabua: 0, bisel: 0.3, contorno: 0.2, semente: 48, textura: pintada((px, py, s, escala) => {
    const longe = Math.hypot((px - 19.8) / 1.7, py / r)
    s[3] -= 0.3 * traco((longe - 0.55) * r, 0.4, escala) + 0.4 * Math.max(0, 1 - longe / 0.24)
  }) })
}

// ---------- no nicho ----------

/** O nicho no tamanho dele (px): 2 x 1,2 casas. */
const PEGADA_DO_NICHO: Ponto = [112, 67.2]

function montarNoNicho(c: ContextoDoMovel, cena: Cena): void {
  const tons = tonsDaRuina(c.m.pedra)
  const mat = c.m.pedra
  // O fundo: a laje do nicho, um degrau abaixo, na sombra dos blocos.
  const fundo = caixa(-40, -20, 40, 31, 1.5)
  cena.sombras.push(contato(fundo, 0.2))
  porPedraTalhada(c, cena, { x: 0, y: 6, ang: 0, pontos: bloco(41, 24, 51, 0.3), tons, mat, sem: 51, tom: 0.76, chanfro: 1 })
  const blocos: readonly (readonly [number, number, number, number, number])[] = [[-45, 7.6, 10, 25.2, 61], [44.8, 7.2, 10.2, 25.4, 67], [0, -23.2, 54.8, 9.8, 73]]
  for (const [x, y, a, b, sem] of blocos) {
    const forma = caixa(x - a, y - b, x + a, y + b, 1)
    cena.sombras.push(contato(forma), { forma, z: 22 })
    porPedraTalhada(c, cena, { x, y, ang: 0, pontos: bloco(a, b, sem), tons, mat, sem, tom: 1, chanfro: 2.4, projeta: { dist: 5.2, forca: 0.46, suave: 1.6 } })
  }
  porPedrisco(c, cena, [[-28, 22, 8, 6], [31, 26, 7, 5]], tons, 830)
  porEstojoFechado(c, cena, { x: 0, y: 7.4, ang: 0.06, k: 1.42 })
}

// ---------- vazio ----------

function montarVazio(c: ContextoDoMovel, cena: Cena): void {
  const metal = metalLiso(c)
  const coisa = coisaEm(c, cena, { x: -1.4, y: -2.6, ang: -0.14, k: 0.94 })
  porAberto(c, coisa, 6)
  porBoca(coisa, 6)
  // A tampa de pé, com a boca para cima: um anel de metal com o escuro dentro.
  const [x, y, r] = [14.2, 5.4, RAIO_DA_TAMPA * 0.84]
  const tampa = coisaEm(c, cena, { x, y, ang: 0 })
  const forma = elipse(0, 0, r, r)
  tampa.sombra(forma, 7)
  tampa.por(forma, metal, { tabua: 0, bisel: 0.9, contorno: 0.24, semente: 81, textura: tampa.pintada((px, py, s, escala) => {
    const longe = Math.hypot(px, py) || 1
    const k = longe > r * 0.8 ? 0.9 : -0.9
    s[3] += claridade(tampa.luz, (-k * px) / longe, (-k * py) / longe) * 0.9 + 0.1 * traco(longe - r * 0.8, 0.5, escala)
    conter(s)
  }) })
  tampa.por(elipse(0, 0, r * 0.66, r * 0.66), DENTRO_DO_TUBO, { tabua: 0, bisel: 0, contorno: 0.2, semente: 83, recesso: { k: 0.5, forca: 0.5 }, textura: tampa.pintada((px, py, s) => {
    // O fundo pega um pouco de luz do lado de lá.
    s[3] += 0.42 * Math.max(0, -(px * tampa.luz[0] + py * tampa.luz[1]) / r) + 0.1 * ruido(px * 0.4, py * 0.4)
  }) })
  // O lacre partido.
  const cera = liso([0xa5, 0x43, 0x2b])
  const inteiro = elipse(0, 0, 3.4, 3.2)
  const pedacos: readonly (readonly [number, number, number, readonly Ponto[]])[] = [
    [-1.4, 9.4, -0.5, [[-6, -6], [-0.6, -6], [-1.7, -1], [-0.2, 1], [-1.2, 6], [-6, 6]]],
    [6, 11.6, 2.2, [[6, -6], [0.8, -6], [-0.2, -1], [1.3, 1], [0.3, 6], [6, 6]]],
  ]
  pedacos.forEach(([px, py, ang, corte], i) => {
    const caco = coisaEm(c, cena, { x: px, y: py, ang, k: 0.86 })
    const meia = menos(inteiro, poligono(corte))
    caco.sombra(meia, 1.6)
    caco.por(meia, cera, { tabua: 0, bisel: 0.8, contorno: 0.24, semente: 91 + i })
    caco.por(menos(elipse(0, 0, 2, 1.9), poligono(corte)), cera, { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.88, semente: 93 + i })
  })
}

// ---------- as versões ----------

const noMolde = (montar: (c: ContextoDoMovel, cena: Cena) => void, pegada: Ponto = PEGADA_DO_ESTOJO, escuro: Rgb = ESCURO_DO_ESTOJO) => (c: ContextoDoMovel, cena: Cena): void => {
  cena.corDoPiso = escuro
  noTamanho(c, cena, pegada, (alvo) => montar(c, alvo))
}

export const versoesDoEstojoDeReliquia: VersoesDesenhadas = {
  aberto: noMolde(montarAberto),
  noNicho: noMolde(montarNoNicho, PEGADA_DO_NICHO, ESCURO_DA_PEDRA),
  vazio: noMolde(montarVazio),
}
