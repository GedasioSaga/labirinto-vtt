/**
 * CELA MODERNA vista de cima (lote M1 da Cidade viva, 28/12/2026): a da delegacia de hoje, de duas casas por duas. O chão de
 * cimento liso com o ralo, as grades de barra pintada nos quatro lados e a PORTA DE CORRER na metade direita da frente. Dentro:
 * o beliche de aço preso na parede do fundo, com a escadinha, e o vaso com pia de inox no canto. A fileira da frente fica livre
 * para a ficha.
 *
 * Como lê de longe: um quadrado cinza cercado de pontinhos, com a cama no fundo. A `celaComGrade` é a de masmorra. ABRE de
 * verdade: o que barra está em `regras/abreEFecha/tabela.ts`, e a folha que anda, em `pixi/passagens/` (as medidas de lá são as
 * daqui, em fração da peça). Materiais: `grade` e `estofado` (o cobertor).
 */
import { CROMADO, GRAFITE, naMedida, RENTE, SOB_A_COISA, SOB_A_FOLHA } from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { INOX, texEscovado } from './apoioDoNecroterio'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, menos, uniao, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena } from './motor'
import { comMeioEm } from './varalDeBandeirinhas'

const PEGADA: Ponto = [2 * G, 2 * G]
const ALTURA_DA_GRADE = 1.15 * G
/** Onde corre a grade, em fração da meia pegada: o fixo por fora e a porta por dentro dele. */
const GRADE = 0.955
const TRILHO_DA_PORTA = 0.912
/** A porta fechada, em fração da meia largura; aberta, ela anda isto para a esquerda. */
const PORTA = { de: 0.04, ate: 0.96 } as const
export const PERCURSO_DA_PORTA = PORTA.ate - PORTA.de
const MEIA_BARRA = 1.6
/** A porta mais clara que a grade parada: é ela que diz por onde se sai. */
const TOM_DA_PORTA = 1.2
/** Uma barra a cada tanto (px): menos que na masmorra, que a cela é de hoje e o desenho sai mais rápido. */
const PASSO_DAS_BARRAS = 11.5
const MEIO_TRILHO = 1.8

/** Um lanço de grade de `de` a `ate`: as barras em pé, os montantes das pontas e a travessa do alto. */
function porGrade(c: ContextoDoMovel, cena: Cena, de: Ponto, ate: Ponto, sem: number, montantes = true, tom = 1): void {
  const comprido = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  const n = Math.max(2, Math.round(comprido / PASSO_DAS_BARRAS))
  const ponto = (t: number): Ponto => [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t]
  const deitada = Math.abs(ate[0] - de[0]) > Math.abs(ate[1] - de[1])
  for (let i = 0; i <= n; i += 1) {
    const ponta = i === 0 || i === n
    if (ponta && !montantes) continue
    const [x, y] = ponto(i / n)
    const r = ponta ? MEIA_BARRA * 1.5 : MEIA_BARRA
    const barra = ponta ? caixa(x - r, y - r, x + r, y + r, 0.4) : elipse(x, y, r, r)
    cena.sombras.push({ forma: barra, z: ALTURA_DA_GRADE, suave: 1.1, forca: 0.28 })
    cena.partes.push(c.peca(barra, c.m.grade, { tabua: 0, bisel: r * 0.9, contorno: 0.32, metal: 0.3, semente: sem + 1 }))
  }
  const [x0, y0] = de
  const [x1, y1] = ate
  const trilho = deitada ? caixa(x0, y0 - MEIO_TRILHO, x1, y1 + MEIO_TRILHO, 0.5) : caixa(x0 - MEIO_TRILHO, y0, x1 + MEIO_TRILHO, y1, 0.5)
  cena.sombras.push({ forma: trilho, z: ALTURA_DA_GRADE, solta: true, suave: 2, forca: 0.2 })
  // O meio da caixa num vão entre duas barras: é ele que diz à 3/4 que a travessa sobe com o trilho, e não com a barra.
  const [mx, my] = ponto(0.5 + (n % 2 === 0 ? 0.5 / n : 0))
  cena.partes.push(c.peca(comMeioEm(trilho, mx, my), c.m.grade, { tabua: 0, bisel: 1.1, contorno: 0.34, metal: 0.3, tom, semente: sem + 2, projeta: { dist: 1.6, forca: 0.3, suave: 1.4 } }))
  // A solda de cada barra na travessa: são os pontinhos que, de cima, dizem que aquilo é grade.
  const cabecas = Array.from({ length: n + 1 }, (_, i) => ponto(i / n)).map(([x, y]) => elipse(x, y, 0.95, 0.95)).reduce(uniao)
  cena.partes.push(c.peca(comMeioEm(cabecas, mx, my), c.m.grade, { tabua: 0, bisel: 0.9, contorno: 0.36, tom: 1.18, metal: 0.4, semente: sem + 3 }))
}

