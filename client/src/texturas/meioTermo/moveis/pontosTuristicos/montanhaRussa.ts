/**
 * A MONTANHA-RUSSA (30/12/2026), vista de cima: o cavalete de madeira ou de ferro que sobe e desce, o trilho em volta fechada, a estação
 * listrada e o trenzinho. A altura de cada trecho aparece na sombra que cai mais longe, na largura do cavalete e na luz da ladeira.
 */
import { misturar, passoSuave, type Rgb } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { mais, type Cor } from '../dirigiveis/apoio'
import { barra, caixa, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { juntos, naMedida, porSombraEmCima, usoDe, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { CREME, daFeira, deFerro, desbotada, emListras, emPassosIguais, guardada, MADEIRA_ESCURA, OURO, porBandeirinhas, porFlamula, porMato, tracado, voltaLisa } from './apoio'

const MONTANHA = naMedida(12, 7)
const VOLTA_DO_TREM_S = 15
const PASSOS = 240
/** A parte da volta em que o trem repousa: na subida, saindo da estação. */
const REPOUSO = 0.075
/** De um carrinho ao outro, em px do trilho. */
const ENTRE_OS_CARROS = 41
const CARROS = 3

/** A volta: a estação embaixo à direita, a subida pelo lado de fora, o oito no meio e a chegada. */
const VOLTA_DO_TREM = emPassosIguais(voltaLisa([
  [150, 128], [20, 134], [-130, 134], [-252, 118], [-300, 40], [-276, -78], [-190, -142], [-86, -118], [-40, -24], [30, 58], [130, 48], [176, -30], [128, -104], [30, -138],
  [-24, -96], [-98, 2], [-176, 58], [-226, 8], [-196, -62], [-112, -66], [6, -62], [90, -28], [214, -92], [286, -82], [304, 16], [266, 104],
], 18), PASSOS)
/**
 * A volta em três trechos, do que passa por cima ao que passa por baixo: a saída com a grande queda, a chegada e o laço do meio. Onde dois se cruzam,
 * quem está por cima tapa o outro.
 */
const TRECHOS = ([[0, 100], [170, PASSOS], [100, 170]] as const).map(([de, ate]) => ({
  desde: de / PASSOS, parte: (ate - de) / PASSOS, volta: tracado(Array.from({ length: ate - de + 1 }, (_, i) => VOLTA_DO_TREM[(de + i) % PASSOS]), false),
}))
const TRILHO = tracado(VOLTA_DO_TREM)
/** Meia largura do leito. */
const LEITO = 12

interface NoTrilho {
  d: number
  lado: number
  /** A parte da volta (0 a 1) e os px já andados. */
  t: number
  u: number
  /** A distância até o trecho que passa por cima daqui; longe quando não passa nenhum. */
  porCima: number
}
const ultimo: { x: number; y: number; no: NoTrilho } = { x: NaN, y: NaN, no: { d: 90, lado: 0, t: 0, u: 0, porCima: 90 } }
/** Onde o ponto está no trilho que se vê ali. A forma e o pincel perguntam o mesmo ponto, um depois do outro. */
function noTrilho(x: number, y: number): NoTrilho {
  if (x === ultimo.x && y === ultimo.y) return ultimo.no
  let [melhor, porCima]: [NoTrilho | undefined, number] = [undefined, 90]
  for (const { desde, parte, volta } of TRECHOS) {
    const no = volta.perto(x, y)
    // Além da ponta do trecho quem responde é o vizinho, para a emenda não ganhar uma ponta redonda.
    const naPonta = (no.u <= 0 || no.u >= volta.comprimento) && no.d > 1
    if (naPonta) continue
    if (melhor === undefined || (melhor.d > LEITO && no.d < melhor.d)) {
      if (melhor !== undefined) porCima = Math.min(porCima, melhor.d)
      const t = desde + (no.u / volta.comprimento) * parte
      melhor = { d: no.d, lado: no.lado, t, u: t * TRILHO.comprimento, porCima: 90 }
    }
  }
  const achado = melhor ?? { d: 90, lado: 0, t: 0, u: 0, porCima: 90 }
  achado.porCima = porCima
  ultimo.x = x
  ultimo.y = y
  ultimo.no = achado
  return achado
}

/** A altura do trilho (0 a 1) em cada parte da volta: sobe até o alto a oeste, cai, e perde força a cada morro. */
const MORROS: readonly Ponto[] = [[0, 0.06], [0.06, 0.1], [0.24, 1], [0.29, 0.98], [0.38, 0.16], [0.47, 0.74], [0.55, 0.2], [0.63, 0.6], [0.7, 0.24], [0.78, 0.5], [0.86, 0.14], [0.93, 0.26], [1, 0.06]]
function alturaEm(t: number): number {
  const u = naRepeticao(t, 1)
  let i = 1
  while (MORROS[i][0] < u) i += 1
  const [[ua, a], [ub, b]] = [MORROS[i - 1], MORROS[i]]
  return a + (b - a) * passoSuave(ua, ub, u)
}
const ALTURAS = VOLTA_DO_TREM.map((_, i) => alturaEm(i / PASSOS))
const LADEIRAS = ALTURAS.map((a, i) => ALTURAS[(i + 1) % PASSOS] - a)
const SOMBRA_DO_TRILHO = tracado(VOLTA_DO_TREM.map(([x, y], i): Ponto => [x + 7 + ALTURAS[i] * 17, y + 8 + ALTURAS[i] * 21]))

// As formas do trilho, guardadas ponto a ponto: são as mesmas nas três versões.
const { b: CAIXA_DO_TRILHO } = TRILHO.faixa(LEITO + 2)
const DO_LEITO = guardada({ b: CAIXA_DO_TRILHO, d: (x, y) => noTrilho(x, y).d - LEITO })
/** Os dois trilhos de uma vez: a distância até a linha deles, dos dois lados do meio. */
const DOS_TRILHOS: Forma = { b: CAIXA_DO_TRILHO, d: (x, y) => { const d = DO_LEITO.d(x, y) + LEITO; return d > LEITO + 2 ? d - 9 : Math.abs(d - 7.4) - 2 } }
const DO_CHAO_PISADO = guardada(TRILHO.faixa(34))
const DA_SOMBRA = guardada(SOMBRA_DO_TRILHO.faixa(15))

type JeitoDaMontanha = 'madeira' | 'ferro' | 'gasta'

/** O cavalete por baixo do trilho: uma travessa a cada passo, mais larga quanto mais alto, com os pés e o X entre elas. */
function porCavaletes(o: Obra, cor: Cor, jeito: JeitoDaMontanha, n: number): void {
  const cada = jeito === 'ferro' ? 8 : 5
  for (let i = 0; i < PASSOS; i += cada) {
    const [x, y] = VOLTA_DO_TREM[i]
    const [px, py] = VOLTA_DO_TREM[(i + 1) % PASSOS]
    const alto = ALTURAS[i]
    if (alto < 0.12 || (jeito === 'gasta' && i % 45 === 20)) continue
    const q = o.em(x, y, Math.atan2(py - y, px - x))
    const meia = 14 + alto * 15
    const uso = usoDe(jeito === 'gasta' ? 'gasta' : 'nova', i)
    if (jeito === 'ferro') {
      if (i % 16 === 0) q.bloco(elipse(0, 0, 9 + alto * 3, 9 + alto * 3), 1, 5, mais(cor, MADEIRA_ESCURA, 0.24), n + i, { camada: 2, bisel: 2.4, contorno: 0.5, metal: 0.2 })
      q.bloco(caixa(-3, -meia * 0.8, 3, meia * 0.8, 2), 5, 7, cor, n + i + 1, { camada: 2, bisel: 1.4, contorno: 0.48, metal: 0.2 })
      continue
    }
    q.bloco(caixa(-3.2, -meia, 3.2, meia, 1.4), 2, 6, mais(cor, MADEIRA_ESCURA, 0.22), n + i, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: uso })
    for (const lado of [-1, 1]) q.bloco(caixa(-4.6, lado * meia - 4, 4.6, lado * meia + 4, 1.4), 2, 8, cor, n + i + 2 + lado, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: uso })
    if (i % (cada * 2) === 0 && alto > 0.3) q.bloco(uniao(barra(2, -meia, 20, meia, 3), barra(2, meia, 20, -meia, 3)), 1, 3, mais(cor, MADEIRA_ESCURA, 0.36), n + i + 4, { camada: 2, bisel: 1, contorno: 0.44 })
  }
}

