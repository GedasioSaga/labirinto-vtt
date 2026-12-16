import { empacotar, gradiente, hash, limitar01, misturar, passoSuave, type Rgb } from '../ruido'
import { criarMapa, lerMapa, type Mapa } from './tintaDeChapa'

/**
 * OS ROLOS DE FUMAÇA vistos de cima: o relevo que os dois mares de fumaça (o rosado e o escuro) dividem. Não é
 * textura: devolve só o TOM de cada ponto (0 = fundo do vale, 1 = o topo mais claro), e cada mar põe nele a sua
 * rampa de cor. Por isso os dois emendam: com um por cima do outro, a força 0,3, 0,5 ou 0,7, os rolos caem no
 * mesmo lugar e a mistura parece a mesma fumaça noutra hora do dia.
 *
 * Nasce como um pintor de céu faz a nuvem, em lençóis, do fundo para a frente:
 * - umas 20 massas largas (de 5 a 11 casas), espalhadas sem fila e sem grade (cada uma longe das outras), repartidas
 *   entre os lençóis: cada lençol tem as massas dele, e nenhuma forma se repete dentro do ladrilho;
 * - a beira de cada lençol é cortada em gomos próprios, de 2 a 4 casas (os rolos que se veem), sem círculo desenhado;
 * - do lado da luz (de cima à esquerda) a beira é nítida e acende; do outro lado ela se perde no que está embaixo;
 * - a inclinação larga da massa dá o claro-escuro dela inteira, o que se lê de longe;
 * - o flanco aceso das massas da frente vira o creme do topo, em manchas largas; a lasca fina não ganha creme;
 * - no fim, o claro-escuro de mais de umas 6 casas é quase todo igualado: o ladrilho repetido marca pouco o mapa.
 *
 * Segunda crítica de 15/12 (a 25% o mesmo grupo de calombos claros voltava em grade, todo calombo tinha o mesmo
 * crescente creme de beira dura, e o vale mais fundo ficava em ~#9f6c76):
 * - o lençol da frente agora é só de TRÊS ROLOS DOMINANTES por ladrilho, de 3 a 4 casas à vista, postos à mão fora de
 *   fila, coluna e diagonal, cada um com 3 a 5 calombos de 1,5 a 2 casas presos no ombro; as outras massas ficam nos
 *   lençóis de trás;
 * - o creme é só do flanco aceso dos três rolos (cada um com a sua força), em uns 9% da área, e a beira dele é um
 *   degradê de uns 0,3 casa; nos lençóis de trás a crista quase some e a beira acesa fica macia: sem plástico-bolha;
 * - o tom do corpo sai pela fila do relevo (`FILA`): os 10% mais fundos vão ao vinho dos vãos (#905463).
 *
 * Terceira crítica de 15/12 (o mesmo topo claro em "cabeça de urso" voltava em grade a cada 16 casas; os topos eram
 * manchas chapadas de recorte duro, com uma meia-lua escura embaixo, e liam como adesivo):
 * - o creme não segue mais a beira recortada do rolo: cada topo é um morro macio no flanco aceso, com a beira em
 *   degradê de uns 0,5 casa até o meio da rampa (#b7848b no rosa), e o claro pega só uns 1/3 do rolo;
 * - são seis topos por ladrilho, todos diferentes em lugar, tamanho, giro e brilho: um em cada rolo dominante e três
 *   menores e apagados em calombos presos de rolos diferentes (`TOPOS_PRESOS`);
 * - perto dos rolos dominantes (o rolo e os presos dele) o vão mais fundo não passa de um tom abaixo do meio
 *   (`PISO_DOS_ROLOS`): a meia-lua vinho que ficava embaixo de cada topo virou sombra macia;
 * - o ladrilho continua de 16 casas (o teto da folha); o que muda de uma repetição para a outra é a variação pelo mapa
 *   proposta na ficha (o detalhe do ladrilho rareia entre as touceiras, em manchas de 3 a 8 casas).
 *
 * O ladrilho tem 16 casas (era 8, o teto da folha é 16): a 25% do zoom o de 8 voltava em grade, como papel de parede
 * (crítica de 15/12). Com 16 casas e 1024 px, um px do ladrilho é um px da tela a 100%.
 *
 * O campo sai uma vez, numa tabela de 512 x 512 (um ponto a cada 2 px do ladrilho), e os dois mares leem a mesma.
 */

/** O lado da tabela, em pontos: 32 por casa, num ladrilho de 16 casas. */
const LADO = 512
const ULTIMO = LADO - 1
export const CASAS_DOS_ROLOS = 16
const CASAS = CASAS_DOS_ROLOS
const POR_CASA = LADO / CASAS
/** Lado das tabelas largas: nada nelas é menor que meia casa. */
const LADO_LARGO = 128
/** Lado da tabela dos gomos de cada lençol (lida com mistura entre os pontos). */
const LADO_GOMOS = 256
const SEMENTE = 6600

