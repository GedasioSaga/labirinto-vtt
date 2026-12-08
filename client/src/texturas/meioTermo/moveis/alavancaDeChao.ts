/**
 * ALAVANCA DE CHÃO (pedido do mestre de 07/12/2026; só enfeite, como a de parede). A alavanca de casa de máquinas e de
 * desvio de trilho de mina: a SAPATA de ferro parafusada no piso, a CAIXA da base em trapézio, o SETOR DENTADO em arco
 * por cima dela, o CUBO do eixo e o CABO comprido inclinado para a direita, com o PUNHO de madeira na ponta. Ao lado do
 * cabo corre a VARETA DO TRINCO, que desce do gatilho junto do punho até o dente do setor onde a alavanca está presa:
 * é ela que diz "alavanca de trilho" e não "bengala". A base, que fica no chão úmido, enferruja mais que o cabo.
 *
 * DESENHADA DE FRENTE, como o painel de válvulas (perfil `EM_PE`): de cima, uma alavanca de chão é um ponto. A sombra
 * de contato fica debaixo da sapata, com a mancha de óleo no piso.
 *
 * O desenho é feito em 56 x 56 px (1 x 1 casa) e escala inteiro com o menor lado, centrado. Materiais: `metal` (a
 * sapata, a base, o setor, o cabo e o trinco) e `punho` (a madeira do punho).
 */
import { barra, caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ESCURO_DO_FERRO, texFerroGasto } from './alavancaDeParede'

const LADO_DO_DESENHO = 56
const GRAUS = Math.PI / 180

/** O cubo do eixo (px do desenho), o setor dentado (raios e meia abertura em graus) e o cabo. */
const CUBO: Ponto = [0, 10]
const RAIO_DE_DENTRO_DO_SETOR = 10.5
const RAIO_DO_DENTE = 15
const RAIO_DO_VAO = 14
const ABERTURA_DO_SETOR = 40
/** Dentes quadrados e miúdos: com nove dentes em ponta, o setor lia como coroa ou como asa. */
const DENTES = 11
/** O cabo: o ângulo a partir do alto (positivo para a direita), onde o punho começa e acaba, e a grossura. */
const ANGULO_DO_CABO = 18
const COMECO_DO_PUNHO = 27
const FIM_DO_PUNHO = 35.5
const GROSSURA_DO_CABO = 2.5
/** A vareta do trinco: o afastamento do cabo (para a esquerda dele) e onde ela começa e acaba ao longo do cabo. */
const AFASTAMENTO_DO_TRINCO = 2.5
const PE_DO_TRINCO = 12.5
const ALTO_DO_TRINCO = 26.5
/** A sapata no piso e a linha do chão (px do desenho). */
const SAPATA = { oeste: -16, leste: 16, norte: 21.5, sul: 25.5 } as const

const OLEO: MaterialDaPeca = { classe: 'liso', rgb: [0x33, 0x2f, 0x2c] }

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

function peca(c: ContextoDoMovel, cena: Cena, forma: Forma, mat: MaterialDaPeca, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7 * k, tom: 1, metal: 0.5, contorno: 0.3, semente, ...extra }))
}

/** Um ponto ao longo do cabo (`ao` px do cubo) com `lado` px para a direita dele (negativo = esquerda), já em px. */
function aoLongoDoCabo(k: number, ao: number, lado: number): Ponto {
  const a = (ANGULO_DO_CABO - 90) * GRAUS
  const [dx, dy] = [Math.cos(a), Math.sin(a)]
  return [(CUBO[0] + dx * ao - dy * lado) * k, (CUBO[1] + dy * ao + dx * lado) * k]
}

