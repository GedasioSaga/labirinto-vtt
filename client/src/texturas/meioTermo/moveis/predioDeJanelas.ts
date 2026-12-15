/**
 * PRÉDIO DE JANELINHAS (14/12/2026, as peças de torre militar em ruína): o bloco alto em que mora a guarnição, com
 * dezenas de janelas pequenas em grade. Em cima, a COBERTURA de chapa vista um pouco do alto, com o parapeito claro em
 * volta, a caixa de ar e duas chaminezinhas; embaixo, a FACHADA de reboco azul, 9 colunas por 7 andares de janelas, 26
 * delas acesas em grupos (a mesma casa ocupa janelas vizinhas) e o resto no escuro. Uma cinta de pedra parte a fachada
 * em duas, presa por chapas de ferro; uma trinca grampeada desce da cornija; no canto direito vem o cano da calha, e
 * entre duas janelas alguém estendeu um varal.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`). A luz vem de cima à esquerda: o parapeito é a faixa clara
 * comprida, a cornija faz sombra na parede, cada janela é um buraco com o lado de cima e o da esquerda no escuro e o
 * peitoril aceso, e uma sombra grande e inclinada (a de outro bloco, fora do desenho) corta a fachada.
 *
 * A grade não estica: a janela guarda o tamanho (0,28 x 0,4 casa) e o bloco maior ganha mais colunas e mais andares. As
 * janelas acesas saem de um sorteio fixo, outro em cada tamanho, então dois blocos vizinhos não são o mesmo carimbo.
 * Materiais: `reboco` (a cor é escrita para a lã azul) e `cobertura` (a chapa, a caixa, as chaminés e o cano). As
 * versões (apagado, com cúpula) estão em `versoes/predioDeJanelasVersoes.ts`.
 */
import { hash, type Rgb } from '../../ruido'
import { batida, escorrido, FERRUGEM, luzDeTraves, sujar, tingir as tingirFerro, tonsDe, type EscalaDeTons } from './canhaoColossal'
import { cadeia, caixa, capsula, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Peca } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { corNoMaterial, limitar, mancha, pintarPedra, pisoDaCor, suave, tingir, tomNoMaterial, type TomDaPedra } from './pedraDeMuralha'

// ---------- as medidas, em casas ----------

const LARGURA = 5
const ALTURA = 6
/** Quanto do alto é cobertura, e quanto dela fica para as chaminés passarem da beira de trás. */
const PARTE_DA_COBERTURA = 1.6 / ALTURA
const FOLGA_DO_ALTO = 0.14
/** O parapeito: a grossura da tampa, a face da frente e a cornija embaixo dela. */
const TAMPA_DO_PARAPEITO = 0.13
const FACE_DO_PARAPEITO = 0.15
const CORNIJA = 0.07
/** O pé do prédio: o embasamento de pedra. */
const EMBASAMENTO = 0.19
/** A grade: o passo de partida, a margem de cada lado e meio vão da janela. */
const PASSO_X = 0.489
const PASSO_Y = 0.549
const MARGEM_ESQUERDA = 0.14
const MARGEM_DIREITA = 0.46
const ATE_A_PRIMEIRA = 0.33
const MEIA_JANELA: Ponto = [0.14, 0.2]
/** Das 63 janelas do tamanho de partida, quantas estão acesas e quantas tapadas com chapa. */
const ACESAS = 26 / 63
const TAPADAS = 3 / 63
/** O eixo do cano de descida, a contar da quina direita, e o raio dele. */
const EIXO_DO_CANO = 0.235
const RAIO_DO_CANO = 0.072

// ---------- as cores (na lã azul) ----------

/** A parede na sombra, quase roxa, e na luz, azul clara: é a diferença que dá a hora e o tamanho do prédio. */
const PAREDE: TomDaPedra = { meio: [0x55, 0x59, 0x75], claro: [0x6e, 0x78, 0x98], escuro: [0x47, 0x47, 0x5f] }
const PAREDE_NA_LUZ: TomDaPedra = { meio: [0x7b, 0x83, 0xa1], claro: [0x9b, 0xa2, 0xbb], escuro: [0x62, 0x67, 0x86] }
/** A tampa do parapeito e as quinas que olham para o céu. */
const TAMPA: TomDaPedra = { meio: [0x9b, 0xa0, 0xb4], claro: [0xb9, 0xbc, 0xc9], escuro: [0x79, 0x7e, 0x98] }
const PE: TomDaPedra = { meio: [0x4b, 0x4d, 0x62], claro: [0x62, 0x67, 0x7f], escuro: [0x3f, 0x40, 0x53] }
/** O tijolo que aparece onde o reboco caiu. */
const TIJOLO: TomDaPedra = { meio: [0x62, 0x4b, 0x56], claro: [0x7c, 0x60, 0x66], escuro: [0x4d, 0x3f, 0x4d] }
/** O vidro sem luz: o escuro do quarto e o céu que ele devolve. */
const VIDRO: TomDaPedra = { meio: [0x3f, 0x42, 0x57], claro: [0x6d, 0x78, 0x98], escuro: [0x3a, 0x3c, 0x4f] }
/** A cortina atrás do vidro sem luz, e as tábuas pregadas no vão. */
const CORTINA: Rgb = [0x5f, 0x5c, 0x70]
const TABUA: TomDaPedra = { meio: [0x62, 0x55, 0x58], claro: [0x7d, 0x6d, 0x6c], escuro: [0x4a, 0x41, 0x49] }
const ESCURO: Rgb = [0x38, 0x39, 0x4c]
/** A janela acesa: a lamparina fraca, a lâmpada forte e o fundo do quarto, aonde a luz mal chega. */
const AMBAR_FRACO: Rgb = [0x93, 0x79, 0x4f]
const AMBAR_FORTE: Rgb = [0xd9, 0xa5, 0x53]
const FUNDO_DO_QUARTO: Rgb = [0x5c, 0x40, 0x34]
const CAIXILHO_NA_LUZ: Rgb = [0x50, 0x3d, 0x38]
const CLARAO: Rgb = [0xb0, 0x88, 0x58]
/** A água parada na cobertura. */
const POCA: Rgb = [0x74, 0x74, 0x90]

interface TonsDoPredio {
  readonly parede: TomDaPedra
  readonly naLuz: TomDaPedra
  readonly tampa: TomDaPedra
  readonly pe: TomDaPedra
  readonly escuro: Rgb
  readonly ferro: EscalaDeTons
}

// ---------- a obra ----------

type Pintar = (x: number, y: number, s: Float32Array, p: Peca) => void

/** O prédio sendo montado: onde ele fica (px), a régua das grossuras e os tons. */
export interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  /** Px por casa nas grossuras e nas janelas; só diminui no prédio muito pequeno. */
  readonly g: number
  /** Px por casa do que fica em cima da cobertura (a caixa, as chaminés): acompanha o tamanho dela. */
  readonly gt: number
  readonly x0: number
  readonly x1: number
  /** A beira de trás da cobertura, a da frente (o alto da fachada) e o chão. */
  readonly alto: number
  readonly beira: number
  readonly pe: number
  readonly tons: TonsDoPredio
  /** Um ponto da cobertura: `u` de -2,5 a 2,5 de través, `v` de 0 (a beira de trás) a 1 (a da frente). */
  readonly emCima: (u: number, v: number) => Ponto
  readonly por: (forma: Forma, pintar: Pintar, opcoes?: OpcoesDaPeca) => void
}

const TELA: MaterialDaPeca = { classe: 'liso', rgb: ESCURO }

