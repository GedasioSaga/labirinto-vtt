/**
 * CALDEIRA A VAPOR de cima com volume (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/
 * PLANO.md`; temas Steampunk, Torre do relógio e fábrica): a caldeira deitada de casa de máquinas. O CORPO é o
 * cilindro rebitado, deitado em dois BERÇOS de ferro, com as cintas de rebites, a CÚPULA de vapor de latão (a válvula
 * de segurança e o apito em cima), a CHAMINÉ na ponta oeste, o MANÔMETRO num cano curto em cima do corpo e a placa do
 * fabricante. Na ponta leste, a FORNALHA, a caixa de ferro com a GRELHA redonda de inspeção no teto. No chão: o cano
 * de vapor que sai da cúpula e corre pelo flanco sul até o REGISTRO de volante, o MONTE DE CARVÃO com a pá e a
 * fuligem em volta da fornalha.
 *
 * LIGADA (a 1ª, a de `MONTADORES`): a brasa acesa por entre as barras da grelha, o bafo quente no chão ao pé da
 * fornalha e o ponteiro do manômetro na faixa vinho; o vapor sai da chaminé pelo animador `vapor`
 * (`ANIMACAO_DO_CALDEIRA_A_VAPOR`, o pivô na boca da chaminé). FRIA (`versoes/caldeiraAVaporVersoes.ts`): a grelha
 * com cinza fria, sem bafo no chão, o ponteiro no zero e sem vapor.
 *
 * Na 3/4 (perfil derivado): o corpo é uma coluna de 0,62 casa (a sombra presa ao chão), a fornalha uma de 0,5 e a
 * chaminé uma de 0,9, que passa por cima do corpo; a cúpula, o manômetro e a placa sobem com o corpo. O cano, o
 * registro, o carvão e a pá moram no chão.
 *
 * O desenho é feito em 112 x 84 px (2 x 1,5 casas) e escala inteiro com o menor lado, centrado; o pivô do vapor vale
 * para a pegada de partida. Materiais: `corpo` (o cilindro e a cúpula de baixo: cobre, ferro, latão ou inox),
 * `ferragens` (a cúpula, a válvula, o apito, o aro do manômetro, os canos e as cintas) e `fornalha` (a fornalha, a
 * chaminé, os berços, o volante e a pá). O carvão, a brasa, a fuligem, o esmalte e o cabo da pá são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { anel, barra, cadeia, caixa, capsula, dentroDe, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'

/** O desenho (px do protótipo): 2 x 1,5 casas. Meio da pegada em 0, 0; y para baixo. */
const LARGURA_DO_DESENHO = 112
const ALTURA_DO_DESENHO = 84

/** O corpo: as pontas (oeste e leste, x) e o raio; as cintas de rebites (x). */
const CORPO = { oeste: -47, leste: 20, raio: 15.5 } as const
const CINTAS: readonly number[] = [-37, -15, 7]
/** A cúpula de vapor, a chaminé e o manômetro (em cima do corpo). */
const CUPULA = { x: -3, y: -1.5, raio: 7.6 } as const
const CHAMINE = { x: -38, y: -1, raio: 6.2, boca: 7.4 } as const
const MANOMETRO = { x: 13, y: -7.5, raio: 4.4 } as const
/** A fornalha (caixa de ferro na ponta leste) e a grelha no teto dela. */
const FORNALHA = { oeste: 18, leste: 50, norte: -21, sul: 20 } as const
const GRELHA = { x: 35, y: -2, raio: 7.2 } as const
/** As alturas na 3/4 (px do desenho). */
const ALTURA_DO_CORPO = 0.62 * G
const ALTURA_DA_FORNALHA = 0.5 * G
const ALTURA_DA_CHAMINE = 0.9 * G

/** O vapor: sai da boca da chaminé, um fio a cada 2,4 s (fração da pegada de partida). */
export const ANIMACAO_DO_CALDEIRA_A_VAPOR: AnimacaoDoMovel = {
  animador: 'vapor',
  pivo: { x: 0.5 + CHAMINE.x / LARGURA_DO_DESENHO, y: 0.5 + CHAMINE.y / ALTURA_DO_DESENHO },
  periodoMs: 2400,
}

