/**
 * ESTANTE DE BÚSSOLAS (14/12/2026, as peças de torre militar em ruína), de 3 x 0,8 casas, vista de frente: a estante
 * baixa e comprida de nogueira, com a cornija em cima, o rodapé com os dois pés embaixo e três prateleiras de nichos,
 * dez ao todo (quatro na de cima, três em cada uma das outras duas). Em cada nicho mora uma bússola DIFERENTE: a esfera
 * simples no pé torneado, a ampulheta, a pendente de corrente, a minúscula na almofada, a de três agulhas, a caixa
 * quadrada, a de bolso com a tampa aberta, a de prato e a ENORME, que ocupa dois nichos: a tábua do meio foi serrada
 * para ela caber, e os tocos ficaram presos nas divisórias. Debaixo de cada uma, a etiqueta de papel pregada na beira
 * da tábua, sem letra.
 *
 * TODAS as agulhas apontam a ponta vermelha para baixo na folha, a FRENTE da estante: com cada estante virada para o
 * meio da sala, as agulhas da sala inteira apontam para o mesmo lugar.
 *
 * DESENHADA DE FRENTE nas duas vistas (perfil `EM_PE`): de cima, um nada do alto, para a tábua de cada nicho aparecer
 * como o chão em que a bússola pousa. A luz vem de cima, à esquerda: o tampo da cornija é a faixa clara comprida, cada
 * fundo de nicho escurece embaixo da tábua de cima e junto da divisória da esquerda, e cada bússola faz sombra no fundo.
 *
 * VERSÕES: `cheia` (a 1ª, aqui) e `saqueada` (`versoes/estanteDeBussolasVersoes.ts`): seis nichos vazios, com a marca
 * limpa no pó onde a bússola ficava, a corrente da pendente rompida, uma etiqueta rasgada e outra caída por um canto,
 * cacos de vidro nas tábuas e no chão; sobraram a enorme (pesada demais, com o vidro em estrela), a minúscula (ninguém
 * viu) e a de prato.
 *
 * MATERIAIS: `madeira` (a estante, os pratos da ampulheta e a caixa quadrada) e `metal` (o latão das bússolas, das
 * quinas e das tachinhas). O vidro, as agulhas, o papel, o veludo e a água têm cor própria. ESCALA: o desenho é feito em
 * 168 x 44,8 (56 por casa) e cresce inteiro com o lado mais justo, centrado.
 */
