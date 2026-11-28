/**
 * AUTÔMATO de corpo inteiro, visto de frente (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/
 * PLANO.md`; temas Steampunk, Clockpunk e Torre do relógio): o boneco mecânico de oficina de relojoeiro.
 *
 * DE CORDA (a 1ª, a de `MONTADORES`): o boneco de madeira torneada de pé num PLINTO redondo, com as juntas de latão
 * (ombros, cotovelos, joelhos, quadris e pulsos em bola), o PEITO de barril com dois aros e a janela redonda por onde se
 * veem as engrenagens, a CABEÇA redonda com a placa do rosto (dois olhos de vidro em aro, a boca de fenda), o
 * chapeuzinho de cúpula com o pináculo e a CHAVE DE CORDA saindo do flanco, atrás do braço direito. O braço esquerdo
 * acena; o direito cai ao lado do corpo.
 *
 * A VAPOR (`versoes/automatoVersoes.ts`): o guarda pesado, de pé no chão nas botas de chapa: o PEITO é uma caldeira
 * redonda rebitada, com o manômetro, o volante e a grelha da fornalha acesa na barriga; o ELMO de escafandro com a
 * grade e os dois olhos de brasa; a CHAMINÉ atrás do ombro direito; os PISTÕES nos braços e nas canelas; as mãos de
 * garra. DESMONTADO: o monte no chão: o peito deitado com a janela trincada e a mola saltando do pescoço, a cabeça solta
 * de lado (um olho trincado), o chapeuzinho caído, um braço no chão, a chave ainda no flanco, as engrenagens, a mola e
 * os parafusos espalhados.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`, como o relógio de pé e a peça de xadrez): de cima, um boneco é
 * uma cabeça redonda; o que diz "autômato" é o corpo de pé com as juntas e a chave. Não mexe (sem animação).
 *
 * O desenho é feito em 56 x 56 px (1 casa) e escala inteiro com o menor lado, centrado. Materiais: `corpo` (a madeira
 * ou a chapa do corpo, dos membros, da cabeça e do plinto: madeira ou metal) e `metal` (as juntas, os aros, a placa do
 * rosto, a chave, os pistões, a chaminé e as mãos). O vidro dos olhos, a brasa, o esmalte e a mola são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import { barra, cadeia, caixa, capsula, dentroDe, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'

/** O lado do desenho (px do protótipo): uma casa. Meio da pegada em 0, 0; y para baixo. */
const LADO_DO_DESENHO = 56

const OLHO: MaterialDaPeca = { classe: 'liso', rgb: [0x2d, 0x2b, 0x2a] }
const BRILHO: MaterialDaPeca = { classe: 'liso', rgb: [0xec, 0xe6, 0xd8] }
const FUNDO: MaterialDaPeca = { classe: 'liso', rgb: [0x2f, 0x29, 0x25] }
const VIDRO: MaterialDaPeca = { classe: 'liso', rgb: [0xc8, 0xd2, 0xd4] }
const TRINCA: MaterialDaPeca = { classe: 'liso', rgb: [0xf0, 0xec, 0xe2] }
const ESMALTE: MaterialDaPeca = { classe: 'liso', rgb: [0xe2, 0xd9, 0xc2] }
const TINTA: MaterialDaPeca = { classe: 'metal', rgb: [0x33, 0x2f, 0x2c] }
const FAIXA_VINHO: MaterialDaPeca = { classe: 'liso', rgb: [0x8a, 0x40, 0x36] }
const MOLA: MaterialDaPeca = { classe: 'metal', rgb: [0x8e, 0x8a, 0x84] }
const FULIGEM: MaterialDaPeca = { classe: 'liso', rgb: [0x35, 0x31, 0x2e] }
/** A brasa da grelha e dos olhos do A vapor: a clara e a funda; o escuro em que o pixel escuro demais é levantado. */
const BRASA_CLARA: Rgb = [0xd8, 0xa2, 0x6c]
const BRASA_FUNDA: Rgb = [0x8a, 0x44, 0x2e]
const ESCURO_DO_BONECO: Rgb = [0x4c, 0x40, 0x37]

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

/** O brilho do corpo: a madeira não espelha; a chapa sim. */
const espelhoDoCorpo = (c: ContextoDoMovel): number => (c.m.corpo.classe === 'metal' ? 0.45 : 0)

// ---------- as texturas ----------

/** O tambor de pé (o peito de barril, o membro) visto de frente: a luz da esquerda caindo pela curva, sem listra. */
function texTambor(c: ContextoDoMovel, cx: number, meia: number): Textura {
  const base = texturaDaClasse(c.m.corpo.classe)
  return (u, v, x, y, p, s, escala) => {
    if (base !== null) base(u, v, x, y, p, s, escala)
    const t = Math.max(-1, Math.min(1, (x - cx) / meia))
    s[3] += 0.13 * (1 - ((t + 0.3) / 1.3) ** 2) - 0.065
  }
}

/** O bojo (o peito de caldeira, o elmo): o claro no alto à esquerda, o escuro embaixo à direita, a pátina em manchas. */
function texBojo(c: ContextoDoMovel, cx: number, cy: number, raio: number): Textura {
  const base = texturaDaClasse(c.m.corpo.classe)
  return (u, v, x, y, p, s, escala) => {
    if (base !== null) base(u, v, x, y, p, s, escala)
    const d = Math.min(1.4, Math.hypot(x - (cx - 0.32 * raio), y - (cy - 0.34 * raio)) / raio)
    s[3] += 0.11 - 0.13 * d * d
    s[3] -= Math.max(0, ruido(x * 0.3 + p.su, y * 0.3 + p.sv) - 0.35) * 0.12
  }
}