function novaObra(c: ContextoDoMovel, cena: Cena): Obra {
  const reboco = c.m.reboco
  const padrao = materialDaPeca('azul').rgb
  const tons: TonsDoPredio = {
    parede: tomNoMaterial(PAREDE, reboco, padrao),
    naLuz: tomNoMaterial(PAREDE_NA_LUZ, reboco, padrao),
    tampa: tomNoMaterial(TAMPA, reboco, padrao),
    pe: tomNoMaterial(PE, reboco, padrao),
    escuro: pisoDaCor(corNoMaterial(ESCURO, reboco, padrao)),
    ferro: tonsDe(c.m.cobertura.rgb),
  }
  cena.corDoPiso = tons.escuro
  const cabe = Math.min(c.w / (LARGURA * c.g), c.h / (ALTURA * c.g))
  const g = c.g * Math.min(1, cabe / 0.6)
  const cobertura = c.h * PARTE_DA_COBERTURA
  const gt = Math.min(cobertura / (PARTE_DA_COBERTURA * ALTURA), c.w / LARGURA)
  const alto = -c.hh + FOLGA_DO_ALTO * gt
  const beira = -c.hh + cobertura
  return {
    c, cena, g, gt, alto, beira, tons,
    x0: -c.hw + 0.045 * g,
    x1: c.hw - 0.045 * g,
    pe: c.hh - 0.02 * g,
    emCima: (u, v) => [(u * c.w) / LARGURA, alto + (beira - alto) * v],
    por(forma, pintar, opcoes = {}) {
      cena.partes.push(c.peca(forma, TELA, { tabua: 0, bisel: 0, contorno: 0.24, semente: 900 + cena.partes.length, ...opcoes, textura: (_u, _v, x, y, p, s) => pintar(x, y, s, p) }))
    },
  }
}

// ---------- a grade das janelas ----------

/** Como está cada janela: no escuro, acesa, tapada ou de vidro quebrado. */
const NO_ESCURO = 0
const ACESA = 1
const TAPADA = 2
const QUEBRADA = 3

/** A grade em tabelas de números, uma linha por andar: a fachada lê uma delas a cada ponto que pinta. */
interface Grade {
  readonly colunas: number
  readonly linhas: number
  /** O canto da primeira célula e o passo, em px. */
  readonly x0: number
  readonly y0: number
  readonly passoX: number
  readonly passoY: number
  /** Meio vão da janela, em px. */
  readonly a: number
  readonly b: number
  readonly cx: Float32Array
  readonly cy: Float32Array
  readonly estado: Uint8Array
  /** A força da lâmpada, de 0 a 1 (só na acesa), e o que se vê lá dentro. */
  readonly luz: Float32Array
  readonly dentro: Uint8Array
}

/** O que se pede de um prédio: quanto dele está aceso, tapado e quebrado, se há varal e o que vai na cobertura. */
interface JeitoDoPredio {
  readonly acesas: number
  readonly tapadas: number
  readonly quebradas: number
  readonly varal: boolean
  readonly emCima: (o: Obra) => void
}

/** O sal do sorteio das janelas acesas: neste, a luz fica nos andares de baixo, onde a fachada está na sombra. */
const SORTEIO = 5
/** O sorteio muda a cada meia casa de tamanho (em px do protótipo). */
const MEIA_CASA = 28

/** A nota de cada janela no sorteio das acesas: manchas largas de ruído, para saírem em grupos. */
function notaDaJanela(coluna: number, linha: number, sal: number): number {
  return ruido(coluna * 0.52 + sal * 3.7, linha * 0.62 + sal * 1.3) + (hash(coluna, linha, sal) - 0.5) * 0.3
}

/** Os índices das `quantas` janelas de maior nota. */
function sortear(n: number, quantas: number, nota: (i: number) => number): number[] {
  return Array.from({ length: n }, (_, i) => ({ i, nota: nota(i) }))
    .sort((a, b) => b.nota - a.nota || a.i - b.i)
    .slice(0, quantas)
    .map(({ i }) => i)
}

function novaGrade(o: Obra, jeito: JeitoDoPredio): Grade {
  const { c, g } = o
  const x0 = o.x0 + MARGEM_ESQUERDA * g
  const largura = o.x1 - MARGEM_DIREITA * g - x0
  const y0 = o.beira + ATE_A_PRIMEIRA * g
  const altura = o.pe - EMBASAMENTO * g - y0
  const colunas = Math.max(1, Math.round(largura / (PASSO_X * g)))
  const linhas = Math.max(1, Math.round(altura / (PASSO_Y * g)))
  const [passoX, passoY] = [largura / colunas, altura / linhas]
  const k = Math.min(1.12 * g, passoX / PASSO_X, passoY / PASSO_Y)
  const n = colunas * linhas
  const grade: Grade = {
    colunas, linhas, x0, y0, passoX, passoY, a: MEIA_JANELA[0] * k, b: MEIA_JANELA[1] * k,
    cx: new Float32Array(n), cy: new Float32Array(n), estado: new Uint8Array(n), luz: new Float32Array(n), dentro: new Uint8Array(n),
  }
  // O sorteio muda com o tamanho do bloco, e só com ele: as duas vistas e todas as cores acendem as mesmas janelas.
  const sal = SORTEIO + Math.round(c.w / MEIA_CASA) + Math.round(c.h / MEIA_CASA) * 3
  for (let i = 0; i < n; i += 1) {
    const coluna = i % colunas
    const linha = (i - coluna) / colunas
    // Nenhuma prumada é reta: a coluna inteira sai um pouco, e cada janela mais um nada.
    const torta = (hash(coluna, 5, 911) - 0.5) * 0.026 + (hash(coluna, linha, 912) - 0.5) * 0.02
    const caida = (hash(coluna, 9, 913) - 0.5) * 0.04 + (hash(coluna, linha, 914) - 0.5) * 0.022
    grade.cx[i] = x0 + (coluna + 0.5 + torta / PASSO_X) * passoX
    grade.cy[i] = y0 + (linha + 0.46 + caida / PASSO_Y) * passoY
    grade.dentro[i] = Math.floor(hash(coluna, linha, 915) * QUARTOS_ESCUROS)
  }
  const vistos = new Uint8Array(QUARTOS_ACESOS)
  for (const i of sortear(n, Math.round(n * jeito.acesas), (j) => notaDaJanela(j % colunas, Math.floor(j / colunas), sal))) {
    const coluna = i % colunas
    const linha = (i - coluna) / colunas
    grade.estado[i] = ACESA
    // As vizinhas dividem a lâmpada: quase a mesma força.
    grade.luz[i] = limitar(0.5 + ruido(coluna * 0.4 + 3.1 + linha * 4.7, linha * 1.7 + sal) * 1.7 + (hash(coluna, linha, 916) - 0.5) * 0.24, 0, 1)
    const quarto = Math.floor(hash(coluna, linha, 917 + sal) * QUARTOS_ACESOS)
    vistos[quarto] += 1
    // A pessoa e o vaso aparecem no máximo duas vezes: repetidos pela fachada, viram carimbo.
    grade.dentro[i] = (quarto === COM_GENTE || quarto === COM_VASO) && vistos[quarto] > 2 ? VAZIO : quarto
  }
  const apagadas = (sala: number) => (j: number): number => (grade.estado[j] === NO_ESCURO ? hash(j, sala, 918) : -1)
  for (const i of sortear(n, Math.round(n * jeito.tapadas), apagadas(1))) grade.estado[i] = TAPADA
  for (const i of sortear(n, Math.round(n * jeito.quebradas), apagadas(2))) grade.estado[i] = QUEBRADA
  return grade
}

// ---------- o que se vê pela janela ----------

/** Quantos quartos acesos diferentes há, e quantos escuros. */
const QUARTOS_ACESOS = 9
const QUARTOS_ESCUROS = 6
/** Os quartos acesos que têm nome: sem nada à vista, com alguém na janela e com o vaso no peitoril. */
const VAZIO = 0
const COM_GENTE = 4
const COM_VASO = 6

/**
 * Quanto da lâmpada chega a um ponto do vidro, de 0 (o fundo escuro do quarto) a 1. `p`, `q` = -1 a 1 no vidro; a
 * lâmpada pende no alto, então embaixo e nos cantos a luz vai ficando laranja.
 */
