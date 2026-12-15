/**
 * A FACHADA do relógio (`../relogioEmblema.ts`): o fundo escuro do arco, a parede malva e a soleira, as duas pilastras
 * com o capitel em degraus, as 11 aduelas, as duas janelinhas acesas e, quando o objeto é mais largo que 6 por 5, os
 * ombros de parede que descem dos dois lados. Tudo de frente. Não é um objeto.
 */
import { hash, type Rgb } from '../../../ruido'
import { escorrido } from '../canhaoColossal'
import { caixa, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, ruido } from '../motor'
import { acharPedra, limitar, luzDaQuina, mancha, PEDRA, pintarPedra, suave, tingir, type TomDaPedra } from '../pedraDeMuralha'
import { ARO, foraDaCaixa, GRAUS, LUZ_X, LUZ_Y, menosPerto, poligonoBarato, type Obra, type Pintar } from './obra'

// ---------- as medidas (casas do desenho, a partir do eixo dos ponteiros) ----------

/** O arco: o vão, a moldura e a chave, que sobe mais que as outras pedras. */
const VAO = 1.8
const MOLDURA = 2.34
const CHAVE = { de: 1.75, ate: 2.465, meioAngulo: 9.5 * GRAUS } as const
/** Cinco aduelas de cada lado da chave: onze ao todo. */
const ADUELAS_DE_CADA_LADO = 5
const PASSO_DA_ADUELA = (Math.PI / 2 - CHAVE.meioAngulo) / ADUELAS_DE_CADA_LADO
/** Quanto o fundo do arco fica para dentro: o tamanho da sombra que a moldura faz nele. */
const FUNDURA = 0.2

/** As lajes do capitel, de baixo para cima: [de, até] em x e em y. */
const CAPITEL: readonly (readonly [number, number, number, number])[] = [
  [1.885, 2.84, 0.36, 0.49],
  [1.815, 2.905, 0.215, 0.365],
  [1.735, 2.98, -0.01, 0.225],
]
const FUSTE = { alto: 0.48, dentro: 1.945, fora: 2.795, abre: 0.05 } as const
/** A base da pilastra, contada do chão para cima. */
const BASE = { degrau: 0.42, chao: 0.26 } as const
const SOLEIRA = { alto: 1.6, baixo: 1.8 } as const
const JANELA = { x: 2.37, alto: 0.9, baixo: 1.5, meia: 0.155 } as const

/** Onde começam os ombros de parede e até onde eles descem em curva. */
const OMBRO = { de: 2.8, alto: 0.72, baixo: 1.5, curva: 1.15 } as const

// ---------- a cantaria ----------

let numeroDoBloco = 0

/** A luz das juntas de uma parede de blocos no ponto (px): fiadas de `alto`, pedras de `passo`; deixa o número do bloco. */
function luzDoBloco(x: number, y: number, alto: number, passo: number, sal: number, q: number): number {
  acharPedra(y, alto, sal)
  const [cima, baixo, fiada] = [PEDRA[0], PEDRA[1], PEDRA[2]]
  acharPedra(x, passo, sal + 31 + fiada * 7)
  const [esquerda, direita] = [PEDRA[0], PEDRA[1]]
  numeroDoBloco = fiada * 53 + PEDRA[2]
  const deitada = cima < baixo ? luzDaQuina(cima / q, 0.15) : luzDaQuina(baixo / q, -0.12)
  const emPe = esquerda < direita ? luzDaQuina(esquerda / q, 0.11) : luzDaQuina(direita / q, -0.11)
  return Math.abs(deitada) > Math.abs(emPe) ? deitada : emPe
}

/** A parede de blocos grandes: cada pedra com o seu tom e a mancha por cima. */
function paredeDeBlocos(o: Obra, tom: TomDaPedra, sal: number, noFim?: Pintar): Pintar {
  const { g, q } = o
  const alto = 0.36 * g
  const passo = 0.82 * g
  return (x, y, s, p) => {
    const junta = luzDoBloco(x, y, alto, passo, sal, q)
    pintarPedra(s, tom, mancha(x / q, y / q, sal) * 0.75 + (hash(numeroDoBloco, 5, sal) - 0.5) * 0.7)
    s[3] += junta
    noFim?.(x, y, s, p)
  }
}