const LENCOIS = 5
/** As massas: quantas, a distância mínima entre dois centros (casas), o raio (a massa à vista tem de 2 a 4,5 casas) e o quanto se esticam. */
const MASSAS = { quantas: 90, longe: 3.4, raio: [2.6, 5.4] as const, estica: [1, 1.5] as const }
/** O campo de uma massa: 1 - t² vezes ALTURA, mais BASE; além de ALCANCE_DA_MASSA raios, FORA. */
const ALTURA = 1.2
const BASE = -0.45
const ALCANCE_DA_MASSA = 1.2
const FORA = -1
/** Onde o lençol começa no campo dele: o do fundo mostra a massa quase inteira, o da frente só o miolo. */
const LIMIAR = { fundo: -0.2, frente: 0.1 }
/**
 * A largura da beira, no campo: nítida do lado da luz, perdida do outro. A do lado da luz no lençol da frente
 * (`daFrente`) é a beira dos topos claros: 0,3 no campo dá uns 0,4 a 0,5 casa de degradê (quarta crítica de 16/12: com
 * 0,03 ela era um recorte de ~3 px na mesa).
 */
const BEIRA = { nitida: 0.03, daFrente: 0.3, perdida: 0.42 }
/** Até onde se olha, em pontos, para saber de que lado está a luz (a dobra) e o declive largo (o volume). */
const OLHO = { dobra: 12, volume: 26 }

/** Quanto cada coisa pesa no tom. */
const VOLUME = 0.3
const DOBRA = 0.26
const CRISTA = 0.3
const COSTAS = 0.16

/** Quanto do claro-escuro largo sai (o de mais de umas 6 casas). */
const IGUALAR = 0.85
/** O tom do creme cheio, no topo mais aceso (cada topo chega a uma parte dele, pelo brilho). */
const TOPO = { tom: 0.86 } as const
/**
 * O feitio dos topos: o recuo do centro para o lado da luz (em raios do campo do rolo), o degradê da beira (casas),
 * o quanto ele se estica e o quanto o ruído entorta a beira (em raios do topo): um morro macio, nunca um disco.
 */
const TOPOS = { recuo: 0.24, recuoNoPreso: 0.18, degrade: 0.9, estica: 1.45, torto: 0.3 } as const
/**
 * Perto dos rolos dominantes (até `alcance` raios do campo de cada massa da frente, apagando até `ate`), o tom que fica
 * abaixo de `piso` é apertado para `aperto` da distância: o mais fundo ali fica em ~0,35 da rampa, um tom abaixo do
 * meio (#a7777f no rosa, ~#2d2231 no escuro), e a meia-lua continua sombra, só que macia.
 */
const PISO_DOS_ROLOS = { piso: 0.42, aperto: 0.2, alcance: 0.92, ate: 1.12 } as const
/** A pincelada: riscos curtos e macios, deitados na diagonal da luz, que só aparecem de perto. */
const PINCELADA = 0.035

/**
 * Os três rolos dominantes, no lençol da frente: a distância entre dois centros (dando a volta no ladrilho) fica entre
 * 7,5 e 8,7 casas, e nenhum par divide linha, coluna ou diagonal. `r` é o raio do campo (à vista: uns 0,74 dele, de
 * 3,2 a 3,8 casas de largura) e `presos` os calombos colados no ombro. O topo de cada um: `raio` (casas, até o meio do
 * degradê: o claro pega uns 1/3 do rolo à vista), `brilho` (cada um acende diferente, para a grade não se ler) e
 * `giro` (a direção em que ele se estica).
 */
const ROLOS = [
  { x: 2.6, y: 4.1, r: 2.6, estica: 1.2, angulo: 0.5, presos: 4, topo: { raio: 0.95, brilho: 0.66, giro: 0.4 } },
  { x: 11.1, y: 2.2, r: 2.2, estica: 1.3, angulo: 2.3, presos: 3, topo: { raio: 0.76, brilho: 0.5, giro: 2.1 } },
  { x: 7.2, y: 11.6, r: 2.4, estica: 1.15, angulo: 1.2, presos: 5, topo: { raio: 0.86, brilho: 0.58, giro: 1.3 } },
] as const
/**
 * Os três topos menores e apagados, cada um num calombo preso de um rolo diferente (`rolo`, `preso` = a ordem do
 * calombo em volta dele): nenhum do tamanho, do brilho ou do giro de outro.
 */