const CARVAO: MaterialDaPeca = { classe: 'pedra', rgb: [0x3e, 0x3a, 0x37] }
const FULIGEM: MaterialDaPeca = { classe: 'liso', rgb: [0x35, 0x31, 0x2e] }
const FURO: MaterialDaPeca = { classe: 'liso', rgb: [0x2c, 0x28, 0x26] }
const ESMALTE: MaterialDaPeca = { classe: 'liso', rgb: [0xe2, 0xd9, 0xc2] }
const TINTA: MaterialDaPeca = { classe: 'metal', rgb: [0x33, 0x2f, 0x2c] }
const FAIXA_VINHO: MaterialDaPeca = { classe: 'liso', rgb: [0x8a, 0x40, 0x36] }
const CINZA_FRIA: MaterialDaPeca = { classe: 'liso', rgb: [0x6e, 0x69, 0x64] }
const CABO: MaterialDaPeca = { classe: 'madeira', rgb: [0x8c, 0x6c, 0x4c] }
/** A brasa: a funda, a do meio e a clara; o bafo no chão. */
const BRASA_FUNDA: Rgb = [0x7a, 0x3c, 0x2c]
const BRASA: Rgb = [0xb0, 0x62, 0x3c]
const BRASA_CLARA: Rgb = [0xd6, 0xa0, 0x70]
const BAFO: MaterialDaPeca = { classe: 'liso', rgb: [0xb8, 0x6c, 0x44] }
/** O escuro em que o pixel escuro demais é levantado (luminância 0,053). */
const ESCURO_DA_MAQUINA: Rgb = [0x4b, 0x41, 0x39]

const DO_METAL = texturaDaClasse('metal')

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w / LARGURA_DO_DESENHO, c.h / ALTURA_DO_DESENHO)

// ---------- as texturas ----------

/**
 * O cilindro deitado visto de cima: a luz de cima e da esquerda caindo pela curva (claro um nada acima do meio,
 * escuro na beira de baixo), a faixa estreita de brilho e a pátina em manchas, nunca em listra.
 */
function texCilindro(cy: number, raio: number): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (DO_METAL !== null) DO_METAL(u, v, x, y, p, s, escala)
    const t = Math.max(-1, Math.min(1, (y - cy) / raio))
    s[3] += 0.15 * (1 - ((t + 0.28) / 1.28) ** 2) - 0.07 + 0.1 * Math.exp(-(((t + 0.52) / 0.13) ** 2))
    const mancha = ruido(x * 0.16 + p.su, y * 0.3 + p.sv) + ruido(x * 0.5 + p.sv, y * 0.5) * 0.3
    s[3] -= Math.max(0, mancha - 0.3) * 0.16
  }
}

/** A brasa por entre as barras: clara no meio, funda na beira, acesa (não pega luz nem sombra). */
function texBrasa(cx: number, cy: number, raio: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const t = Math.min(1, Math.hypot(x - cx, y - cy) / raio)
    const pulso = ruido(x * 0.5 + 3, y * 0.5 + 7) * 0.25
    const m = Math.max(0, Math.min(1, t + pulso))
    const [a, b, f] = m < 0.5 ? [BRASA_CLARA, BRASA, m / 0.5] : [BRASA, BRASA_FUNDA, (m - 0.5) / 0.5]
    s[0] = a[0] + (b[0] - a[0]) * f
    s[1] = a[1] + (b[1] - a[1]) * f
    s[2] = a[2] + (b[2] - a[2]) * f
    s[4] = 0.85
  }
}

/** O bafo quente no chão: a cor da brasa, rala, acesa. */
const texBafo: Textura = (_u, _v, _x, _y, _p, s) => {
  s[4] = 0.55
}

// ---------- as peças ----------

function rebite(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, mat: MaterialDaPeca, semente: number): void {
  cena.partes.push(c.peca(elipse(x, y, r, r), mat, { tabua: 0, bisel: r * 0.9, tom: 1.22, metal: 0.55, contorno: 0.24, semente }))
}