/**
 * Uma laje de moldura, de frente: a quina de cima pega a luz de ponta a ponta, a barriga fica na sombra, e a ponta da
 * direita escurece.
 */
export function laje(o: Obra, x0: number, y0: number, x1: number, y1: number, sal: number, sombra = 0.07, lascas: readonly (readonly [number, number, number])[] = [], tom: TomDaPedra = o.tons.creme): void {
  const { g, q, tons } = o
  const [a, b] = [Math.min(x0, x1) * g, Math.max(x0, x1) * g]
  const [cima, baixo] = [y0 * g, y1 * g]
  const alto = baixo - cima
  const quina = limitar(0.3 * alto, 1.6, 0.075 * g)
  // As lascas: [onde na beira, em x, se em cima (0) ou embaixo (1), tamanho], em casas.
  let pedra: Forma = caixa(a, cima, b, baixo, 0.018 * g)
  let quebrado: Forma | null = null
  for (const [onde, embaixo, tamanho] of lascas) {
    const [lx, ly, t] = [onde * g, embaixo > 0 ? baixo : cima, tamanho * g]
    const v = embaixo > 0 ? -1 : 1
    const lasca = poligono([[lx - 1.2 * t, ly - v * t], [lx - t, ly + v * 0.12 * t], [lx - 0.36 * t, ly + v * 0.52 * t], [lx + 0.2 * t, ly + v * 0.38 * t], [lx + 0.78 * t, ly + v * 0.74 * t], [lx + 1.2 * t, ly + v * 0.1 * t], [lx + 1.3 * t, ly - v * t]])
    pedra = menosPerto(pedra, lasca)
    quebrado = quebrado === null ? lasca : uniao(quebrado, lasca)
  }
  o.por(
    pedra,
    (x, y, s) => {
      const deCima = y - cima
      const deBaixo = baixo - y
      let m = mancha(x / q, y / q, sal) * 0.62
      if (deCima < quina) m += 0.95 - (0.35 * deCima) / quina
      else m += 0.08 - 0.75 * suave(0.55, 0, deBaixo / alto)
      // As duas pontas: a da esquerda acesa, a da direita virada para a sombra.
      const daPonta = suave(0.09 * g, 0, x - a) * 0.4 - suave(0.13 * g, 0, b - x) * 0.85
      pintarPedra(s, tom, m + daPonta)
      // O lascado da quina: aqui e ali o fio de luz some numa mossa, mais funda no meio do que nas pontas.
      const mossa = ruido(x * 0.075 / q + sal, sal * 3.1) * 2.4 - 0.62 - deCima / (quina * 1.5)
      if (mossa > 0) tingir(s, tom.escuro, Math.min(0.62, mossa * 3))
      // O encardido que junta embaixo, em manchas largas.
      tingir(s, tons.sujo, 0.55 * suave(0.1, 0.42, ruido(x * 0.03 / q + sal, y * 0.05 / q) + 0.34 * suave(0.6, 0, deBaixo / alto)))
      // A pedra nova dentro da lasca: clara, com a batida irregular.
      // Longe da caixa da lasca a conta dá mais que 0,05 casa: não precisa medir.
      const daLasca = quebrado === null || foraDaCaixa(quebrado.b, x, y) >= 0.05 * g ? 99 : quebrado.d(x, y)
      if (daLasca < 0.05 * g) {
        tingir(s, tom.claro, 0.62 * suave(0.05 * g, 0, daLasca))
        s[3] -= 0.14 * suave(0.05 * g, 0, daLasca) * (ruido(x * 0.24, y * 0.2) > 0 ? 1 : 0)
      }
    },
    { projeta: { dist: sombra * g, forca: 0.4, suave: 0.5 * sombra * g } },
  )
}