const TOPOS_PRESOS = [
  { rolo: 1, preso: 0, raio: 0.56, brilho: 0.36, giro: 0.9 },
  { rolo: 2, preso: 3, raio: 0.5, brilho: 0.3, giro: 2.6 },
  { rolo: 0, preso: 2, raio: 0.44, brilho: 0.24, giro: 1.8 },
] as const
/** Os calombos presos: raio do campo (à vista, 1,5 a 2 casas) e o quanto o centro se afasta do centro do rolo, em raios do rolo. */
const PRESO = { raio: [1.05, 1.35] as const, longe: [0.62, 0.78] as const }
/** A crista e a beira nítida dos lençóis de trás, em parte das do lençol da frente: sem crescente creme em todo calombo. */
const ATRAS = { crista: 0.25, beira: 0.16 }
/**
 * O tom do corpo pelo lugar na fila do relevo (0 = o mais fundo, 1 = o mais alto): uns 10% no vinho dos vãos (até
 * 0,21; o #905463 é 0,167), o grosso entre 0,31 e 0,58, e o corpo nunca passa de 0,69 (perto do #c6a5af).
 */
const FILA: readonly (readonly [number, number])[] = [
  [0, 0.145],
  [0.03, 0.155],
  [0.1, 0.21],
  [0.17, 0.31],
  [0.5, 0.45],
  [0.88, 0.58],
  [0.97, 0.65],
  [1, 0.69],
]
/** O degradê da beira do creme: o raio de cada passada do alisamento, em pontos (duas passadas: uns 0,3 casa). */
const BEIRA_DO_CREME = 6
/**
 * Quarta crítica de 16/12 (a beira dos topos ainda era recorte duro de ~3 px na mesa, nos dois mares): o creme
 * seguia a beira nítida do lençol da frente, do lado da luz, e era cortado nela. Agora ele apaga ANTES dela, num
 * degradê de meia casa (16 pontos da tabela, ~25 px na mesa) medido para dentro do lençol: a beira do rolo continua
 * nítida, mas o topo claro não encosta nela.
 */
const BEIRA_DO_TOPO = 16
/** O alisamento da cobertura do lençol da frente, em pontos por passada (duas passadas: a beira ganha ~0,25 casa). */
const BEIRA_DA_FRENTE = 4

interface Massa {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly estica: number
  readonly angulo: number
  /** O lençol dela. */
  readonly k: number
  /** O topo claro dela, se tem (os rolos dominantes e três presos; as outras, nenhum). */
  readonly topo: Topo | null
  /** É o rolo dominante (o recuo do topo dele é maior) ou um calombo preso nele, ou nenhum dos dois. */
  readonly doRolo: boolean
}

interface Topo {
  readonly raio: number
  readonly brilho: number
  readonly giro: number
}

/** Uma distância no ladrilho que dá a volta, em casas. */
function naVolta(d: number): number {
  return d - CASAS * Math.round(d / CASAS)
}

/**
 * As massas: no lençol da frente, os três rolos dominantes e os calombos presos neles; nos de trás, as outras,
 * espalhadas uma a uma, longe das que já estão (sem fila e sem grade), e o lençol de cada uma sai na vez.
 */
function espalharMassas(semente: number): Massa[] {
  const frente = LENCOIS - 1
  const presos: Massa[] = []
  ROLOS.forEach((rolo, dono) => {
    presos.push({ x: rolo.x, y: rolo.y, r: rolo.r, estica: rolo.estica, angulo: rolo.angulo, k: frente, topo: rolo.topo, doRolo: true })
    let rumo = hash(dono, 9, semente) * Math.PI * 2
    for (let p = 0; p < rolo.presos; p += 1) {
      const s = dono * 10 + p
      const r = PRESO.raio[0] + (PRESO.raio[1] - PRESO.raio[0]) * hash(s, 11, semente)
      const d = rolo.r * (PRESO.longe[0] + (PRESO.longe[1] - PRESO.longe[0]) * hash(s, 12, semente))
      const topo = TOPOS_PRESOS.find((t) => t.rolo === dono && t.preso === p) ?? null
      presos.push({ x: rolo.x + Math.cos(rumo) * d, y: rolo.y + Math.sin(rumo) * d, r, estica: 1 + 0.25 * hash(s, 13, semente), angulo: hash(s, 14, semente) * Math.PI, k: frente, topo, doRolo: false })
      rumo += ((Math.PI * 2) / rolo.presos) * (0.7 + 0.6 * hash(s, 15, semente))
    }
  })
  const massas: Massa[] = []
  for (let t = 0; t < 1500 && massas.length < MASSAS.quantas; t += 1) {
    const x = hash(t, 1, semente) * CASAS
    const y = hash(t, 2, semente) * CASAS
    if (massas.some((m) => Math.hypot(naVolta(x - m.x), naVolta(y - m.y)) < MASSAS.longe)) continue
    massas.push({
      x,
      y,
      // Mais miúdas que graúdas: o sorteio ao quadrado. Tudo do mesmo tamanho vira escama.
      r: MASSAS.raio[0] + (MASSAS.raio[1] - MASSAS.raio[0]) * hash(t, 3, semente) ** 2,
      estica: MASSAS.estica[0] + (MASSAS.estica[1] - MASSAS.estica[0]) * hash(t, 4, semente),
      angulo: hash(t, 5, semente) * Math.PI,
      k: massas.length % frente,
      topo: null,
      doRolo: false,
    })
  }
  return presos.concat(massas)
}