/** O chão em volta: a fuligem da fornalha, o carvão com a pá e o bafo quente (só ligada). */
function chao(c: ContextoDoMovel, cena: Cena, k: number, ligada: boolean): void {
  const P = c.peca
  // A fuligem: a mancha rala no chão ao pé da boca da fornalha (sul). O meio dela fica fora da fornalha, para a 3/4
  // não a levar para cima com a caixa de fogo.
  const fuligem: Ponto[] = []
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * 2 * Math.PI
    const r = 1 + 0.18 * hash(i, 4301, 1)
    fuligem.push([(34 + Math.cos(a) * 19 * r) * k, (24.5 + Math.sin(a) * 7.5 * r) * k])
  }
  cena.partes.push(P(poligono(fuligem), FULIGEM, { bisel: 0, contorno: 0, alfa: 0.2, suave: 4 * k, semente: 43010 }))
  if (ligada) cena.partes.push(P(elipse(34 * k, 27 * k, 16 * k, 7 * k), BAFO, { bisel: 0, contorno: 0, alfa: 0.2, suave: 5 * k, textura: texBafo, semente: 43011 }))
  // O monte de carvão no canto de baixo à direita: a mancha do pó e os pedaços, os de cima pegando a luz.
  const [mx, my] = [40, 32]
  cena.partes.push(P(elipse(mx * k, my * k, 12 * k, 7.6 * k), FULIGEM, { bisel: 0, contorno: 0, alfa: 0.4, suave: 1.6 * k, semente: 43020 }))
  for (let i = 0; i < 17; i += 1) {
    const a = hash(i, 4302, 1) * 2 * Math.PI
    const d = Math.sqrt(hash(i, 4302, 2))
    const [x, y] = [mx + Math.cos(a) * d * 9.5, my + Math.sin(a) * d * 5.6]
    const r = 1.5 + 1.3 * hash(i, 4302, 3) * (1.2 - d * 0.5)
    const pontos: Ponto[] = []
    for (let j = 0; j < 5; j += 1) {
      const b = (j / 5) * 2 * Math.PI + hash(i, j, 4303) * 0.6
      pontos.push([(x + Math.cos(b) * r * (0.75 + 0.4 * hash(i, j, 4304))) * k, (y + Math.sin(b) * r * (0.75 + 0.4 * hash(i, j, 4305))) * k])
    }
    const pedra = poligono(pontos)
    cena.sombras.push(contato(pedra, 0.26))
    cena.partes.push(P(pedra, CARVAO, { tabua: 0, bisel: 0.9 * k, tom: 0.82 + 0.34 * (1 - d), metal: 0.18, contorno: 0.3, semente: 43030 + i }))
  }
  // A pá encostada no monte: o cabo de madeira e a folha de ferro com carvão miúdo em cima.
  const cabo = capsula(18 * k, 37.5 * k, 33 * k, 33 * k, 1.1 * k)
  const folha = poligono([[32 * k, 30.4 * k], [40.6 * k, 28.6 * k], [42 * k, 34.8 * k], [33.6 * k, 36 * k]])
  cena.sombras.push(contato(uniao(cabo, folha), 0.28))
  cena.partes.push(P(cabo, CABO, { tabua: 0, eixo: Math.atan2(-4.5, 15), bisel: 0.7 * k, tom: 1, contorno: 0.3, semente: 43050 }))
  cena.partes.push(P(capsula(16.6 * k, 37.9 * k, 18.4 * k, 37.4 * k, 1.6 * k), CABO, { tabua: 0, bisel: 0.8 * k, tom: 0.9, contorno: 0.3, semente: 43051 }))
  cena.partes.push(P(folha, c.m.fornalha, { tabua: 0, bisel: 0.8 * k, tom: 0.92, metal: 0.4, contorno: 0.3, recesso: { k: 0.8 * k, forca: 0.26 }, semente: 43052 }))
  for (let i = 0; i < 4; i += 1) cena.partes.push(P(elipse((35.4 + i * 1.6) * k, (32.4 + hash(i, 4306, 1) * 1.8) * k, 0.9 * k, 0.8 * k), CARVAO, { tabua: 0, bisel: 0.5 * k, tom: 0.9, contorno: 0.26, semente: 43053 + i }))
}

/**
 * O cano de vapor em dois pedaços: o de cima sai da cúpula e desce pelo flanco sul do corpo (sobe com ele na 3/4); o
 * de baixo corre a oeste rente ao chão e some num flange, com o registro no meio (o meio dele fica fora do corpo).
 */