/** O chão: a sombra de contato, a mancha de óleo e a sapata com os quatro parafusos. */
function sapata(c: ContextoDoMovel, cena: Cena, k: number): void {
  const { oeste, leste, norte, sul } = SAPATA
  // Só a beira debaixo da sapata: a sombra larga do pé é a que a 3/4 em pé junta.
  cena.sombras.push(contato(caixa((oeste + 1) * k, (sul - 1) * k, (leste + 1.5) * k, (sul + 1) * k, 1 * k), 0.3))
  cena.partes.push(c.peca(elipse(3 * k, (sul - 0.4) * k, 12 * k, 1.8 * k), OLEO, { bisel: 0, contorno: 0, alfa: 0.26, suave: 1.4 * k, semente: 51000 }))
  peca(c, cena, caixa(oeste * k, norte * k, leste * k, sul * k, 1.2 * k), c.m.metal, 51001, { bisel: 1 * k, tom: 0.8, metal: 0.4, textura: texFerroGasto(0.24, norte * k, sul * k), projeta: { dist: 0.5 * k, forca: 0.3 } })
  for (const [i, x] of [-13.4, -9.6, 9.6, 13.4].entries()) {
    peca(c, cena, elipse(x * k, (norte + 2) * k, 1.1 * k, 0.85 * k), c.m.metal, 51002 + i, { bisel: 0.6 * k, tom: 1.12, metal: 0.45, contorno: 0.24 })
  }
}

/** A caixa da base em trapézio e o setor dentado por cima dela, com o rebite do meio. */
function base(c: ContextoDoMovel, cena: Cena, k: number): void {
  const [cx, cy] = [CUBO[0] * k, CUBO[1] * k]
  // O setor: os dentes pela beira de fora, de um lado ao outro, e a volta pela beira de dentro.
  const setor: Ponto[] = []
  const trechos = DENTES * 2 - 1
  for (let i = 0; i < trechos; i += 1) {
    const r = (i % 2 === 0 ? RAIO_DO_DENTE : RAIO_DO_VAO) * k
    for (const j of [i, i + 1]) {
      const a = (-ABERTURA_DO_SETOR + (j * 2 * ABERTURA_DO_SETOR) / trechos - 90) * GRAUS
      setor.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
    }
  }
  for (let i = 6; i >= 0; i -= 1) {
    const a = (-ABERTURA_DO_SETOR + (i * 2 * ABERTURA_DO_SETOR) / 6 - 90) * GRAUS
    setor.push([cx + Math.cos(a) * RAIO_DE_DENTRO_DO_SETOR * k, cy + Math.sin(a) * RAIO_DE_DENTRO_DO_SETOR * k])
  }
  peca(c, cena, poligono(setor), c.m.metal, 51010, { bisel: 0.8 * k, tom: 0.98, metal: 0.45, textura: texFerroGasto(0.1, (CUBO[1] - RAIO_DO_DENTE) * k, CUBO[1] * k), projeta: { dist: 0.8 * k, forca: 0.32 } })
  const caixaDaBase = poligono([[-10 * k, (SAPATA.norte + 0.6) * k], [10 * k, (SAPATA.norte + 0.6) * k], [7.6 * k, 7.4 * k], [-7.6 * k, 7.4 * k]])
  peca(c, cena, caixaDaBase, c.m.metal, 51011, { bisel: 1.2 * k, tom: 0.88, metal: 0.4, textura: texFerroGasto(0.2, 7.4 * k, SAPATA.norte * k), projeta: { dist: 0.8 * k, forca: 0.32 } })
  // A tampa de inspeção na frente da caixa, com dois parafusos.
  peca(c, cena, caixa(-4.4 * k, 14.6 * k, 4.4 * k, 19.4 * k, 0.8 * k), c.m.metal, 51012, { bisel: 0.6 * k, tom: 0.96, metal: 0.42, contorno: 0.26 })
  for (const [i, x] of [-3.1, 3.1].entries()) peca(c, cena, elipse(x * k, 17 * k, 0.6 * k, 0.6 * k), c.m.metal, 51013 + i, { bisel: 0.4 * k, tom: 1.14 })
}