/** A sombra da grade da esquerda no cimento: o chão da cela tapa a que o motor deita no chão do mapa. */
function porSombraDaGrade(c: ContextoDoMovel, cena: Cena, x: number, [y0, y1]: Ponto): void {
  const [sx, sy] = [SOMBRA_X * ALTURA_DA_GRADE, SOMBRA_Y * ALTURA_DA_GRADE]
  const n = Math.max(2, Math.round((y1 - y0) / PASSO_DAS_BARRAS))
  const riscos = Array.from({ length: n - 1 }, (_, i) => y0 + ((y1 - y0) * (i + 1)) / n).filter((y) => y > 2 && y + sy < y1 - 2).map((y) => capsula(x, y, x + sx, y + sy, 1.1))
  if (riscos.length > 0) cena.partes.push(c.peca(riscos.reduce(uniao), liso(ESCURO_NEUTRO), { ...RENTE, alfa: 0.2, suave: 1.2, semente: 6 }))
}

/** O beliche: a cama de cima, com o colchão, o travesseiro e o cobertor dobrado no pé, e a escadinha na frente. */
function porBeliche(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: readonly [number, number, number, number]): void {
  const P = c.peca
  const L = cena.partes
  const estrado = caixa(x0, y0, x1, y1, 1.4)
  const alto = 0.72 * G
  cena.sombras.push(contato(estrado, 0.26), { forma: estrado, z: alto, solta: true })
  for (const [x, y] of [[x0 + 1.4, y0 + 1.4], [x1 - 1.4, y0 + 1.4], [x0 + 1.4, y1 - 1.4], [x1 - 1.4, y1 - 1.4]] as const) cena.sombras.push({ forma: caixa(x - 1.2, y - 1.2, x + 1.2, y + 1.2), z: alto - 0.5, forca: 0.1 })
  // A cama de baixo, que a 3/4 mostra no vão.
  const debaixo = caixa(x0 + 1, y0 + 2, x1 - 1, y1 - 0.6, 1.4)
  cena.sombras.push({ forma: debaixo, z: 0.24 * G, solta: true, forca: 0 })
  L.push(
    P(estrado, c.m.grade, { tabua: 0, bisel: 1.2, contorno: 0.34, metal: 0.24, semente: 20 }),
    P(caixa(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 2.4), { classe: 'tecido', fio: 'linho', rgb: [0xc2, 0xc4, 0xbe] }, { bisel: 2, ruga: 0.8, contorno: 0.26, semente: 21 }),
    P(caixa(x0 + 4, y0 + 5, x0 + 15, y1 - 5, 3.2), { classe: 'tecido', fio: 'linho', rgb: [0xd8, 0xd8, 0xd0] }, { bisel: 2.6, ruga: 1, contorno: 0.24, semente: 22, projeta: SOB_A_COISA }),
    P(caixa(x1 - 26, y0 + 2.6, x1 - 3, y1 - 2.6, 1.8), c.m.estofado, { bisel: 1.8, ruga: 1.2, contorno: 0.3, semente: 23, projeta: SOB_A_FOLHA }),
    P(caixa(x1 - 26, y0 + 2.6, x1 - 20.6, y1 - 2.6, 1.6), c.m.estofado, { bisel: 1.4, contorno: 0.2, tom: 1.08, semente: 24 }),
  )
  // A escadinha presa na beira.
  const xe = x0 + 24
  for (const x of [xe - 4, xe + 4]) {
    const montante = caixa(x - 0.7, y1 - 0.4, x + 0.7, y1 + 1.6, 0.4)
    cena.sombras.push({ forma: montante, z: alto + 2, forca: 0.16 })
    L.push(P(montante, CROMADO, { tabua: 0, bisel: 0.5, contorno: 0.34, semente: 26 }))
  }
  for (const z of [0.3, 0.62, 0.94]) {
    const degrau = caixa(xe - 4, y1 + 0.3, xe + 4, y1 + 1.3, 0.3)
    cena.sombras.push({ forma: degrau, z: alto * z, solta: true, forca: 0 })
    L.push(P(degrau, CROMADO, { tabua: 0, bisel: 0.4, contorno: 0.32, semente: 27 }))
  }
}

