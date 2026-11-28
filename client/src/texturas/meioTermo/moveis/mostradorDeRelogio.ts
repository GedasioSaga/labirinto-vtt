/**
 * MOSTRADOR DE RELÓGIO de torre, de pé no chão, visto de frente (lote L10 do plano de arte por tema, 28/11/2026,
 * `docs/design/arte-temas/PLANO.md`; temas Torre do relógio, Steampunk e Clockpunk): o mostrador gigante da torre,
 * apeado na sala das máquinas ou encostado na parede.
 *
 * De fora para dentro: o ARO de latão rebitado; a FAIXA DAS HORAS em esmalte creme, com os algarismos romanos feitos de
 * traços (I, V e X; o quatro é IIII, como nos relógios de torre) deitados no sentido do raio, o pé de cada um para o
 * meio, e os riscos dos minutos na beira; o filete de latão; o MIOLO de vidro creme em rendilhado (doze raios e um anel
 * de ferro, cada vidro de um tom); o cubo de latão. Os PONTEIROS de ferro (o das horas com a maçã vazada, o dos minutos
 * comprido com o contrapeso) e a tampa do eixo. Dois PÉS de ferro curvos seguram o aro no chão.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`, como o relógio de pé). INTEIRO (a 1ª, a de `MONTADORES`,
 * `montarMostradorDeRelogioInteiro`): os ponteiros em dez e dez numa imagem só. As PEÇAS QUE MEXEM (contrato do I0-e,
 * `lib/mobilia/animadores.ts`): `montarMostradorDeRelogio` é o mostrador sem os ponteiros; os dois ponteiros giram no
 * mesmo pivô, o meio do mostrador (`PECAS_QUE_GIRAM_DO_MOSTRADOR_DE_RELOGIO`, na ordem de desenho: as horas embaixo,
 * os minutos e a tampa em cima): o dos minutos dá a volta em 60 s (`ANIMACAO_DO_MOSTRADOR_DE_RELOGIO`, com
 * `montarMostradorDeRelogioQueMexe`) e o das horas em 12 min, a mesma razão de 12 para 1 de um relógio de verdade.
 *
 * QUEBRADO (`versoes/mostradorDeRelogioVersoes.ts`): o naco do aro e da faixa arrancado no alto à direita (o pedaço
 * caído no chão), quatro vidros faltando (o chão aparece por eles) e três trincados, sem o ponteiro das horas e o dos
 * minutos pendurado no seis, torto; os cacos de vidro no chão. Não mexe.
 *
 * O desenho é feito em 112 x 112 px (2 x 2 casas) e escala inteiro com o menor lado, centrado. Materiais: `aro` (o aro,
 * o filete, o cubo e a tampa do eixo) e `ponteiros` (os ponteiros, os algarismos, os riscos, o rendilhado e os pés). O
 * esmalte e o vidro são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { anel, barra, cadeia, caixa, elipse, menos, poligono, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

/** O lado do desenho (px do protótipo): 2 casas. Meio da pegada em 0, 0; y para baixo. */
const LADO_DO_DESENHO = 112
const GRAUS = Math.PI / 180

/** O meio do mostrador (o pivô dos ponteiros) e os raios de cada faixa. */
const MEIO_Y = -4
const ARO = { fora: 50, dentro: 44.6 } as const
const FAIXA = { fora: 44.6, dentro: 33.8 } as const
const FILETE = { fora: 33.8, dentro: 32.2 } as const
const MIOLO = { anel: 18.2, cubo: 4.6 } as const
/** Os algarismos: o pé (raio), a altura e a grossura do traço. */
const ALGARISMO = { pe: 35.5, altura: 6.2, traco: 1.05, largo: 3.4, passo: 1.5 } as const
/** Os riscos dos minutos, na beira de fora da faixa. */
const RISCOS = { de: 42.8, ate: 44.2 } as const

/** Os ponteiros: o comprimento de cada um e a hora mostrada no INTEIRO (dez e dez). */
const MINUTOS = { comprimento: 31, cauda: 7.5 } as const
const HORAS = { comprimento: 21, cauda: 5.5 } as const
const ANGULO_DOS_MINUTOS = (2 * 30 - 90) * GRAUS
const ANGULO_DAS_HORAS = ((10 + 10 / 60) * 30 - 90) * GRAUS

const PIVO = { x: 0.5, y: 0.5 + MEIO_Y / LADO_DO_DESENHO } as const