// ---------- o fundo do arco ----------

/** O vão do arco. Abaixo do capitel, que esconde o degrau, ele abre até encostar no fuste das pilastras. */
function formaDoVao(o: Obra, raio: number, ate: number): Forma {
  const [r, baixo] = [raio * o.g, ate * o.g]
  const [largo, degrau] = [(FUSTE.dentro + 0.03) * o.g, 0.18 * o.g]
  return {
    b: [-largo, -r, largo, baixo],
    d: (x, y) => (y < 0 ? Math.sqrt(x * x + y * y) - r : Math.max(Math.abs(x) - (y < degrau ? r : largo), y - baixo)),
  }
}

/** Quanto o relógio aceso doura a pedra em volta dele, a `fora` casas do aro. */
const clarao = (fora: number): number => (fora < 0 ? 1 : fora > 0.46 ? 0 : (1 - fora / 0.46) ** 2)
const DOURADO: Rgb = [0x96, 0x6f, 0x4e]

/** O fundo do arco: reboco de vinho quase sem luz, a sombra da moldura por cima e a quina de dentro da parede. */
function fundoDoArco(o: Obra, aceso: boolean): void {
  const { g, q, tons } = o
  const vao = formaDoVao(o, VAO, SOLEIRA.alto + 0.19)
  const dentro = 0.13 * g
  o.por(
    vao,
    (x, y, s, p) => {
      const daBeira = -vao.d(x, y)
      const r = Math.sqrt(x * x + y * y)
      if (daBeira < dentro) {
        // A espessura da parede: escura do lado da luz (ela olha para longe), acesa do outro.
        const [nx, ny] = y < 0 ? [-x / r, -y / r] : [x > 0 ? -1 : 1, 0]
        const virada = nx * LUZ_X + ny * LUZ_Y
        pintarPedra(s, tons.sombra, virada * 1.05 - 0.2 + mancha(x / q, y / q, 41) * 0.5)
        // Cada pedra da volta de dentro.
        const ao = y < 0 ? Math.atan2(x, -y) * r : (x > 0 ? 1 : -1) * (Math.PI / 2) * VAO * g + y
        acharPedra(ao, 0.42 * g, 43)
        s[3] += PEDRA[0] < PEDRA[1] ? luzDaQuina(PEDRA[0] / q, 0.08) : luzDaQuina(PEDRA[1] / q, -0.08)
        if (dentro - daBeira < 1.1 * q) s[3] -= 0.2
        if (aceso) tingir(s, DOURADO, 0.3 * suave(0.1, 0.9, virada))
        return
      }
      const naSombra = suave(-0.05 * g, 0.05 * g, vao.d(x + LUZ_X * FUNDURA * g, y + LUZ_Y * FUNDURA * g) + dentro * 0.7)
      pintarPedra(s, tons.fundo, mancha(x / q, y / q, 47) * 0.95 + 0.22 - 1.1 * naSombra)
      // O pó e a água que descem do aro: o verde apagado do latão, só na metade de baixo.
      const queda = y > 0.4 * g ? suave(1.85, 1.15, y / g) * suave(1.15, 0.55, Math.abs(x) / g) : 0
      tingir(s, [0x55, 0x57, 0x58], escorrido(x * 0.8, y, queda, p) * 0.42)
      if (aceso) tingir(s, DOURADO, 0.5 * clarao(r / g - ARO))
    },
    { contorno: 0.3 },
  )
}

// ---------- a parede de baixo e a soleira ----------