function quartoAceso(dentro: number, p: number, q: number, sal: number): number {
  const longe = (p - 0.15) * (p - 0.15) * 0.22 + (q + 0.4) * (q + 0.4) * 0.17
  const luz = 1 - longe
  switch (dentro) {
    // A cortina puxada para um lado, ou aberta dos dois.
    case 1:
      return p < -0.18 + 0.16 * q ? luz * (0.6 + 0.1 * Math.sin(p * 17)) : luz
    case 2:
      return Math.abs(p) > 0.46 + 0.24 * q ? luz * (0.58 + 0.1 * Math.sin(p * 15)) : luz
    // A esteira descida até o meio, com a barra dela.
    case 3:
      return q < -0.02 ? luz * (q > -0.15 ? 0.42 : 0.72) : luz
    // Alguém encostado no vão, de lado, com a cortina atrás.
    case COM_GENTE: {
      const x = p - 0.4 + 0.12 * q
      const cabeca = (x / 0.22) ** 2 + ((q + 0.1) / 0.17) ** 2
      const doOmbro = (x < 0 ? -x : x) - 0.11
      return cabeca < 1 || (q > 0 && doOmbro < 0) || (doOmbro < 0.34 && q > 0.14 + doOmbro * 0.42) ? 0.14 : luz
    }
    // O armário contra a parede.
    case 5:
      return p > 0.3 && q > -0.45 ? luz * (p < 0.36 ? 0.28 : 0.44) : luz
    // Um vaso de planta e uma garrafa no peitoril de dentro, cada casa com os seus.
    case COM_VASO: {
      const doVaso = p - 0.62 + 1.1 * hash(sal, 1, 922)
      const folhas = (doVaso / 0.3) ** 2 + ((q - 0.36) / 0.26) ** 2 + ruido(p * 7 + sal, q * 6) * 1.5
      const garrafa = Math.abs(doVaso - (hash(sal, 2, 923) < 0.5 ? 0.58 : -0.58))
      return folhas < 1 || (q > 0.56 && Math.abs(doVaso) < 0.2) || (q > 0.5 && garrafa < 0.11) || (q > 0.3 && garrafa < 0.05) ? 0.22 : luz
    }
    default:
      return luz
  }
}

/** O quarto sem luz: quanto do céu o vidro devolve em cada ponto (a nota do tom `VIDRO`). */
function quartoEscuro(dentro: number, p: number, q: number, x: number, y: number): number {
  const ceu = -0.3 + 0.2 * q + ruido(x * 0.07 + 8, y * 0.05) * 0.5
  // O reflexo do céu, atravessado: uma faixa larga e outra fina, cada quarto no seu lugar.
  const faixa = p - q * 0.5
  if (dentro === 2) return faixa > -0.3 && faixa < 0.12 ? ceu + 0.5 : faixa > 0.24 && faixa < 0.36 ? ceu + 0.4 : ceu
  if (dentro === 3) return faixa > 0.42 && faixa < 0.8 ? ceu + 0.42 : ceu
  return ceu
}

/** O vidro da janela `i`, no ponto (dx, dy) a contar do meio dela. */
function pintarVidro(s: Float32Array, o: Obra, grade: Grade, i: number, dx: number, dy: number, k: number, A: number, B: number, x: number, y: number, peca: Peca): void {
  const p = dx / A
  const q = dy / B
  const estado = grade.estado[i]
  const daTravessa = dy + 0.3 * B
  const noCaixilho = (dx < 0 ? -dx : dx) < 0.0115 * k || (daTravessa < 0 ? -daTravessa : daTravessa) < 0.0105 * k
  if (estado === ACESA) {
    const forca = grade.luz[i]
    // Cada vidro é de uma compra: um nada mais claro ou mais escuro que o do lado.
    const doVidro = 1 + (hash(i * 2 + (dx > 0 ? 1 : 0), daTravessa > 0 ? 1 : 0, 921) - 0.5) * 0.1
    const daMoldura = dy < -B + 0.02 * k || dx < -A + 0.012 * k ? 0.72 : 1
    const luz = limitar(quartoAceso(grade.dentro[i], p, q, i) * doVidro * daMoldura, 0, 1)
    for (let canal = 0; canal < 3; canal += 1) {
      const ambar = AMBAR_FRACO[canal] + (AMBAR_FORTE[canal] - AMBAR_FRACO[canal]) * forca
      s[canal] = noCaixilho ? CAIXILHO_NA_LUZ[canal] : FUNDO_DO_QUARTO[canal] + (ambar - FUNDO_DO_QUARTO[canal]) * luz
    }
    s[4] = 0.92
    return
  }
  if (estado === TAPADA) {
    if (hash(i, 4, 923) < 0.5) pintarChapa(s, o, dx, dy, k, A, B, x, y, peca)
    else pintarTabuas(s, i, dx, dy, k, B, x, y)
    return
  }
  if (estado === QUEBRADA) pintarQuebrado(s, i, p, q)
  else if (grade.dentro[i] === 1 && p < -0.1 + 0.2 * q) {
    pintarPedra(s, VIDRO, 0)
    tingir(s, CORTINA, 0.62)
    s[3] += 0.07 * Math.sin(p * 16)
  } else pintarPedra(s, VIDRO, quartoEscuro(grade.dentro[i], p, q, x, y))
  if (noCaixilho) pintarPedra(s, o.tons.parede, -0.25)
  // A sombra da moldura cai de cima e da esquerda.
  const daSombra = Math.min(dx + A, (dy + B) * 0.72)
  if (daSombra < 0.05 * k) s[3] -= 0.16 * (1 - daSombra / (0.05 * k))
}

/** A chapa rebitada por cima do vão: lisa, com a beira de cima acesa e a ferrugem descendo dos rebites. */
function pintarChapa(s: Float32Array, o: Obra, dx: number, dy: number, k: number, A: number, B: number, x: number, y: number, peca: Peca): void {
  let t = 0.2 + batida(x, y, peca) * 0.9
  if (dy < -B + 0.022 * k) t += 0.22
  else if (dy > B - 0.02 * k || dx > A - 0.018 * k) t -= 0.12
  const rx = (dx < 0 ? -dx : dx) - 0.66 * A
  const ry = (dy < 0 ? -dy : dy) - 0.8 * B
  const doRebite = Math.sqrt(rx * rx + ry * ry)
  if (doRebite < 0.017 * k) t += 0.16
  else if (doRebite < 0.028 * k) t -= 0.1
  tingirFerro(s, o.tons.ferro, t)
  sujar(s, FERRUGEM, 0.7 * escorrido(x * 1.4, y, 0.6 + (0.3 * dy) / B, peca))
}

/** Três tábuas tortas pregadas no vão, com o escuro do quarto nas frestas. */
function pintarTabuas(s: Float32Array, i: number, dx: number, dy: number, k: number, B: number, x: number, y: number): void {
  pintarPedra(s, VIDRO, -0.8)
  for (let n = 0; n < 3; n += 1) {
    const cai = (hash(i, n, 924) - 0.5) * 0.36
    const longe = dy - B * (-0.6 + n * 0.62) - dx * cai
    const meia = 0.044 * k
    if (longe > -meia && longe < meia) {
      pintarPedra(s, TABUA, ruido(x * 0.05 + n * 5, y * 0.6 + i) * 1.6)
      s[3] += longe < -meia * 0.62 ? 0.14 : longe > meia * 0.6 ? -0.14 : 0
    } else if (longe >= meia && longe < meia * 1.5) s[3] -= 0.12
  }
}

/** O canto do vidro quebrado em que não sobrou nada. */
const SEM_PONTA = 9

/**
 * O vidro quebrado. Cada um dos quatro vidros do caixilho quebrou do seu jeito: um caiu inteiro, outro deixou nos
 * cantos as pontas presas na massa, outro só rachou.
 */
function pintarQuebrado(s: Float32Array, i: number, p: number, q: number): void {
  const emCima = q < -0.3
  const qual = i * 4 + (p > 0 ? 1 : 0) + (emCima ? 2 : 0)
  const jeito = hash(qual, 1, 941)
  // O ponto dentro do vidro dele, de -1 a 1.
  const a = p > 0 ? p * 2 - 1 : p * 2 + 1
  const b = emCima ? (q + 0.65) / 0.35 : (q - 0.35) / 0.65
  if (jeito < 0.28) {
    const risco = a * 0.8 + b * 0.5 + (hash(qual, 2, 942) - 0.5)
    pintarPedra(s, VIDRO, risco > -0.07 && risco < 0.07 ? 1 : risco > 0 ? 0.3 : -0.2)
    return
  }
  // Sobrou ponta de vidro em um ou dois cantos, cada uma de um comprimento.
  const canto = (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0)
  const inteira = hash(qual, canto, 943) < 0.56 ? SEM_PONTA : 0.62 + 0.62 * hash(qual, canto, 945)
  const longe = (a < 0 ? -a : a) * (0.6 + 0.9 * hash(qual, canto, 944)) + (b < 0 ? -b : b) * 0.9
  if (longe < inteira) {
    pintarPedra(s, VIDRO, -1)
    s[3] -= 0.12
  } else pintarPedra(s, VIDRO, longe < inteira + 0.16 ? 1 : 0.5)
}

// ---------- a fachada ----------