/**
 * Os topos claros (0 a 1, já com o brilho de cada um): um morro macio por topo, no flanco aceso da massa (recuado
 * para cima e para a esquerda), esticado no giro dele, cheio até perto de `raio` e apagando num degradê de
 * `TOPOS.degrade` casa. Um ruído de uma casa entorta a beira: nenhum sai disco, e nenhum é igual a outro.
 */
function toposDosRolos(massas: readonly Massa[], semente: number): Float32Array {
  const campo = new Float32Array(LADO * LADO)
  const rampa = TOPOS.degrade * POR_CASA
  for (const m of massas) {
    if (m.topo === null) continue
    const r = m.topo.raio * POR_CASA
    const recuo = m.r * (m.doRolo ? TOPOS.recuo : TOPOS.recuoNoPreso) * POR_CASA * Math.SQRT1_2
    const cx = m.x * POR_CASA - recuo
    const cy = m.y * POR_CASA - recuo
    const R = Math.ceil((r + rampa) * TOPOS.estica * (1 + TOPOS.torto) + 2)
    const cos = Math.cos(m.topo.giro)
    const sen = Math.sin(m.topo.giro)
    const x0 = Math.floor(cx)
    const y0 = Math.floor(cy)
    for (let dy = -R; dy <= R; dy += 1) {
      const py = y0 + dy - cy
      const linha = ((y0 + dy) & ULTIMO) * LADO
      for (let dx = -R; dx <= R; dx += 1) {
        const px = x0 + dx - cx
        const a = (px * cos + py * sen) / TOPOS.estica
        const b = py * cos - px * sen
        const x = (x0 + dx) & ULTIMO
        const [u, v] = [(x / LADO) * CASAS, (((y0 + dy) & ULTIMO) / LADO) * CASAS]
        const torto = (gradiente(u, v, CASAS, semente + 70) + 0.5 * gradiente(u * 2, v * 2, CASAS * 2, semente + 71)) * TOPOS.torto * r
        const aceso = m.topo.brilho * passoSuave(r + rampa / 2, r - rampa / 2, Math.sqrt(a * a + b * b) + torto)
        if (aceso > campo[linha + x]) campo[linha + x] = aceso
      }
    }
  }
  return campo
}

/**
 * O quanto cada ponto está perto de um rolo dominante (o rolo e os calombos presos nele, todos do lençol da frente):
 * 1 até `PISO_DOS_ROLOS.alcance` raios do campo de cada um, 0 a partir de `ate`. É onde a meia-lua vinho ficava.
 */
function pertoDosRolos(massas: readonly Massa[]): Float32Array {
  const campo = new Float32Array(LADO * LADO)
  const { alcance, ate } = PISO_DOS_ROLOS
  for (const m of massas) {
    if (m.k !== LENCOIS - 1) continue
    const cx = m.x * POR_CASA
    const cy = m.y * POR_CASA
    const r = m.r * POR_CASA
    const R = Math.ceil(r * m.estica * ate)
    const cos = Math.cos(m.angulo)
    const sen = Math.sin(m.angulo)
    const x0 = Math.floor(cx)
    const y0 = Math.floor(cy)
    for (let dy = -R; dy <= R; dy += 1) {
      const py = y0 + dy - cy
      const linha = ((y0 + dy) & ULTIMO) * LADO
      for (let dx = -R; dx <= R; dx += 1) {
        const px = x0 + dx - cx
        const a = (px * cos + py * sen) / (r * m.estica)
        const b = (py * cos - px * sen) / r
        const i = linha + ((x0 + dx) & ULTIMO)
        const v = passoSuave(ate, alcance, Math.sqrt(a * a + b * b))
        if (v > campo[i]) campo[i] = v
      }
    }
  }
  return campo
}