function paredeEmbaixo(o: Obra): void {
  const { g } = o
  const chao = o.meiaAltura - 0.03
  o.por(caixa(-1.97 * g, (SOLEIRA.baixo - 0.06) * g, 1.97 * g, chao * g), paredeDeBlocos(o, o.tons.malva, 61, (x, y, s, p) => {
    // A sombra comprida da soleira e o encardido que pinga dela.
    const desce = y / g - SOLEIRA.baixo
    tingir(s, o.tons.escuro, 0.66 * suave(0.2, 0.04, desce))
    tingir(s, o.tons.sujo, escorrido(x, y, suave(0.75, 0.1, desce), p) * 0.5)
    s[3] -= 0.12 * suave(0.22, 0, chao - y / g)
  }))
  laje(o, -1.97, chao - BASE.chao * 0.7, 1.97, chao, 62, 0.02)
  // A soleira em dois degraus: o de baixo, estreito, some na sombra do de cima.
  laje(o, -1.97, SOLEIRA.baixo - 0.03, 1.97, SOLEIRA.baixo + 0.075, 63, 0.05)
  laje(o, -1.97, SOLEIRA.alto, 1.97, SOLEIRA.baixo, 64, 0.09, [[-0.86, 1, 0.11], [1.2, 0, 0.075]])
}

// ---------- as pilastras ----------

const AMBAR_FRACO: Rgb = [0xa4, 0x7a, 0x47]
const AMBAR_FORTE: Rgb = [0xe0, 0xab, 0x58]
const CAIXILHO: Rgb = [0x50, 0x3c, 0x3b]

/** A janelinha em arco: a moldura rasa, o vão aceso com um pinázio e o peitoril. `forte` = quanto a luz de dentro vale. */
function janelinha(o: Obra, lado: number, forte: number): void {
  const { g, q, tons } = o
  const cx = lado * JANELA.x * g
  const vao = (meia: number, alto: number, baixo: number): Forma => {
    const [w, a, b] = [meia * g, alto * g + meia * g, baixo * g]
    return { b: [cx - w, a - w, cx + w, b], d: (x, y) => (y < a ? Math.hypot(x - cx, y - a) - w : Math.max(Math.abs(x - cx) - w, y - b)) }
  }
  // O claro que a janela põe na pedra em volta.
  if (forte > 0) {
    o.por(elipse(cx, (JANELA.baixo + 0.02) * g, 0.4 * g, 0.5 * g), (_x, _y, s) => tingir(s, DOURADO, 1), { contorno: 0, suave: 0.36 * g, alfa: 0.3 * forte })
  }
  o.por(vao(JANELA.meia + 0.065, JANELA.alto - 0.065, JANELA.baixo), (x, y, s) => {
    pintarPedra(s, tons.sombra, 0.5 * suave(0, -0.2 * g, x - cx) + 0.4 * suave(0, -0.3 * g, y - JANELA.alto * g) + mancha(x / q, y / q, 71) * 0.5)
  }, { bisel: 0.02 * g, contorno: 0.3 })
  const luz = vao(JANELA.meia, JANELA.alto, JANELA.baixo)
  o.por(luz, (x, y, s) => {
    const [u, v] = [(x - cx) / g, y / g]
    const daBeira = -luz.d(x, y) / g
    // A parede funda do lado de cá da luz, e o pinázio com a travessa.
    if (u < -JANELA.meia + 0.045 || daBeira < 0.02 || Math.abs(u - 0.012) < 0.013 || Math.abs(v - 1.2) < 0.013) {
      tingir(s, forte > 0 ? CAIXILHO : tons.escuro, 1)
      s[4] = 0.35 * forte
      return
    }
    const baixo = suave(0.95, 1.46, v)
    const claro = limitar(0.25 + 0.75 * baixo + ruido(x * 0.09, y * 0.08 + lado * 7) * 0.5, 0, 1)
    tingir(s, AMBAR_FRACO, 1)
    tingir(s, AMBAR_FORTE, claro)
    s[4] = 0.92
    if (forte < 1) {
      tingir(s, CAIXILHO, 1 - forte)
      s[4] = 0.92 * forte
    }
  }, { contorno: 0.32 })
  laje(o, lado * JANELA.x - 0.265, JANELA.baixo - 0.01, lado * JANELA.x + 0.265, JANELA.baixo + 0.085, 72 + lado, 0.05)
}