/** A brasa acesa (não pega luz nem sombra): clara no meio, funda na beira. */
function texBrasa(cx: number, cy: number, raio: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const t = Math.max(0, Math.min(1, Math.hypot(x - cx, y - cy) / raio + ruido(x * 0.6 + 5, y * 0.6 + 1) * 0.2))
    s[0] = BRASA_CLARA[0] + (BRASA_FUNDA[0] - BRASA_CLARA[0]) * t
    s[1] = BRASA_CLARA[1] + (BRASA_FUNDA[1] - BRASA_CLARA[1]) * t
    s[2] = BRASA_CLARA[2] + (BRASA_FUNDA[2] - BRASA_CLARA[2]) * t
    s[4] = 0.8
  }
}

// ---------- as formas ----------

/** Uma engrenagenzinha: o disco, os dentes e o furo do eixo. */
function rodinha(cx: number, cy: number, r: number, dentes: number, fase: number): Forma {
  let roda: Forma = elipse(cx, cy, r * 0.8, r * 0.8)
  for (let i = 0; i < dentes; i += 1) {
    const a = fase + (i / dentes) * 2 * Math.PI
    roda = uniao(roda, barra(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.36))
  }
  return menos(roda, elipse(cx, cy, r * 0.24, r * 0.24))
}

/** A mola em espiral vista de lado: o ziguezague de `voltas` voltas entre dois pontos. */
function mola(ax: number, ay: number, bx: number, by: number, voltas: number, largura: number, r: number): Forma {
  const [dx, dy] = [bx - ax, by - ay]
  const l = Math.hypot(dx, dy) || 1
  const [nx, ny] = [-dy / l, dx / l]
  const pontos: Ponto[] = [[ax, ay]]
  const passos = voltas * 2
  for (let i = 1; i < passos; i += 1) {
    const f = i / passos
    const lado = i % 2 === 0 ? -1 : 1
    pontos.push([ax + dx * f + nx * largura * lado, ay + dy * f + ny * largura * lado])
  }
  pontos.push([bx, by])
  return cadeia(pontos, r)
}

/** Gira um ponto local (lx, ly) em volta de (cx, cy) por `a` radianos. */
const girado = (cx: number, cy: number, a: number, lx: number, ly: number): Ponto => [cx + lx * Math.cos(a) - ly * Math.sin(a), cy + lx * Math.sin(a) + ly * Math.cos(a)]

// ---------- as peças ----------

/** Uma peça de metal (junta, aro, mão): brilho e contorno do metal. */
function deMetal(c: ContextoDoMovel, cena: Cena, forma: Forma, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, c.m.metal, { tabua: 0, bisel: 0.8 * k, tom: 1.04, metal: 0.55, contorno: 0.3, semente, ...extra }))
}

/** Uma peça do corpo (membro, tronco, cabeça), o veio ao longo de `eixo`. */
function doCorpo(c: ContextoDoMovel, cena: Cena, forma: Forma, eixo: number, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, c.m.corpo, { tabua: 0, eixo, bisel: 1 * k, tom: 0.96, metal: espelhoDoCorpo(c), contorno: 0.3, semente, ...extra }))
}