/** O campo largo de um lençol: o maior das massas dele, cada uma um morro baixo e esticado. */
function campoDasMassas(massas: readonly Massa[]): Float32Array {
  const campo = new Float32Array(LADO * LADO).fill(FORA)
  for (const m of massas) {
    const cx = m.x * POR_CASA
    const cy = m.y * POR_CASA
    const r = m.r * POR_CASA
    const R = Math.ceil(r * m.estica * ALCANCE_DA_MASSA)
    const cos = Math.cos(m.angulo)
    const sen = Math.sin(m.angulo)
    const x0 = Math.floor(cx)
    const y0 = Math.floor(cy)
    for (let dy = -R; dy <= R; dy += 1) {
      const linha = ((y0 + dy) & ULTIMO) * LADO
      const py = y0 + dy - cy
      for (let dx = -R; dx <= R; dx += 1) {
        const px = x0 + dx - cx
        const a = (px * cos + py * sen) / (r * m.estica)
        const b = (py * cos - px * sen) / r
        const v = ALTURA * (1 - a * a - b * b) + BASE
        const i = linha + ((x0 + dx) & ULTIMO)
        if (v > campo[i]) campo[i] = v
      }
    }
  }
  return campo
}

/** Gomos: o ruído dobrado (valor absoluto), cheio no meio e com uma dobra fina entre um e outro. De 0 a 1. */
function dobrado(u: number, v: number, vezes: number, semente: number): number {
  const t = 1 - limitar01(Math.abs(gradiente(u * vezes, v * vezes, vezes, semente)) * 1.8)
  return 1 - t * t
}

/** Os gomos da beira de um lençol em três tamanhos (4 casas, 1,8 e 0,8: rolos de 2 a 4 casas) e uma onda larga que entorta a massa. */
function gomosDaBeira(semente: number): Mapa {
  const entorta = (s: number): Mapa => criarMapa(LADO_LARGO, (u, v) => gradiente(u * 3, v * 3, 3, s) * 0.07 + gradiente(u * 8, v * 8, 8, s + 1) * 0.016)
  const paraU = entorta(semente + 1)
  const paraV = entorta(semente + 3)
  return criarMapa(LADO_GOMOS, (u, v) => {
    const x = u + lerMapa(paraU, u, v)
    const y = v + lerMapa(paraV, u, v)
    return gradiente(x * 3, y * 3, 3, semente + 8) * 0.3 + (dobrado(x, y, 4, semente + 5) - 0.55) * 0.3 + (dobrado(x, y, 9, semente + 6) - 0.55) * 0.13 + (dobrado(x, y, 19, semente + 7) - 0.55) * 0.04
  })
}

/**
 * Pinta um lençol por cima do tom que já está lá. `frente`: 0 no do fundo, 1 no da frente. No da frente, guarda em
 * `mascara` o quanto cada ponto está dentro dele (o creme é apagado perto da beira dele depois, em `pintarRolos`).
 */
function pintarLencol(tom: Float32Array, creme: Float32Array, mascara: Float32Array, sol: Mapa, largo: Float32Array, topos: Float32Array, k: number, semente: number): void {
  const frente = k / (LENCOIS - 1)
  const daFrente = k === LENCOIS - 1
  const nitida = daFrente ? BEIRA.daFrente : ATRAS.beira
  const pesoDaCrista = daFrente ? CRISTA : CRISTA * ATRAS.crista
  const gomos = gomosDaBeira(semente + 40)
  const campo = new Float32Array(LADO * LADO)
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) campo[y * LADO + x] = largo[y * LADO + x] + lerMapa(gomos, x / LADO, y / LADO)
  }
  const limiar = LIMIAR.fundo + frente * (LIMIAR.frente - LIMIAR.fundo)
  /** O valor de um campo `d` pontos adiante no rumo da luz (para baixo e para a direita). */
  const adiante = (m: Float32Array, x: number, y: number, d: number): number => m[((y + d) & ULTIMO) * LADO + ((x + d) & ULTIMO)]
  // O da frente guarda o corpo e o quanto cobre em cada ponto (até fora dele) e só pinta no fim, com a cobertura
  // alisada em pontos: onde o relevo é íngreme a beira no campo virava 3 px na tela, e o alisamento garante o degradê.
  const corpos = daFrente ? new Float32Array(LADO * LADO) : null
  const cobertura = daFrente ? new Float32Array(LADO * LADO) : null
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const i = y * LADO + x
      const f = campo[i]
      if (!daFrente && f <= limiar - 0.02) continue
      const contra = adiante(campo, x, y, -OLHO.dobra)
      const favor = adiante(campo, x, y, OLHO.dobra)
      const olhaParaALuz = passoSuave(-0.35, 0.3, (favor - contra) * 1.5)
      const dentro = passoSuave(limiar - 0.02, limiar + BEIRA.perdida - (BEIRA.perdida - nitida) * olhaParaALuz, f)
      const pertoDaBeira = passoSuave(0.8, 0, f - limiar)
      const acesa = limitar01((f - contra) * 1.4 + 0.1) * pertoDaBeira
      const crista = acesa > 0 ? acesa * lerMapa(sol, x / LADO, y / LADO) : 0
      const costas = limitar01((f - favor) * 1.4)
      const lado = adiante(largo, x, y, OLHO.volume) - adiante(largo, x, y, -OLHO.volume)
      const corpo = 0.36 + frente * 0.06 + lado * VOLUME + (favor - contra) * DOBRA * (0.3 + 0.7 * pertoDaBeira) + crista * pesoDaCrista - costas * COSTAS
      // O creme é o morro macio do topo (`toposDosRolos`), só no lençol da frente e recuado da beira dele: seguir a
      // beira recortada fazia a "cabeça de urso" de recorte duro (terceira crítica de 15/12). O lençol da frente tapa
      // o de trás, como a tinta; o de trás só aparece pelos vãos e não ganha creme (cada pedaço aceso marcava a grade).
      // No da frente o creme não é cortado pela beira dele aqui: a máscara o apaga em degradê depois.
      if (corpos !== null && cobertura !== null) {
        corpos[i] = corpo
        cobertura[i] = f <= limiar - 0.02 ? 0 : dentro
        creme[i] = f <= limiar - 0.02 ? 0 : topos[i] * passoSuave(0.04, 0.4, f - limiar)
        continue
      }
      tom[i] += (corpo - tom[i]) * dentro
      creme[i] -= creme[i] * dentro
    }
  }
  if (corpos === null || cobertura === null) return
  const macia = esfumar(cobertura, BEIRA_DA_FRENTE, 2)
  for (let i = 0; i < tom.length; i += 1) {
    tom[i] += (corpos[i] - tom[i]) * macia[i]
    mascara[i] = macia[i]
  }
}