/** A pilastra: o fuste que abre um pouco para baixo, em fiadas de pedra, com a face de lado na sombra. */
function pilastra(o: Obra, lado: number, janela: number): void {
  const { g, q, tons } = o
  const chao = o.meiaAltura - 0.03
  const pe = chao - BASE.degrau
  const cresce = (y: number): number => (FUSTE.abre * (y / g - FUSTE.alto)) / (pe - FUSTE.alto)
  const beira = (y: number): readonly [number, number] => {
    const abre = cresce(y)
    const [a, b] = [FUSTE.dentro - abre * 0.4, FUSTE.fora + abre]
    return lado > 0 ? [a * g, b * g] : [-b * g, -a * g]
  }
  const [cima, baixo] = [FUSTE.alto * g, (pe + 0.03) * g]
  const [c0, c1] = beira(cima)
  const [b0, b1] = beira(baixo)
  const sal = 80 + lado
  // O miolo da pilastra atrás das molduras: é o que aparece no fundo das lascas.
  for (const [alto, fim] of [[0.02, FUSTE.alto + 0.05], [pe, chao - 0.02]]) {
    const [a, b] = [lado * (FUSTE.dentro - 0.05) * g, lado * FUSTE.fora * g]
    o.por(caixa(Math.min(a, b), alto * g, Math.max(a, b), fim * g), (x, y, s) => pintarPedra(s, tons.sombra, -0.7 + mancha(x / q, y / q, sal) * 0.5), { contorno: 0 })
  }
  // A pilastra da esquerda puxa para o quente, a da direita para o malva: ela olha menos para a luz.
  const viragem: Rgb = lado < 0 ? [0xa6, 0x8a, 0x6a] : [0x98, 0x84, 0x76]
  o.por(poligonoBarato([[c0, cima], [c1, cima], [b1, baixo], [b0, baixo]]), (x, y, s, p) => {
    const [esquerda, direita] = beira(y)
    const daEsquerda = x - esquerda
    const daDireita = direita - x
    // A face de lado, estreita, do lado de lá da luz.
    if (daDireita < 0.085 * g) {
      acharPedra(y, 0.4 * g, sal)
      pintarPedra(s, tons.sombra, mancha(x / q, y / q, sal) * 0.7 - 0.25)
      s[3] += PEDRA[0] < PEDRA[1] ? luzDaQuina(PEDRA[0] / q, 0.06) : luzDaQuina(PEDRA[1] / q, -0.06)
      if (daDireita > 0.085 * g - 1.2 * q) s[3] -= 0.16
      return
    }
    acharPedra(y, 0.4 * g, sal)
    const [deCima, deBaixo, fiada] = [PEDRA[0], PEDRA[1], PEDRA[2]]
    // Uma junta em pé por fiada, ora mais para um lado, ora para o outro; algumas pedras pegam a largura toda.
    const onde = esquerda + (0.26 + 0.42 * hash(fiada, 9, sal)) * g
    const inteira = hash(fiada, 11, sal) > 0.62
    const daJunta = inteira ? 99 : Math.abs(x - onde)
    const numero = fiada * 3 + (!inteira && x > onde ? 1 : 0)
    let luz = deCima < deBaixo ? luzDaQuina(deCima / q, 0.17) : luzDaQuina(deBaixo / q, -0.13)
    if (daJunta < 3 * q) {
      const emPe = luzDaQuina(daJunta / q, x > onde ? 0.12 : -0.12)
      if (Math.abs(emPe) > Math.abs(luz)) luz = emPe
    }
    const aresta = suave(0.075 * g, 0.02 * g, daEsquerda) * 0.75
    pintarPedra(s, tons.creme, mancha(x / q, y / q, sal) * 0.85 + (hash(numero, 13, sal) - 0.5) * 0.5 + aresta - 0.18 * suave(0.3 * g, 0.75 * g, daEsquerda))
    tingir(s, viragem, lado < 0 ? 0.42 : 0.24)
    s[3] += luz
    // O encardido: desce do capitel em línguas e sobe do chão em mancha.
    const alto = y / g - FUSTE.alto
    tingir(s, tons.sujo, escorrido(x * 0.5 / q, y / q, suave(1.15, 0.05, alto), p) * 0.7)
    tingir(s, tons.sujo, 0.6 * suave(0.5, -0.05, pe - y / g + ruido(x * 0.05, sal) * 0.5))
  }, { contorno: 0.28, projeta: { dist: 0.06 * g, forca: 0.36, suave: 0.04 * g } })
  // A base, do degrau de cima para o do chão.
  const [a, b] = [1.86, 2.91]
  laje(o, lado * a, pe, lado * b, chao - BASE.chao + 0.02, 90 + lado, 0.04)
  laje(o, lado * (a - 0.06), chao - BASE.chao, lado * (b + 0.07), chao, 93 + lado, 0.03, lado > 0 ? [[2.86, 0, 0.13]] : [[-2.2, 0, 0.07]])
  janelinha(o, lado, janela)
  CAPITEL.forEach(([x0, x1, y0, y1], i) => laje(o, lado * x0, y0, lado * x1, y1, 100 + i * 3 + lado, 0.075, i < 2 ? [] : lado < 0 ? [[-2.95, 1, 0.12]] : [[2.12, 1, 0.08]]))
  // O bloco em cima do capitel, fora do arco, com o tampo em bico.
  const [e, f] = [lado > 0 ? 2.5 * g : -2.88 * g, lado > 0 ? 2.88 * g : -2.5 * g]
  const topo = -0.36 * g
  o.por(poligonoBarato([[e, -0.005 * g], [e, topo], [(e + f) / 2, topo - 0.17 * g], [f, topo], [f, -0.005 * g]]), (x, y, s) => {
    const noBico = y < topo
    const m = mancha(x / q, y / q, 110 + lado) * 0.7
    const meio = (e + f) / 2
    pintarPedra(s, tons.creme, m + (noBico ? (x < meio ? 0.85 : -0.75) : x < e + 0.07 * g ? 0.6 : x > f - 0.09 * g ? -0.9 : -0.05))
    if (!noBico && y < topo + 1.4 * q) s[3] -= 0.16
    tingir(s, tons.sujo, 0.45 * suave(-0.2 * g, 0, y))
  }, { contorno: 0.28, projeta: { dist: 0.05 * g, forca: 0.3 } })
}

