/**
 * PONTO DE ÔNIBUS (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna): o abrigo de calçada de hoje, sem marca. A rua fica na frente da pegada (giro 0).
 *
 * De cima com volume: a COBERTURA de policarbonato fumê em três vãos, no quadro de aço com as travessas, um nada
 * transparente (o BANCO de ripas aparece por baixo dela); atrás, a PAREDE de vidro com o rodapé de aço; na ponta
 * esquerda, o vidro do lado; na direita, o PAINEL de anúncio, a caixa de aço com o fio de luz do cartaz aceso; os
 * PÉS de aço nos cantos de trás; na beira da frente, o PISO TÁTIL amarelo de bolinhas, o do embarque; e, na ponta
 * direita, a PLACA do ponto no alto do poste, de frente, com o ônibus desenhado. A cobertura alta faz a sombra larga
 * que cai para a frente e para a direita, sobre o piso tátil.
 *
 * Na 3/4 (perfil `DERIVADO`): a cobertura é um tampo no ar, os pés, as paredes de vidro e o painel são colunas, e o
 * banco sobe até o assento; o piso tátil fica no chão.
 *
 * Pegada de partida: 3 x 1 casa; o desenho escala com o menor dos dois lados. Material: `metal` (o quadro da
 * cobertura, os pés, os rodapés e o pé do banco); o vidro, o policarbonato, as ripas, o painel, o piso tátil e a
 * placa são fixos.
 */
import type { Rgb } from '../../ruido'
import { caixa, capsula, elipse, type Forma } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { desgirado } from './tesouroDeOuro'

/** O policarbonato fumê da cobertura e o vidro das paredes: cinza-azulado, em parte transparente. */
const FUME: MaterialDaPeca = { classe: 'liso', rgb: [0x6c, 0x77, 0x7c] }
const VIDRO: MaterialDaPeca = { classe: 'liso', rgb: [0xb2, 0xbe, 0xc0] }
/** As ripas do banco: madeira tratada, clara e quente. */
const RIPA: MaterialDaPeca = { classe: 'madeira', rgb: [0xa2, 0x86, 0x5e] }
/** O painel de anúncio: a caixa grafite e o fio do cartaz aceso. */
const CAIXA_DO_PAINEL: MaterialDaPeca = { classe: 'metal', rgb: [0x55, 0x57, 0x59] }
const CARTAZ: MaterialDaPeca = { classe: 'liso', rgb: [0xd8, 0xd4, 0xc4] }
/** O piso tátil: o amarelo contido do concreto pintado e a bolinha um nada mais clara. */
const TATIL: MaterialDaPeca = { classe: 'liso', rgb: [0xb4, 0x9c, 0x5e] }
/** A placa do ponto: o azul-ardósia contido e o branco do desenho. */
const AZUL_DA_PLACA: MaterialDaPeca = { classe: 'liso', rgb: [0x4f, 0x63, 0x7a] }
const BRANCO: MaterialDaPeca = { classe: 'liso', rgb: [0xd9, 0xd6, 0xcd] }
const ESCURO: Rgb = [0x42, 0x44, 0x46]

/** A meia pegada de partida (px do protótipo): 3 x 1 casa. */
const MEIA_LARGURA = 84
const MEIA_FUNDURA = 28
/** As alturas, em casas: a cobertura, as paredes de vidro, o painel, o assento do banco e a placa do ponto. */
const ALTURA_DA_COBERTURA = 1.7
const ALTURA_DO_VIDRO = 1.45
const ALTURA_DO_PAINEL = 1.3
const ALTURA_DO_BANCO = 0.3
const ALTURA_DA_PLACA = 1.85

function escala(c: ContextoDoMovel): number {
  return Math.min(c.hw / MEIA_LARGURA, c.hh / MEIA_FUNDURA)
}

/** O piso tátil de alerta: as bolinhas em grade, cada uma com a luz de cima à esquerda. */
function texTatil(k: number): Textura {
  const passo = 2.1 * k
  return (_u, _v, x, y, _p, s) => {
    const dx = x - (Math.floor(x / passo) + 0.5) * passo
    const dy = y - (Math.floor(y / passo) + 0.5) * passo
    const d = Math.hypot(dx, dy) / (0.62 * k)
    s[3] += (d < 1 ? 0.08 - (dx + dy) / (k * 6) : 0) + ruido(x * 0.6, y * 0.6 + 2) * 0.03
  }
}