/** A sombra do trecho de cima no de baixo, com a linha escura na beira dele. */
const debaixoDe = (no: NoTrilho): number => 0.42 * dentro(no.porCima - LEITO - 4, 9) + 0.4 * dentro(no.porCima - LEITO - 1.4, 0.8)

/** O trilho: o leito com os dormentes, a corrente da subida e os dois trilhos claros. */
function porTrilho(o: Obra, pano: Cor, cor: Cor, jeito: JeitoDaMontanha): void {
  const uso = usoDe(jeito === 'gasta' ? 'gasta' : 'nova', 57)
  o.bloco(DO_LEITO, 9, 12, mais(cor, MADEIRA_ESCURA, jeito === 'ferro' ? 0.5 : 0.34), 400, {
    camada: 3, bisel: 1.4, contorno: 0.54,
    pincel: juntos((x, y, s, _z, topo) => {
      if (!topo) return
      const no = noTrilho(x, y)
      const ladeira = LADEIRAS[Math.min(PASSOS - 1, Math.floor(no.t * PASSOS))]
      // O dormente claro, um a cada 11 px, e a ladeira que cai mais escura do que a que sobe.
      puxar(s, [0xb8, 0x96, 0x6c], (jeito === 'ferro' ? 0.4 : 0.7) * dentro(Math.abs(naRepeticao(no.u, 11) - 5.5) - 2.6, 1.2))
      s[3] += Math.max(-0.3, Math.min(0.2, ladeira * 9)) + 0.16 * alturaEm(no.t) - 0.06 - debaixoDe(no)
      if (no.t > 0.05 && no.t < 0.24) puxar(s, naRepeticao(no.u, 7) < 3.6 ? [0x3a, 0x34, 0x34] : OURO, dentro(no.d - 2, 1))
    }, uso),
  })
  o.bloco(DOS_TRILHOS, 12, 14, jeito === 'gasta' ? desbotada(pano, 0.5) : pano, 410, {
    camada: 3, bisel: 1.4, contorno: 0.48, metal: 0.18, pincel: juntos((x, y, s, _z, topo) => { if (topo) { const no = noTrilho(x, y); s[3] += 0.2 * alturaEm(no.t) - 0.04 - debaixoDe(no) } }, uso),
  })
}

