/**
 * PAINEL DE VÁLVULAS de casa de máquinas, de pé, visto de frente (lote L10 do plano de arte por tema, 28/11/2026,
 * `docs/design/arte-temas/PLANO.md`; temas Steampunk, fábrica, navio e Torre do relógio).
 *
 * A CHAPA de ferro rebitada em dois panos (a emenda no meio), de pé em dois pés curtos; os TRÊS MANÔMETROS no alto (o
 * aro de latão, o esmalte, a faixa vinho e o ponteiro de cada um num ponto), cada um no seu cano curto; o CANO MESTRE
 * de cobre atravessando o painel com os flanges, o cotovelo da esquerda descendo para o chão e o de baixo subindo pela
 * direita e saindo pelo alto, com a válvula de alívio; os dois REGISTROS de volante vermelho no cano mestre; a ALAVANCA
 * de faca no setor de dentes, à direita; a PLAQUINHA de latão no pé do painel.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`): de cima, um painel é uma risca de chapa; o que diz "painel de
 * válvulas" é a frente com os manômetros e os volantes. Não mexe (sem versões).
 *
 * O desenho é feito em 112 x 56 px (2 x 1 casas) e escala inteiro com o menor lado, centrado. Materiais: `painel` (a
 * chapa, os pés e o setor), `canos` (os canos, os cotovelos e os flanges) e `ferragens` (os aros, as válvulas, a
 * alavanca e a plaquinha). O esmalte, a tinta dos volantes e a gravação são fixos.
 */
import type { Rgb } from '../../ruido'
import { anel, barra, cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'

const LARGURA_DO_DESENHO = 112
const ALTURA_DO_DESENHO = 56
const GRAUS = Math.PI / 180

/** A chapa (px do desenho), o cano mestre (y), o cano de baixo (y) e os manômetros (x, ponteiro em graus). */
const CHAPA = { oeste: -50, leste: 50, norte: -25, sul: 18 } as const
const CANO_MESTRE_Y = 3
const CANO_DE_BAIXO_Y = 10.5
const MANOMETROS: readonly (readonly [number, number])[] = [[-34, -40], [-14, 25], [6, -5]]
const MANOMETRO_Y = -13
const MANOMETRO_RAIO = 6.6

const ESMALTE: MaterialDaPeca = { classe: 'liso', rgb: [0xe2, 0xd9, 0xc2] }
const TINTA: MaterialDaPeca = { classe: 'metal', rgb: [0x33, 0x2f, 0x2c] }
const FAIXA_VINHO: MaterialDaPeca = { classe: 'liso', rgb: [0x8a, 0x40, 0x36] }
const VOLANTE: MaterialDaPeca = { classe: 'metal', rgb: [0x86, 0x48, 0x3c] }
const OLEO: MaterialDaPeca = { classe: 'liso', rgb: [0x35, 0x31, 0x2e] }
const CABO: MaterialDaPeca = { classe: 'madeira', rgb: [0x5e, 0x48, 0x38] }
const ESCURO_DO_PAINEL: Rgb = [0x4b, 0x41, 0x39]

const DO_METAL = texturaDaClasse('metal')

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w / LARGURA_DO_DESENHO, c.h / ALTURA_DO_DESENHO)

/** A chapa: a luz de cima caindo para baixo, as manchas de uso e a escorrida embaixo de cada cano, sem listra. */
function texChapa(k: number): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (DO_METAL !== null) DO_METAL(u, v, x, y, p, s, escala)
    const t = (y / k - CHAPA.norte) / (CHAPA.sul - CHAPA.norte)
    s[3] += 0.05 - 0.09 * t
    s[3] -= Math.max(0, ruido(x * 0.09 + p.su, y * 0.14 + p.sv) - 0.4) * 0.14
  }
}

function peca(c: ContextoDoMovel, cena: Cena, forma: Forma, mat: MaterialDaPeca, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7 * k, tom: 1, metal: 0.5, contorno: 0.3, semente, ...extra }))
}

function rebite(c: ContextoDoMovel, cena: Cena, x: number, y: number, semente: number): void {
  const k = reguaDe(c)
  peca(c, cena, elipse(x * k, y * k, 0.75 * k, 0.75 * k), c.m.painel, semente, { bisel: 0.6 * k, tom: 1.22, metal: 0.45, contorno: 0.24 })
}