/** O policarbonato: o reflexo largo do céu, em diagonal, e o grão do pó em cima. */
const texFume: Textura = (_u, _v, x, y, _p, s) => {
  const faixa = (x * 0.5 + y) / 36
  s[3] += Math.exp(-(((faixa - Math.round(faixa)) / 0.12) ** 2)) * 0.06 + ruido(x * 0.3, y * 0.3) * 0.03
}

export const montarPontoDeOnibus: MontarMovel = (c, cena) => {
  const P = c.peca
  const k = escala(c)
  const L = cena.partes
  const metal = c.m.metal
  const g = c.g
  const [a, b] = [80 * k, 26 * k]
  const frente = 20 * k
  cena.corDoPiso = ESCURO

  // O PISO TÁTIL na beira da frente, no chão (fora de toda coluna).
  L.push(P(caixa(-a, frente + 1.2 * k, a, frente + 6.6 * k, 0.4 * k), TATIL, { tabua: 0, bisel: 0.3 * k, contorno: 0.12, textura: texTatil(k), semente: 7601 }))

  // As colunas: os pés, a parede de vidro de trás, o vidro do lado, o painel e o banco; a cobertura é um tampo no ar.
  const pes: readonly number[] = [-a + 2.2 * k, a - 10.5 * k]
  const fundo = -b + 1.2 * k
  const parede: Forma = caixa(-a + 4 * k, fundo - 0.9 * k, a - 12 * k, fundo + 0.9 * k)
  const lado: Forma = caixa(-a + 1 * k, fundo + 2 * k, -a + 2.6 * k, 6 * k)
  const painel: Forma = caixa(a - 9 * k, fundo + 1.4 * k, a - 3.4 * k, 12 * k, 0.8 * k)
  const banco: Forma = caixa(-44 * k, fundo + 3 * k, 44 * k, fundo + 11.2 * k, 1.2 * k)
  const cobertura: Forma = caixa(-a, -b, a, frente, 1.6 * k)
  cena.sombras.push(
    contato(caixa(-a, fundo - 1.6 * k, a, fundo + 12 * k, 1 * k), 0.24),
    ...pes.map((x) => ({ forma: caixa(x - 1.6 * k, fundo - 1.6 * k, x + 1.6 * k, fundo + 1.6 * k, 0.5 * k), z: ALTURA_DA_COBERTURA * g })),
    { forma: parede, z: ALTURA_DO_VIDRO * g },
    { forma: lado, z: ALTURA_DO_VIDRO * g },
    { forma: painel, z: ALTURA_DO_PAINEL * g },
    { forma: banco, z: ALTURA_DO_BANCO * g },
    { forma: cobertura, z: ALTURA_DA_COBERTURA * g, solta: true, forca: 0.26 },
  )

  // O BANCO: os três pés de aço e as três ripas (de cima, aparece pela cobertura fumê).
  for (const x of [-40, 0, 40]) L.push(P(caixa(x * k - 1.2 * k, fundo + 2.6 * k, x * k + 1.2 * k, fundo + 11.8 * k, 0.4 * k), metal, { tabua: 0, bisel: 0.5 * k, contorno: 0.24, tom: 0.85, metal: 0.3, semente: 7610 }))
  for (let i = 0; i < 3; i += 1) {
    const y0 = fundo + 3.2 * k + i * 2.85 * k
    L.push(P(caixa(-44 * k, y0, 44 * k, y0 + 2.4 * k, 0.6 * k), RIPA, { tabua: 0, bisel: 0.6 * k, contorno: 0.22, tom: 1 - i * 0.03, semente: 7611 + i }))
  }
  // A PAREDE de vidro de trás com o rodapé de aço, o VIDRO do lado e o PAINEL com o fio do cartaz.
  L.push(P(parede, VIDRO, { tabua: 0, bisel: 0.4 * k, contorno: 0.2, alfa: 0.78, semente: 7620 }))
  L.push(P(caixa(-a + 4 * k, fundo - 0.4 * k, a - 12 * k, fundo + 0.4 * k), metal, { tabua: 0, bisel: 0.2 * k, contorno: 0.1, metal: 0.4, semente: 7621 }))
  L.push(P(lado, VIDRO, { tabua: 0, bisel: 0.4 * k, contorno: 0.2, alfa: 0.78, semente: 7622 }))
  L.push(P(painel, CAIXA_DO_PAINEL, { tabua: 0, bisel: 0.9 * k, contorno: 0.26, metal: 0.3, semente: 7623 }))
  L.push(P(caixa(a - 7.6 * k, fundo + 3 * k, a - 4.8 * k, 10.4 * k, 0.4 * k), CARTAZ, { tabua: 0, bisel: 0, contorno: 0.1, textura: (_u, _v, _x, _y, _p, s) => { s[4] = 0.45 }, semente: 7624 }))
  // Os PÉS de aço nos cantos de trás.
  for (const x of pes) L.push(P(caixa(x - 1.6 * k, fundo - 1.6 * k, x + 1.6 * k, fundo + 1.6 * k, 0.5 * k), metal, { tabua: 0, bisel: 0.7 * k, contorno: 0.26, tom: 1.05, metal: 0.4, semente: 7630 }))

  // A COBERTURA: o policarbonato fumê em três vãos e o quadro de aço com as travessas e a calha da frente.
  L.push(P(cobertura, FUME, { tabua: 0, bisel: 0.6 * k, contorno: 0.16, alfa: 0.74, textura: texFume, semente: 7640 }))
  const quadro = 2.2 * k
  const barras: readonly Forma[] = [
    caixa(-a, -b, a, -b + quadro, 0.8 * k),
    caixa(-a, frente - quadro - 0.8 * k, a, frente, 0.8 * k),
    caixa(-a, -b, -a + quadro, frente, 0.8 * k),
    caixa(a - quadro, -b, a, frente, 0.8 * k),
    caixa(-a / 3 - 0.9 * k, -b, -a / 3 + 0.9 * k, frente, 0.4 * k),
    caixa(a / 3 - 0.9 * k, -b, a / 3 + 0.9 * k, frente, 0.4 * k),
  ]
  barras.forEach((f, i) => L.push(P(f, metal, { tabua: 0, bisel: 0.7 * k, contorno: 0.24, tom: i === 1 ? 0.95 : 1.04, metal: 0.35, semente: 7641 + i })))

  // A PLACA do ponto no alto do poste, de frente (o azul com o ônibus branco), e a sombra comprida do poste.
  const [px, py] = [a - 8 * k, frente + 3.4 * k]
  const H = ALTURA_DA_PLACA * g
  const [sx, sy] = desgirado(SOMBRA_X * H, SOMBRA_Y * H, c.giro)
  cena.sombras.push({ forma: capsula(px, py, px + sx, py + sy, 0.9 * k), z: 0, suave: 1.2, forca: 0.28 }, { forma: caixa(px - 6.5 * k, py - 4.2 * k, px + 6.5 * k, py + 4.2 * k, 0.8 * k), z: H, solta: true, forca: 0.22 })
  L.push(P(caixa(px - 6.6 * k, py - 4.3 * k, px + 6.6 * k, py + 4.3 * k, 0.9 * k), AZUL_DA_PLACA, { tabua: 0, bisel: 0.5 * k, contorno: 0.24, semente: 7650 }))
  L.push(P(caixa(px - 4.4 * k, py - 2.5 * k, px + 4.4 * k, py + 1.3 * k, 0.9 * k), BRANCO, { tabua: 0, bisel: 0, contorno: 0, semente: 7651 }))
  L.push(P(caixa(px - 3.4 * k, py - 1.7 * k, px + 3.4 * k, py - 0.4 * k, 0.3 * k), AZUL_DA_PLACA, { tabua: 0, bisel: 0, contorno: 0, semente: 7652 }))
  for (const rx of [-2.4, 2.4]) L.push(P(elipse(px + rx * k, py + 1.9 * k, 1 * k, 1 * k), BRANCO, { tabua: 0, bisel: 0, contorno: 0, semente: 7653 }))
}