/** A estação: a plataforma e o telhado listrado por cima do trilho, com a flâmula. */
function porEstacao(o: Obra, pano: Cor, cor: Cor, estado: Estado): void {
  const outra = estado === 'nova' ? CREME : desbotada(CREME)
  const daLona = estado === 'nova' ? pano : desbotada(pano, 0.44)
  const q = o.em(96, 130)
  q.sombra(caixa(-74, -34, 74, 40, 3), 30, 0.26)
  q.bloco(caixa(-82, 18, 82, 52, 3), 0, 7, cor, 500, { camada: 2, bisel: 2, contorno: 0.52, pincel: (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.18 * dentro(Math.abs(naRepeticao(x, 12) - 6) - 5.4, 1) } })
  porSombraEmCima(q.em(7, 9), caixa(-72, -34, 72, 34, 3), 16, 502, 7, 0.3)
  q.bloco(caixa(-72, -34, 72, 34, 3), 34, 40, daLona, 504, {
    camada: 7, bisel: 2.6, contorno: 0.54,
    pincel: juntos(emListras(16, outra, false, -72), (_x, y, s, _z, topo) => { if (topo) s[3] += (y < 0 ? 0.18 : -0.16) - 0.2 * dentro(Math.abs(y) - 1, 1.6) }, usoDe(estado, 61)),
  })
  q.bloco(caixa(-76, -3, 76, 3, 2), 40, 43, OURO, 506, { camada: 7, bisel: 1.6, contorno: 0.5, metal: 0.3 })
  if (estado === 'nova') porFlamula(q, -60, 0, 34, 44, daFeira(1), 510, 8)
}