/** O claro-escuro largo de um campo, numa tabela pequena: a média de cada bloco, alisada nas duas direções. */
function claroEscuroLargo(campo: Float32Array): Mapa {
  const n = 64
  const bloco = LADO / n
  const raio = 12
  let atual = new Float32Array(n * n)
  for (let y = 0; y < LADO; y += 1) for (let x = 0; x < LADO; x += 1) atual[Math.floor(y / bloco) * n + Math.floor(x / bloco)] += campo[y * LADO + x] / (bloco * bloco)
  for (let vez = 0; vez < 4; vez += 1) {
    const novo = new Float32Array(n * n)
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        let soma = 0
        for (let d = -raio; d <= raio; d += 1) soma += vez % 2 === 0 ? atual[y * n + ((x + d) & (n - 1))] : atual[((y + d) & (n - 1)) * n + x]
        novo[y * n + x] = soma / (raio * 2 + 1)
      }
    }
    atual = novo
  }
  return { lado: n, valores: atual }
}

/**
 * A marca do pincel em (u, v), em torno de [-0,7, 0,7]. As voltas são números inteiros para o risco dar a volta no
 * ladrilho, e o próprio relevo (`desvio`) o entorta: ele acompanha o rolo em vez de riscar por cima dele.
 */
function pincelada(u: number, v: number, desvio: number, semente: number): number {
  return gradiente((u + v) * 48 + desvio * 2, (v * 4 - u * 2) * 48 + desvio * 5, 48, semente + 21)
}

/** O lado da tabela onde a lasca é medida: meia resolução, que basta para achar o que é fino e custa um quarto. */
const LADO_DA_LASCA = LADO / 2
const ULTIMO_DA_LASCA = LADO_DA_LASCA - 1

/** O menor (`maior` falso) ou o maior valor numa janela de `raio` pontos, numa direção, dando a volta no ladrilho. */
function janela(campo: Float32Array, raio: number, maior: boolean, deitado: boolean): Float32Array {
  const n = LADO_DA_LASCA
  const saida = new Float32Array(campo.length)
  for (let a = 0; a < n; a += 1) {
    for (let b = 0; b < n; b += 1) {
      let v = maior ? -Infinity : Infinity
      for (let d = -raio; d <= raio; d += 1) {
        const c = deitado ? campo[a * n + ((b + d) & ULTIMO_DA_LASCA)] : campo[((b + d) & ULTIMO_DA_LASCA) * n + a]
        v = maior ? Math.max(v, c) : Math.min(v, c)
      }
      saida[deitado ? a * n + b : b * n + a] = v
    }
  }
  return saida
}