// ---------- o arco ----------

const noArco = (fi: number, r: number, g: number): Ponto => [Math.sin(fi) * r * g, -Math.cos(fi) * r * g]

/** As dez aduelas de pedra e, por cima delas, a chave. */
function arco(o: Obra): void {
  const { g, q, tons } = o
  const [ri, re] = [VAO * g, MOLDURA * g]
  const inteiro: Forma = {
    b: [-re, -re, re, 0.005 * g],
    d: (x, y) => {
      const r = Math.sqrt(x * x + y * y)
      return Math.max(r - re, ri - r, y - 0.005 * g)
    },
  }
  // Uma lasca na beira de fora, à direita.
  const lasca = poligono([noArco(0.6, 2.42, g), noArco(0.635, 2.27, g), noArco(0.7, 2.245, g), noArco(0.745, 2.3, g), noArco(0.79, 2.42, g)])
  const pedra = menosPerto(inteiro, lasca)
  const naLasca = (x: number, y: number): number => (foraDaCaixa(lasca.b, x, y) >= 0.07 * g ? 0 : suave(0.07 * g, 0, lasca.d(x, y)))
  o.por(pedra, (x, y, s) => {
    const r = Math.sqrt(x * x + y * y)
    const [ux, uy] = [x / r, y / r]
    const fi = Math.atan2(x, -y)
    const lado = fi < 0 ? -1 : 1
    const a = Math.abs(fi) - CHAVE.meioAngulo
    const i = limitar(Math.floor(a / PASSO_DA_ADUELA), 0, ADUELAS_DE_CADA_LADO - 1)
    const paraChave = (a - i * PASSO_DA_ADUELA) * r
    const paraPe = ((i + 1) * PASSO_DA_ADUELA - a) * r
    // Quanto a beira de fora e a quina do lado da chave olham para a luz.
    const deFora = ux * LUZ_X + uy * LUZ_Y
    const daChave = -lado * (-uy * LUZ_X + ux * LUZ_Y)
    const t = (r - ri) / (re - ri)
    // O perfil da moldura: o filete de dentro, o sulco, a face, o sulco e o bordão de fora.
    let sobe = 0
    if (t < 0.13) sobe = -0.95
    else if (t < 0.185) sobe = -1.5
    else if (t < 0.6) sobe = (t - 0.39) * 1.1
    else if (t < 0.65) sobe = -1.5
    else sobe = ((t - 0.65) / 0.35) * 1.55 - 0.45 + (deFora > 0 && t > 0.84 && t < 0.95 ? 0.5 : 0)
    const relevo = sobe < -1.2 ? -1.35 : sobe * deFora * 1.25
    const n = lado * (i + 1)
    pintarPedra(s, tons.creme, mancha(x / q, y / q, 121 + n) * 0.85 + (hash(n, 17, 5) - 0.5) * 0.55 + relevo + 0.16 * deFora)
    s[3] += paraChave < paraPe ? luzDaQuina(paraChave / q, 0.2 * daChave) : luzDaQuina(paraPe / q, -0.2 * daChave)
    // O encardido: no pé do arco, nos sulcos e na pedra quebrada.
    const pe = suave(0.62, 0.05, -y / g)
    tingir(s, tons.sujo, limitar(0.5 * pe + 0.5 * suave(0.12, 0.45, ruido(x * 0.026 / q + 11, y * 0.03 / q) + 0.2 * pe), 0, 0.72))
    const quebrada = naLasca(x, y)
    if (quebrada > 0) {
      tingir(s, tons.creme.claro, quebrada * 0.7)
      s[3] -= 0.16 * quebrada * (ruido(x * 0.2, y * 0.22) > 0 ? 1 : -0.4)
    }
  }, { contorno: 0.3, projeta: { dist: 0.13 * g, forca: 0.5, suave: 0.07 * g } })
  // O grampo de ferro na aduela rachada saiu (15/12/2026, a segunda crítica: na mesa ele era um risco preto no arco,
  // sem função).
  chaveDoArco(o)
}