/** Um carrinho com os dois lugares, virado para a direita; o da frente tem o bico. `q` já está no trilho. */
function porCarro(q: Obra, cor: Cor, frente: boolean, n: number, estado: Estado): void {
  porSombraEmCima(q.em(5, 6), caixa(-18, -13, 18, 13, 5), 14, n, 5, 0.3)
  const corpo = frente ? poligono([[-18, -12], [8, -12], [20, -7], [24, 0], [20, 7], [8, 12], [-18, 12]]) : caixa(-18, -12, 18, 12, 5)
  q.bloco(corpo, 14, 22, cor, n + 1, { camada: 5, bisel: 2.6, contorno: 0.56, pincel: usoDe(estado, n) })
  q.bloco(caixa(-13, -8.6, 7, 8.6, 3), 22, 22.8, misturar(MADEIRA_ESCURA, [0x20, 0x1c, 0x20], 0.5), n + 2, { camada: 5, contorno: 0.4 })
  q.bloco(caixa(-15, -9, -9, 9, 2.6), 22, 27, CREME, n + 3, { camada: 5, bisel: 1.8, contorno: 0.5 })
  q.bloco(barra(3, -8, 3, 8, 2.6), 24, 27, OURO, n + 4, { camada: 5, bisel: 1, contorno: 0.46, metal: 0.36 })
  if (frente) q.bloco(elipse(15, 0, 4, 4), 22, 24, OURO, n + 5, { camada: 5, bisel: 1.6, contorno: 0.48, metal: 0.36 })
}

const parteDoCarro = (i: number): number => REPOUSO - (i * ENTRE_OS_CARROS) / TRILHO.comprimento
/** Onde o carrinho repousa, com o rumo dele. */
function lugarDoCarro(o: Obra, i: number): Obra {
  const onde = naRepeticao(parteDoCarro(i), 1) * PASSOS
  const k = Math.floor(onde)
  const [a, b, f] = [VOLTA_DO_TREM[k % PASSOS], VOLTA_DO_TREM[(k + 1) % PASSOS], onde - k]
  return o.em(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0]))
}

const GRAMA_BAIXA: Rgb = [0x7a, 0x8c, 0x56]

function montanha(jeito: JeitoDaMontanha): VersaoDaMaquina {
  const estado: Estado = jeito === 'gasta' ? 'gasta' : 'nova'
  const daEstrutura = (cor: Cor): Cor => (jeito === 'ferro' ? deFerro(cor) : jeito === 'gasta' ? desbotada(cor, 0.34) : cor)
  const doCarro = (i: number, pano: Cor): Cor => (estado !== 'nova' ? desbotada(pano, 0.4) : i === 0 ? pano : daFeira(i))
  const parada = (o: Obra, pano: Cor, madeira: Cor): void => {
    const cor = daEstrutura(madeira)
    // O chão pisado por dentro da volta, e a sombra que se afasta quanto mais alto o trilho passa.
    o.chapa(DO_CHAO_PISADO, 0.2, GRAMA_BAIXA, 2, { camada: 1, alfa: 0.3, contorno: 0, bisel: 0, suave: 8 })
    o.chapa(DA_SOMBRA, 0.6, [0x1c, 0x1c, 0x24], 3, { camada: 1, alfa: 0.34, contorno: 0, bisel: 0, suave: 5 })
    porCavaletes(o, cor, jeito, 20)
    porTrilho(o, pano, cor, jeito)
  }
  const carros = Array.from({ length: jeito === 'gasta' ? 1 : CARROS }, (_, i) => i)
  return MONTANHA.versao((o, _a, _b, { m }) => {
    parada(o, m.pano, m.estrutura)
    if (estado === 'nova') return
    porCarro(lugarDoCarro(o, 0), doCarro(0, m.pano), true, 450, estado)
    porEstacao(o, m.pano, daEstrutura(m.estrutura), estado)
    porMato(o, [[-150, 150], [-268, -30], [36, 6], [232, 66], [-40, -146], [180, 150]], 17, 16, 600, 8)
  }, estado !== 'nova' ? {} : {
    pecas: [
      ...carros.map((i) => ({
        desenhar: (o: Obra, _a: number, _b: number, { m }: { readonly m: Readonly<Record<string, Cor>> }) => porCarro(lugarDoCarro(o, i), doCarro(i, m.pano), i === 0, 450 + i * 8, estado),
        animacao: MONTANHA.percorre(VOLTA_DO_TREM, VOLTA_DO_TREM_S, parteDoCarro(i), true),
      })),
      { desenhar: (o, _a, _b, { m }) => {
        porEstacao(o, m.pano, daEstrutura(m.estrutura), estado)
        porBandeirinhas(o, [24, 98], [-96, 112], 44, 520, 8, 10)
      }, animacao: MONTANHA.anda(0, 0, 4) },
    ],
  })
}
export const montanhaRussa: VersoesDaMaquina = { madeira: montanha('madeira'), ferro: montanha('ferro'), gasta: montanha('gasta') }