function canoDeVapor(c: ContextoDoMovel, cena: Cena, k: number): void {
  const P = c.peca
  const x = (CUPULA.x - 2) * k
  const y = (CORPO.raio + 5) * k
  cena.partes.push(P(capsula(x, (CUPULA.y + 5) * k, x, (CORPO.raio - 1.2) * k, 1.9 * k), c.m.ferragens, { tabua: 0, eixo: QUARTO, bisel: 1.4 * k, tom: 0.94, metal: 0.5, contorno: 0.3, projeta: { dist: 0.8 * k, forca: 0.3 }, semente: 43099 }))
  const cano = cadeia([[x, (CORPO.raio + 0.6) * k], [x, y], [(CORPO.oeste + 3) * k, y]], 1.9 * k)
  cena.sombras.push(contato(cano, 0.28))
  cena.partes.push(P(cano, c.m.ferragens, { tabua: 0, eixo: 0, bisel: 1.4 * k, tom: 0.94, metal: 0.5, contorno: 0.3, projeta: { dist: 0.8 * k, forca: 0.28 }, semente: 43100 }))
  // Os flanges: no cotovelo e na ponta, com os parafusos.
  for (const [x, semente] of [[CUPULA.x - 2, 43101], [CORPO.oeste + 3, 43102]] as const) {
    cena.partes.push(P(caixa((x - 1.5) * k, y - 3.3 * k, (x + 1.5) * k, y + 3.3 * k, 0.6 * k), c.m.ferragens, { tabua: 0, bisel: 0.6 * k, tom: 1.06, metal: 0.52, contorno: 0.3, semente }))
  }
  // O registro: o corpo da válvula e o volante de ferro com quatro raios, visto de cima.
  const vx = -22 * k
  cena.partes.push(P(elipse(vx, y, 3.2 * k, 3.2 * k), c.m.ferragens, { tabua: 0, bisel: 1.2 * k, tom: 1.02, metal: 0.5, contorno: 0.3, semente: 43110 }))
  const volante = anel(vx, y, 5 * k, 5 * k, 3.9 * k, 3.9 * k)
  let raios: Forma = barra(vx - 4.2 * k, y, vx + 4.2 * k, y, 0.9 * k)
  raios = uniao(raios, barra(vx, y - 4.2 * k, vx, y + 4.2 * k, 0.9 * k))
  cena.sombras.push({ forma: elipse(vx, y, 5 * k, 5 * k), z: 6 * k, solta: true, suave: 1.2 * k, forca: 0.24 })
  cena.partes.push(P(uniao(volante, raios), c.m.fornalha, { tabua: 0, bisel: 0.7 * k, tom: 1.04, metal: 0.45, contorno: 0.32, projeta: { dist: 0.8 * k, forca: 0.3 }, semente: 43111 }))
  cena.partes.push(P(elipse(vx, y, 1.2 * k, 1.2 * k), c.m.ferragens, { tabua: 0, bisel: 0.6 * k, tom: 1.2, metal: 0.6, contorno: 0.28, semente: 43112 }))
}