/** A média numa janela de `raio` pontos, nas duas direções (duas vezes: quase um sino). */
function alisar(campo: Float32Array, raio: number): Float32Array {
  const n = LADO_DA_LASCA
  let atual = campo
  for (let vez = 0; vez < 4; vez += 1) {
    const deitado = vez % 2 === 0
    const novo = new Float32Array(campo.length)
    for (let a = 0; a < n; a += 1) {
      for (let b = 0; b < n; b += 1) {
        let soma = 0
        for (let d = -raio; d <= raio; d += 1) soma += deitado ? atual[a * n + ((b + d) & ULTIMO_DA_LASCA)] : atual[((b + d) & ULTIMO_DA_LASCA) * n + a]
        novo[deitado ? a * n + b : b * n + a] = soma / (raio * 2 + 1)
      }
    }
    atual = novo
  }
  return atual
}

/**
 * Tira do creme o que é fino: a lasca acesa de um lençol de trás que aparece no vão entre dois da frente virava um
 * risco claro solto, e o risco voltava em grade no ladrilho repetido (crítica de 15/12). Abre o campo em meia resolução
 * (o menor, depois o maior, numa janela de `RISCO` pontos dela, uns 0,3 casa): onde a abertura guarda quase tudo, a
 * mancha é larga e fica como estava; onde ela some, era lasca, e o creme cai junto. Não aplaina a mancha larga
 * (aplainada, ela virava adesivo).
 */
const RISCO = 5
function semRiscos(creme: Float32Array): Float32Array {
  const n = LADO_DA_LASCA
  const meio = new Float32Array(n * n)
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const i = 2 * y * LADO + 2 * x
      meio[y * n + x] = (creme[i] + creme[i + 1] + creme[i + LADO] + creme[i + LADO + 1]) / 4
    }
  }
  const encolhido = janela(janela(meio, RISCO, false, true), RISCO, false, false)
  const aberto = { lado: n, valores: alisar(janela(janela(encolhido, RISCO, true, true), RISCO, true, false), 2) }
  return creme.map((c, i) => {
    const largo = lerMapa(aberto, ((i & ULTIMO) + 0.5) / LADO - 0.5 / n, (Math.floor(i / LADO) + 0.5) / LADO - 0.5 / n)
    return c * passoSuave(0.25, 0.75, largo / Math.max(c, 1e-3))
  })
}

/** O tom pela fila (`FILA`), entre os nós, para um valor `c` do relevo. */
function tomPelaFila(nos: readonly number[], c: number): number {
  if (c <= nos[0]) return FILA[0][1]
  for (let k = 1; k < FILA.length; k += 1) {
    if (c <= nos[k]) return FILA[k - 1][1] + (FILA[k][1] - FILA[k - 1][1]) * ((c - nos[k - 1]) / Math.max(nos[k] - nos[k - 1], 1e-6))
  }
  return FILA[FILA.length - 1][1]
}

/** A média numa janela de `raio` pontos da tabela cheia, nas duas direções, `vezes` passadas de cada, dando a volta. */
function esfumar(campo: Float32Array, raio: number, vezes: number): Float32Array {
  let atual = campo
  for (let vez = 0; vez < vezes * 2; vez += 1) {
    const deitado = vez % 2 === 0
    const novo = new Float32Array(campo.length)
    for (let a = 0; a < LADO; a += 1) {
      let soma = 0
      for (let d = -raio; d <= raio; d += 1) soma += deitado ? atual[a * LADO + (d & ULTIMO)] : atual[(d & ULTIMO) * LADO + a]
      for (let b = 0; b < LADO; b += 1) {
        novo[deitado ? a * LADO + b : b * LADO + a] = soma / (raio * 2 + 1)
        const sai = (b - raio) & ULTIMO
        const entra = (b + raio + 1) & ULTIMO
        soma += deitado ? atual[a * LADO + entra] - atual[a * LADO + sai] : atual[entra * LADO + a] - atual[sai * LADO + a]
      }
    }
    atual = novo
  }
  return atual
}