/** A chapa em dois panos com a emenda, os rebites da beira e da emenda, os pés e a plaquinha. */
function chapa(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const { oeste, leste, norte, sul } = CHAPA
  cena.sombras.push(contato(caixa((oeste + 2) * k, 22.4 * k, (leste - 2) * k, 26.4 * k, 1.6 * k), 0.36))
  for (const x of [-42, 42]) peca(c, cena, caixa((x - 4.5) * k, (sul - 1) * k, (x + 4.5) * k, 26 * k, 1 * k), c.m.painel, 48000 + x, { bisel: 0.9 * k, tom: 0.76, metal: 0.36, projeta: { dist: 0.6 * k, forca: 0.3 } })
  for (const [i, [x0, x1]] of [[oeste, 0.4], [-0.4, leste]].entries()) {
    peca(c, cena, caixa(x0 * k, norte * k, x1 * k, sul * k, 2.4 * k), c.m.painel, 48010 + i, { bisel: 1.4 * k, tom: 0.9, metal: 0.4, textura: texChapa(k), projeta: { dist: 0.9 * k, forca: 0.32 } })
  }
  for (let x = oeste + 3.4; x <= leste - 3; x += 7.2) for (const y of [norte + 3, sul - 3]) rebite(c, cena, x, y, 48020 + Math.round(x * 3 + y))
  for (let y = norte + 9.8; y <= sul - 6; y += 7) for (const x of [oeste + 3.4, -2.2, 2.2, leste - 3.4]) rebite(c, cena, x, y, 48200 + Math.round(x * 3 + y))
  // A plaquinha de latão no pé do painel, com dois parafusos e as linhas gravadas.
  peca(c, cena, caixa(-10 * k, 13 * k, 10 * k, 16.6 * k, 0.6 * k), c.m.ferragens, 48300, { bisel: 0.5 * k, tom: 1.04, metal: 0.55, projeta: { dist: 0.5 * k, forca: 0.3 } })
  for (const x of [-8.6, 8.6]) peca(c, cena, elipse(x * k, 14.8 * k, 0.55 * k, 0.55 * k), c.m.ferragens, 48301 + x, { bisel: 0.4 * k, tom: 0.84 })
  for (const [y, meia] of [[14.1, 5.6], [15.5, 3.8]]) cena.partes.push(c.peca(capsula(-meia * k, y * k, meia * k, y * k, 0.28 * k), TINTA, { bisel: 0, contorno: 0, alfa: 0.5, semente: 48303 + y }))
}

/** Os canos de cobre: o mestre com os flanges e o cotovelo para o chão; o de baixo que sobe pela direita e sai no alto. */
function canos(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const P = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([x, y]) => [x * k, y * k] as const)
  const opcoes: Partial<OpcoesDaPeca> = { bisel: 1.3 * k, tom: 0.96, metal: 0.55, projeta: { dist: 1.2 * k, forca: 0.36, suave: 0.6 * k } }
  // A mancha de óleo no pé da chapa, embaixo do cotovelo e do registro.
  cena.partes.push(c.peca(elipse(-50 * k, 25 * k, 6 * k, 1.8 * k), OLEO, { bisel: 0, contorno: 0, alfa: 0.35, suave: 1.2 * k, semente: 48400 }))
  peca(c, cena, cadeia(P([[55, CANO_MESTRE_Y], [-51, CANO_MESTRE_Y], [-51, 26.4]]), 2.5 * k), c.m.canos, 48401, { ...opcoes, eixo: 0 })
  peca(c, cena, cadeia(P([[-24, CANO_DE_BAIXO_Y], [46, CANO_DE_BAIXO_Y], [46, -28]]), 2 * k), c.m.canos, 48402, { ...opcoes, eixo: 0 })
  // Os flanges (anéis de parafusos) do mestre, do de baixo e dos cotovelos.
  const flanges: readonly (readonly [number, number, boolean])[] = [[-38, CANO_MESTRE_Y, true], [16, CANO_MESTRE_Y, true], [-51, 14, false], [-22.4, CANO_DE_BAIXO_Y, true], [46, -6, false], [30, CANO_DE_BAIXO_Y, true]]
  for (const [i, [x, y, dePe]] of flanges.entries()) {
    const forma = dePe ? caixa((x - 1.2) * k, (y - 3.8) * k, (x + 1.2) * k, (y + 3.8) * k, 0.5 * k) : caixa((x - 3.8) * k, (y - 1.2) * k, (x + 3.8) * k, (y + 1.2) * k, 0.5 * k)
    peca(c, cena, forma, c.m.canos, 48410 + i, { bisel: 0.6 * k, tom: 1.08, metal: 0.55, projeta: { dist: 0.7 * k, forca: 0.32 } })
  }
  // A válvula de alívio no cano que sai pelo alto: o corpo, a mola e o botão.
  peca(c, cena, caixa(42.4 * k, -20.5 * k, 49.6 * k, -16.5 * k, 1 * k), c.m.ferragens, 48420, { bisel: 0.7 * k, tom: 1.02, metal: 0.55, projeta: { dist: 0.6 * k, forca: 0.3 } })
  peca(c, cena, capsula(49.6 * k, -18.5 * k, 53.4 * k, -18.5 * k, 1 * k), c.m.ferragens, 48421, { bisel: 0.5 * k, tom: 0.96, metal: 0.55 })
  peca(c, cena, elipse(54 * k, -18.5 * k, 1.3 * k, 1.5 * k), c.m.ferragens, 48422, { bisel: 0.6 * k, tom: 1.14, metal: 0.6 })
}