/** O ponteiro dos minutos dá a volta em 60 s (a hora de jogo corre 60 vezes mais rápido). */
export const ANIMACAO_DO_MOSTRADOR_DE_RELOGIO: AnimacaoDoMovel = { animador: 'girar', pivo: PIVO, periodoMs: 60000 }
/** O das horas, 12 vezes mais devagar: 12 min por volta. */
export const ANIMACAO_DAS_HORAS_DO_MOSTRADOR_DE_RELOGIO: AnimacaoDoMovel = { animador: 'girar', pivo: PIVO, periodoMs: 720000 }

const ESMALTE: MaterialDaPeca = { classe: 'liso', rgb: [0xe4, 0xdb, 0xc4] }
const VIDRO: MaterialDaPeca = { classe: 'liso', rgb: [0xe0, 0xd6, 0xbc] }
const TRINCA: MaterialDaPeca = { classe: 'liso', rgb: [0xf4, 0xf0, 0xe6] }
const CACO: MaterialDaPeca = { classe: 'liso', rgb: [0xd8, 0xd8, 0xcc] }
/** O escuro em que o pixel escuro demais é levantado (luminância 0,055). */
const ESCURO_DO_MOSTRADOR: Rgb = [0x4c, 0x40, 0x37]

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

/** Os algarismos de cada hora (0 = XII), o quatro dos relógios de torre. */
const ALGARISMOS: readonly string[] = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

/** O ângulo da hora h (0 = XII no alto, no sentido do relógio; y para baixo). */
const anguloDaHora = (h: number): number => (h * 30 - 90) * GRAUS

// ---------- as formas ----------

/**
 * `n` riscos em volta de (cx, cy), do raio r0 ao r1, de largura `larg`, o primeiro no ângulo `fase`: uma forma só, que
 * acha o risco mais perto pelo ângulo (o pintor não anda os `n` riscos em cada pixel). `pular` deixa de fora os riscos
 * cujo índice é múltiplo dele (0: nenhum).
 */
function riscosEmVolta(cx: number, cy: number, r0: number, r1: number, n: number, larg: number, fase = 0, pular = 0): Forma {
  const passo = (2 * Math.PI) / n
  return {
    b: [cx - r1 - 1, cy - r1 - 1, cx + r1 + 1, cy + r1 + 1],
    d(x, y) {
      const [px, py] = [x - cx, y - cy]
      let i = Math.round((Math.atan2(py, px) - fase) / passo)
      if (pular > 0 && ((i % pular) + pular) % pular === 0) {
        // O risco pulado: mede até o vizinho mais perto.
        const a = Math.atan2(py, px) - fase - i * passo
        i += a >= 0 ? 1 : -1
      }
      const a = fase + i * passo
      const ao = px * Math.cos(a) + py * Math.sin(a)
      const de = -px * Math.sin(a) + py * Math.cos(a)
      return Math.max(Math.abs(de) - larg / 2, r0 - ao, ao - r1)
    },
  }
}