/** A tabela do tom, de 0 a 1. `semente` existe para a prévia poder olhar outras fumaças. */
export function pintarRolos(semente: number = SEMENTE): Mapa {
  const sol = criarMapa(LADO_LARGO, (u, v) => limitar01(0.85 + gradiente(u * 3, v * 3, 3, semente + 9) * 0.3))
  const fundo = criarMapa(LADO_LARGO, (u, v) => 0.2 + gradiente(u * 3, v * 3, 3, semente + 11) * 0.1 + gradiente(u * 7, v * 7, 7, semente + 12) * 0.05)
  const tom = criarMapa(LADO, (u, v) => lerMapa(fundo, u, v)).valores
  const cru = new Float32Array(LADO * LADO)
  const massas = espalharMassas(semente + 1)
  const topos = toposDosRolos(massas, semente)
  const mascara = new Float32Array(LADO * LADO)
  for (let k = 0; k < LENCOIS; k += 1) {
    pintarLencol(tom, cru, mascara, sol, campoDasMassas(massas.filter((m) => m.k === k)), topos, k, semente + 50 + k * 17)
  }
  // A máscara alisada vale 0,5 na beira do lençol da frente e 1 a meia casa para dentro: o creme vai de zero a cheio
  // nessa faixa, e a beira do topo deixa de ser o recorte da beira do rolo.
  const dentroDaFrente = esfumar(mascara, BEIRA_DO_TOPO / 2, 2)
  for (let i = 0; i < cru.length; i += 1) cru[i] *= passoSuave(0.5, 0.98, dentroDaFrente[i])
  const creme = semRiscos(cru)
  // O relevo em desvios: assim o contraste do corpo é um número só, seja qual for a fumaça.
  const n = tom.length
  let media = 0
  let quadrado = 0
  for (let i = 0; i < n; i += 1) media += tom[i] / n
  for (let i = 0; i < n; i += 1) quadrado += (tom[i] - media) ** 2 / n
  const escala = Math.sqrt(quadrado) || 1
  for (let i = 0; i < n; i += 1) tom[i] = (tom[i] - media) / escala
  const largo = claroEscuroLargo(tom)
  const desvios = new Float32Array(n)
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const i = y * LADO + x
      desvios[i] = tom[i] - lerMapa(largo, (x + 0.5) / LADO - 0.5 / 64, (y + 0.5) / LADO - 0.5 / 64) * IGUALAR
    }
  }
  // O creme já sai em morro macio (sem corte por fila, que fazia a beira dura): o alisamento só tira o dente da tabela.
  const acesos = esfumar(creme, BEIRA_DO_CREME, 2)
  const perto = pertoDosRolos(massas)
  const { piso, aperto } = PISO_DOS_ROLOS
  const ordem = Float32Array.from({ length: n >> 2 }, (_, k) => desvios[k << 2]).sort()
  const nos = FILA.map(([q]) => ordem[Math.min(ordem.length - 1, Math.floor(ordem.length * q))])
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const i = y * LADO + x
      const fila = tomPelaFila(nos, desvios[i])
      // Perto dos rolos dominantes o fundo é apertado para perto do piso: a meia-lua fica sombra macia.
      const base = fila < piso ? fila + (piso + (fila - piso) * aperto - fila) * perto[i] : fila
      tom[i] = base + (TOPO.tom - base) * acesos[i] + pincelada((x + 0.5) / LADO, (y + 0.5) / LADO, desvios[i], semente) * PINCELADA
    }
  }
  return { lado: LADO, valores: tom }
}

/** Quanto a tinta puxa para o quente (1) ou para o lilás (-1): manchas largas, de umas duas casas. */
function pintarMatizes(): Mapa {
  return criarMapa(LADO_LARGO, (u, v) => (gradiente(u * 4, v * 4, 4, SEMENTE + 31) + gradiente(u * 9, v * 9, 9, SEMENTE + 32) * 0.5) * 1.3)
}

let rolos: Mapa | null = null
let matizes: Mapa | null = null

/** Passos da rampa tabelada: mais finos que um degrau de cor, e o grão esconde o resto. */
const PASSOS = 1024
/** O grão da tinta: um sorteio a cada px do ladrilho. */
const GRAO = { vezes: 1024, forca: 0.022, semente: 8461 }

/**
 * A textura de um mar de fumaça: a rampa do vale à crista, em passos iguais, e o que a mancha quente soma a cada
 * canal (a mancha fria tira o mesmo).
 */
export function marDeRolos(rampa: readonly Rgb[], quente: Rgb): (u: number, v: number) => number {
  const ultimo = rampa.length - 1
  const tabela = Array.from({ length: PASSOS + 1 }, (_, i) => {
    const p = (i / PASSOS) * ultimo
    const k = Math.min(ultimo - 1, Math.floor(p))
    return misturar(rampa[k], rampa[k + 1], p - k)
  })
  return (u, v) => {
    rolos ??= pintarRolos()
    matizes ??= pintarMatizes()
    // O grão dá a volta no ladrilho como os rolos: sem isso, u + 1 caía noutro sorteio e a emenda mudava a cor.
    const grao = (hash(Math.floor((u - Math.floor(u)) * GRAO.vezes), Math.floor((v - Math.floor(v)) * GRAO.vezes), GRAO.semente) - 0.5) * GRAO.forca
    const c = tabela[Math.round(limitar01(lerMapa(rolos, u, v) + grao) * PASSOS)]
    const m = lerMapa(matizes, u, v)
    return empacotar([c[0] + quente[0] * m, c[1] + quente[1] * m, c[2] + quente[2] * m])
  }
}