/** Onde o reboco caiu: o meio (fração da fachada, de través e para baixo) e o tamanho, em casas. */
const REBOCO_CAIDO: readonly (readonly [number, number, number, number])[] = [
  [0.045, 0.86, 0.34, 0.5],
  [0.78, 0.45, 0.3, 0.34],
  [0.4, 0.1, 0.44, 0.15],
]
/** A trinca: em que vão entre colunas desce (fração delas), até onde (fração da altura) e onde foi grampeada. */
const VAO_DA_TRINCA = 0.62
const FIM_DA_TRINCA = 0.6
const GRAMPOS: readonly number[] = [0.135, 0.265, 0.39]
const PALMO_DA_TRINCA = 0.16
/** Até onde a ferrugem das chapas da cinta escorre, em casas. */
const ESCORRE_DA_CINTA = 0.62

/** A demão da parede: a mancha larga, a menor dentro dela e as pinceladas de pé, com beira. */
function demao(x: number, y: number): number {
  const risca = ruido(x * 0.21 + 1.9, y * 0.024 + 6.3)
  return ruido(x * 0.034 + 8.7, y * 0.041 + 14.5) * 1.05 + ruido(x * 0.12 + 26.5, y * 0.14 + 5) * 0.8 + 0.32 * suave(0.1, 0.23, risca) - 0.3 * suave(-0.12, -0.19, risca)
}

/** O tijolo por baixo do reboco: as fiadas, a massa entre elas e a quina de cima de cada um. Devolve a luz dele. */
function pintarTijolo(s: Float32Array, x: number, y: number, g: number): number {
  const alto = y / (0.085 * g)
  const fiada = Math.floor(alto)
  const naFiada = alto - fiada
  const t = x / (0.19 * g) + (fiada & 1) * 0.5 + 0.1 * hash(fiada, 2, 931)
  const tijolo = Math.floor(t)
  pintarPedra(s, TIJOLO, (hash(tijolo, fiada, 932) - 0.5) * 1.5 + ruido(x * 0.3, y * 0.3) * 0.6)
  return naFiada < 0.2 || t - tijolo < 0.09 ? -0.15 : naFiada < 0.4 ? 0.04 : -0.01
}

/** A fachada inteira numa peça só: a parede, a sombra do vizinho, as manchas, o tijolo à vista e as janelas. */
function fachada(o: Obra, grade: Grade): void {
  const { x0, x1, beira, pe, g, tons } = o
  const { colunas, linhas, passoX, passoY, a, b } = grade
  const k = a / MEIA_JANELA[0]
  const largura = x1 - x0
  const altura = pe - beira
  const [vidroA, vidroB] = [a - 0.03 * k, b - 0.03 * k]
  const daCornija = beira + (FACE_DO_PARAPEITO + CORNIJA) * g
  // A beira da sombra inclinada: de cima à direita para baixo à esquerda.
  const cai = (0.72 * altura) / (0.86 * largura)
  const inclina = 1 / Math.sqrt(1 + cai * cai)
  const caidos = REBOCO_CAIDO.map(([u, v, rx, ry]) => ({ x: x0 + u * largura, y: beira + v * altura, rx: rx * g, ry: ry * g }))
  const ferragens = novasFerragens(o, grade, daCornija)
  // A ondulação da beira da sombra só muda com a altura: uma conta por px, e não por ponto pintado.
  const onda = Float32Array.from({ length: Math.ceil(altura) + 4 }, (_, j) => ruido((beira + j) * 0.02 + 4.1, 2.2) * 0.2 * g)

  o.por(caixa(x0, beira - 2, x1, pe, 0.6), (x, y, s, p) => {
    let coluna = Math.floor((x - grade.x0) / passoX)
    let linha = Math.floor((y - grade.y0) / passoY)
    coluna = coluna < 0 ? 0 : coluna >= colunas ? colunas - 1 : coluna
    linha = linha < 0 ? 0 : linha >= linhas ? linhas - 1 : linha
    const i = linha * colunas + coluna
    const dx = x - grade.cx[i]
    const dy = y - grade.cy[i]
    const ax = dx < 0 ? -dx : dx
    const ay = dy < 0 ? -dy : dy
    if (ax < vidroA && ay < vidroB) {
      pintarVidro(s, o, grade, i, dx, dy, k, vidroA, vidroB, x, y, p)
      return
    }

    // ---- a parede, na sombra ou na luz
    const naLuz = suave(-0.05 * g, 0.07 * g, ((x0 + 0.86 * largura - x + onda[y > beira ? (y - beira) | 0 : 0]) * cai - (y - beira)) * inclina)
    const tom = demao(x, y) - 0.22 * suave(0.45, 1, (y - beira) / altura)
    let luz = 0.03 - 0.09 * suave(0.55, 1, (x - x0) / largura)
    pintarPedra(s, tons.parede, tom)
    if (naLuz > 0) {
      const [r, gr, bl] = [s[0], s[1], s[2]]
      pintarPedra(s, tons.naLuz, tom)
      s[0] = r + (s[0] - r) * naLuz
      s[1] = gr + (s[1] - gr) * naLuz
      s[2] = bl + (s[2] - bl) * naLuz
    }
    // A água que escorreu da cornija: línguas compridas, que somem para baixo.
    const agua = ruido(x * 0.17 + 2.7, y * 0.014 + 1.1)
    if (agua > 0.12) luz -= (agua - 0.12) * 0.75 * (1 - 0.8 * limitar((y - daCornija) / altura, 0, 1))

    for (const q of caidos) {
      const ux = (x - q.x) / q.rx
      const uy = (y - q.y) / q.ry
      if (ux < -1.4 || ux > 1.4 || uy < -1.4 || uy > 1.4) continue
      const longe = Math.sqrt(ux * ux + uy * uy) + ruido(x * 0.12, y * 0.12 + q.x) * 0.75 + ruido(x * 0.4, y * 0.4) * 0.16
      // A quina do reboco: no escuro em cima à esquerda, acesa embaixo à direita.
      if (longe < 0.95) luz += pintarTijolo(s, x, y, g) + 0.07 * naLuz
      else if (longe < 1.04) luz += ux + uy < 0 ? -0.15 : 0.14
    }

    luz += emVoltaDaJanela(s, grade, i, dx, dy, ax, ay, k, g, x, y)
    luz += ferragens(x, y, s, p)

    // ---- a sombra da cornija, o pé e as duas quinas
    const debaixo = y - daCornija
    if (debaixo < 0.3 * g) luz -= 0.3 * suave(0.3 * g, 0.02 * g, debaixo + ruido(x * 0.09, 7.7) * 0.05 * g)
    if (y > pe - 1.1 * g) luz -= 0.16 * suave(pe - 0.75 * g, pe - EMBASAMENTO * g, y + ruido(x * 0.05, y * 0.04 + 3) * 0.6 * g)
    if (x - x0 < 0.05 * g) luz += x - x0 < 0.016 * g ? -0.3 : 0.12
    else if (x1 - x < 0.05 * g) luz -= x1 - x < 0.02 * g ? 0.3 : 0.1
    s[3] += luz
  }, { contorno: 0.34 })
}