/** A fatia de anel entre os raios r0 e r1 e os ângulos a0 e a1 (a1 > a0): um vidro do rendilhado, um naco do aro. */
function fatia(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Forma {
  const [meio, meia] = [(a0 + a1) / 2, (a1 - a0) / 2]
  return {
    b: [cx - r1, cy - r1, cx + r1, cy + r1],
    d(x, y) {
      const [px, py] = [x - cx, y - cy]
      const r = Math.hypot(px, py)
      let da = Math.atan2(py, px) - meio
      while (da > Math.PI) da -= 2 * Math.PI
      while (da < -Math.PI) da += 2 * Math.PI
      return Math.max(r0 - r, r - r1, (Math.abs(da) - meia) * Math.max(r, 1))
    },
  }
}

/** Os traços de um algarismo romano, em coordenadas da hora: x ao longo da faixa, y do pé para fora. */
function tracosDoAlgarismo(texto: string): { readonly largura: number; readonly tracos: readonly (readonly [number, number, number, number])[] } {
  const { altura: H, largo: W, passo } = ALGARISMO
  const tracos: (readonly [number, number, number, number])[] = []
  let x = 0
  for (const letra of texto) {
    if (x > 0) x += passo
    if (letra === 'I') {
      tracos.push([x, 0, x, H])
    } else if (letra === 'V') {
      tracos.push([x, H, x + W / 2, 0], [x + W / 2, 0, x + W, H])
      x += W
    } else {
      tracos.push([x, 0, x + W, H], [x, H, x + W, 0])
      x += W
    }
  }
  return { largura: x, tracos }
}

/** O algarismo da hora h deitado no sentido do raio (o pé para o meio), como uma forma só. */
function algarismo(h: number, k: number): Forma {
  const a = anguloDaHora(h)
  const [nx, ny] = [Math.cos(a), Math.sin(a)]
  const [tx, ty] = [-Math.sin(a), Math.cos(a)]
  const { largura, tracos } = tracosDoAlgarismo(ALGARISMOS[h] ?? 'I')
  const ponto = (lx: number, ly: number): Ponto => {
    const r = ALGARISMO.pe + ly
    const t = lx - largura / 2
    return [(nx * r + tx * t) * k, (MEIO_Y + ny * r + ty * t) * k]
  }
  let forma: Forma | null = null
  for (const [x0, y0, x1, y1] of tracos) {
    const [a0, a1] = [ponto(x0, y0), ponto(x1, y1)]
    const traco = barra(a0[0], a0[1], a1[0], a1[1], ALGARISMO.traco * k)
    forma = forma === null ? traco : uniao(forma, traco)
  }
  return forma ?? caixa(0, 0, 0, 0)
}

/** A mesma forma com outra caixa de pintura (a fatia de um círculo grande que só ocupa um pedaço dele). */
const naCaixa = (forma: Forma, b: Caixa): Forma => ({ b, d: (x, y) => forma.d(x, y) })

/** Gira os pontos (comprimento ao longo do ponteiro, meia largura) do ponteiro de ângulo `a` em volta do pivô. */
function ponteiro(pontos: readonly Ponto[], a: number, k: number): Forma {
  const [c, s] = [Math.cos(a), Math.sin(a)]
  return poligono(pontos.map(([l, w]) => [(l * c - w * s) * k, (MEIO_Y + l * s + w * c) * k] as const))
}

/** Um ponto ao longo do ponteiro de ângulo `a`, a `l` px do pivô. */
const aoLongo = (a: number, l: number, k: number): Ponto => [Math.cos(a) * l * k, (MEIO_Y + Math.sin(a) * l) * k]

// ---------- as texturas ----------

/** O vidro creme: cada vidro do rendilhado de um tom (pelo setor e pelo anel), mais claro no alto à esquerda. */
function texVidro(k: number): Textura {
  return (_u, _v, x, y, p, s) => {
    const [px, py] = [x, y - MEIO_Y * k]
    const r = Math.hypot(px, py) / k
    const setor = Math.floor(((Math.atan2(py, px) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 6))
    const anelDoVidro = r < MIOLO.anel ? 0 : 1
    s[3] += (hash(setor, anelDoVidro, 4600) - 0.5) * 0.1 + 0.06 - ((px + py) / (32 * k)) * 0.04
    s[3] += (ruido(x * 0.12 + p.su, y * 0.12 + p.sv) - 0.5) * 0.05
  }
}

// ---------- as peças ----------

function deMetal(c: ContextoDoMovel, cena: Cena, forma: Forma, mat: MaterialDaPeca, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.8 * k, tom: 1, metal: 0.5, contorno: 0.3, semente, ...extra }))
}

/** Os pés de ferro: as duas pernas curvas, as sapatas e a sombra no chão. */
function pes(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  cena.sombras.push(contato(elipse(0, 52.6 * k, 36 * k, 3 * k), 0.34))
  for (const lado of [-1, 1]) {
    const perna = cadeia([[lado * 14 * k, 40 * k], [lado * 19 * k, 46 * k], [lado * 25 * k, 50.6 * k]], 2.2 * k)
    deMetal(c, cena, perna, c.m.ponteiros, 46000 + lado, { bisel: 1 * k, tom: 0.86, projeta: { dist: 0.8 * k, forca: 0.3 } })
    deMetal(c, cena, uniao(elipse(lado * 26 * k, 51.4 * k, 4.4 * k, 1.7 * k), elipse(lado * 29.4 * k, 49.6 * k, 1.5 * k, 1.5 * k)), c.m.ponteiros, 46002 + lado, { bisel: 0.8 * k, tom: 0.92 })
  }
}

/**
 * O mostrador parado. `quebrado` tira o naco do alto à direita (aro, faixa e os algarismos dele), os vidros que
 * faltam, e põe as trincas.
 */