/** A fornalha: a caixa de ferro rebitada, a grelha de inspeção (a brasa ou a cinza por entre as barras). */
function fornalha(c: ContextoDoMovel, cena: Cena, k: number, ligada: boolean): void {
  const P = c.peca
  const caixaDeFogo = caixa(FORNALHA.oeste * k, FORNALHA.norte * k, FORNALHA.leste * k, FORNALHA.sul * k, 4 * k)
  cena.sombras.push({ forma: caixaDeFogo, z: ALTURA_DA_FORNALHA * k, forca: 0.34 })
  cena.partes.push(P(caixaDeFogo, c.m.fornalha, { tabua: 0, bisel: 2.2 * k, tom: 0.86, metal: 0.34, contorno: 0.3, semente: 43200 }))
  // A chapa de cima, levantada, com a fileira de rebites na beira.
  const chapa = caixa((FORNALHA.oeste + 3) * k, (FORNALHA.norte + 3) * k, (FORNALHA.leste - 3) * k, (FORNALHA.sul - 3) * k, 2.4 * k)
  cena.partes.push(P(chapa, c.m.fornalha, { tabua: 0, bisel: 1 * k, tom: 0.96, metal: 0.38, contorno: 0.2, projeta: { dist: 0.6 * k, forca: 0.24 }, semente: 43201 }))
  for (let i = 0; i < 6; i += 1) {
    const x = FORNALHA.leste - 5 - i * 5.4
    if (x < FORNALHA.oeste + 5) break
    for (const y of [FORNALHA.norte + 5, FORNALHA.sul - 5]) rebite(c, cena, x * k, y * k, 0.8 * k, c.m.fornalha, 43210 + i + y)
  }
  // A grelha: o aro, a brasa (ou a cinza) e as cinco barras por cima.
  const [gx, gy, gr] = [GRELHA.x * k, GRELHA.y * k, GRELHA.raio * k]
  const fundo = elipse(gx, gy, gr - 1.2 * k, gr - 1.2 * k)
  if (ligada) cena.partes.push(P(fundo, FURO, { bisel: 0, contorno: 0.2, textura: texBrasa(gx, gy, gr - 1.2 * k), semente: 43220 }))
  else cena.partes.push(P(fundo, CINZA_FRIA, { bisel: 0, contorno: 0.2, recesso: { k: 1.2 * k, forca: 0.36 }, semente: 43220 }))
  let barras: Forma | null = null
  for (let i = -2; i <= 2; i += 1) {
    const b = barra(gx + i * 2.5 * k, gy - gr, gx + i * 2.5 * k, gy + gr, 1.1 * k)
    barras = barras === null ? b : uniao(barras, b)
  }
  if (barras !== null) cena.partes.push(P(dentroDe(barras, fundo), c.m.fornalha, { tabua: 0, eixo: QUARTO, bisel: 0.5 * k, tom: 0.84, metal: 0.36, contorno: 0.3, projeta: { dist: 0.6 * k, forca: 0.32 }, semente: 43221 }))
  cena.partes.push(P(anel(gx, gy, gr + 0.8 * k, gr + 0.8 * k, gr - 1.2 * k, gr - 1.2 * k), c.m.fornalha, { tabua: 0, bisel: 0.9 * k, tom: 1.04, metal: 0.45, contorno: 0.3, projeta: { dist: 0.7 * k, forca: 0.3 }, semente: 43222 }))
  // A alça da tampa da boca de carga, no lado sul do teto.
  cena.partes.push(P(capsula(30 * k, (FORNALHA.sul - 8.5) * k, 40 * k, (FORNALHA.sul - 8.5) * k, 0.9 * k), c.m.ferragens, { tabua: 0, eixo: 0, bisel: 0.5 * k, tom: 1.1, metal: 0.55, contorno: 0.3, projeta: { dist: 0.6 * k, forca: 0.3 }, semente: 43223 }))
}

/**
 * Os berços de ferro que seguram o corpo: de cima só aparecem os pés, ao norte e ao sul dele. Cada pé é uma peça com o
 * meio fora do corpo, para a 3/4 deixá-los no chão (o corpo sobe e os cobre por cima).
 */
function bercos(c: ContextoDoMovel, cena: Cena, k: number): void {
  for (const [x, semente] of [[-31, 43300], [-2, 43301]] as const) {
    for (const lado of [-1, 1]) {
      const [y0, y1] = lado < 0 ? [-CORPO.raio - 4, -CORPO.raio + 0.8] : [CORPO.raio - 0.8, CORPO.raio + 4]
      const pe = caixa((x - 3.4) * k, y0 * k, (x + 3.4) * k, y1 * k, 1 * k)
      cena.sombras.push(contato(pe, 0.3))
      cena.partes.push(c.peca(pe, c.m.fornalha, { tabua: 0, eixo: QUARTO, bisel: 1 * k, tom: 0.82, metal: 0.32, contorno: 0.3, semente: semente + lado }))
      rebite(c, cena, x * k, lado * (CORPO.raio + 2) * k, 0.9 * k, c.m.fornalha, semente + lado * 7)
    }
  }
}