/** A chave: mais alta que as vizinhas, em cunha, com a face em bisel. */
function chaveDoArco(o: Obra): void {
  const { g, q, tons } = o
  const [f0, f1] = [CHAVE.meioAngulo * 0.92, CHAVE.meioAngulo * 1.06]
  const cunha = poligono([noArco(-f0, CHAVE.de, g), noArco(-f1, CHAVE.ate, g), noArco(f1, CHAVE.ate, g), noArco(f0, CHAVE.de, g)])
  const beira = 0.075 * g
  o.por(cunha, (x, y, s) => {
    const dentro = -cunha.d(x, y)
    let m = mancha(x / q, y / q, 141) * 0.8
    if (dentro < beira) {
      // Os quatro lados do bisel, cada um com a sua luz.
      const alto = -y / g
      const deitado = Math.min(CHAVE.ate * Math.cos(f1) - alto, alto - CHAVE.de * Math.cos(f0)) * g
      if (deitado < beira && deitado <= dentro + 0.5) m += alto > 2.1 ? 0.9 : -1
      else m += x < 0 ? 0.6 : -0.95
    } else m += 0.12
    pintarPedra(s, tons.creme, m)
    if (Math.abs(dentro - beira) < 0.7 * q) s[3] -= 0.1
    tingir(s, tons.sujo, 0.5 * suave(0.05, 0.4, ruido(x * 0.04 / q + 3, y * 0.035 / q) + 0.22 * suave(-2.1 * g, -1.8 * g, y)))
  }, { contorno: 0.32, projeta: { dist: 0.06 * g, forca: 0.42, suave: 0.03 * g } })
}

// ---------- os ombros ----------