function mostrador(c: ContextoDoMovel, cena: Cena, quebrado: boolean): void {
  const k = reguaDe(c)
  const P = c.peca
  const C: Ponto = [0, MEIO_Y * k]
  // O naco arrancado: a fatia do aro e da faixa entre os ângulos de I e II, de beira serrilhada.
  const naco: Forma | null = quebrado ? (() => {
    const pontos: Ponto[] = []
    // A beira da quebra: torta e sem ritmo (os raios e os passos sorteados), nunca um pente.
    for (let i = 0; i <= 8; i += 1) {
      const a = (-58 + i * 3 + (i > 0 && i < 8 ? (hash(i, 4601, 2) - 0.5) * 2.4 : 0)) * GRAUS
      const r = 30.6 + hash(i, 4601, 1) * 6.2
      pontos.push([Math.cos(a) * r * k, (MEIO_Y + Math.sin(a) * r) * k])
    }
    for (let i = 8; i >= 0; i -= 1) {
      const a = (-58 + i * 3) * GRAUS
      pontos.push([Math.cos(a) * 60 * k, (MEIO_Y + Math.sin(a) * 60) * k])
    }
    return poligono(pontos)
  })() : null
  const semNaco = (forma: Forma): Forma => (naco === null ? forma : menos(forma, naco))
  pes(c, cena)
  // O aro rebitado de latão.
  deMetal(c, cena, semNaco(anel(C[0], C[1], ARO.fora * k, ARO.fora * k, ARO.dentro * k, ARO.dentro * k)), c.m.aro, 46010, { bisel: 2 * k, metal: 0.58, projeta: { dist: 1 * k, forca: 0.32 } })
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * 2 * Math.PI + 7.5 * GRAUS
    if (quebrado && a > 293 * GRAUS && a < 312 * GRAUS) continue
    const [x, y] = [Math.cos(a) * 47.3 * k, (MEIO_Y + Math.sin(a) * 47.3) * k]
    deMetal(c, cena, elipse(x, y, 0.75 * k, 0.75 * k), c.m.aro, 46020 + i, { bisel: 0.6 * k, tom: 1.18, metal: 0.6, contorno: 0.24 })
  }
  // A faixa das horas: o esmalte, os riscos dos minutos e os algarismos.
  cena.partes.push(P(semNaco(anel(C[0], C[1], FAIXA.fora * k, FAIXA.fora * k, FAIXA.dentro * k, FAIXA.dentro * k)), ESMALTE, { tabua: 0, bisel: 0.6 * k, contorno: 0.24, recesso: { k: 1 * k, forca: 0.24 }, semente: 46050 }))
  deMetal(c, cena, semNaco(riscosEmVolta(C[0], C[1], RISCOS.de * k, RISCOS.ate * k, 60, 0.5 * k, 0, 5)), c.m.ponteiros, 46051, { bisel: 0, contorno: 0, metal: 0.3, tom: 0.9 })
  deMetal(c, cena, semNaco(riscosEmVolta(C[0], C[1], (RISCOS.de - 0.5) * k, RISCOS.ate * k, 12, 1.2 * k)), c.m.ponteiros, 46052, { bisel: 0.2 * k, contorno: 0.1, metal: 0.3, tom: 0.9 })
  for (let h = 0; h < 12; h += 1) {
    if (quebrado && (h === 1 || h === 2)) {
      deMetal(c, cena, semNaco(algarismo(h, k)), c.m.ponteiros, 46060 + h, { bisel: 0.2 * k, contorno: 0.12, metal: 0.3, tom: 0.88 })
      continue
    }
    deMetal(c, cena, algarismo(h, k), c.m.ponteiros, 46060 + h, { bisel: 0.2 * k, contorno: 0.12, metal: 0.3, tom: 0.88, projeta: { dist: 0.3 * k, forca: 0.22 } })
  }
  // O filete de latão entre a faixa e o miolo.
  deMetal(c, cena, semNaco(anel(C[0], C[1], FILETE.fora * k, FILETE.fora * k, FILETE.dentro * k, FILETE.dentro * k)), c.m.aro, 46080, { bisel: 0.6 * k, metal: 0.58, projeta: { dist: 0.6 * k, forca: 0.3 } })
  // O miolo de vidro creme (menos os que faltam no quebrado), o rendilhado de ferro por cima e o cubo.
  let vidro: Forma = anel(C[0], C[1], FILETE.dentro * k, FILETE.dentro * k, MIOLO.cubo * k, MIOLO.cubo * k)
  const faltam: readonly (readonly [number, number])[] = quebrado ? [[9, 1], [10, 1], [4, 0], [7, 1]] : []
  for (const [setor, anelDoVidro] of faltam) {
    const [r0, r1] = anelDoVidro === 0 ? [0, MIOLO.anel] : [MIOLO.anel, FILETE.fora]
    vidro = menos(vidro, fatia(C[0], C[1], r0 * k, r1 * k, setor * 30 * GRAUS, (setor + 1) * 30 * GRAUS))
  }
  cena.partes.push(P(semNaco(vidro), VIDRO, { tabua: 0, bisel: 0.4 * k, contorno: 0.2, textura: texVidro(k), recesso: { k: 1.4 * k, forca: 0.2 }, semente: 46090 }))
  if (quebrado) trincas(c, cena)
  const rendilhado = uniao(riscosEmVolta(C[0], C[1], (MIOLO.cubo - 0.4) * k, (FILETE.dentro + 0.4) * k, 12, 1.3 * k), anel(C[0], C[1], (MIOLO.anel + 0.6) * k, (MIOLO.anel + 0.6) * k, (MIOLO.anel - 0.6) * k, (MIOLO.anel - 0.6) * k))
  deMetal(c, cena, semNaco(rendilhado), c.m.ponteiros, 46091, { bisel: 0.4 * k, tom: 0.86, metal: 0.4, projeta: { dist: 0.6 * k, forca: 0.34 } })
  deMetal(c, cena, elipse(C[0], C[1], MIOLO.cubo * k, MIOLO.cubo * k), c.m.aro, 46092, { bisel: 1.8 * k, metal: 0.58, projeta: { dist: 0.6 * k, forca: 0.3 } })
}