/** A moldura, o peitoril, a sujeira que desce dele e o clarão da janela acesa. Devolve a luz a somar na parede. */
function emVoltaDaJanela(s: Float32Array, grade: Grade, i: number, dx: number, dy: number, ax: number, ay: number, k: number, g: number, x: number, y: number): number {
  const { a, b } = grade
  const acesa = grade.estado[i] === ACESA ? 0.45 + 0.55 * grade.luz[i] : 0
  const foraX = ax - a
  const foraY = ay - b
  if (foraX < 0 && foraY < 0) {
    // A grossura da parede: a verga e o lado esquerdo no escuro, o direito e o de baixo na luz.
    const deCima = dy + b
    const deBaixo = b - dy
    const daEsquerda = dx + a
    const daDireita = a - dx
    const perto = Math.min(deCima, deBaixo, daEsquerda, daDireita)
    if (acesa > 0 && perto !== deCima) tingir(s, CLARAO, 0.5 * acesa)
    return perto === deCima ? -0.34 : perto === daEsquerda ? -0.24 : perto === deBaixo ? 0.12 : 0.07
  }
  // O peitoril: uma régua de pedra um pouco mais larga que o vão, clara em cima, e a sombra dela.
  const doPeitoril = dy - b
  let luz = 0
  if (doPeitoril >= 0 && ax < a + 0.035 * k) {
    if (doPeitoril < 0.034 * k) {
      if (acesa > 0) tingir(s, CLARAO, 0.34 * acesa)
      return doPeitoril < 0.017 * k ? 0.3 : 0.06
    }
    if (doPeitoril < 0.075 * k) luz -= 0.24 * (1 - (doPeitoril - 0.034 * k) / (0.041 * k))
  }
  // A água suja desce das pontas do peitoril, deste ou do andar de cima.
  const daPonta = Math.abs(ax - a - 0.012 * k) / (0.036 * k)
  if (daPonta < 1) {
    const deste = doPeitoril > 0
    const desde = deste ? doPeitoril : doPeitoril + grade.passoY
    const qual = deste ? i : i - grade.colunas
    const forca = qual < 0 ? 0 : hash(qual, dx > 0 ? 1 : 0, 951)
    const some = 1 - desde / ((0.12 + 0.42 * forca) * g)
    if (some > 0) luz -= 0.24 * some * (1 - daPonta) * (0.7 + ruido(x * 0.5, y * 0.12) * 0.8)
  }
  if (acesa > 0) {
    const fx = foraX > 0 ? foraX : 0
    const fy = foraY > 0 ? foraY : 0
    const longe = Math.sqrt(fx * fx + fy * fy) / (0.13 * k)
    if (longe < 1) {
      const q = (1 - longe) * (1 - longe) * acesa
      tingir(s, CLARAO, 0.34 * q)
      luz += 0.07 * q
    }
  }
  return luz
}

/**
 * O que foi posto na parede para o prédio não abrir: a cinta de pedra no meio da altura, as chapas redondas que
 * prendem os tirantes nela, e os grampos de ferro na trinca. Devolve uma tinta que soma a luz de tudo isso.
 */
function novasFerragens(o: Obra, grade: Grade, daCornija: number): (x: number, y: number, s: Float32Array, p: Peca) => number {
  const { g, tons, beira, pe } = o
  const { colunas, linhas, passoX, passoY } = grade
  const yCinta = grade.y0 + Math.floor(linhas / 2) * passoY - 0.012 * g
  const temCinta = linhas >= 4
  const meiaCinta = 0.03 * g
  const raio = 0.054 * g
  const vao = Math.round(colunas * VAO_DA_TRINCA)
  const xTrinca = grade.x0 + vao * passoX
  const fim = beira + (pe - beira) * FIM_DA_TRINCA
  const grampos = GRAMPOS.map((v) => beira + (pe - beira) * v)
  const quina = (j: number): number => (hash(j, 3, 981) - 0.5) * 0.15 * g
  return (x, y, s, p) => {
    let luz = 0
    // ---- a trinca: pontas retas, a cada palmo para um lado, mais fina quanto mais desce
    const daTrinca = x - xTrinca
    if (daTrinca > -0.14 * g && daTrinca < 0.14 * g && y < fim) {
      const j = (y - daCornija) / (PALMO_DA_TRINCA * g)
      const n = Math.floor(j)
      const longe = daTrinca - quina(n) - (quina(n + 1) - quina(n)) * (j - n)
      const meia = (0.004 + 0.013 * (1 - (y - daCornija) / (fim - daCornija))) * g
      if (longe > -meia && longe < meia) luz -= 0.46
      else if (longe >= meia && longe < meia + 0.014 * g) luz += 0.13
      for (const yg of grampos) {
        const dy = y - yg - daTrinca * 0.12
        const ponta = daTrinca < 0 ? -daTrinca : daTrinca
        if (ponta < 0.088 * g && ((dy > -0.014 * g && dy < 0.014 * g) || (ponta > 0.064 * g && dy > -0.026 * g && dy < 0.026 * g))) {
          tingirFerro(s, tons.ferro, dy < -0.004 * g ? 0.46 : 0.16)
          sujar(s, FERRUGEM, 0.3)
          return 0
        }
        if (ponta < 0.096 * g && dy > 0 && dy < 0.046 * g) luz -= 0.2
      }
    }
    // ---- a cinta e as chapas dos tirantes
    const daCinta = y - yCinta
    if (!temCinta || daCinta < -0.1 * g || daCinta > ESCORRE_DA_CINTA * g) return luz
    const par = Math.floor((x - grade.x0) / (2 * passoX))
    const dx = x - grade.x0 - (2 * par + 1) * passoX
    if (par >= 0 && 2 * par + 1 <= colunas) {
      const longe = Math.sqrt(dx * dx + daCinta * daCinta)
      if (longe < raio) {
        const t = longe > raio * 0.82 ? 0.16 : longe < raio * 0.36 ? 0.5 : 0.28
        tingirFerro(s, tons.ferro, t - ((dx + daCinta) / raio) * 0.16 + batida(x, y, p) * 0.6)
        sujar(s, FERRUGEM, 0.34 + 0.3 * (daCinta / raio))
        return 0
      }
      const sombra = Math.sqrt((dx - 0.02 * g) ** 2 + (daCinta - 0.022 * g) ** 2)
      if (sombra < raio * 1.08) luz -= 0.24
      // A ferrugem que a chuva levou parede abaixo.
      if (daCinta > 0 && dx > -raio && dx < raio) sujar(s, FERRUGEM, 0.62 * escorrido(x * 1.5 + par * 40, y, 0.9 - daCinta / (0.7 * g) - 0.3 * Math.abs(dx / raio), p))
    }
    if (daCinta > -meiaCinta && daCinta < meiaCinta) {
      pintarPedra(s, tons.tampa, -0.62 + ruido(x * 0.08, y * 0.1 + 5) * 0.9)
      return daCinta < -meiaCinta * 0.4 ? 0.16 : daCinta > meiaCinta * 0.55 ? -0.2 : -0.04
    }
    if (daCinta >= meiaCinta && daCinta < meiaCinta + 0.045 * g) luz -= 0.2 * (1 - (daCinta - meiaCinta) / (0.045 * g))
    return luz
  }
}

// ---------- o parapeito e o pé ----------

/** As lascas na beira da tampa: onde (fração da largura), quanto de través (negativo = virada) e para dentro (casas). */
const LASCAS: readonly (readonly [number, number, number])[] = [
  [0.135, 0.3, 0.055],
  [0.47, -0.17, 0.036],
  [0.735, 0.42, 0.078],
]
/** O contorno de uma lasca, de uma ponta à outra: planos retos e tortos, um fundo e um raso. */
const CONTORNO_DA_LASCA: readonly Ponto[] = [[-0.5, 0], [-0.4, 0.62], [-0.16, 1], [0.04, 0.84], [0.1, 0.44], [0.32, 0.56], [0.5, 0]]

/** Quanto a lasca entra no ponto `t` dela (-0,5 a 0,5), de 0 a 1. */
function fundoDaLasca(t: number): number {
  for (let i = 1; i < CONTORNO_DA_LASCA.length; i += 1) {
    const [a, de] = CONTORNO_DA_LASCA[i - 1]
    const [b, ate] = CONTORNO_DA_LASCA[i]
    if (t <= b) return de + ((ate - de) * (t - a)) / (b - a)
  }
  return 0
}

/** Onde falta um pedaço da cornija: de onde até onde, em fração da largura. */
const FALTA_DA_CORNIJA: Ponto = [0.3, 0.345]