/** O vaso com pia de aço, numa peça só: a cuba atrás, com o botão, e o vaso sem tampa na frente. */
function porVasoComPia(c: ContextoDoMovel, cena: Cena, x: number, y0: number): void {
  const P = c.peca
  const aco = { tabua: 0, contorno: 0.34, metal: 0.4, textura: texEscovado } as const
  const corpo = caixa(x - 9.4, y0, x + 9.4, y0 + 17, 1.6)
  const vaso = uniao(elipse(x, y0 + 24.4, 7.8, 8.6), caixa(x - 7, y0 + 14, x + 7, y0 + 24, 2))
  cena.sombras.push(contato(corpo, 0.3), { forma: corpo, z: 0.56 * G }, contato(vaso, 0.3), { forma: vaso, z: 0.28 * G })
  cena.partes.push(
    P(vaso, INOX, { ...aco, bisel: 2, semente: 30 }),
    P(elipse(x, y0 + 25, 5, 5.8), INOX, { ...aco, bisel: 0, recesso: { k: 3.2, forca: 0.5 }, tom: 0.88, contorno: 0.26, semente: 31 }),
    P(elipse(x, y0 + 26, 2.4, 2.8), liso([0x8c, 0xa4, 0xac]), { ...RENTE, contorno: 0.2, semente: 32 }),
    P(corpo, INOX, { ...aco, bisel: 1.5, semente: 33 }),
    P(elipse(x, y0 + 10, 6.4, 5), INOX, { ...aco, bisel: 0, recesso: { k: 2.8, forca: 0.44 }, tom: 0.94, contorno: 0.26, semente: 34 }),
    P(elipse(x, y0 + 10.6, 1.1, 1), liso(GRAFITE), { ...RENTE, semente: 35 }),
    P(capsula(x, y0 + 2.2, x, y0 + 6, 0.95), CROMADO, { tabua: 0, bisel: 0.7, contorno: 0.34, semente: 36, projeta: SOB_A_COISA }),
    P(elipse(x + 5.6, y0 + 2.8, 1.2, 1.1), CROMADO, { tabua: 0, bisel: 0.6, contorno: 0.32, semente: 37 }),
  )
}