/** Um manômetro no cano curto: o aro de latão, o esmalte, os riscos, a faixa vinho, o ponteiro e o botão do meio. */
function manometro(c: ContextoDoMovel, cena: Cena, x: number, graus: number, semente: number): void {
  const k = reguaDe(c)
  const [mx, my, r] = [x * k, MANOMETRO_Y * k, MANOMETRO_RAIO * k]
  peca(c, cena, capsula(mx, my, mx, (CANO_MESTRE_Y - 1) * k, 1.3 * k), c.m.canos, semente, { bisel: 0.6 * k, tom: 0.96, metal: 0.55, eixo: QUARTO })
  peca(c, cena, elipse(mx, (MANOMETRO_Y + 7.6) * k, 2 * k, 1.1 * k), c.m.ferragens, semente + 1, { bisel: 0.5 * k, tom: 1.02, metal: 0.55 })
  peca(c, cena, elipse(mx, my, r + 1.5 * k, r + 1.5 * k), c.m.ferragens, semente + 2, { bisel: 1.2 * k, tom: 1.04, metal: 0.6, projeta: { dist: 1 * k, forca: 0.34 } })
  const face = elipse(mx, my, r, r)
  cena.partes.push(c.peca(face, ESMALTE, { tabua: 0, bisel: 0.4 * k, contorno: 0.2, recesso: { k: 0.9 * k, forca: 0.24 }, semente: semente + 3 }))
  // Os riscos: nove, num arco de 270° com a boca para baixo.
  let riscos: Forma | null = null
  for (let i = 0; i <= 8; i += 1) {
    const a = (135 + i * (270 / 8)) * GRAUS
    const risco = barra(mx + Math.cos(a) * r * 0.66, my + Math.sin(a) * r * 0.66, mx + Math.cos(a) * r * 0.86, my + Math.sin(a) * r * 0.86, 0.45 * k)
    riscos = riscos === null ? risco : uniao(riscos, risco)
  }
  if (riscos !== null) cena.partes.push(c.peca(riscos, TINTA, { bisel: 0, contorno: 0, alfa: 0.75, semente: semente + 4 }))
  const arco: Ponto[] = []
  for (let i = 0; i <= 6; i += 1) {
    const a = (-15 + i * 7.5) * GRAUS
    arco.push([mx + Math.cos(a) * r * 0.76, my + Math.sin(a) * r * 0.76])
  }
  cena.partes.push(c.peca(cadeia(arco, 0.5 * k), FAIXA_VINHO, { bisel: 0, contorno: 0, alfa: 0.85, semente: semente + 5 }))
  const a = (graus - 90) * GRAUS
  cena.partes.push(c.peca(poligono([[mx + Math.cos(a + QUARTO) * 0.6 * k, my + Math.sin(a + QUARTO) * 0.6 * k], [mx + Math.cos(a) * r * 0.86, my + Math.sin(a) * r * 0.86], [mx - Math.cos(a + QUARTO) * 0.6 * k, my - Math.sin(a + QUARTO) * 0.6 * k], [mx - Math.cos(a) * r * 0.24, my - Math.sin(a) * r * 0.24]]), TINTA, { bisel: 0, contorno: 0, projeta: { dist: 0.5 * k, forca: 0.26 }, semente: semente + 6 }))
  peca(c, cena, elipse(mx, my, 0.9 * k, 0.9 * k), c.m.ferragens, semente + 7, { bisel: 0.5 * k, tom: 1.16, metal: 0.6 })
  // O brilho do vidro, ralo, no alto à esquerda.
  cena.partes.push(c.peca(menos(elipse(mx - 1 * k, my - 1 * k, r * 0.8, r * 0.8), elipse(mx + 0.4 * k, my + 0.4 * k, r * 0.84, r * 0.84)), ESMALTE, { bisel: 0, contorno: 0, alfa: 0.5, tom: 1.2, semente: semente + 8 }))
}