/** As trincas do quebrado: três vidros rachados em estrela. */
function trincas(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  for (const [i, [setor, r]] of ([[0.5, 25], [5.4, 11], [6.6, 26]] as const).entries()) {
    const a0 = setor * 30 * GRAUS
    const [cx, cy] = [Math.cos(a0) * r, MEIO_Y + Math.sin(a0) * r]
    for (let j = 0; j < 4; j += 1) {
      const a = (j / 4) * 2 * Math.PI + hash(i, j, 4602) * 1.2
      const l = 3 + hash(i, j, 4603) * 4
      const meio: Ponto = [(cx + Math.cos(a + 0.3) * l * 0.5) * k, (cy + Math.sin(a + 0.3) * l * 0.5) * k]
      cena.partes.push(c.peca(cadeia([[cx * k, cy * k], meio, [(cx + Math.cos(a) * l) * k, (cy + Math.sin(a) * l) * k]], 0.16 * k), TRINCA, { bisel: 0, contorno: 0, alfa: 0.75, semente: 46100 + i * 4 + j }))
    }
  }
}

/** O ponteiro das horas: a haste larga, a maçã vazada e a ponta de lança; a cauda curta. */
function ponteiroDasHoras(c: ContextoDoMovel, cena: Cena, a: number): void {
  const k = reguaDe(c)
  const L = HORAS.comprimento
  const haste = ponteiro([[-HORAS.cauda, 1.5], [0, 1.9], [L - 8.5, 1.5], [L - 8.5, -1.5], [0, -1.9], [-HORAS.cauda, -1.5]], a, k)
  const ponta = ponteiro([[L - 4.2, 1.9], [L, 0], [L - 4.2, -1.9], [L - 5, 0]], a, k)
  const [mx, my] = aoLongo(a, L - 6.6, k)
  const maca = anel(mx, my, 2.9 * k, 2.9 * k, 1.6 * k, 1.6 * k)
  deMetal(c, cena, uniao(uniao(haste, ponta), maca), c.m.ponteiros, 46200, { bisel: 0.5 * k, tom: 0.9, metal: 0.45, projeta: { dist: 1.4 * k, forca: 0.36, suave: 0.8 * k } })
}

/** O ponteiro dos minutos: a haste fina e comprida, o contrapeso redondo na cauda e a tampa do eixo. */
function ponteiroDosMinutos(c: ContextoDoMovel, cena: Cena, a: number, comTampa: boolean): void {
  const k = reguaDe(c)
  const L = MINUTOS.comprimento
  const haste = ponteiro([[-MINUTOS.cauda + 2, 0.9], [0, 1.5], [L - 3, 0.6], [L, 0], [L - 3, -0.6], [0, -1.5], [-MINUTOS.cauda + 2, -0.9]], a, k)
  const [px, py] = aoLongo(a, -MINUTOS.cauda + 1.6, k)
  deMetal(c, cena, uniao(haste, elipse(px, py, 2.2 * k, 2.2 * k)), c.m.ponteiros, 46210, { bisel: 0.5 * k, tom: 0.94, metal: 0.45, projeta: { dist: 1.8 * k, forca: 0.36, suave: 0.9 * k } })
  if (!comTampa) return
  deMetal(c, cena, elipse(0, MEIO_Y * k, 2.5 * k, 2.5 * k), c.m.aro, 46211, { bisel: 1.2 * k, tom: 1.1, metal: 0.6, projeta: { dist: 0.6 * k, forca: 0.3 } })
  deMetal(c, cena, elipse(0, MEIO_Y * k, 0.8 * k, 0.8 * k), c.m.ponteiros, 46212, { bisel: 0.4 * k, tom: 0.8, contorno: 0.2 })
}