/** A parede que desce em curva de cada lado da fachada, quando o objeto é mais largo que 6 por 5. */
function ombros(o: Obra): void {
  const { g, q, tons, meiaLargura } = o
  const fim = meiaLargura - 0.03
  if (fim < OMBRO.de + 0.3) return
  const chao = o.meiaAltura - 0.03
  const curva = Math.min(OMBRO.curva, fim - OMBRO.de)
  const alto = (d: number): number => {
    const t = limitar(d / curva, 0, 1)
    return OMBRO.baixo - (OMBRO.baixo - OMBRO.alto) * (1 - Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)))
  }
  for (const lado of [-1, 1]) {
    const beira: Ponto[] = []
    const capa: Ponto[] = []
    // Sete lances bastam para a curva: cada ponto a mais custava uma conta por pixel em toda a asa.
    const passos = 7
    for (let i = 0; i <= passos; i += 1) {
      const d = (curva * i) / passos
      beira.push([lado * (OMBRO.de + d) * g, alto(d) * g])
    }
    if (fim - OMBRO.de > curva) beira.push([lado * fim * g, alto(curva) * g])
    for (const [x, y] of beira) capa.push([x, y - 0.1 * g])
    const parede = poligonoBarato([...beira, [lado * fim * g, chao * g], [lado * OMBRO.de * g, chao * g]])
    o.por(parede, paredeDeBlocos(o, tons.malva, 150 + lado, (x, y, s) => {
      const d = limitar((x * lado) / g - OMBRO.de, 0, fim - OMBRO.de)
      const desce = y / g - alto(d)
      tingir(s, tons.escuro, 0.6 * suave(0.22, 0.05, desce))
      tingir(s, tons.sujo, 0.3 * suave(0.9, 0.1, desce) * suave(-0.2, 0.4, ruido(x * 0.03 / q, y * 0.012 / q)))
      // A sombra da pilastra, do lado de lá da luz, e a ponta que vira.
      if (lado > 0) tingir(s, tons.escuro, 0.6 * suave(0.34, 0.1, d))
      if (lado > 0) s[3] -= 0.14 * suave(0.12, 0, fim - x / g)
      else s[3] += 0.1 * suave(0.07, 0, fim + x / g)
    }), { contorno: 0.3 })
    // A capa de pedra creme que acompanha a curva.
    o.por(poligonoBarato([...capa, ...[...beira].reverse().map(([x, y]): Ponto => [x, y + 0.05 * g])]), (x, y, s) => {
      const d = limitar((x * lado) / g - OMBRO.de, 0, fim - OMBRO.de)
      const v = y / g - alto(d) + 0.1
      pintarPedra(s, tons.creme, hash(Math.floor(x / (0.5 * g)), 3, 155 + lado) * 0.5 - 0.25 + (v < 0.05 ? 0.75 : v > 0.1 ? -0.7 : 0) - (lado > 0 ? 0.35 : 0))
    }, { contorno: 0.3 })
    laje(o, lado * (OMBRO.de - 0.05), chao - BASE.chao * 0.8, lado * fim, chao, 160 + lado, 0.03)
  }
}

// ---------- a fachada ----------

export interface EstadoDaFachada {
  /** O mostrador aceso doura o fundo do arco. */
  readonly aceso: boolean
  /** Quanto cada janelinha vale: a da esquerda e a da direita (0 = apagada). */
  readonly janelas: readonly [number, number]
}

/** Tudo o que fica atrás do mostrador: a fachada sem o relógio. */
export function fachada(o: Obra, estado: EstadoDaFachada): void {
  const { g } = o
  const chao = o.meiaAltura * g
  // Rente ao pé da fachada, e fraca: a da vista em três quartos é do motor.
  o.cena.sombras.push(contato(elipse(0.04 * g, chao - 0.05 * g, Math.min(o.meiaLargura, 3) * 0.95 * g, 0.1 * g), 0.2))
  ombros(o)
  fundoDoArco(o, estado.aceso)
  paredeEmbaixo(o)
  pilastra(o, -1, estado.janelas[0])
  pilastra(o, 1, estado.janelas[1])
  arco(o)
}