/** Uma junta de bola, de metal, com o pino no meio. */
function junta(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, semente: number): void {
  const k = reguaDe(c)
  deMetal(c, cena, elipse(x * k, y * k, r * k, r * k), semente, { bisel: r * 0.7 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  deMetal(c, cena, elipse(x * k, y * k, r * 0.32 * k, r * 0.32 * k), semente + 1, { bisel: 0.3 * k, tom: 0.82, contorno: 0.22 })
}

/** Um membro (de A a B, raio r) do corpo, o veio ao longo dele. */
function membro(c: ContextoDoMovel, cena: Cena, ax: number, ay: number, bx: number, by: number, r: number, semente: number): void {
  const k = reguaDe(c)
  doCorpo(c, cena, capsula(ax * k, ay * k, bx * k, by * k, r * k), Math.atan2(by - ay, bx - ax), semente, { textura: texTambor(c, ((ax + bx) / 2) * k, r * k), projeta: { dist: 0.5 * k, forca: 0.26 } })
}

/** Um rebite de metal. */
function rebite(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, semente: number): void {
  const k = reguaDe(c)
  deMetal(c, cena, elipse(x * k, y * k, r * k, r * k), semente, { bisel: r * 0.9 * k, tom: 1.2, contorno: 0.24 })
}

/** A chave de corda: a haste e a borboleta de duas orelhas furadas, de pé. */
function chaveDeCorda(c: ContextoDoMovel, cena: Cena, ax: number, ay: number, a: number, semente: number): void {
  const k = reguaDe(c)
  const ponta = girado(ax, ay, a, 5.8, 0)
  const meio = girado(ax, ay, a, 6.9, 0)
  deMetal(c, cena, capsula(ax * k, ay * k, ponta[0] * k, ponta[1] * k, 0.6 * k), semente, { bisel: 0.4 * k })
  let borboleta: Forma | null = null
  for (const lado of [-1, 1]) {
    const [ox, oy] = girado(ax, ay, a, 7.2, lado * 2.2)
    const [fx, fy] = girado(ax, ay, a, 7.2, lado * 2.4)
    const orelha = menos(elipseGirada(ox * k, oy * k, 1.5 * k, 2.2 * k, a), elipseGirada(fx * k, fy * k, 0.55 * k, 0.9 * k, a))
    borboleta = borboleta === null ? orelha : uniao(borboleta, orelha)
  }
  if (borboleta !== null) deMetal(c, cena, borboleta, semente + 1, { bisel: 0.7 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  deMetal(c, cena, elipse(meio[0] * k, meio[1] * k, 1.1 * k, 1.1 * k), semente + 2, { bisel: 0.6 * k, tom: 1.12 })
}

/** A janela do peito: o fundo escuro, as duas engrenagens lá dentro, o aro rebitado e o brilho (ou a trinca) do vidro. */
function janelaDoPeito(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, trincada: boolean, semente: number): void {
  const k = reguaDe(c)
  const P = c.peca
  const vao = elipse(x * k, y * k, r * k, r * k)
  cena.partes.push(P(vao, FUNDO, { bisel: 0, contorno: 0.2, recesso: { k: 1.2 * k, forca: 0.36 }, semente }))
  deMetal(c, cena, dentroDe(rodinha((x + 0.9) * k, (y + 0.6) * k, 2.5 * k, 9, 0.2), vao), semente + 1, { bisel: 0.4 * k, tom: 0.92, projeta: { dist: 0.4 * k, forca: 0.3 } })
  deMetal(c, cena, dentroDe(rodinha((x - 1.7) * k, (y - 1.6) * k, 1.5 * k, 7, 0.5), vao), semente + 2, { bisel: 0.3 * k, tom: 0.84 })
  deMetal(c, cena, menos(elipse(x * k, y * k, (r + 1) * k, (r + 1) * k), vao), semente + 3, { bisel: 0.6 * k, projeta: { dist: 0.6 * k, forca: 0.3 } })
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    rebite(c, cena, x + Math.cos(a) * (r + 0.5), y + Math.sin(a) * (r + 0.5), 0.36, semente + 4 + i)
  }
  if (trincada) {
    cena.partes.push(P(dentroDe(cadeia([[(x - 2.6) * k, (y - 1.4) * k], [(x - 0.4) * k, (y - 0.2) * k], [(x + 0.4) * k, (y + 2.4) * k]], 0.16 * k), vao), TRINCA, { bisel: 0, contorno: 0, alfa: 0.75, semente: semente + 9 }))
    cena.partes.push(P(dentroDe(cadeia([[(x - 0.4) * k, (y - 0.2) * k], [(x + 2.4) * k, (y - 1.8) * k]], 0.14 * k), vao), TRINCA, { bisel: 0, contorno: 0, alfa: 0.7, semente: semente + 10 }))
  } else {
    const brilho = poligono([[(x - r * 0.8) * k, (y - r * 0.1) * k], [(x - r * 0.2) * k, (y - r * 0.85) * k], [(x + r * 0.2) * k, (y - r * 0.6) * k], [(x - r * 0.55) * k, (y + r * 0.3) * k]])
    cena.partes.push(P(dentroDe(brilho, vao), VIDRO, { bisel: 0, contorno: 0, alfa: 0.2, suave: 0.4 * k, semente: semente + 9 }))
  }
}

/** A cabeça de corda: o globo, os parafusos das orelhas, a placa do rosto com os olhos e a boca (girada de `a`). */
function cabeca(c: ContextoDoMovel, cena: Cena, x: number, y: number, a: number, olhoTrincado: boolean, semente: number): void {
  const k = reguaDe(c)
  const P = c.peca
  const em = (lx: number, ly: number): Ponto => {
    const [gx, gy] = girado(x, y, a, lx, ly)
    return [gx * k, gy * k]
  }
  for (const lado of [-1, 1]) {
    const [ox, oy] = em(lado * 5.4, 0.2)
    deMetal(c, cena, elipseGirada(ox, oy, 1.2 * k, 1.6 * k, a), semente + lado, { bisel: 0.6 * k })
  }
  doCorpo(c, cena, elipse(x * k, y * k, 5.4 * k, 5.3 * k), QUARTO + a, semente + 2, { bisel: 2.2 * k, tom: 1, textura: texBojo(c, x * k, y * k, 5.4 * k), projeta: { dist: 0.7 * k, forca: 0.3 } })
  const [fx, fy] = em(0, 0.4)
  deMetal(c, cena, elipseGirada(fx, fy, 4.1 * k, 3.9 * k, a), semente + 3, { bisel: 1.1 * k, tom: 1.02, projeta: { dist: 0.6 * k, forca: 0.3 } })
  for (const lado of [-1, 1]) {
    const [ox, oy] = em(lado * 1.6, -0.4)
    deMetal(c, cena, menos(elipse(ox, oy, 1.5 * k, 1.5 * k), elipse(ox, oy, 1.05 * k, 1.05 * k)), semente + 5 + lado, { bisel: 0.4 * k, tom: 0.9 })
    cena.partes.push(P(elipse(ox, oy, 1.05 * k, 1.05 * k), OLHO, { bisel: 0, contorno: 0.2, recesso: { k: 0.5 * k, forca: 0.3 }, semente: semente + 8 + lado }))
    cena.partes.push(P(elipse(ox - 0.35 * k, oy - 0.35 * k, 0.34 * k, 0.34 * k), BRILHO, { bisel: 0, contorno: 0, alfa: 0.9, semente: semente + 11 + lado }))
    if (olhoTrincado && lado > 0) cena.partes.push(P(cadeia([[ox - 0.9 * k, oy - 0.5 * k], [ox + 0.1 * k, oy + 0.1 * k], [ox + 0.6 * k, oy + 0.9 * k]], 0.14 * k), TRINCA, { bisel: 0, contorno: 0, alfa: 0.8, semente: semente + 14 }))
  }
  const [b0x, b0y] = em(-1.5, 2.6)
  const [b1x, b1y] = em(1.5, 2.6)
  cena.partes.push(P(capsula(b0x, b0y, b1x, b1y, 0.38 * k), OLHO, { bisel: 0, contorno: 0.2, semente: semente + 15 }))
  for (const lado of [-1, 1]) {
    const [rx, ry] = em(lado * 2.9, 2.2)
    rebite(c, cena, rx / k, ry / k, 0.42, semente + 17 + lado)
  }
}

/** O chapeuzinho de cúpula com a aba e o pináculo (girado de `a` em volta do pé dele). */
function chapeu(c: ContextoDoMovel, cena: Cena, x: number, y: number, a: number, semente: number): void {
  const k = reguaDe(c)
  const em = (lx: number, ly: number): Ponto => {
    const [gx, gy] = girado(x, y, a, lx, ly)
    return [gx * k, gy * k]
  }
  const [cx, cy] = em(0, -0.2)
  const cupula = dentroDe(elipseGirada(cx, cy, 3.5 * k, 2.8 * k, a), poligono([em(-3.6, 0), em(-3.6, -3), em(3.6, -3), em(3.6, 0)]))
  deMetal(c, cena, cupula, semente, { bisel: 1.2 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  const [a0x, a0y] = em(-4.4, 0)
  const [a1x, a1y] = em(4.4, 0)
  deMetal(c, cena, capsula(a0x, a0y, a1x, a1y, 0.6 * k), semente + 1, { bisel: 0.4 * k, tom: 0.92 })
  const [h0x, h0y] = em(0, -2.9)
  const [h1x, h1y] = em(0, -3.5)
  deMetal(c, cena, capsula(h0x, h0y, h1x, h1y, 0.4 * k), semente + 2, { bisel: 0.3 * k })
  const [px, py] = em(0, -4)
  deMetal(c, cena, elipse(px, py, 0.95 * k, 0.95 * k), semente + 3, { bisel: 0.6 * k, tom: 1.16 })
}

// ---------- as versões ----------

/** O plinto redondo de madeira com o friso de metal, e a sombra dele no chão. */
function plinto(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  cena.sombras.push(contato(elipse(0, 24.8 * k, 13.6 * k, 3.2 * k), 0.34))
  doCorpo(c, cena, uniao(caixa(-12.6 * k, 21.6 * k, 12.6 * k, 24.4 * k), elipse(0, 24.4 * k, 12.6 * k, 2.6 * k)), 0, 44000, { tom: 0.78, bisel: 0.8 * k })
  deMetal(c, cena, menos(elipse(0, 22.6 * k, 12.6 * k, 2.6 * k), elipse(0, 21.6 * k, 12.6 * k, 2.6 * k)), 44001, { bisel: 0.3 * k, tom: 0.96 })
  doCorpo(c, cena, elipse(0, 21.6 * k, 12.6 * k, 2.6 * k), 0, 44002, { tom: 1.06, bisel: 0.8 * k })
}

/** DE CORDA: o boneco de madeira no plinto, um braço acenando e a chave no flanco. */
const montarDeCorda: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_BONECO
  plinto(c, cena)
  chaveDeCorda(c, cena, 7.2, -3.8, 0, 44010)
  // As pernas: coxa, joelho, canela, tornozelo e a bota de bico para fora.
  for (const lado of [-1, 1]) {
    const x = lado * 3.6
    membro(c, cena, lado * 3.4, 8.6, x, 12.2, 1.75, 44020 + lado)
    membro(c, cena, x, 13.4, x, 18.4, 1.55, 44022 + lado)
    junta(c, cena, x, 12.8, 1.85, 44024 + lado * 2)
    deMetal(c, cena, elipse(x * k, 18.5 * k, 1.7 * k, 0.6 * k), 44028 + lado, { bisel: 0.3 * k })
    doCorpo(c, cena, uniao(caixa((x - 2.3) * k, 18.8 * k, (x + 2.3) * k, 21.6 * k, 1.1 * k), elipse((x + lado * 0.7) * k, 20.9 * k, 2.9 * k, 1.1 * k)), 0, 44030 + lado, { tom: 0.74, projeta: { dist: 0.5 * k, forca: 0.3 } })
  }
  // O quadril: a saia trapézio com o cinto de metal e as bolas das coxas.
  doCorpo(c, cena, poligono([[-6.2 * k, 4.4 * k], [6.2 * k, 4.4 * k], [5.2 * k, 8.8 * k], [-5.2 * k, 8.8 * k]]), QUARTO, 44040, { tom: 0.86 })
  deMetal(c, cena, caixa(-6.5 * k, 4 * k, 6.5 * k, 5.4 * k, 0.4 * k), 44041, { bisel: 0.4 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  for (const lado of [-1, 1]) junta(c, cena, lado * 3.4, 8.4, 1.7, 44042 + lado * 2)
  // O peito de barril: o tambor, os dois aros e a janela das engrenagens.
  const peito = dentroDe(elipse(0, -3.2 * k, 9.2 * k, 10.6 * k), caixa(-7.8 * k, -10.8 * k, 7.8 * k, 4.4 * k, 1.6 * k))
  doCorpo(c, cena, peito, QUARTO, 44050, { bisel: 1.4 * k, tom: 1, textura: texTambor(c, 0, 7.8 * k), projeta: { dist: 0.8 * k, forca: 0.32 } })
  for (const [i, y] of [-9.3, 2.9].entries()) deMetal(c, cena, dentroDe(caixa(-9 * k, (y - 0.65) * k, 9 * k, (y + 0.65) * k), peito), 44052 + i, { bisel: 0.4 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  janelaDoPeito(c, cena, 0, -3.4, 3.2, false, 44060)
  // O pescoço e a gola.
  deMetal(c, cena, capsula(0, -11 * k, 0, -12.6 * k, 1.6 * k), 44070, { bisel: 0.6 * k, tom: 0.9 })
  deMetal(c, cena, elipse(0, -10.9 * k, 4.4 * k, 1.25 * k), 44071, { bisel: 0.5 * k, projeta: { dist: 0.5 * k, forca: 0.3 } })
  // O braço direito cai ao lado do corpo (cobre a haste da chave).
  junta(c, cena, 8.7, -8.3, 2.4, 44080)
  membro(c, cena, 9.4, -7.2, 10.4, -1.8, 1.7, 44082)
  junta(c, cena, 10.5, -1.3, 1.6, 44083)
  membro(c, cena, 10.5, -0.9, 10.1, 4.4, 1.55, 44085)
  deMetal(c, cena, elipse(10.1 * k, 4.7 * k, 1.7 * k, 0.6 * k), 44086, { bisel: 0.3 * k })
  deMetal(c, cena, uniao(elipse(10 * k, 6.3 * k, 1.6 * k, 1.9 * k), capsula(8.8 * k, 5.6 * k, 8.5 * k, 7 * k, 0.55 * k)), 44087, { bisel: 0.8 * k })
  // O braço esquerdo acena: o cotovelo para fora, o antebraço em pé e a mão aberta.
  junta(c, cena, -8.7, -8.3, 2.4, 44090)
  membro(c, cena, -9.6, -9.4, -13.2, -12.4, 1.7, 44092)
  junta(c, cena, -13.5, -12.7, 1.6, 44093)
  membro(c, cena, -13.5, -13, -12.8, -18.2, 1.55, 44095)
  deMetal(c, cena, elipse(-12.8 * k, -18.4 * k, 1.7 * k, 0.6 * k), 44096, { bisel: 0.3 * k })
  let mao: Forma = elipse(-12.7 * k, -19.9 * k, 1.7 * k, 1.6 * k)
  for (const [x0, y0, x1, y1] of [[-13.9, -20.6, -14.4, -22.3], [-12.8, -21, -12.9, -22.9], [-11.7, -20.7, -11.4, -22.5], [-11.2, -19.6, -10.1, -20.5]] as const) mao = uniao(mao, capsula(x0 * k, y0 * k, x1 * k, y1 * k, 0.5 * k))
  deMetal(c, cena, mao, 44097, { bisel: 0.6 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  // A cabeça e o chapeuzinho.
  cabeca(c, cena, 0, -17.4, 0, false, 44100)
  chapeu(c, cena, 0, -21.6, 0, 44120)
}

/** O peito de caldeira do A vapor: o bojo rebitado, o aro, o manômetro, o volante e a grelha acesa na barriga. */
function peitoDeCaldeira(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const P = c.peca
  const [cy, rx, ry] = [-2.8, 10.2, 9.4]
  doCorpo(c, cena, elipse(0, cy * k, rx * k, ry * k), QUARTO, 44300, { bisel: 2 * k, tom: 1, textura: texBojo(c, 0, cy * k, rx * k), projeta: { dist: 0.9 * k, forca: 0.32 } })
  deMetal(c, cena, menos(elipse(0, cy * k, rx * k, ry * k), elipse(0, cy * k, (rx - 1.2) * k, (ry - 1.2) * k)), 44301, { bisel: 0.5 * k, tom: 0.98 })
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * 2 * Math.PI
    rebite(c, cena, Math.cos(a) * (rx - 0.6), cy + Math.sin(a) * (ry - 0.6), 0.38, 44302 + i)
  }
  // O manômetro: o aro, o esmalte, a faixa vinho e o ponteiro alto.
  const [mx, my, mr] = [-3.8 * k, -5.2 * k, 2.3 * k]
  deMetal(c, cena, elipse(mx, my, mr + 0.7 * k, mr + 0.7 * k), 44320, { bisel: 0.6 * k, projeta: { dist: 0.6 * k, forca: 0.3 } })
  cena.partes.push(P(elipse(mx, my, mr, mr), ESMALTE, { tabua: 0, bisel: 0.3 * k, contorno: 0.2, recesso: { k: 0.4 * k, forca: 0.2 }, semente: 44321 }))
  const arco: Ponto[] = []
  for (let i = 0; i <= 5; i += 1) {
    const a = (-40 + i * 14) * (Math.PI / 180)
    arco.push([mx + Math.cos(a) * mr * 0.7, my + Math.sin(a) * mr * 0.7])
  }
  cena.partes.push(P(cadeia(arco, 0.32 * k), FAIXA_VINHO, { bisel: 0, contorno: 0, alfa: 0.85, semente: 44322 }))
  cena.partes.push(P(capsula(mx, my, mx + Math.cos(-0.35) * mr * 0.85, my + Math.sin(-0.35) * mr * 0.85, 0.22 * k), TINTA, { bisel: 0, contorno: 0, semente: 44323 }))
  // O volante da válvula, à direita.
  const [vx, vy] = [4.6 * k, -6.4 * k]
  let volante: Forma = menos(elipse(vx, vy, 2 * k, 2 * k), elipse(vx, vy, 1.45 * k, 1.45 * k))
  volante = uniao(volante, uniao(barra(vx - 1.6 * k, vy, vx + 1.6 * k, vy, 0.5 * k), barra(vx, vy - 1.6 * k, vx, vy + 1.6 * k, 0.5 * k)))
  deMetal(c, cena, volante, 44330, { bisel: 0.4 * k, projeta: { dist: 0.6 * k, forca: 0.32 } })
  // A grelha da fornalha na barriga: a brasa por entre três barras, na moldura.
  const grelha = caixa(-3 * k, 0.6 * k, 3 * k, 4.2 * k, 0.6 * k)
  cena.partes.push(P(grelha, FUNDO, { bisel: 0, contorno: 0.2, textura: texBrasa(0, 2.4 * k, 3.4 * k), semente: 44340 }))
  for (const [i, x] of [-1.5, 0, 1.5].entries()) deMetal(c, cena, caixa((x - 0.3) * k, 0.6 * k, (x + 0.3) * k, 4.2 * k), 44341 + i, { bisel: 0.2 * k, tom: 0.84, projeta: { dist: 0.4 * k, forca: 0.32 } })
  deMetal(c, cena, menos(caixa(-3.8 * k, -0.2 * k, 3.8 * k, 5 * k, 1 * k), grelha), 44345, { bisel: 0.5 * k, projeta: { dist: 0.5 * k, forca: 0.3 } })
}

/** O elmo de escafandro: o bojo, os parafusos, a vigia com a grade, os dois olhos de brasa e a válvula no alto. */
function elmo(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const P = c.peca
  const [cy, r] = [-17.2, 6.1]
  for (const lado of [-1, 1]) deMetal(c, cena, elipse(lado * 6.2 * k, (cy + 0.2) * k, 1.1 * k, 1.5 * k), 44400 + lado, { bisel: 0.5 * k })
  doCorpo(c, cena, elipse(0, cy * k, r * k, (r - 0.1) * k), QUARTO, 44402, { bisel: 2.4 * k, tom: 1, textura: texBojo(c, 0, cy * k, r * k), projeta: { dist: 0.8 * k, forca: 0.32 } })
  const [vy, vr] = [cy + 0.4, 3.3]
  const vigia = elipse(0, vy * k, vr * k, (vr - 0.1) * k)
  cena.partes.push(P(vigia, OLHO, { bisel: 0, contorno: 0.2, recesso: { k: 1 * k, forca: 0.36 }, semente: 44403 }))
  for (const lado of [-1, 1]) {
    const [ox, oy] = [lado * 0.85 * k, (vy - 0.7) * k]
    cena.partes.push(P(elipse(ox, oy, 0.62 * k, 0.5 * k), OLHO, { bisel: 0, contorno: 0, textura: texBrasa(ox, oy, 0.8 * k), semente: 44404 + lado }))
  }
  let grade: Forma = barra(-3.4 * k, (vy + 1.3) * k, 3.4 * k, (vy + 1.3) * k, 0.55 * k)
  for (const x of [-1.75, 1.75]) grade = uniao(grade, barra(x * k, (vy - 3.4) * k, x * k, (vy + 3.4) * k, 0.55 * k))
  deMetal(c, cena, dentroDe(grade, vigia), 44407, { bisel: 0.2 * k, projeta: { dist: 0.4 * k, forca: 0.34 } })
  deMetal(c, cena, menos(elipse(0, vy * k, (vr + 1) * k, (vr + 0.9) * k), vigia), 44408, { bisel: 0.6 * k, projeta: { dist: 0.6 * k, forca: 0.3 } })
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * 2 * Math.PI + 0.26
    rebite(c, cena, Math.cos(a) * (vr + 0.5), vy + Math.sin(a) * (vr + 0.45), 0.3, 44410 + i)
  }
  deMetal(c, cena, capsula(0, (cy - r + 0.4) * k, 0, (cy - r - 1.2) * k, 0.65 * k), 44420, { bisel: 0.3 * k })
  deMetal(c, cena, elipse(0, (cy - r - 1.6) * k, 1.4 * k, 0.8 * k), 44421, { bisel: 0.5 * k, tom: 1.12 })
}

/** A VAPOR: o guarda pesado de chapa, de pé no chão, com a chaminé atrás do ombro. */
const montarAVapor: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  const P = c.peca
  cena.corDoPiso = ESCURO_DO_BONECO
  cena.sombras.push(contato(elipse(0, 25 * k, 12.6 * k, 2.6 * k), 0.36))
  // A chaminé atrás do ombro direito: o cano, a fuligem e a boca escura.
  deMetal(c, cena, capsula(7.6 * k, -9.6 * k, 8.4 * k, -21.4 * k, 1.8 * k), 44200, { bisel: 0.9 * k, tom: 0.86, eixo: QUARTO })
  cena.partes.push(P(capsula(8.3 * k, -18.6 * k, 8.4 * k, -21.4 * k, 1.8 * k), FULIGEM, { bisel: 0, contorno: 0, alfa: 0.3, suave: 0.6 * k, semente: 44201 }))
  deMetal(c, cena, elipse(8.4 * k, -21.6 * k, 2.5 * k, 1 * k), 44202, { bisel: 0.4 * k, tom: 1.06 })
  cena.partes.push(P(elipse(8.4 * k, -21.7 * k, 1.6 * k, 0.55 * k), FUNDO, { bisel: 0, contorno: 0, semente: 44203 }))
  // As pernas: coxa, joelho, canela com o pistão por fora e a bota de chapa.
  for (const lado of [-1, 1]) {
    const x = lado * 4.6
    membro(c, cena, x, 9.4, x, 13.8, 2.3, 44210 + lado)
    membro(c, cena, x, 14.8, x, 20.6, 2.1, 44212 + lado)
    const xp = x + lado * 2.7
    deMetal(c, cena, capsula(xp * k, 14.4 * k, xp * k, 17.8 * k, 0.95 * k), 44214 + lado, { bisel: 0.5 * k, eixo: QUARTO })
    deMetal(c, cena, capsula(xp * k, 17.8 * k, (xp - lado * 0.2) * k, 21 * k, 0.45 * k), 44216 + lado, { bisel: 0.2 * k, tom: 1.16 })
    junta(c, cena, x, 14.2, 2.4, 44218 + lado * 2)
    doCorpo(c, cena, caixa((x - 3.2) * k, 20.4 * k, (x + 3.2) * k, 24.8 * k, 1.4 * k), 0, 44224 + lado, { tom: 0.78, projeta: { dist: 0.5 * k, forca: 0.3 } })
    doCorpo(c, cena, caixa((x - 3.5) * k, 23.9 * k, (x + 3.5) * k, 25.2 * k, 0.5 * k), 0, 44226 + lado, { tom: 0.66 })
    for (const dx of [-1, 1]) rebite(c, cena, x + dx * 1.8, 21.6, 0.36, 44230 + lado * 3 + dx)
  }
  // O quadril de chapa com o cinto.
  doCorpo(c, cena, caixa(-7.2 * k, 5 * k, 7.2 * k, 9.8 * k, 2.2 * k), 0, 44240, { tom: 0.86, textura: texTambor(c, 0, 7.2 * k) })
  deMetal(c, cena, caixa(-7.4 * k, 4.8 * k, 7.4 * k, 6.1 * k, 0.5 * k), 44241, { bisel: 0.4 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  peitoDeCaldeira(c, cena)
  deMetal(c, cena, elipse(0, -11.6 * k, 5.4 * k, 1.8 * k), 44250, { bisel: 0.6 * k, projeta: { dist: 0.6 * k, forca: 0.3 } })
  // Os braços: a ombreira, o braço com o pistão na frente, o cotovelo, a manopla e a garra de três dedos.
  for (const lado of [-1, 1]) {
    const s = lado
    doCorpo(c, cena, elipse(s * 9.8 * k, -8.6 * k, 3.8 * k, 3.3 * k), 0, 44260 + s, { bisel: 1.6 * k, tom: 1.02, textura: texBojo(c, s * 9.8 * k, -8.6 * k, 3.8 * k), projeta: { dist: 0.7 * k, forca: 0.32 } })
    for (const dx of [-1, 1]) rebite(c, cena, s * 9.8 + dx * 1.6, -9.6, 0.34, 44264 + s * 3 + dx)
    membro(c, cena, s * 10.8, -5.8, s * 11.8, 0.2, 2.1, 44270 + s)
    deMetal(c, cena, capsula(s * 10.3 * k, -5.4 * k, s * 10.7 * k, -2.4 * k, 0.9 * k), 44272 + s, { bisel: 0.5 * k, eixo: QUARTO })
    deMetal(c, cena, capsula(s * 10.7 * k, -2.4 * k, s * 11 * k, 0.4 * k, 0.42 * k), 44274 + s, { bisel: 0.2 * k, tom: 1.16 })
    junta(c, cena, s * 11.9, 0.7, 2.1, 44276 + s * 2)
    membro(c, cena, s * 11.9, 1.6, s * 11.6, 7.4, 2.5, 44280 + s)
    deMetal(c, cena, elipse(s * 11.6 * k, 7.8 * k, 2.6 * k, 0.9 * k), 44282 + s, { bisel: 0.4 * k })
    const x = s * 11.6
    let garra: Forma = elipse(x * k, 9 * k, 2 * k, 1.4 * k)
    for (const [d0, d1, y1] of [[-1.4, -1.9, 12], [0, 0, 12.6], [1.4, 1.9, 12]] as const) garra = uniao(garra, capsula((x + d0) * k, 9.4 * k, (x + d1) * k, y1 * k, 0.7 * k))
    deMetal(c, cena, garra, 44284 + s, { bisel: 0.6 * k, projeta: { dist: 0.5 * k, forca: 0.3 } })
  }
  elmo(c, cena)
}

/** DESMONTADO: o monte no chão (o peito deitado, a cabeça, o chapéu, um braço, as engrenagens e as molas). */
const montarDesmontado: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  const P = c.peca
  cena.corDoPiso = ESCURO_DO_BONECO
  cena.sombras.push(contato(elipse(-1 * k, 23.2 * k, 23 * k, 4 * k), 0.32))
  // O peito deitado, um nada inclinado: o barril de lado com os aros de pé, a gola aberta e a janela trincada.
  const [tx, ty, ta] = [-5.8, 15.8, (-8 * Math.PI) / 180]
  const canto = (lx: number, ly: number): Ponto => {
    const [x, y] = girado(tx, ty, ta, lx, ly)
    return [x * k, y * k]
  }
  const peito = poligono([canto(-7.6, -5), canto(7.6, -5), canto(7.6, 5), canto(-7.6, 5)])
  const peitoRedondo: Forma = { b: [peito.b[0] - 1.4 * k, peito.b[1] - 1.4 * k, peito.b[2] + 1.4 * k, peito.b[3] + 1.4 * k], d: (x, y) => peito.d(x, y) - 1.4 * k }
  cena.sombras.push(contato(peitoRedondo, 0.3))
  chaveDeCorda(c, cena, tx - 6.2, ty - 4.6, (-125 * Math.PI) / 180, 44500)
  doCorpo(c, cena, peitoRedondo, ta, 44510, { bisel: 1.6 * k, tom: 0.96, projeta: { dist: 0.8 * k, forca: 0.32 } })
  for (const [i, lx] of [-5.4, 5.4].entries()) {
    const [a0, a1] = [canto(lx, -7), canto(lx, 7)]
    deMetal(c, cena, dentroDe(barra(a0[0], a0[1], a1[0], a1[1], 1.3 * k), peitoRedondo), 44512 + i, { bisel: 0.4 * k, projeta: { dist: 0.5 * k, forca: 0.28 } })
  }
  janelaDoPeito(c, cena, tx - 0.4, ty + 0.2, 3, true, 44520)
  // A gola na ponta do pescoço (o oco escuro, o aro de metal) e a mola que salta dele.
  const [gx, gy] = canto(9.2, 0)
  cena.partes.push(P(elipseGirada(gx, gy, 1.3 * k, 4.2 * k, ta), FUNDO, { bisel: 0, contorno: 0.2, semente: 44530 }))
  deMetal(c, cena, menos(elipseGirada(gx, gy, 1.9 * k, 4.8 * k, ta), elipseGirada(gx, gy, 1.2 * k, 4 * k, ta)), 44531, { bisel: 0.4 * k })
  cena.partes.push(P(mola(gx - 0.2 * k, gy - 1 * k, 7.4 * k, 4.6 * k, 5, 1.2 * k, 0.36 * k), MOLA, { tabua: 0, bisel: 0.3 * k, tom: 1.04, metal: 0.55, contorno: 0.28, projeta: { dist: 0.5 * k, forca: 0.3 }, semente: 44532 }))
  deMetal(c, cena, rodinha(7.6 * k, 3.8 * k, 1.6 * k, 7, 0.3), 44533, { bisel: 0.4 * k })
  // A cabeça solta de lado, com o olho direito trincado, e o chapeuzinho caído mais adiante.
  cabeca(c, cena, 12.6, 19.2, 0.55, true, 44540)
  chapeu(c, cena, 21.4, 21.8, 1.25, 44560)
  // O braço no chão, na frente do monte: a bola do ombro, o braço, o cotovelo, o antebraço e a mão.
  cena.sombras.push(contato(capsula(-20.6 * k, 23.4 * k, -3.4 * k, 23.8 * k, 1.8 * k), 0.3))
  junta(c, cena, -20.6, 22.6, 2.1, 44570)
  membro(c, cena, -19.2, 23.2, -12.4, 24.3, 1.7, 44572)
  junta(c, cena, -11.8, 24.3, 1.6, 44573)
  membro(c, cena, -11.3, 24.3, -4.8, 23.3, 1.55, 44575)
  deMetal(c, cena, uniao(elipse(-3.4 * k, 23 * k, 1.8 * k, 1.5 * k), capsula(-3.8 * k, 21.8 * k, -2.6 * k, 21 * k, 0.55 * k)), 44576, { bisel: 0.7 * k })
  // O miúdo espalhado: três engrenagens, uma mola deitada e os parafusos.
  for (const [i, [x, y, r, d]] of ([[5.8, 24.2, 2.3, 9], [-24.4, 25, 1.4, 7], [17.6, 25.6, 1.2, 7]] as const).entries()) {
    const roda = rodinha(x * k, y * k, r * k, d, hash(i, 4450, 1) * 2)
    cena.sombras.push(contato(roda, 0.3))
    deMetal(c, cena, roda, 44580 + i, { bisel: 0.4 * k, tom: 0.96 + 0.1 * i })
  }
  cena.partes.push(P(mola(-26.8 * k, 21.8 * k, -22.4 * k, 21.4 * k, 4, 0.9 * k, 0.3 * k), MOLA, { tabua: 0, bisel: 0.3 * k, tom: 0.96, metal: 0.5, contorno: 0.28, semente: 44590 }))
  for (const [i, [x, y]] of ([[1.4, 26.2], [-15.6, 26], [9.6, 25.9]] as const).entries()) deMetal(c, cena, elipse(x * k, y * k, 0.7 * k, 0.55 * k), 44595 + i, { bisel: 0.4 * k, tom: 0.9 })
}

/** DE CORDA, a 1ª (a de `MONTADORES`). */
export const montarAutomato: MontarMovel = montarDeCorda
/** A VAPOR: o guarda de chapa com o peito de caldeira e a chaminé. */
export const montarAutomatoAVapor: MontarMovel = montarAVapor
/** DESMONTADO: o monte no chão. */
export const montarAutomatoDesmontado: MontarMovel = montarDesmontado