// ---------- os montadores ----------

/** O mostrador parado, sem os ponteiros (a parte que fica, por baixo das peças que giram). */
export const montarMostradorDeRelogio: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_MOSTRADOR
  mostrador(c, cena, false)
}

/** O ponteiro das horas sozinho, em dez (a peça que gira em 12 min). */
export const montarMostradorDeRelogioPonteiroDasHoras: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_MOSTRADOR
  ponteiroDasHoras(c, cena, ANGULO_DAS_HORAS)
}

/** O ponteiro dos minutos com a tampa do eixo, em dez (a peça que gira em 60 s; a do contrato `QueMexe`). */
export const montarMostradorDeRelogioQueMexe: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_MOSTRADOR
  ponteiroDosMinutos(c, cena, ANGULO_DOS_MINUTOS, true)
}

/** INTEIRO, a 1ª (a de `MONTADORES` e a de "menos movimento"): o mostrador com os ponteiros em dez e dez. */
export const montarMostradorDeRelogioInteiro: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_MOSTRADOR
  mostrador(c, cena, false)
  ponteiroDasHoras(c, cena, ANGULO_DAS_HORAS)
  ponteiroDosMinutos(c, cena, ANGULO_DOS_MINUTOS, true)
}

/** QUEBRADO: o naco do aro no chão, os vidros faltando e trincados, só o ponteiro dos minutos, pendurado. Não mexe. */
export const montarMostradorDeRelogioQuebrado: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_MOSTRADOR
  mostrador(c, cena, true)
  ponteiroDosMinutos(c, cena, 97 * GRAUS, true)
  // O naco do aro caído no chão, ao pé direito (a mesma curva, de borco), e os cacos de vidro.
  const noChao: Caixa = [25 * k, 44 * k, 47 * k, 54 * k]
  const pedaco = naCaixa(fatia(36 * k, 97 * k, ARO.dentro * k, ARO.fora * k, -101 * GRAUS, -79 * GRAUS), noChao)
  cena.sombras.push(contato(pedaco, 0.3))
  deMetal(c, cena, pedaco, c.m.aro, 46300, { bisel: 1.6 * k, metal: 0.58, projeta: { dist: 0.8 * k, forca: 0.3 } })
  cena.partes.push(c.peca(naCaixa(fatia(36 * k, 97 * k, (ARO.dentro - 3.4) * k, ARO.dentro * k, -99 * GRAUS, -82 * GRAUS), noChao), ESMALTE, { tabua: 0, bisel: 0.4 * k, contorno: 0.24, semente: 46301 }))
  for (let i = 0; i < 7; i += 1) {
    const [x, y] = [-20 + hash(i, 4604, 1) * 34, 50.2 + hash(i, 4604, 2) * 3.4]
    const r = 0.9 + hash(i, 4604, 3) * 1.3
    const caco = poligono([[(x - r) * k, (y + 0.4) * k], [(x + r * 0.2) * k, (y - r * 0.6) * k], [(x + r) * k, (y + 0.5) * k]])
    cena.partes.push(c.peca(caco, CACO, { tabua: 0, bisel: 0.2 * k, tom: 1.05, contorno: 0.24, alfa: 0.85, semente: 46310 + i }))
  }
}

/** Os dois ponteiros, na ordem de desenho (as horas embaixo, os minutos e a tampa em cima), com o período de cada um. */
export const PECAS_QUE_GIRAM_DO_MOSTRADOR_DE_RELOGIO: readonly { readonly montar: MontarMovel; readonly animacao: AnimacaoDoMovel }[] = [
  { montar: montarMostradorDeRelogioPonteiroDasHoras, animacao: ANIMACAO_DAS_HORAS_DO_MOSTRADOR_DE_RELOGIO },
  { montar: montarMostradorDeRelogioQueMexe, animacao: ANIMACAO_DO_MOSTRADOR_DE_RELOGIO },
]