/** O corpo: o cilindro, as cintas de rebites, a placa, a cúpula com a válvula e o apito, e o manômetro. */
function corpo(c: ContextoDoMovel, cena: Cena, k: number, ligada: boolean): void {
  const P = c.peca
  const r = CORPO.raio * k
  // O cilindro deitado visto de cima é um retângulo (as tampas são discos de perfil), de cantos um nada redondos.
  const cilindro = caixa(CORPO.oeste * k, -r, CORPO.leste * k, r, 5 * k)
  cena.sombras.push({ forma: cilindro, z: ALTURA_DO_CORPO * k, forca: 0.36 })
  cena.partes.push(P(cilindro, c.m.corpo, { tabua: 0, eixo: 0, bisel: 1.6 * k, tom: 0.98, metal: 0.5, contorno: 0.3, textura: texCilindro(0, r), semente: 43400 }))
  // As cintas: a faixa um nada levantada que atravessa o cilindro, com a fila de rebites.
  for (const [i, x] of CINTAS.entries()) {
    const cinta = dentroDe(caixa((x - 1.5) * k, -r, (x + 1.5) * k, r, 0.4 * k), cilindro)
    cena.partes.push(P(cinta, c.m.ferragens, { tabua: 0, eixo: QUARTO, bisel: 0.6 * k, tom: 0.96, metal: 0.5, contorno: 0.24, textura: texCilindro(0, r), semente: 43410 + i }))
    for (let j = -2; j <= 2; j += 1) rebite(c, cena, x * k, j * 5.6 * k, 0.65 * k, c.m.ferragens, 43420 + i * 5 + j)
  }
  // A placa do fabricante: o oval de latão com o friso escuro (sem letra), no lado sul.
  cena.partes.push(P(elipse(-24 * k, 8.4 * k, 4 * k, 2.4 * k), c.m.ferragens, { tabua: 0, bisel: 0.7 * k, tom: 1.04, metal: 0.55, contorno: 0.28, semente: 43440 }))
  cena.partes.push(P(capsula(-26 * k, 8.4 * k, -22 * k, 8.4 * k, 0.32 * k), TINTA, { bisel: 0, contorno: 0, alfa: 0.55, semente: 43441 }))
  // A cúpula de vapor (de latão), a válvula de segurança e o apito.
  const [ux, uy] = [CUPULA.x * k, CUPULA.y * k]
  cena.partes.push(P(elipse(ux, uy, (CUPULA.raio + 1.6) * k, (CUPULA.raio + 1.6) * k), c.m.corpo, { tabua: 0, bisel: 1 * k, tom: 0.9, metal: 0.45, contorno: 0.26, projeta: { dist: 0.9 * k, forca: 0.3 }, semente: 43450 }))
  cena.partes.push(P(elipse(ux, uy, CUPULA.raio * k, CUPULA.raio * k), c.m.ferragens, { tabua: 0, bisel: CUPULA.raio * 0.55 * k, tom: 1.04, metal: 0.6, contorno: 0.3, projeta: { dist: 1 * k, forca: 0.32 }, semente: 43451 }))
  cena.partes.push(P(elipse(ux - 1.6 * k, uy - 1.6 * k, 2.5 * k, 2.5 * k), c.m.ferragens, { tabua: 0, bisel: 1 * k, tom: 1.18, metal: 0.62, contorno: 0.3, projeta: { dist: 0.7 * k, forca: 0.32 }, semente: 43452 }))
  cena.partes.push(P(elipse(ux - 1.6 * k, uy - 1.6 * k, 0.9 * k, 0.9 * k), FURO, { bisel: 0, contorno: 0, alfa: 0.5, semente: 43453 }))
  cena.partes.push(P(elipse(ux + 2.8 * k, uy + 1.8 * k, 1.7 * k, 1.7 * k), c.m.ferragens, { tabua: 0, bisel: 0.8 * k, tom: 1.12, metal: 0.6, contorno: 0.3, semente: 43454 }))
  // O manômetro: o cano curto, o aro, o esmalte, a faixa vinho e o ponteiro (alto se ligada, no zero se fria).
  const [mx, my, mr] = [MANOMETRO.x * k, MANOMETRO.y * k, MANOMETRO.raio * k]
  cena.partes.push(P(capsula(ux + 6 * k, uy - 2 * k, mx - 3 * k, my + 1 * k, 0.9 * k), c.m.ferragens, { tabua: 0, bisel: 0.5 * k, tom: 0.98, metal: 0.5, contorno: 0.28, semente: 43460 }))
  cena.partes.push(P(elipse(mx, my, mr + 1.1 * k, mr + 1.1 * k), c.m.ferragens, { tabua: 0, bisel: 0.9 * k, tom: 1.06, metal: 0.58, contorno: 0.3, projeta: { dist: 0.8 * k, forca: 0.32 }, semente: 43461 }))
  cena.partes.push(P(elipse(mx, my, mr, mr), ESMALTE, { tabua: 0, bisel: 0.4 * k, contorno: 0.2, recesso: { k: 0.6 * k, forca: 0.2 }, semente: 43462 }))
  const arco: Ponto[] = []
  for (let i = 0; i <= 6; i += 1) {
    const a = (-30 + (i / 6) * 70) * (Math.PI / 180)
    arco.push([mx + Math.cos(a) * mr * 0.72, my + Math.sin(a) * mr * 0.72])
  }
  cena.partes.push(P(cadeia(arco, 0.5 * k), FAIXA_VINHO, { bisel: 0, contorno: 0, alfa: 0.85, semente: 43463 }))
  const angulo = (ligada ? -10 : 135) * (Math.PI / 180)
  cena.partes.push(P(capsula(mx, my, mx + Math.cos(angulo) * mr * 0.82, my + Math.sin(angulo) * mr * 0.82, 0.32 * k), TINTA, { bisel: 0, contorno: 0, projeta: { dist: 0.3 * k, forca: 0.24 }, semente: 43464 }))
  cena.partes.push(P(elipse(mx, my, 0.6 * k, 0.6 * k), c.m.ferragens, { tabua: 0, bisel: 0.4 * k, tom: 1.2, metal: 0.6, contorno: 0.3, semente: 43465 }))
}