import { hash, type Rgb } from '../../ruido'
import { batida, naEscala, por, tingir as porTom, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import type { MontarMovel } from './contexto'
import {
  ampulheta, cacos, caixaQuadrada, correnteRompida, deBolso, dePrato, esferaSimples, etiqueta, gigante, latao, madeira, marcaNoPo,
  minuscula, pendente, tresAgulhas, type Etiqueta, type TonsDaEstante,
} from './doEstanteDeBussolas/bussolas'
import { caixa, dentroDe, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido } from './motor'
import { pisoDaCor, suave, tingir } from './pedraDeMuralha'

// ---------- as medidas (px do desenho: 56 por casa; origem no meio da pegada, y para baixo) ----------

const LARGURA = 168
const ALTURA = 44.8
/** A face de cima da cornija (a faixa que pega a luz), a frente dela e o rodapé. */
const TAMPO = { y0: -22.2, y1: -21.0, meia: 83.6 } as const
const CORNIJA = { y0: -21.0, y1: -19.2 } as const
const RODAPE = { y0: 20.7, y1: 22.2 } as const
/** Os montantes das pontas: de fora a dentro. */
const FORA = 82.6
const DENTRO = 79.6
/** A beira de cada tábua (de frente) e o tampo dela que aparece no fundo do nicho, um nada de cima. */
const BEIRA = 1.3
const CHAO_DO_NICHO = 1.7
const MEIA_DIVISORIA = 1.0
/** O alto de cada fileira de nichos e a altura do vão. */
const FILEIRAS = [-19.2, -5.9, 7.4] as const
const VAO = 12.0
/** As divisórias da fileira de cima e as das duas de baixo (o x do meio de cada uma). */
const DIVISORIAS_DE_CIMA = [-40.2, 0.6, 40.4] as const
const DIVISORIAS_DE_BAIXO = [-26.0, 26.0] as const
/** O toco da tábua serrada que ficou em cada divisória do nicho da enorme. */
const TOCO = 2.1

interface Nicho {
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
}

const NICHOS_DE_CIMA: readonly Nicho[] = [
  { x0: -DENTRO, x1: DIVISORIAS_DE_CIMA[0] - MEIA_DIVISORIA, y0: FILEIRAS[0], y1: FILEIRAS[0] + VAO },
  { x0: DIVISORIAS_DE_CIMA[0] + MEIA_DIVISORIA, x1: DIVISORIAS_DE_CIMA[1] - MEIA_DIVISORIA, y0: FILEIRAS[0], y1: FILEIRAS[0] + VAO },
  { x0: DIVISORIAS_DE_CIMA[1] + MEIA_DIVISORIA, x1: DIVISORIAS_DE_CIMA[2] - MEIA_DIVISORIA, y0: FILEIRAS[0], y1: FILEIRAS[0] + VAO },
  { x0: DIVISORIAS_DE_CIMA[2] + MEIA_DIVISORIA, x1: DENTRO, y0: FILEIRAS[0], y1: FILEIRAS[0] + VAO },
]
const ESQUERDA_DE_BAIXO = { x0: -DENTRO, x1: DIVISORIAS_DE_BAIXO[0] - MEIA_DIVISORIA }
const DIREITA_DE_BAIXO = { x0: DIVISORIAS_DE_BAIXO[1] + MEIA_DIVISORIA, x1: DENTRO }
const NICHOS_DE_BAIXO: readonly Nicho[] = [
  { ...ESQUERDA_DE_BAIXO, y0: FILEIRAS[1], y1: FILEIRAS[1] + VAO },
  { ...DIREITA_DE_BAIXO, y0: FILEIRAS[1], y1: FILEIRAS[1] + VAO },
  { ...ESQUERDA_DE_BAIXO, y0: FILEIRAS[2], y1: FILEIRAS[2] + VAO },
  { ...DIREITA_DE_BAIXO, y0: FILEIRAS[2], y1: FILEIRAS[2] + VAO },
]
/** O nicho duplo da enorme: as duas fileiras de baixo, sem a tábua do meio. */
const NICHO_DA_ENORME: Nicho = { x0: DIVISORIAS_DE_BAIXO[0] + MEIA_DIVISORIA, x1: DIVISORIAS_DE_BAIXO[1] - MEIA_DIVISORIA, y0: FILEIRAS[1], y1: FILEIRAS[2] + VAO }

/** A linha em que a bússola pousa: o meio do tampo da tábua de baixo. */
const chaoDe = (n: Nicho): number => n.y1 - CHAO_DO_NICHO / 2

/** Onde cada bússola fica (o x do meio) e a etiqueta dela: [x da etiqueta, largura, giro]. */
const LUGARES = {
  esfera: { x: -61.5, et: [-61.0, 5.0, 0.03] },
  ampulheta: { x: -18.6, et: [-18.9, 4.6, -0.04] },
  pendente: { x: 21.4, et: [21.9, 5.2, 0.02] },
  minuscula: { x: 59.6, et: [59.4, 4.8, -0.02] },
  tresAgulhas: { x: -53.8, et: [-53.2, 5.6, -0.03] },
  caixa: { x: 52.4, et: [52.0, 4.8, 0.04] },
  deBolso: { x: -56.2, et: [-54.0, 5.0, 0.02] },
  enorme: { x: 0.6, et: [0.4, 6.2, -0.02] },
  dePrato: { x: 53.8, et: [54.4, 5.2, 0.03] },
} as const
type Lugar = keyof typeof LUGARES

// ---------- as cores ----------

/** O escuro em que o motor levanta o pixel escuro demais: o da nogueira no fundo do nicho, na luz exata do piso. */
const PISO_DE_LUZ: Rgb = pisoDaCor([0x3a, 0x2e, 0x32])
/** O pó cinza-arroxeado que junta no tampo das tábuas. */
const PO: Rgb = [0x6e, 0x66, 0x6c]
/**
 * O fundo do nicho: a nogueira levada para o escuro arroxeado da ruína. Segunda crítica (15/12/2026): no ~#3a2c37 de
 * antes o vidro escuro das bússolas sumia nele e, na mesa, a estante lia como armário vazio com um globo; agora o
 * fundo aberto fica ~#4a3a44, e só embaixo da tábua de cima e junto da divisória ele desce ao escuro.
 */
const FUNDO: Rgb = [0x4e, 0x3d, 0x48]
const FUNDO_ESCURO: Rgb = [0x30, 0x25, 0x2a]
/** A largura da agulha de toda bússola, em px do desenho: 2 px na mesa (~0,87 px por px do desenho). */
const AGULHA_NA_MESA = 2.3

// ---------- a carcaça ----------

/** O fundo do nicho: a nogueira no escuro, mais escura embaixo da tábua de cima e junto da divisória da esquerda. */
function pintarFundo(tons: EscalaDeTons, n: Nicho, sal: number): Pintura {
  return (x, y, s, p) => {
    const veio = ruido(y * 0.05 + sal, x * 0.8 + sal) * 0.06 + ruido(y * 0.24 + sal, x * 2.4) * 0.025
    const sombra = 0.55 * suave(3.6, 0, y - n.y0) + 0.3 * suave(3, 0, x - n.x0)
    porTom(s, tons, 0.08 + veio + batida(x * 2, y * 2, p) * 0.15)
    tingir(s, FUNDO, 0.82)
    tingir(s, FUNDO_ESCURO, 0.85 * Math.min(1, sombra) + x * 0.0008)
  }
}

/** O tampo da tábua no fundo do nicho: aceso na beira da frente, escuro no fundo, com o pó. */
function pintarChao(tons: EscalaDeTons, n: Nicho, sal: number): Pintura {
  const y0 = n.y1 - CHAO_DO_NICHO
  return (x, y, s, p) => {
    const f = (y - y0) / CHAO_DO_NICHO
    const veio = ruido(x * 0.05 + sal, y * 1.4 + sal) * 0.05
    porTom(s, tons, 0.14 + 0.18 * f + veio - 0.07 * suave(1.6, 0, x - n.x0) - x * 0.0005 + batida(x * 2, y * 2, p) * 0.15)
    tingir(s, PO, 0.14 * suave(-0.1, 0.4, ruido(x * 0.35 + sal, y * 1.2)) * (1 - f * 0.5))
    // A emenda com o fundo: um fio escuro e reto, que faz o tampo ler como tábua e não como almofada.
    tingir(s, FUNDO_ESCURO, 0.7 * suave(0.28, 0.05, y - y0))
  }
}

/** A beira de uma tábua, de frente: o fio de cima aceso e gasto pela mão, o resto a meia-luz. */
function pintarBeira(tons: EscalaDeTons, y0: number, sal: number): Pintura {
  return (x, y, s, p) => {
    const f = (y - y0) / BEIRA
    const gasto = suave(0.0, 0.5, ruido(x * 0.11 + sal, sal))
    const veio = ruido(x * 0.05 + sal, y * 1.1 + sal) * 0.06
    porTom(s, tons, 0.2 + 0.2 * suave(0.42, 0, f) * (0.55 + 0.45 * gasto) - 0.1 * f + veio - x * 0.0006 - y * 0.0022 + batida(x * 2.5, y * 2.5, p) * 0.2)
  }
}

/** A frente da cornija: a meia-luz, com a garganta escura embaixo, onde ela avança sobre os nichos. */
function pintarCornija(tons: EscalaDeTons): Pintura {
  const pinta = madeira(tons, 0.22, true, 13)
  return (x, y, s, p) => {
    pinta(x, y, s, p)
    tingir(s, [0x3a, 0x2c, 0x30], 0.45 * suave(-19.9, -19.2, y) + 0.2 * suave(-20.6, -20.9, y))
  }
}

/** Uma tábua de frente (a beira de uma prateleira), inteira entre `x0` e `x1`. */
function tabua(pr: Prancheta, tons: EscalaDeTons, x0: number, x1: number, y0: number, sal: number): void {
  por(pr, caixa(x0, y0, x1, y0 + BEIRA, 0.25), pintarBeira(tons, y0, sal), { contorno: 0.32, bisel: 0.3, projeta: { dist: 0.5, forca: 0.3 } })
}

/** O toco da tábua serrada: a beira até o corte, com o corte em dentes, mais claro (madeira nova). */
function toco(pr: Prancheta, tons: EscalaDeTons, x0: number, lado: 1 | -1, y0: number): void {
  const ponta = x0 + lado * TOCO
  const dentes: Forma = poligono([
    [x0, y0], [ponta, y0], [ponta + lado * 0.35, y0 + 0.35], [ponta - lado * 0.1, y0 + 0.65], [ponta + lado * 0.3, y0 + 1.0], [ponta, y0 + BEIRA], [x0, y0 + BEIRA],
  ])
  por(pr, caixa(Math.min(x0, ponta), y0 - CHAO_DO_NICHO, Math.max(x0, ponta), y0, 0.2), pintarChao(tons, { x0: Math.min(x0, ponta) - 4, x1: Math.max(x0, ponta), y0: y0 - VAO, y1: y0 }, 31), { contorno: 0.3 })
  por(pr, dentes, (x, y, s, p) => {
    pintarBeira(tons, y0, 37)(x, y, s, p)
    // A madeira do corte, mais clara e sem verniz, a um dedo da ponta.
    const corte = suave(0.9, 0.2, (ponta - x) * lado)
    porTom(s, tons, 0.25 + 0.2 * corte + ruido(x * 2, y * 2) * 0.04)
  }, { contorno: 0.34, bisel: 0.25, projeta: { dist: 0.5, forca: 0.32 } })
}

/** A quina de latão pregada no montante, com as duas cabeças de prego. */
function quina(pr: Prancheta, x: number, y: number, tons: EscalaDeTons): void {
  por(pr, caixa(x - 1.25, y - 1.1, x + 1.25, y + 1.1, 0.25), latao(tons, x, y, 1.6, 0.36), { contorno: 0.34, bisel: 0.25, projeta: { dist: 0.3, forca: 0.3 } })
  for (const dy of [-0.5, 0.5]) por(pr, caixa(x - 0.3, y + dy - 0.28, x + 0.3, y + dy + 0.28, 0.25), latao(tons, x, y + dy, 0.4, 0.5), { contorno: 0.34 })
}

/** Os fundos e os tampos de todos os nichos, e a marca da tábua serrada no fundo do nicho da enorme. */
function nichos(pr: Prancheta, tons: EscalaDeTons): void {
  for (const [i, n] of [...NICHOS_DE_CIMA, ...NICHOS_DE_BAIXO, NICHO_DA_ENORME].entries()) {
    por(pr, caixa(n.x0, n.y0, n.x1, n.y1 - CHAO_DO_NICHO + 0.1), pintarFundo(tons, n, 3 + i * 7), { contorno: 0 })
    por(pr, caixa(n.x0, n.y1 - CHAO_DO_NICHO, n.x1, n.y1), pintarChao(tons, n, 5 + i * 11), { contorno: 0 })
  }
  const n = NICHO_DA_ENORME
  const y = FILEIRAS[2] - BEIRA - 0.4
  por(pr, caixa(n.x0 + TOCO, y, n.x1 - TOCO, y + 0.55), (x, yy, s, p) => pintarFundo(tons, n, 29)(x, yy - 3, s, p), { contorno: 0, alfa: 0.55, suave: 0.2 })
}

/** Os montantes, as divisórias, as beiras das tábuas, a cornija, o rodapé, os tocos e as quinas. */
function estrutura(pr: Prancheta, t: TonsDaEstante): void {
  const m = t.madeira
  for (const xc of DIVISORIAS_DE_CIMA) por(pr, caixa(xc - MEIA_DIVISORIA, FILEIRAS[0], xc + MEIA_DIVISORIA, FILEIRAS[0] + VAO), madeira(m, 0.17, false, xc), { contorno: 0.32, bisel: 0.35, projeta: { dist: 0.6, forca: 0.3 } })
  for (const xc of DIVISORIAS_DE_BAIXO) por(pr, caixa(xc - MEIA_DIVISORIA, FILEIRAS[1], xc + MEIA_DIVISORIA, FILEIRAS[2] + VAO), madeira(m, 0.17, false, xc), { contorno: 0.32, bisel: 0.35, projeta: { dist: 0.6, forca: 0.3 } })
  tabua(pr, m, -DENTRO, DENTRO, FILEIRAS[0] + VAO, 41)
  tabua(pr, m, -DENTRO, NICHO_DA_ENORME.x0 - MEIA_DIVISORIA * 2, FILEIRAS[1] + VAO, 43)
  tabua(pr, m, NICHO_DA_ENORME.x1 + MEIA_DIVISORIA * 2, DENTRO, FILEIRAS[1] + VAO, 47)
  toco(pr, m, NICHO_DA_ENORME.x0, 1, FILEIRAS[1] + VAO)
  toco(pr, m, NICHO_DA_ENORME.x1, -1, FILEIRAS[1] + VAO)
  tabua(pr, m, -DENTRO, DENTRO, FILEIRAS[2] + VAO, 53)
  // Os montantes das pontas, do rodapé à cornija.
  for (const lado of [-1, 1]) {
    const [x0, x1] = lado < 0 ? [-FORA, -DENTRO] : [DENTRO, FORA]
    por(pr, caixa(x0, CORNIJA.y1 - 0.2, x1, RODAPE.y0 + 0.2, 0.3), madeira(m, 0.2, false, 59 + lado), { contorno: 0.34, bisel: 0.45, projeta: { dist: 0.6, forca: 0.3 } })
  }
  // O rodapé: o fundo recuado entre os dois pés, e os pés.
  por(pr, caixa(-FORA + 0.4, RODAPE.y0, FORA - 0.4, RODAPE.y1 - 0.3), madeira(m, 0.05, true, 61), { contorno: 0.32 })
  for (const lado of [-1, 1]) {
    const [x0, x1] = lado < 0 ? [-FORA - 0.3, -FORA + 6.2] : [FORA - 6.2, FORA + 0.3]
    por(pr, caixa(x0, RODAPE.y0 - 0.1, x1, RODAPE.y1, 0.35), madeira(m, 0.2, true, 63 + lado), { contorno: 0.34, bisel: 0.4 })
  }
  // A cornija: a frente com a garganta e, por cima, o tampo aceso, a faixa clara comprida da peça.
  por(pr, caixa(-TAMPO.meia, CORNIJA.y0, TAMPO.meia, CORNIJA.y1, 0.3), pintarCornija(m), { contorno: 0.34, bisel: 0.3, projeta: { dist: 0.8, forca: 0.34 } })
  por(pr, caixa(-TAMPO.meia, TAMPO.y0, TAMPO.meia, TAMPO.y1 + 0.15, 0.45), (x, y, s, p) => {
    madeira(m, 0.38, true, 67)(x, y, s, p)
    tingir(s, PO, 0.18 * suave(-0.1, 0.45, ruido(x * 0.2 + 7, y * 2)))
  }, { contorno: 0.34, bisel: 0.3 })
  for (const lado of [-1, 1]) {
    quina(pr, lado * (FORA - 1.5), CORNIJA.y1 + 1.2, t.latao)
    quina(pr, lado * (FORA - 1.5), RODAPE.y0 - 1.2, t.latao)
  }
}

// ---------- o que mora em cada nicho ----------

function etiquetaDe(lugar: Lugar, y: number, estado?: Etiqueta['estado']): Etiqueta {
  const [x, largura, giro] = LUGARES[lugar].et
  return { x, y, largura: largura * ALARGA_A_ETIQUETA, giro, estado }
}

/** A etiqueta: um retângulo creme bem visível na beira da tábua, um pouco mais largo que o desenho pedia. */
const ALTO_DA_ETIQUETA = 1.7
const ALARGA_A_ETIQUETA = 1.55
const Y_DA_ETIQUETA = (fileira: 0 | 1 | 2): number => FILEIRAS[fileira] + VAO + 0.15

/**
 * Quanto cada bússola cresce em volta do pé dela, para o corpo (a bola, a caixa, o prato) tomar uns dois terços da
 * altura do vão sem a peça inteira passar do teto do nicho. A minúscula continua a menor; a enorme enche os dois nichos.
 */
const CRESCE: Readonly<Record<Lugar, number>> = {
  esfera: 1.15, ampulheta: 1.08, pendente: 1.25, minuscula: 1.55, tresAgulhas: 1.45, caixa: 1.05, deBolso: 1.6, dePrato: 1.6, enorme: 1.1,
}

/**
 * A prancheta da bússola de `lugar`, com tudo maior em volta do pé, e o x e o chão dela já divididos pelo tanto que
 * cresce: quem desenha recebe o lugar dividido e multiplica de volta, e o pé fica onde estava.
 */
function crescida(pr: Prancheta, lugar: Lugar, chao: number): readonly [Prancheta, number, number] {
  const s = CRESCE[lugar]
  return [{ ...pr, k: pr.k * s }, LUGARES[lugar].x / s, chao / s]
}

/**
 * O halo atrás de cada bússola pequena (segunda crítica, 15/12/2026): uma luz mansa no fundo do nicho, presa nele, para o
 * vidro escuro e o latão se recortarem e as bússolas se contarem na mesa. [lugar, quanto o meio do halo fica acima do
 * chão do nicho, meia largura, meia altura], em px do desenho. A enorme não precisa: ela já enche os dois nichos.
 */
const HALOS: readonly (readonly [Lugar, number, number, number])[] = [
  ['esfera', 6.6, 6.2, 5.4], ['ampulheta', 5.8, 6.4, 5.6], ['pendente', 6.4, 6.2, 5.4], ['minuscula', 4.4, 5.4, 4.2],
  ['tresAgulhas', 6.6, 7.4, 5.8], ['caixa', 5.0, 6.6, 5.6], ['deBolso', 6.6, 7.4, 5.4], ['dePrato', 5.2, 10.5, 4.4],
]
const LUZ_DO_HALO: Rgb = [0x86, 0x6c, 0x70]
const FORCA_DO_HALO = 0.5

function porOHalo(pr: Prancheta, lugar: Lugar, n: Nicho, alto: number, meiaL: number, meiaA: number): void {
  const x = LUGARES[lugar].x
  const halo = dentroDe(elipse(x, chaoDe(n) - alto, meiaL, meiaA), caixa(n.x0, n.y0, n.x1, n.y1 - CHAO_DO_NICHO))
  por(pr, halo, (_x, _y, s) => tingir(s, LUZ_DO_HALO, 1), { contorno: 0, alfa: FORCA_DO_HALO, suave: meiaA * 0.75 })
}

/** Os tons para a bússola de `lugar`: com a agulha que dá 2 px na mesa depois de ela crescer. */
function comAgulha(t: TonsDaEstante, lugar: Lugar): TonsDaEstante {
  return { ...t, agulha: AGULHA_NA_MESA / CRESCE[lugar] }
}

function bussolas(pr: Prancheta, t: TonsDaEstante): void {
  const [c0, c1, c2, c3] = NICHOS_DE_CIMA.map(chaoDe)
  const [b0, b1, b2, b3] = NICHOS_DE_BAIXO.map(chaoDe)
  const nichoDe: Readonly<Record<Lugar, Nicho>> = {
    esfera: NICHOS_DE_CIMA[0], ampulheta: NICHOS_DE_CIMA[1], pendente: NICHOS_DE_CIMA[2], minuscula: NICHOS_DE_CIMA[3],
    tresAgulhas: NICHOS_DE_BAIXO[0], caixa: NICHOS_DE_BAIXO[1], deBolso: NICHOS_DE_BAIXO[2], dePrato: NICHOS_DE_BAIXO[3], enorme: NICHO_DA_ENORME,
  }
  for (const [lugar, alto, meiaL, meiaA] of HALOS) porOHalo(pr, lugar, nichoDe[lugar], alto, meiaL, meiaA)
  esferaSimples(...crescida(pr, 'esfera', c0), comAgulha(t, 'esfera'))
  ampulheta(...crescida(pr, 'ampulheta', c1), comAgulha(t, 'ampulheta'))
  const [gp, xp, cp] = crescida(pr, 'pendente', c2)
  pendente(gp, xp, FILEIRAS[0] / CRESCE.pendente, cp, comAgulha(t, 'pendente'))
  minuscula(...crescida(pr, 'minuscula', c3), comAgulha(t, 'minuscula'))
  tresAgulhas(...crescida(pr, 'tresAgulhas', b0), comAgulha(t, 'tresAgulhas'))
  caixaQuadrada(...crescida(pr, 'caixa', b1), comAgulha(t, 'caixa'))
  deBolso(...crescida(pr, 'deBolso', b2), comAgulha(t, 'deBolso'))
  dePrato(...crescida(pr, 'dePrato', b3), comAgulha(t, 'dePrato'))
  const [ge, xe, ce] = crescida(pr, 'enorme', chaoDe(NICHO_DA_ENORME))
  gigante(ge, xe, ce, t, false)
}

const TODAS_AS_ETIQUETAS: readonly (readonly [Lugar, 0 | 1 | 2])[] = [
  ['esfera', 0], ['ampulheta', 0], ['pendente', 0], ['minuscula', 0], ['tresAgulhas', 1], ['caixa', 1], ['deBolso', 2], ['enorme', 2], ['dePrato', 2],
]

/** SAQUEADA: o que sobrou (a enorme quebrada, a minúscula e a de prato), as marcas no pó, a corrente rompida e os cacos. */
function restos(pr: Prancheta, t: TonsDaEstante): void {
  const [c0, c1, , c3] = NICHOS_DE_CIMA.map(chaoDe)
  const [b0, b1, b2, b3] = NICHOS_DE_BAIXO.map(chaoDe)
  // A marca limpa no pó tem o tamanho do pé de cada bússola levada.
  const marca = (lugar: Lugar, chao: number, meia: number): void => {
    const [g, x, c] = crescida(pr, lugar, chao)
    marcaNoPo(g, x, c, meia, t.madeira)
  }
  marca('esfera', c0, 2.6)
  marca('ampulheta', c1, 3.8)
  marca('tresAgulhas', b0, 7.4)
  marca('caixa', b1, 4.2)
  marca('deBolso', b2, 3.4)
  const [gp, xp] = crescida(pr, 'pendente', FILEIRAS[0])
  correnteRompida(gp, xp, FILEIRAS[0] / CRESCE.pendente, 3.6, t.latao)
  minuscula(...crescida(pr, 'minuscula', c3), comAgulha(t, 'minuscula'))
  dePrato(...crescida(pr, 'dePrato', b3), comAgulha(t, 'dePrato'))
  const [ge, xe, ce] = crescida(pr, 'enorme', chaoDe(NICHO_DA_ENORME))
  gigante(ge, xe, ce, t, true)
  // Os cacos da esfera que quebrou na tábua de cima e os da de bolso, na de baixo.
  cacos(pr, [
    [[-67.0, c0 - 0.3], [-64.9, c0 - 0.75], [-64.2, c0 + 0.45]],
    [[-58.6, c0 + 0.1], [-56.5, c0 - 0.45], [-55.8, c0 + 0.55], [-57.6, c0 + 0.7]],
    [[-50.4, c0 - 0.1], [-48.9, c0 - 0.6], [-48.1, c0 + 0.3]],
    [[-61.0, b2 - 0.4], [-58.8, b2 - 0.65], [-58.3, b2 + 0.45]],
    [[-48.0, b2 + 0.1], [-46.2, b2 - 0.5], [-45.5, b2 + 0.5], [-47.0, b2 + 0.65]],
  ])
}

/**
 * O chão onde o vidro caiu (15/12/2026, a crítica: os cacos espalhados em pontinhos iguais pela largura toda liam como
 * poeira, e o caco mais baixo puxava a sombra de baixo da 3/4 para longe do pé): a base de cada monte fica na linha do
 * pé do rodapé, nunca abaixo dela, e o monte sobe na frente do rodapé.
 */
const PE_DOS_CACOS = RODAPE.y1 + 2.0
/** Os montes, debaixo dos nichos vazios (x do meio, meia largura, quantos): o grande sob a esfera e a de bolso, um médio sob a caixa, um pequeno sob a ampulheta. */
const MONTES_DE_CACOS: readonly (readonly [number, number, number])[] = [[-57.5, 4.2, 11], [50.5, 3.0, 7], [-19.5, 1.6, 4]]
/** O brilho claro de um ou outro caco do monte (o vidro pegando a luz). */
const BRILHO_DO_CACO: Rgb = [0xd4, 0xd6, 0xda]

/** Os cacos no chão, em montinhos de tamanhos diferentes: lascas de beira viva umas por cima das outras, mais altas no meio do monte. */
function cacosNoChao(pr: Prancheta): void {
  const lista: Ponto[][] = []
  const brilhos: Ponto[][] = []
  for (const [n, [mx, meia, quantos]] of MONTES_DE_CACOS.entries()) {
    for (let i = 0; i < quantos; i += 1) {
      const [h1, h2, h3] = [hash(i, n, 8101), hash(i, n, 8102), hash(i, n, 8103)]
      const u = (h1 - 0.5) * 2
      const x = mx + u * meia
      const r = (1.0 + 1.5 * h3) * (0.55 + 0.45 * (meia / 4.2))
      // Mais alto no meio do monte (a pilha), e a base de cada lasca nunca passa da linha do pé.
      const alto = (1 - u * u) * meia * 0.7 * (0.5 + 0.5 * h2)
      const y = PE_DOS_CACOS - r * 0.7 - alto
      const a = h2 * 6.28 + i * 1.7
      lista.push([[x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7], [x + Math.cos(a + 2.2) * r * 0.75, y + Math.sin(a + 2.2) * r * 0.6], [x + Math.cos(a + 4) * r * 0.9, y + Math.sin(a + 4) * r * 0.7]])
      if (i % 4 === 1) brilhos.push([[x - r * 0.4, y - r * 0.1], [x + r * 0.2, y - r * 0.4], [x + r * 0.1, y + r * 0.1]])
    }
  }
  // No chão os cacos são mais densos que nas tábuas: sobre terra clara, a 0,62 sumiam.
  cacos(pr, lista, 0.9)
  for (const b of brilhos) por(pr, poligono(b), (_x, _y, s) => tingir(s, BRILHO_DO_CACO, 0.9), { contorno: 0, alfa: 0.85 })
}

// ---------- a estante inteira ----------

function estante(saqueada: boolean): MontarMovel {
  return (c, cena) => {
    const pr: Prancheta = { c, cena, k: Math.min(c.w / LARGURA, c.h / ALTURA) }
    const t: TonsDaEstante = { madeira: tonsDe(c.m.madeira.rgb, [0.95, 0.9, 0.92], 0.5), latao: tonsDe(c.m.metal.rgb) }
    cena.corDoPiso = PISO_DE_LUZ
    cena.sombras.push(contato(naEscala(caixa(-FORA - 0.6, RODAPE.y0, FORA + 1.4, RODAPE.y1 + 0.4, 1), pr.k), 0.36))
    nichos(pr, t.madeira)
    if (saqueada) restos(pr, t)
    else bussolas(pr, t)
    estrutura(pr, t)
    for (const [lugar, fileira] of TODAS_AS_ETIQUETAS) {
      const estado = !saqueada ? undefined : lugar === 'tresAgulhas' ? 'rasgada' : lugar === 'ampulheta' ? 'pendurada' : undefined
      etiqueta(pr, etiquetaDe(lugar, Y_DA_ETIQUETA(fileira), estado), ALTO_DA_ETIQUETA, t.latao, 71 + fileira * 13 + LUGARES[lugar].x)
    }
    if (saqueada) cacosNoChao(pr)
  }
}

/** CHEIA (a 1ª versão): as nove bússolas nos dez nichos. */
export const montarEstanteDeBussolas: MontarMovel = estante(false)
/** SAQUEADA: seis nichos vazios e vidro no chão. */
export const montarEstanteDeBussolasSaqueada: MontarMovel = estante(true)