/** A frente do parapeito: a tampa clara de ponta a ponta, a face com as juntas e a cornija. */
function parapeitoDaFrente(o: Obra): void {
  const { x0, x1, beira, g, tons } = o
  const largura = x1 - x0
  const daFace = beira + FACE_DO_PARAPEITO * g
  const passo = 0.86 * g
  o.por(caixa(x0 - 0.03 * g, beira - TAMPA_DO_PARAPEITO * g, x1 + 0.03 * g, daFace + CORNIJA * g, 0.8), (x, y, s) => {
    const u = (x - x0) / largura
    let comeu = 0.006 * g * hash(Math.floor(x / (0.11 * g)), 1, 964)
    let quebrada = false
    let racha = false
    for (const [onde, largo, fundo] of LASCAS) {
      const t = ((u - onde) * largura) / (largo * g)
      if (t <= -0.5 || t >= 0.5) continue
      comeu = fundo * g * fundoDaLasca(t)
      quebrada = true
      // Da ponta mais funda sai uma racha, que atravessa a tampa até o outro lado.
      const daRacha = (t + 0.16) * Math.abs(largo) * g - (y - beira) * 0.22 * Math.sign(largo) - ruido(y * 0.35, onde * 50) * 0.05 * g
      racha = daRacha > -0.009 * g && daRacha < 0.009 * g
    }
    const beiraAqui = beira - comeu
    const j = x / passo + 0.3
    const pedra = Math.floor(j)
    const daJunta = (j - pedra) * passo
    const tomDela = (hash(pedra, 3, 961) - 0.5) * 0.6
    if (y < beiraAqui) {
      pintarPedra(s, tons.tampa, mancha(x, y * 1.4, 11) * 1.1 + tomDela)
      s[3] += 0.03 - 0.1 * suave(0.2, 1, u) + (racha ? -0.34 : y > beiraAqui - 0.024 * g ? (quebrada ? -0.12 : 0.15) : 0)
    } else if (y < daFace) {
      const noOco = y < beira - 0.008 * g
      pintarPedra(s, noOco ? tons.naLuz : tons.parede, noOco ? mancha(x * 1.6, y * 1.6, 17) * 1.2 - 0.3 : demao(x, y) + tomDela * 0.6 + 0.15)
      s[3] += 0.03 - (y < beiraAqui + 0.026 * g ? 0.24 : 0)
      const agua = ruido(x * 0.19 + 6.2, y * 0.03)
      if (agua > 0.1) s[3] -= (agua - 0.1) * 0.8
    } else if (u > FALTA_DA_CORNIJA[0] && u < FALTA_DA_CORNIJA[1] + 0.006 * hash(Math.floor(y / 3), 2, 966)) {
      pintarPedra(s, tons.parede, mancha(x, y, 13) - 0.6)
      s[3] -= 0.16
    } else {
      pintarPedra(s, tons.tampa, mancha(x, y, 13) * 0.8 - 0.35)
      s[3] += y < daFace + 0.028 * g ? 0.08 : -0.26
    }
    if (daJunta < 0.018 * g && y < daFace) s[3] -= 0.2
    else if (daJunta < 0.05 * g && y < daFace) s[3] += 0.05
  }, { bisel: 0.7, contorno: 0.26, projeta: { dist: 0.05 * g, forca: 0.32, suave: 0.03 * g } })
}

/** O embasamento: a pedra escura que assenta no chão, um nada mais larga que a parede. */
function embasamento(o: Obra): void {
  const { x0, x1, pe, g, tons } = o
  const alto = pe - EMBASAMENTO * g
  const passo = 0.62 * g
  const molhado = x1 - EIXO_DO_CANO * g + 0.055 * g
  o.por(caixa(x0 - 0.04 * g, alto, x1 + 0.04 * g, pe, 0.8), (x, y, s) => {
    const j = x / passo + 0.1 + ruido(y * 0.1, x * 0.01) * 0.04
    const pedra = Math.floor(j)
    const daJunta = (j - pedra) * passo
    pintarPedra(s, tons.pe, mancha(x, y, 21) * 1.1 + (hash(pedra, 1, 962) - 0.5) * 0.6)
    s[3] += (y < alto + 0.03 * g ? 0.22 : 0) - 0.12 * suave(alto + 0.08 * g, pe, y)
    if (daJunta < 0.018 * g) s[3] -= 0.2
    else if (daJunta < 0.045 * g) s[3] += 0.05
    // Onde o cano despeja, a pedra está sempre molhada.
    const longe = Math.abs(x - molhado) / (0.15 * g)
    if (longe < 1) s[3] -= 0.16 * (1 - longe * longe)
  }, { bisel: 0.8, contorno: 0.34 })
}

// ---------- a cobertura ----------

/** A luz de través de um cano em pé, da esquerda para a direita: o fio claro, o corpo, o escuro e o reflexo. */
export const LUZ_DO_CANO_EM_PE = luzDeTraves([[-1, 0.12], [-0.8, 0.34], [-0.52, 0.72], [-0.3, 0.6], [0.05, 0.32], [0.45, 0.12], [0.75, 0.05], [0.92, 0.16], [1, 0.06]])

/** As poças da cobertura: onde (`u`, `v` de `emCima`) e o tamanho, em casas. */
const POCAS: readonly (readonly [number, number, number, number])[] = [
  [-0.22, 0.47, 0.56, 0.1],
  [1.9, 0.82, 0.3, 0.075],
]

/** O piso da cobertura, de chapa emendada, com o muro do parapeito em volta por dentro. */
function piso(o: Obra): void {
  const { x0, x1, alto, beira, g, gt, tons } = o
  const aba = TAMPA_DO_PARAPEITO * g
  const deTras = alto + aba * 0.8
  const daParede = deTras + 0.17 * g
  const pocas = POCAS.map(([u, v, rx, ry]) => ({ onde: o.emCima(u, v), rx: rx * gt, ry: ry * gt }))
  o.por(caixa(x0, alto, x1, beira + 1, 1), (x, y, s, p) => {
    const daEsquerda = x - x0
    const daDireita = x1 - x
    if (daEsquerda < aba || daDireita < aba || y < deTras) {
      // A tampa do parapeito dos lados e de trás.
      const atras = y < deTras
      const j = (atras ? x : y * 1.3 + 40) / (0.86 * g) + 0.6
      const pedra = Math.floor(j)
      pintarPedra(s, tons.tampa, mancha(x, y, 14) * 1.1 - 0.15 + (hash(pedra, daEsquerda < aba ? 4 : 5, 963) - 0.5) * 0.6)
      s[3] += (daDireita < aba ? -0.1 : 0.02) + (j - pedra < 0.022 ? -0.2 : 0)
      if (!atras && daEsquerda < aba && daEsquerda > aba - 0.024 * g) s[3] += 0.12
      else if (atras && y > deTras - 0.024 * g) s[3] += 0.12
      return
    }
    if (y < daParede) {
      // A face de dentro do parapeito de trás, virada para quem olha.
      pintarPedra(s, tons.parede, demao(x, y) - 0.2)
      s[3] -= 0.06 + (y < deTras + 0.035 * g ? 0.16 : 0)
      return
    }
    // A chapa: faixas de pé com a costura levantada, cada uma emendada numa altura.
    const faixa = x / (0.52 * g) + ruido(y * 0.02, 3.1) * 0.05
    const qual = Math.floor(faixa)
    const naFaixa = (faixa - qual) * 0.52 * g
    const emenda = (y - beira) / (0.74 * g) + hash(qual, 7, 964)
    const chapa = Math.floor(emenda)
    const deitada = (emenda - chapa) * 0.74 * g
    let t = 0.17 + batida(x, y, p) * 0.9 + (hash(qual, chapa, 965) - 0.5) * 0.13
    if (naFaixa < 0.028 * g) t += 0.22
    else if (naFaixa < 0.06 * g) t -= 0.1
    if (deitada < 0.02 * g) t -= 0.12
    else if (deitada < 0.045 * g) t += 0.09
    // A sombra do parapeito da esquerda e a do de trás.
    const naSombra = Math.max(suave(aba + 0.26 * g, aba + 0.18 * g, daEsquerda), suave(daParede + 0.18 * g, daParede + 0.11 * g, y))
    t -= 0.16 * naSombra
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.46 * escorrido(x, y * 1.5, deitada > 0.5 * g ? 0.6 : naFaixa > 0.42 * g ? 0.46 : 0.16, p))
    for (const { onde, rx, ry } of pocas) {
      const ux = (x - onde[0]) / rx
      const uy = (y - onde[1]) / ry
      if (ux < -1.3 || ux > 1.3 || uy < -1.5 || uy > 1.5) continue
      const longe = Math.sqrt(ux * ux + uy * uy) + ruido(x * 0.1 + 4, y * 0.16) * 0.7
      if (longe < 1) {
        tingir(s, POCA, (0.36 + 0.3 * suave(0.2, -0.2, ux + uy + ruido(x * 0.05, y * 0.3) * 1.2)) * (1 - 0.6 * naSombra))
        if (longe > 0.93) s[3] += 0.1
      } else if (longe < 1.14) s[3] -= 0.07
    }
  }, { contorno: 0.3, bisel: 0.6 })
}