/** O cabo com o punho, a vareta do trinco com o gatilho e o cubo por cima de tudo. */
function cabo(c: ContextoDoMovel, cena: Cena, k: number): void {
  const [cx, cy] = [CUBO[0] * k, CUBO[1] * k]
  const a = (ANGULO_DO_CABO - 90) * GRAUS
  const [px0, py0] = aoLongoDoCabo(k, COMECO_DO_PUNHO, 0)
  const [px1, py1] = aoLongoDoCabo(k, FIM_DO_PUNHO, 0)
  // A vareta do trinco por trás do cabo, o trinco no dente do setor e o gatilho junto do punho.
  const [tx0, ty0] = aoLongoDoCabo(k, PE_DO_TRINCO, -AFASTAMENTO_DO_TRINCO)
  const [tx1, ty1] = aoLongoDoCabo(k, ALTO_DO_TRINCO, -AFASTAMENTO_DO_TRINCO)
  peca(c, cena, barra(tx0, ty0, tx1, ty1, 0.95 * k), c.m.metal, 51020, { eixo: a, bisel: 0.4 * k, tom: 0.96, metal: 0.55, projeta: { dist: 0.6 * k, forca: 0.3 } })
  const [qx0, qy0] = aoLongoDoCabo(k, PE_DO_TRINCO - 1.6, -1.4)
  const [qx1, qy1] = aoLongoDoCabo(k, PE_DO_TRINCO + 2.2, -1.4)
  peca(c, cena, barra(qx0, qy0, qx1, qy1, 2.6 * k), c.m.metal, 51021, { eixo: a, bisel: 0.6 * k, tom: 0.94, metal: 0.5, projeta: { dist: 0.6 * k, forca: 0.3 } })
  const [gx0, gy0] = aoLongoDoCabo(k, ALTO_DO_TRINCO - 0.4, -AFASTAMENTO_DO_TRINCO)
  const [gx1, gy1] = aoLongoDoCabo(k, COMECO_DO_PUNHO + 4.4, -3.6)
  peca(c, cena, capsula(gx0, gy0, gx1, gy1, 0.75 * k), c.m.metal, 51022, { bisel: 0.4 * k, tom: 1.02, metal: 0.55, projeta: { dist: 0.7 * k, forca: 0.3 } })
  // O cabo de ferro até o punho, a virola e o punho de madeira, de ponta redonda.
  peca(c, cena, barra(cx, cy, px0, py0, GROSSURA_DO_CABO * k), c.m.metal, 51023, { eixo: a, bisel: 0.9 * k, tom: 1, metal: 0.55, textura: texFerroGasto(0.03, py0, cy), projeta: { dist: 1.1 * k, forca: 0.34 } })
  cena.partes.push(c.peca(capsula(px0, py0, px1, py1, 2.25 * k), c.m.punho, { tabua: 0, eixo: a, bisel: 1.2 * k, tom: 1, contorno: 0.3, projeta: { dist: 1.1 * k, forca: 0.34, suave: 0.6 * k }, semente: 51024 }))
  const [vx0, vy0] = aoLongoDoCabo(k, COMECO_DO_PUNHO - 0.4, 0)
  const [vx1, vy1] = aoLongoDoCabo(k, COMECO_DO_PUNHO + 1.2, 0)
  peca(c, cena, barra(vx0, vy0, vx1, vy1, 3.2 * k), c.m.metal, 51025, { eixo: a, bisel: 0.5 * k, tom: 1.06, metal: 0.6 })
  // O cubo: a arruela e o pino.
  peca(c, cena, elipse(cx, cy, 3.4 * k, 3.4 * k), c.m.metal, 51026, { bisel: 1.1 * k, tom: 0.94, metal: 0.5, projeta: { dist: 0.6 * k, forca: 0.3 } })
  peca(c, cena, elipse(cx, cy, 1.4 * k, 1.4 * k), c.m.metal, 51027, { bisel: 0.6 * k, tom: 1.18, metal: 0.6 })
}

/** A alavanca de chão inteira (sem versões). */
export const montarAlavancaDeChao: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_FERRO
  sapata(c, cena, k)
  base(c, cena, k)
  cabo(c, cena, k)
}