/** A chaminé: a coluna de ferro com a boca alargada e o escuro de dentro, com fuligem na beira. */
function chamine(c: ContextoDoMovel, cena: Cena, k: number): void {
  const P = c.peca
  const [x, y] = [CHAMINE.x * k, CHAMINE.y * k]
  cena.sombras.push({ forma: elipse(x, y, CHAMINE.raio * k, CHAMINE.raio * k), z: ALTURA_DA_CHAMINE * k, forca: 0.34 })
  cena.partes.push(P(elipse(x, y, CHAMINE.boca * k, CHAMINE.boca * k), c.m.fornalha, { tabua: 0, bisel: 1.6 * k, tom: 0.98, metal: 0.42, contorno: 0.32, projeta: { dist: 1.2 * k, forca: 0.34 }, semente: 43500 }))
  cena.partes.push(P(anel(x, y, (CHAMINE.boca - 1.3) * k, (CHAMINE.boca - 1.3) * k, (CHAMINE.raio - 1.6) * k, (CHAMINE.raio - 1.6) * k), FULIGEM, { bisel: 0, contorno: 0, alfa: 0.4, suave: 0.8 * k, semente: 43501 }))
  cena.partes.push(P(elipse(x, y, (CHAMINE.raio - 1.6) * k, (CHAMINE.raio - 1.6) * k), FURO, { bisel: 0, contorno: 0.2, recesso: { k: 2 * k, forca: 0.4 }, semente: 43502 }))
}

function caldeira(ligada: boolean): MontarMovel {
  return (c, cena) => {
    const k = reguaDe(c)
    cena.corDoPiso = ESCURO_DA_MAQUINA
    chao(c, cena, k, ligada)
    canoDeVapor(c, cena, k)
    fornalha(c, cena, k, ligada)
    bercos(c, cena, k)
    corpo(c, cena, k, ligada)
    chamine(c, cena, k)
  }
}

/** FRIA: a cinza na grelha, o ponteiro no zero, sem vapor. */
export const montarCaldeiraAVaporFria: MontarMovel = caldeira(false)
const montarComFogo: MontarMovel = caldeira(true)
/** LIGADA, a 1ª (a de `MONTADORES`): a brasa na grelha e o bafo no chão; o vapor é do animador. Com a fornalha desligada na ficha, o desenho é o da fria. */
export const montarCaldeiraAVapor: MontarMovel = (c, cena) => (c.apagada === true ? montarCaldeiraAVaporFria : montarComFogo)(c, cena)
