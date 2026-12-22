/**
 * As VERSÕES do lampião de mesa (22/12/2026, item 16 do goal): a 1ª, aceso, é o desenho de `../lampiaoDeMesa.ts`.
 *
 * - `apagado`: o mesmo lampião a óleo, frio. O vidro cinza com o reflexo da janela, o queimador e o pavio preto.
 * - `navio`: o de ferro, de convés. A base pesada com quatro orelhas de parafusar, o vidro grosso atrás da grade em cruz
 *   e a pega enrolada em corda. O ferro é fixo; o metal escolhido fica no aro do vidro e nas porcas.
 * - `vela`: a lanterna quadrada de quatro vidros. As vidraças inclinadas acesas por dentro, os quatro cantos de metal e a
 *   vela no meio.
 */
import type { Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { capsula, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, TOM_DA_CORDA, type Cena, type Textura } from '../motor'
import { levada, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { liso, noLugar, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO, FERRO } from '../apoioDasMiudezasDeMesa'
import { ALFA_NA_MESA, ALFA_NO_VIDRO, ALTURA_DO_LAMPIAO, ALTURA_DO_TANQUE, arame, chama, disco, ESCURO_DO_LATAO, halo, lampiaoAOleo, MEIO, noArame, paraCimaNaTela, PEGADA_DO_LAMPIAO, QUEDA_DA_ALCA, RAIO_DO_HALO, vidroRedondo, type Alca } from '../lampiaoDeMesa'
import type { VersoesDesenhadas } from '.'

// ---------- o lampião de convés ----------

const RAIO_DO_CONVES = 7.1
/** As voltas de corda na pega: quantas e o ângulo entre elas (rad, ao longo do arame). */
const VOLTAS_DE_CORDA = 7
const ENTRE_VOLTAS = 0.085

/** A pega enrolada em corda: uma volta ao lado da outra, de través no arame. A trama da corda lisa lia como curativo. */
function pegaDeCorda(c: ContextoDoMovel, cena: Cena, alca: Alca): void {
  for (let i = 0; i < VOLTAS_DE_CORDA; i += 1) {
    const t = (i - (VOLTAS_DE_CORDA - 1) / 2) * ENTRE_VOLTAS
    const [px, py] = noArame(alca, t)
    // De través, com a inclinação da torção.
    const [nx, ny] = [Math.cos(t + 0.35) * 0.95, Math.sin(t + 0.35) * 0.95]
    const volta = levada(capsula(px - nx, py - ny, px + nx, py + ny, 0.62), alca.lugar)
    cena.sombras.push({ forma: volta, z: 2.8, forca: 0.3, suave: 0.8 })
    cena.partes.push(c.peca(volta, liso(TOM_DA_CORDA), { bisel: 0.55, contorno: 0.34, tom: i % 2 === 0 ? 0.96 : 0.84, semente: 8214 + i }))
  }
}

function lampiaoDeConves(c: ContextoDoMovel, cena: Cena): void {
  const P = c.peca
  const L = cena.partes
  const [x, y] = MEIO
  halo(c, cena, MEIO, RAIO_DO_HALO, ALFA_NA_MESA, 8209)
  const alca: Alca = { lugar: { x, y, ang: QUEDA_DA_ALCA }, larga: 7.4, comprida: 12.6, fio: 0.72 }
  arame(c, cena, alca, FERRO, 1, 8210)
  pegaDeCorda(c, cena, alca)
  // A base com as quatro orelhas de parafusar no convés; as barras da grade descem até elas.
  const nosCantos = [0, 1, 2, 3].map((i): Ponto => [Math.cos(QUEDA_DA_ALCA + (i * Math.PI) / 2), Math.sin(QUEDA_DA_ALCA + (i * Math.PI) / 2)])
  const base = nosCantos.map(([co, si]): Forma => elipse(x + co * RAIO_DO_CONVES, y + si * RAIO_DO_CONVES, 1.6, 1.6)).reduce(uniao, disco(RAIO_DO_CONVES))
  cena.sombras.push(contato(base, 0.36), { forma: base, z: ALTURA_DO_TANQUE, forca: 0.34, suave: 0.9 }, { forma: disco(5), z: ALTURA_DO_LAMPIAO, forca: 0.24 })
  L.push(P(base, FERRO, { tabua: 0, bisel: 1.5, contorno: 0.28, metal: 0.2, tom: 0.9, semente: 8220 }))
  // O aro do vidro e as porcas seguem o metal escolhido: sem isso, a escolha não faria nada nesta versão.
  L.push(P(disco(5.9), c.m.metal, { tabua: 0, bisel: 0.7, contorno: 0.3, metal: 0.12, tom: 0.84, semente: 8221, projeta: { dist: 0.8, forca: 0.36, suave: 0.6 } }))
  vidroRedondo(c, cena, MEIO, 4.8, true, 8230)
  halo(c, cena, MEIO, 7.4, ALFA_NO_VIDRO, 8231)
  const [ux, uy] = paraCimaNaTela(c.giro)
  chama(c, cena, x - ux * 2.1, y - uy * 2.1, 5.8, 1.7, 8232)
  // A grade em cruz por cima do vidro: a chama fica atrás dela.
  for (const [i, [co, si]] of nosCantos.slice(0, 2).entries()) {
    const r = RAIO_DO_CONVES - 0.4
    L.push(P(capsula(x - co * r, y - si * r, x + co * r, y + si * r, 0.6), FERRO, { tabua: 0, bisel: 0.55, contorno: 0.28, metal: 0.26, tom: 1.02, semente: 8240 + i, projeta: { dist: 0.7, forca: 0.34, suave: 0.5 } }))
  }
  for (const [i, [co, si]] of nosCantos.entries()) L.push(P(elipse(x + co * RAIO_DO_CONVES, y + si * RAIO_DO_CONVES, 1, 1), c.m.metal, { tabua: 0, bisel: 0.75, contorno: 0.34, metal: 0.12, tom: 0.94, semente: 8244 + i, projeta: { dist: 0.5, forca: 0.34, suave: 0.4 } }))
}

// ---------- a lanterna de vela ----------

const CERA: Rgb = [0xe4, 0xd8, 0xba]
/** Os meios lados da lanterna: o prato, o pé das vidraças e a moldura de cima. */
const PRATO = 6.9
const PE_DO_VIDRO = 5.8
const ALTO_DO_VIDRO = 3.7
/** A vidraça acesa: quase branca junto da vela, verde e mais funda no pé. É ela ser clara e o metal escuro que diz vidro. */
const VIDRACA_PERTO: Rgb = [0xf0, 0xd8, 0x9a]
const VIDRACA_LONGE: Rgb = [0xa8, 0x9e, 0x74]
const REFLEXO_DA_VIDRACA: Rgb = [0xf2, 0xf0, 0xe0]
const FUNDO_DA_LANTERNA: Rgb = [0x72, 0x48, 0x2c]
const CERA_DERRETIDA: Rgb = [0xb4, 0x7e, 0x46]

/** A vidraça inclinada: mais clara junto da vela, com os dois riscos de reflexo atravessados. */
function texDaVidraca(lugar: Lugar, lado: number): Textura {
  const [co, si] = [Math.cos((lado * Math.PI) / 2), Math.sin((lado * Math.PI) / 2)]
  // As duas que olham para a janela brilham mais.
  const brilha = lado === 2 || lado === 3 ? 0.8 : 0.34
  return noLugar(lugar, (px, py, s, escala) => {
    // (a, b): a distância do meio, para fora, e ao longo da vidraça.
    const a = px * co + py * si
    const b = py * co - px * si
    const t = Math.max(0, Math.min(1, (a - ALTO_DO_VIDRO) / (PE_DO_VIDRO - ALTO_DO_VIDRO)))
    const k = Math.min(1, 0.1 + 0.8 * t + 0.35 * Math.abs(b / PE_DO_VIDRO) ** 2)
    for (let q = 0; q < 3; q += 1) s[q] = VIDRACA_PERTO[q] + (VIDRACA_LONGE[q] - VIDRACA_PERTO[q]) * k
    const atravessado = b + (a - 4.6) * 0.9
    tingir(s, REFLEXO_DA_VIDRACA, brilha * Math.max(traco(atravessado - 1.4, 0.5, escala), 0.7 * traco(atravessado - 2.7, 0.22, escala)))
    s[4] = 0.8
  })
}

function lanternaDeVela(c: ContextoDoMovel, cena: Cena): void {
  const metal = c.m.metal
  const P = c.peca
  const L = cena.partes
  const lugar: Lugar = { x: MEIO[0], y: MEIO[1], ang: -0.13 }
  const por = porNoLugar(c, cena, lugar)
  const quadro = (m: number, raio = 0.4): Forma => caixa(-m, -m, m, m, raio)
  halo(c, cena, MEIO, RAIO_DO_HALO, ALFA_NA_MESA, 8309)
  arame(c, cena, { lugar: { ...lugar, ang: QUEDA_DA_ALCA - 0.13 }, larga: 7.4, comprida: 12.5, fio: 0.62 }, metal, 0.86, 8310)

  const prato = levada(quadro(PRATO, 0.9), lugar)
  cena.sombras.push(contato(prato, 0.34), { forma: prato, z: 2.4, forca: 0.3, suave: 0.8 }, { forma: levada(quadro(4.6), lugar), z: ALTURA_DO_LAMPIAO, forca: 0.26 })
  por(quadro(PRATO, 0.9), metal, { tabua: 0, bisel: 0.9, contorno: 0.28, metal: 0.12, tom: 0.72, semente: 8320 })
  por(quadro(PE_DO_VIDRO + 0.25), metal, { tabua: 0, bisel: 0, contorno: 0, tom: 0.44, semente: 8321 })
  // As quatro vidraças: cada uma é um trapézio que sobe para a moldura de cima.
  const [p, q] = [PE_DO_VIDRO, ALTO_DO_VIDRO]
  for (let i = 0; i < 4; i += 1) {
    const [co, si] = [Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2)]
    const vidraca = poligono(([[p, -p], [p, p], [q, q], [q, -q]] as Ponto[]).map(([a, b]): Ponto => [a * co - b * si, a * si + b * co]))
    por(vidraca, liso(VIDRACA_PERTO), { bisel: 0, contorno: 0, textura: texDaVidraca(lugar, i), semente: 8330 + i })
  }
  // O fundo visto pela boca de cima, a vela com a cova derretida em volta do pavio e a moldura.
  por(quadro(q), liso(FUNDO_DA_LANTERNA), { bisel: 0, contorno: 0, semente: 8340 })
  L.push(P(disco(2.5), liso(CERA), { bisel: 0.7, contorno: 0.24, tom: 0.9, semente: 8341, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } }))
  L.push(P(disco(1.5), liso(CERA_DERRETIDA), { bisel: 0, contorno: 0, suave: 0.5, semente: 8342 }))
  const cantos: Ponto[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]]
  cantos.forEach(([sx, sy], i) => por(capsula(sx * (PRATO - 0.9), sy * (PRATO - 0.9), sx * q, sy * q, 0.55), metal, { tabua: 0, bisel: 0.5, contorno: 0.3, metal: 0.12, tom: 0.7, semente: 8350 + i, projeta: { dist: 0.6, forca: 0.34, suave: 0.5 } }))
  por(menos(quadro(q + 0.5, 0.5), quadro(q - 0.35, 0.2)), metal, { tabua: 0, bisel: 0.42, contorno: 0.3, metal: 0.12, tom: 0.78, semente: 8360, projeta: { dist: 0.5, forca: 0.34, suave: 0.4 } })
  halo(c, cena, MEIO, 7.4, ALFA_NO_VIDRO * 0.7, 8370)
  const [ux, uy] = paraCimaNaTela(c.giro)
  chama(c, cena, lugar.x - ux * 1.1, lugar.y - uy * 1.1, 4.8, 1.4, 8371)
}

export const versoesDoLampiaoDeMesa: VersoesDesenhadas = {
  apagado(c, cena) {
    cena.corDoPiso = ESCURO_DO_LATAO
    noTamanho(c, cena, PEGADA_DO_LAMPIAO, (alvo) => lampiaoAOleo(c, alvo, false))
  },
  navio(c, cena) {
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DO_LAMPIAO, (alvo) => lampiaoDeConves(c, alvo))
  },
  vela(c, cena) {
    cena.corDoPiso = ESCURO_DO_LATAO
    noTamanho(c, cena, PEGADA_DO_LAMPIAO, (alvo) => lanternaDeVela(c, alvo))
  },
}