/** A caixa de ar: o tampo com a hélice, a frente de venezianas e a sombra no piso. `x`, `y` = o meio do pé da frente. */
export function caixaDeAr(o: Obra, x: number, y: number, largura: number): void {
  const { gt, tons } = o
  const meia = (largura * gt) / 2
  const frente = 0.3 * gt
  const tampo = 0.36 * gt
  const longe = 0.3 * gt
  sombraNoPiso(o, poligono([[x - meia, y - 0.1 * gt], [x + meia, y - frente - tampo], [x + meia + longe, y - 0.36 * gt], [x + meia + longe, y + 0.08 * gt], [x - meia + 0.14 * gt, y + 0.08 * gt]]))
  // A frente: a chapa escura com as venezianas.
  o.por(caixa(x - meia, y - frente - 0.02 * gt, x + meia, y, 0.8), (px, py, s, p) => {
    const t0 = 0.13 + batida(px, py, p) * 0.8 - 0.06 * ((px - x) / meia)
    let t = t0
    if (meia - Math.abs(px - x) > 0.09 * gt && py > y - frente + 0.06 * gt && py < y - 0.045 * gt) {
      const r = (py - y) / (0.058 * gt)
      t = Math.abs(px - x) < 0.02 * gt ? t0 + 0.06 : r - Math.floor(r) < 0.42 ? t0 - 0.12 : t0 + 0.13
    }
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.55 * escorrido(px, py, 0.46, p))
  }, { bisel: 0.7, contorno: 0.28 })
  // O tampo: a chapa clara e a hélice na boca redonda.
  const [hx, hy] = [x - meia * 0.36, y - frente - tampo * 0.5]
  const raio = Math.min(0.165 * gt, meia * 0.5)
  o.por(caixa(x - meia - 0.02 * gt, y - frente - tampo, x + meia + 0.02 * gt, y - frente, 1.2), (px, py, s, p) => {
    let t = 0.42 + batida(px, py, p) - 0.07 * ((px - x) / meia)
    const ex = (px - hx) / raio
    const ey = (py - hy) / (raio * 0.72)
    const r = Math.sqrt(ex * ex + ey * ey)
    if (r < 1) {
      const pa = (Math.atan2(ey, ex) / (Math.PI * 2)) * 4 + r * 0.35 + 0.2
      const naPa = pa - Math.floor(pa)
      t = r < 0.2 ? 0.45 : naPa < 0.52 ? 0.2 + (0.52 - naPa) * 0.34 : 0.02
      if (ex + ey < -0.7) t -= 0.08
    } else if (r < 1.24) t += ex + ey < 0 ? 0.16 : -0.12
    else if (Math.abs(px - x - meia * 0.42) < 0.012 * gt) t -= 0.12
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.46 * escorrido(px, py * 1.6, r < 1.5 ? 0.2 : 0.4, p))
  }, { bisel: 0.9, contorno: 0.24 })
}

/** Uma sombra no piso da cobertura, macia na ponta. */
export function sombraNoPiso(o: Obra, forma: Forma): void {
  o.por(forma, (_x, _y, s) => tingirFerro(s, o.tons.ferro, 0), { contorno: 0, suave: 0.035 * o.gt, alfa: 0.62 })
}

/** Uma chaminé de ferro: o tubo, as duas cintas, o chapéu e a fuligem. `x`, `y` = o pé dela no piso. */
export function chamine(o: Obra, x: number, y: number, raio: number, alto: number): void {
  const { gt, tons } = o
  const [r, h] = [raio * gt, alto * gt]
  const topo = y - h
  const volta = (q: number): number => 0.35 * r * Math.sqrt(Math.max(0, 1 - q * q))
  sombraNoPiso(o, capsula(x + r * 0.3, y, x + r + 0.34 * gt, y + 0.2 * gt, r * 0.85))
  o.por({ b: [x - r, topo, x + r, y + r * 0.35], d: (px, py) => Math.max(Math.abs(px - x) - r, topo - py, py - y - volta((px - x) / r)) }, (px, py, s, p) => {
    const q = (px - x) / r
    const desce = (py - topo) / h
    let t = LUZ_DO_CANO_EM_PE(q) * 0.8 + batida(px, py, p) * 0.9
    for (const onde of [0.34, 0.9]) {
      const daCinta = py - volta(q) - (topo + h * onde)
      if (daCinta > -0.028 * gt && daCinta < 0.028 * gt) t += daCinta < -0.008 * gt ? 0.14 : 0.02
      else if (daCinta >= 0.028 * gt && daCinta < 0.06 * gt) t -= 0.13
    }
    tingirFerro(s, tons.ferro, t - 0.22 * suave(0.34, 0.08, desce))
    sujar(s, FERRUGEM, 0.8 * escorrido(px * 1.5, py, desce < 0.34 ? 0.2 : 0.74 - 0.5 * (desce - 0.34), p))
  }, { contorno: 0.28 })
  // O chapéu: um cone baixo sobre a boca, com o vão escuro por onde a fumaça sai.
  o.por(caixa(x - r * 0.8, topo - 0.07 * gt, x + r * 0.8, topo + 0.01 * gt, 0.4), (_px, _py, s) => tingirFerro(s, tons.ferro, 0), { contorno: 0 })
  const aba = topo - 0.06 * gt
  o.por(poligono([[x - r * 1.5, aba], [x - r * 1.36, aba - 0.035 * gt], [x - r * 0.2, aba - 0.15 * gt], [x + r * 0.2, aba - 0.15 * gt], [x + r * 1.36, aba - 0.035 * gt], [x + r * 1.5, aba], [x + r * 0.8, aba + 0.03 * gt], [x - r * 0.8, aba + 0.03 * gt]]), (px, py, s, p) => {
    tingirFerro(s, tons.ferro, LUZ_DO_CANO_EM_PE((px - x) / (r * 1.5)) * 0.95 + batida(px, py, p) * 0.7 - (py > aba - 0.012 * gt ? 0.16 : 0))
  }, { contorno: 0.28, bisel: 0.6, projeta: { dist: 0.03 * gt, forca: 0.4, suave: 0.02 * gt } })
}

/** O que há em cima da cobertura comum: a caixa de ar, as duas chaminés e o cano fino que vai dela até a calha. */
function coberturaComum(o: Obra): void {
  const [cx, cy] = o.emCima(-1.28, 0.76)
  const [ax, ay] = o.emCima(0.92, 0.72)
  const [bx, by] = o.emCima(1.42, 0.56)
  canoDoPiso(o, cx + 0.5 * o.gt, o.emCima(0, 0.6)[1])
  caixaDeAr(o, cx, cy, 1.2)
  chamine(o, bx, by, 0.1, 0.66)
  chamine(o, ax, ay, 0.135, 0.82)
}

/** O cano que corre pelo piso, da caixa até a calha do canto. */
function canoDoPiso(o: Obra, de: number, y: number): void {
  const { gt, g, x1, beira, tons } = o
  const ate = x1 - EIXO_DO_CANO * g
  const r = 0.042 * gt
  const pontos: Ponto[] = [[de, y], [ate, y], [ate, beira]]
  sombraNoPiso(o, cadeia(pontos.map(([x, py]): Ponto => [x + 0.06 * gt, py + 0.06 * gt]), r))
  o.por(cadeia(pontos, r), (x, py, s, p) => {
    const deitado = x < ate - r * 1.2 || py < y
    const q = deitado ? (py - y) / r : (x - ate) / r
    let t = LUZ_DO_CANO_EM_PE(limitar(q, -1, 1)) * 0.85 + batida(x, py, p) * 0.7
    const anel = x / (0.6 * gt)
    if (deitado && anel - Math.floor(anel) < 0.07) t += 0.1
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.5 * escorrido(x, py * 2, 0.46, p))
  }, { contorno: 0.3 })
}

// ---------- o cano de descida ----------