/** Tudo menos a porta: o chão, o que há dentro e as grades paradas. */
export const montarCelaModernaSemPorta: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA, (daqui, a, b) => {
    const P = c.peca
    const [X, Y] = [a * GRADE, b * GRADE]
    const chao = caixa(-a + 1, -b + 1, a - 1, b - 1, 1)
    daqui.sombras.push(contato(chao, 0.2))
    daqui.partes.push(
      P(chao, liso([0xaa, 0xa9, 0xa3]), {
        tabua: 0, bisel: 0.7, contorno: 0.24, semente: 1,
        textura: (_u, _v, x, y, _p, s) => {
          s[3] += ruido(x * 0.045, y * 0.045) * 0.09 + ruido(x * 0.4, y * 0.4) * 0.025
        },
      }),
      // A faixa pintada no pé da grade e a junta de dilatação do cimento.
      P(menos(caixa(-a + 1.6, -b + 1.6, a - 1.6, b - 1.6, 0.8), caixa(-a + 5.6, -b + 5.6, a - 5.6, b - 5.6, 0.4)), liso([0x86, 0x8c, 0x8e]), { ...RENTE, alfa: 0.55, semente: 2 }),
      P(caixa(-a + 6, 6.6, a - 6, 7.2), liso([0x78, 0x78, 0x74]), { ...RENTE, alfa: 0.4, semente: 3 }),
      P(elipse(12, 24, 3.8, 3.8), CROMADO, { tabua: 0, bisel: 0.7, contorno: 0.3, semente: 4 }),
    )
    for (let i = -1; i <= 1; i += 1) daqui.partes.push(P(capsula(12 + i * 1.9, 24 - 2.1 + Math.abs(i) * 0.7, 12 + i * 1.9, 24 + 2.1 - Math.abs(i) * 0.7, 0.45), liso(GRAFITE), { ...RENTE, semente: 5 }))
    porSombraDaGrade(c, daqui, -X, [-Y, Y])
    porBeliche(c, daqui, [-a + 6.4, -b + 6.4, Math.min(a - 32, -a + 84), -b + 44])
    porVasoComPia(c, daqui, a - 16.6, -b + 6.6)
    porGrade(c, daqui, [-X, -Y], [X, -Y], 40)
    porGrade(c, daqui, [-X, -Y], [-X, Y], 44, false)
    porGrade(c, daqui, [X, -Y], [X, Y], 48, false)
    porGrade(c, daqui, [-X, Y], [a * PORTA.de, Y], 52)
    // A canaleta escura no chão do vão: com a porta aberta é ela que se vê.
    daqui.partes.push(P(caixa(a * PORTA.de + 2, b * TRILHO_DA_PORTA - 2.4, X - 2, b * TRILHO_DA_PORTA + 2.4, 0.6), liso(GRAFITE), { ...RENTE, contorno: 0.2, semente: 55 }))
    // O trilho da porta corre a frente inteira; no batente da direita, a caixa da fechadura.
    const trilho = caixa(a * PORTA.de, Y - 1, X, Y + 1, 0.4)
    daqui.sombras.push({ forma: trilho, z: ALTURA_DA_GRADE, solta: true, suave: 2, forca: 0.16 })
    daqui.partes.push(P(trilho, c.m.grade, { tabua: 0, bisel: 0.8, contorno: 0.34, metal: 0.3, semente: 56 }))
    const batente = caixa(X - 1.7, Y - 1.7, X + 1.7, Y + 1.7, 0.4)
    daqui.sombras.push({ forma: batente, z: ALTURA_DA_GRADE + 0.5, suave: 1.1, forca: 0.28 })
    daqui.partes.push(P(batente, c.m.grade, { tabua: 0, bisel: 1.3, contorno: 0.34, metal: 0.3, semente: 57 }))
  })
}

/** A porta de correr sozinha; `aberta` = quanto dela já andou para a esquerda, de 0 a 1. */
const comPorta = (aberta: number): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA, (daqui, a, b) => {
    const y = b * TRILHO_DA_PORTA
    const anda = aberta * PERCURSO_DA_PORTA * a
    const [x0, x1] = [a * PORTA.de + 1.6 - anda, a * PORTA.ate - 1.6 - anda]
    porGrade(c, daqui, [x0, y], [x1, y], 60, true, TOM_DA_PORTA)
    // A chapa da fechadura, no lado que bate.
    const chapa = caixa(x1 - 7, y - 1.9, x1 - 1.4, y + 1.9, 0.5)
    daqui.sombras.push({ forma: chapa, z: 0.56 * G, solta: true, forca: 0 })
    daqui.partes.push(c.peca(chapa, liso(GRAFITE), { tabua: 0, bisel: 0.7, contorno: 0.3, semente: 66 }))
  })
}

export const montarPortaDaCelaModerna = comPorta(0)

export const montarCelaModerna: MontarMovel = (c, cena) => {
  montarCelaModernaSemPorta(c, cena)
  montarPortaDaCelaModerna(c, cena)
}

export const montarCelaModernaAberta: MontarMovel = (c, cena) => {
  montarCelaModernaSemPorta(c, cena)
  comPorta(1)(c, cena)
}