/** Um registro no cano mestre: o corpo da válvula, a haste e o volante vermelho de cinco raios, de frente. */
function registro(c: ContextoDoMovel, cena: Cena, x: number, semente: number): void {
  const k = reguaDe(c)
  const [vx, vy] = [x * k, CANO_MESTRE_Y * k]
  peca(c, cena, caixa(vx - 3.6 * k, vy - 3.4 * k, vx + 3.6 * k, vy + 3.4 * k, 1.6 * k), c.m.ferragens, semente, { bisel: 1 * k, tom: 0.98, metal: 0.55, projeta: { dist: 0.8 * k, forca: 0.32 } })
  let volante: Forma = anel(vx, vy, 5.6 * k, 5.6 * k, 4.3 * k, 4.3 * k)
  for (let i = 0; i < 5; i += 1) {
    const a = (-90 + i * 72) * GRAUS
    volante = uniao(volante, barra(vx, vy, vx + Math.cos(a) * 4.8 * k, vy + Math.sin(a) * 4.8 * k, 0.9 * k))
  }
  cena.partes.push(c.peca(volante, VOLANTE, { tabua: 0, bisel: 0.6 * k, tom: 1, metal: 0.3, contorno: 0.3, projeta: { dist: 1.2 * k, forca: 0.36, suave: 0.6 * k }, semente: semente + 1 }))
  peca(c, cena, elipse(vx, vy, 1.5 * k, 1.5 * k), c.m.ferragens, semente + 2, { bisel: 0.8 * k, tom: 1.12, metal: 0.6 })
}

/** A alavanca de faca no setor de dentes: o setor de chapa, o pino, a lâmina de latão e o cabo de madeira. */
function alavanca(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const [px, py] = [30 * k, 5.5 * k]
  const setor: Ponto[] = []
  for (let i = 0; i <= 8; i += 1) {
    const a = (-150 + i * 12.5) * GRAUS
    const r = (i % 2 === 0 ? 11.8 : 11) * k
    setor.push([px + Math.cos(a) * r, py + Math.sin(a) * r])
  }
  setor.push([px, py + 2 * k])
  peca(c, cena, poligono(setor), c.m.painel, 48500, { bisel: 0.7 * k, tom: 1.02, metal: 0.42, projeta: { dist: 0.8 * k, forca: 0.32 } })
  const a = -112 * GRAUS
  const [hx, hy] = [px + Math.cos(a) * 14 * k, py + Math.sin(a) * 14 * k]
  peca(c, cena, barra(px, py, hx, hy, 1.6 * k), c.m.ferragens, 48501, { bisel: 0.5 * k, tom: 1.04, metal: 0.58, projeta: { dist: 1 * k, forca: 0.34 } })
  const [cx, cy] = [px + Math.cos(a) * 19.4 * k, py + Math.sin(a) * 19.4 * k]
  cena.partes.push(c.peca(capsula(hx, hy, cx, cy, 1.5 * k), CABO, { tabua: 0, eixo: a, bisel: 1 * k, tom: 1, contorno: 0.3, projeta: { dist: 1 * k, forca: 0.34 }, semente: 48502 }))
  peca(c, cena, elipse(px, py, 2 * k, 2 * k), c.m.ferragens, 48503, { bisel: 1 * k, tom: 1.1, metal: 0.6 })
}

/** O painel inteiro (sem versões). */
export const montarPainelDeValvulas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_PAINEL
  chapa(c, cena)
  canos(c, cena)
  for (const [i, [x, graus]] of MANOMETROS.entries()) manometro(c, cena, x, graus, 48600 + i * 10)
  for (const [i, x] of [-24, -4].entries()) registro(c, cena, x, 48700 + i * 5)
  alavanca(c, cena)
}