/** A calha no alto e o tubo que desce até o pé, com as abraçadeiras e o remendo no meio do caminho. */
function canoDeDescida(o: Obra): void {
  const { x1, beira, pe, g, tons } = o
  const x = x1 - EIXO_DO_CANO * g
  const r = RAIO_DO_CANO * g
  const boca = beira + (FACE_DO_PARAPEITO + CORNIJA) * g
  const funil = boca + 0.2 * g
  const fim = pe - 0.085 * g
  // O desvio: no meio do caminho o cano foi remendado e desce um palmo para o lado.
  const quebra = beira + (pe - beira) * 0.56
  const eixo = (y: number): number => x + 0.055 * g * suave(quebra - 0.06 * g, quebra + 0.06 * g, y)
  const volta = (q: number): number => 0.3 * r * Math.sqrt(Math.max(0, 1 - q * q))
  const tubo: Forma = {
    b: [x - r, funil - 2, x + r + 0.06 * g, fim + r * 0.3],
    d: (px, py) => Math.max(Math.abs(px - eixo(py)) - r, funil - 2 - py, py - fim - volta((px - eixo(py)) / r)),
  }
  const quantas = Math.max(1, Math.round((fim - funil) / (0.98 * g)))
  const abracadeiras = Array.from({ length: quantas }, (_, i) => funil + ((fim - funil) * (i + 0.5 + (hash(i, 1, 971) - 0.5) * 0.3)) / quantas)
  o.por({ b: [tubo.b[0], funil, o.x1 - 0.5, fim], d: (px, py) => tubo.d(px - 0.085 * g, py - 0.05 * g) }, (_x, _y, s) => pintarPedra(s, tons.pe, -0.8), { contorno: 0, suave: 0.03 * g, alfa: 0.6 })
  o.por(tubo, (px, py, s, p) => {
    const q = limitar((px - eixo(py)) / r, -1, 1)
    let t = LUZ_DO_CANO_EM_PE(q) * 0.88 + batida(px, py, p) * 0.8
    let fonte = 0.2
    for (const onde of abracadeiras) {
      const longe = py - volta(q) - onde
      if (longe > 0.05 * g && longe < 0.5 * g) fonte = Math.max(fonte, 0.78 - longe / (0.7 * g))
      if (longe >= 0.05 * g && longe < 0.085 * g) t -= 0.14
    }
    // O bocal: um lábio de ferro grosso, e depois dele só o escuro.
    const doFim = py - volta(q) - fim
    if (doFim > -0.06 * g) t += doFim > -0.022 * g ? -0.2 : 0.14
    tingirFerro(s, tons.ferro, t)
    sujar(s, FERRUGEM, 0.8 * escorrido(px * 1.3, py, fonte, p))
  }, { contorno: 0.3 })
  for (const onde of abracadeiras) {
    const ex = eixo(onde)
    o.por(caixa(ex - r * 1.6, onde - 0.045 * g, ex + r * 1.6, onde + 0.045 * g, 0.8), (px, py, s, p) => {
      const q = limitar((px - ex) / (r * 1.15), -1, 1)
      tingirFerro(s, tons.ferro, LUZ_DO_CANO_EM_PE(q) * 0.8 + 0.06 + batida(px, py, p) * 0.6 - (py > onde + 0.02 * g ? 0.12 : 0))
      sujar(s, FERRUGEM, 0.26)
    }, { contorno: 0.3, bisel: 0.5, projeta: { dist: 0.03 * g, forca: 0.3, suave: 0.02 * g } })
  }
  // O funil da calha.
  const largo = 0.17 * g
  o.por(poligono([[x - largo, boca - 0.05 * g], [x + largo, boca - 0.05 * g], [x + largo, boca + 0.07 * g], [x + r * 1.15, funil + 0.02 * g], [x - r * 1.15, funil + 0.02 * g], [x - largo, boca + 0.07 * g]]), (px, py, s, p) => {
    const t = LUZ_DO_CANO_EM_PE(limitar((px - x) / largo, -1, 1)) * 0.75 + 0.06 + batida(px, py, p) * 0.8
    tingirFerro(s, tons.ferro, t + (py < boca - 0.02 * g ? 0.2 : py > boca + 0.07 * g ? -0.07 : 0))
    sujar(s, FERRUGEM, 0.7 * escorrido(px, py, 0.5, p))
  }, { contorno: 0.3, bisel: 0.7, projeta: { dist: 0.06 * g, forca: 0.36, suave: 0.03 * g } })
}

// ---------- o varal ----------

interface Roupa {
  /** Onde na corda (0 a 1), a largura e a altura em casas. */
  readonly em: number
  readonly largura: number
  readonly altura: number
  readonly cor: Rgb
  readonly manga: boolean
}

const ROUPAS: readonly Roupa[] = [
  { em: 0.17, largura: 0.15, altura: 0.17, cor: [0xae, 0xa9, 0xa8], manga: true },
  { em: 0.41, largura: 0.12, altura: 0.12, cor: [0x82, 0x54, 0x55], manga: false },
  { em: 0.63, largura: 0.16, altura: 0.18, cor: [0x9c, 0x9c, 0xa6], manga: true },
  { em: 0.86, largura: 0.09, altura: 0.14, cor: [0x86, 0x7f, 0x74], manga: false },
]

/** Um varal entre duas janelas do mesmo andar: a corda frouxa e quatro roupas. É o que dá o tamanho do prédio. */
function varal(o: Obra, grade: Grade): void {
  if (grade.colunas < 5 || grade.linhas < 4) return
  const { g } = o
  const linha = Math.min(grade.linhas - 2, Math.round(grade.linhas * 0.57))
  const i = linha * grade.colunas + Math.min(grade.colunas - 4, 2)
  const [xa, ya] = [grade.cx[i] + grade.a * 0.9, grade.cy[i] + grade.b + 0.05 * g]
  const [xb, yb] = [grade.cx[i + 3] - grade.a * 0.9, grade.cy[i + 3] + grade.b + 0.04 * g]
  const corda = (t: number): Ponto => [xa + (xb - xa) * t, ya + (yb - ya) * t + 0.085 * g * 4 * t * (1 - t)]
  for (const r of ROUPAS) {
    const [x, y] = corda(r.em)
    const [m, h] = [(r.largura * g) / 2, r.altura * g]
    const torce = (r.em - 0.5) * 0.03 * g
    const pano = r.manga
      ? poligono([[x - m * 0.62, y], [x + m * 0.62, y], [x + m * 1.25, y + h * 0.34], [x + m * 0.98, y + h * 0.52], [x + m * 0.66, y + h * 0.36], [x + m * 0.7 + torce, y + h], [x - m * 0.66 + torce, y + h * 0.97], [x - m * 0.66, y + h * 0.36], [x - m, y + h * 0.5], [x - m * 1.25, y + h * 0.32]])
      : poligono([[x - m, y], [x + m, y], [x + m * 0.92 + torce, y + h], [x - m * 0.86 + torce, y + h * 0.94]])
    o.por(pano, (px, py, s) => {
      s[0] = r.cor[0]
      s[1] = r.cor[1]
      s[2] = r.cor[2]
      s[3] += Math.sin(((px - x) / m) * 3.1 + r.em * 9) * 0.07 + ruido(px * 0.3, py * 0.2) * 0.12 - 0.12 * suave(0, h, py - y) - (px > x ? 0.05 : 0)
    }, { contorno: 0.28, bisel: 0.4, projeta: { dist: 0.07 * g, forca: 0.34, suave: 0.04 * g } })
  }
  o.por(cadeia(Array.from({ length: 9 }, (_, j) => corda(j / 8)), 0.0085 * g), (_x, _y, s) => {
    s[0] = 0x92
    s[1] = 0x8b
    s[2] = 0x86
  }, { contorno: 0.1, projeta: { dist: 0.07 * g, forca: 0.22, suave: 0.02 * g } })
}

// ---------- o prédio inteiro ----------

/** O prédio na cena: a sombra no chão, a fachada, a cobertura com o que houver em cima, o parapeito e o cano. */
export function erguerPredio(c: ContextoDoMovel, cena: Cena, jeito: JeitoDoPredio): void {
  const o = novaObra(c, cena)
  const { x0, x1, pe, g } = o
  const base = caixa(x0 - 0.04 * g, pe - 0.5 * g, x1 + 0.04 * g, pe, 1)
  // O contato é fraco de propósito: a sombra firme do pé é a que a 3/4 em pé acrescenta.
  cena.sombras.push({ forma: base, z: 0.85 * g, forca: 0.19, suave: 0.1 * g }, contato(base, 0.1))
  const grade = novaGrade(o, jeito)
  fachada(o, grade)
  embasamento(o)
  if (jeito.varal) varal(o, grade)
  piso(o)
  jeito.emCima(o)
  parapeitoDaFrente(o)
  canoDeDescida(o)
}

/** O jeito do prédio aceso; as versões partem dele. */
export const ACESO: JeitoDoPredio = { acesas: ACESAS, tapadas: TAPADAS, quebradas: 0, varal: true, emCima: coberturaComum }

/** O prédio aceso, a versão de sempre. */
export const montarPredioDeJanelas: MontarMovel = (c, cena) => erguerPredio(c, cena, ACESO)
