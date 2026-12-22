/**
 * CHÃO COBERTO DE MOEDAS (22/12/2026, item 16, família Tesouro): o tapete de ouro da toca do dragão e da sala do tesouro.
 * Quatro formas do mesmo cartão: ouro em montes baixos, ouro liso (o cofre, por onde se anda), prata e cobre, e rala, com
 * o piso escuro aparecendo.
 *
 * A 35% de zoom a moeda some e ficam os montes: claros do lado da luz, pardos do outro, sem contorno nenhum. A 100% lê o
 * disco encavalado, com o aro aceso de um lado e a sombra dele no de baixo.
 *
 * O volume mora na COR de cada moeda, e não numa mancha passada por cima: a moeda da encosta da luz é clara inteira, a da
 * outra é parda inteira, e o monte continua feito de moedas. Tudo o que é raro (a prata, a pedrinha, o brilho) é miúdo e
 * apagado de propósito: o ladrilho repete a cada 8 casas, e uma marca forte viraria carimbo. A beira do tapete não é daqui:
 * o mestre a acaba com o carimbo das moedas soltas, de um ouro só um pouco mais aceso que este.
 */
import { hash, misturar, rgb, type Rgb } from '../ruido'
import { BLOCO, CASAS, chaoVelho, daTabela, formaDaPeca, LADO_DA_TABELA, limitar, LUZ_X, LUZ_Y, MACIO, POR_CASA, primeiroTexel, puxar, tabelaDeRuido, TEXEL, ultimoTexel, type Bloco, type Peca } from './_pisosGastos'

// ---------- os metais ----------

/** Um metal: o pardo da encosta escura, o tom do meio e o da encosta que olha para a luz. */
type Metal = readonly [Rgb, Rgb, Rgb]

const OURO: Metal = [rgb('#8f6d3a'), rgb('#c39e56'), rgb('#e2c88a')]
/** O ouro velho, mais fechado, da mesma claridade do outro: separa uma moeda da vizinha sem custar contraste. */
const OURO_VELHO: Metal = [rgb('#87612f'), rgb('#c7994c'), rgb('#e6c683')]
const PRATA: Metal = [rgb('#7c7f7d'), rgb('#aaadaa'), rgb('#d9dbd6')]
/** A do meio do ouro, na claridade dele. */
const PRATA_NO_OURO: Metal = [rgb('#767671'), rgb('#a2a199'), rgb('#d2d0c7')]
const COBRE: Metal = [rgb('#7d5539'), rgb('#bb855d'), rgb('#deb48f')]
/** As pedrinhas: as três da família, apagadas; do tamanho de uma moeda, a cor cheia pulava do chão. */
const PEDRINHAS: readonly Rgb[] = [rgb('#9a4f50'), rgb('#5b8c73'), rgb('#647c9e')]
const BRILHO: Rgb = rgb('#f0e2b6')

/** A cor do metal no tom `t`, de -1 (a encosta escura) a 1 (a da luz). */
function daMoeda([escuro, meio, claro]: Metal, t: number): Rgb {
  const k = limitar(t, -1, 1)
  return k < 0 ? misturar(meio, escuro, -k) : misturar(meio, claro, k)
}

// ---------- os montes ----------

/** A grade do relevo: 16 pontos por casa bastam, porque quem a lê é a moeda inteira. */
const GRADE = 128
const PONTOS_POR_CASA = GRADE / CASAS
/** Quantas ondas fazem o relevo. */
const ONDAS = 28
interface Relevo {
  /** Quanto o lugar clareia (a encosta da luz, o alto) ou escurece (a outra, o vale), de -1 a 1. */
  readonly tom: Float32Array
  /** A onda crua, de que o tapete ralo tira onde há moeda. */
  readonly onda: Float32Array
}

/** Montes baixos e redondos: ondas sorteadas que fecham a volta no ladrilho. Dobradas para cima elas rendiam o dobro de montes, e de longe o ouro lia como areia de duna. */
function fazerMontes({ semente, inclina, sobe, vezes: [menos, mais] }: Pick<Tapete, 'semente' | 'inclina' | 'sobe' | 'vezes'>): Relevo {
  const onda = new Float32Array(GRADE * GRADE)
  for (let i = 0, feitas = 0; feitas < ONDAS; i += 1) {
    const s = (k: number): number => hash(i, k, semente + 7)
    const [kx, ky] = [Math.round((s(1) * 2 - 1) * mais), Math.round(s(2) * mais)]
    const vezes = Math.hypot(kx, ky)
    if (vezes < menos || vezes > mais) continue
    feitas += 1
    const fase = s(3) * Math.PI * 2
    const forca = Math.sqrt(2 / ONDAS)
    for (let y = 0; y < GRADE; y += 1) for (let x = 0; x < GRADE; x += 1) onda[y * GRADE + x] += forca * Math.cos(((kx * x + ky * y) / GRADE) * Math.PI * 2 + fase)
  }
  const na = (x: number, y: number): number => (y & (GRADE - 1)) * GRADE + (x & (GRADE - 1))
  const tom = onda.map((h, i) => {
    const [x, y] = [i % GRADE, Math.floor(i / GRADE)]
    const paraALuz = -((onda[na(x + 2, y)] - onda[na(x - 2, y)]) * LUZ_X + (onda[na(x, y + 2)] - onda[na(x, y - 2)]) * LUZ_Y)
    return limitar(inclina * paraALuz + sobe * h, -1, 1)
  })
  return { tom, onda }
}

const noPonto = (grade: Float32Array, x: number, y: number): number => grade[(Math.round(y * PONTOS_POR_CASA) & (GRADE - 1)) * GRADE + (Math.round(x * PONTOS_POR_CASA) & (GRADE - 1))]

// ---------- a moeda ----------

/** Da beira para dentro, em raios: o aro, o sulco e o risquinho do cunho no meio. */
const ARO = 0.8
const SULCO = 0.66
const CUNHO = 0.34
/** Quanto a sombra da moeda anda para baixo e para a direita, e a borda dela, em casas: firme, senão de perto ela lia como luz fora de foco. */
const CAI = 0.013
const CAI_NO_LEITO = 0.009
const FIRME = TEXEL * 1.15

/**
 * A moeda pronta para carimbar, texel a texel: quanto ela cobre, quanto a sombra dela pesa e quanto o relevo clareia ou
 * escurece. São quase quatro mil no ladrilho: contada uma a uma, a página parava; saindo de um punhado de moldes, é só carimbar.
 */
interface Molde {
  /** Meio lado, em texels. */
  readonly meio: number
  readonly cobre: Float32Array
  readonly cai: Float32Array
  readonly relevo: Float32Array
  /** Em cada linha, o primeiro texel que conta e o último. */
  readonly de: Int16Array
  readonly ate: Int16Array
}

/** Uma moeda chata: o campo de um tom só, o aro aceso do lado da luz e apagado do outro, e a sombra curta na de baixo. */
function fazerMolde(r: number, achatada: number, giro: number, cai = CAI): Molde {
  const meio = Math.ceil((r + cai + FIRME) * POR_CASA) + 1
  const lado = meio * 2
  const molde: Molde = {
    meio,
    cobre: new Float32Array(lado * lado),
    cai: new Float32Array(lado * lado),
    relevo: new Float32Array(lado * lado),
    de: new Int16Array(lado).fill(lado),
    ate: new Int16Array(lado).fill(-1),
  }
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const raioEm = (dx: number, dy: number): number => Math.hypot(dx * co + dy * si, (dy * co - dx * si) / achatada)
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const [dx, dy] = [(x - meio + 0.5) * TEXEL, (y - meio + 0.5) * TEXEL]
      const i = y * lado + x
      const longe = raioEm(dx, dy)
      const rho = longe / r
      molde.cobre[i] = limitar(0.5 + ((r - longe) * (0.5 + 0.5 * achatada)) / FIRME, 0, 1)
      molde.cai[i] = molde.cobre[i] >= 1 ? 0 : limitar(0.5 + (r - raioEm(dx + LUZ_X * cai, dy + LUZ_Y * cai)) / FIRME, 0, 1)
      const paraALuz = (dx * LUZ_X + dy * LUZ_Y) / r
      const noAro = limitar((rho - ARO) * 9 + 0.5, 0, 1)
      const [u, w] = [dx * co + dy * si, dy * co - dx * si]
      const doCunho = rho < CUNHO ? (u > 0 === w > 0 ? 0.42 : -0.42) * (1 - rho / CUNHO) : 0
      molde.relevo[i] = noAro * (0.22 + 0.9 * paraALuz) - Math.max(0, 1 - Math.abs(rho - SULCO) * 7) * 0.55 * paraALuz + doCunho
      if (molde.cobre[i] <= 0 && molde.cai[i] <= 0) continue
      molde.de[y] = Math.min(molde.de[y], x)
      molde.ate[y] = Math.max(molde.ate[y], x)
    }
  }
  return molde
}

/** Quantos tamanhos e quantos giros têm molde; o resto do sorteio cai no mais perto. */
const TAMANHOS = 5
const GIROS = 6
/** O raio, em casas, e o quanto a que ficou quase de lado se achata. */
const RAIO_MENOR = 0.051
const RAIO_MAIOR = 0.064
const ACHATADAS = [0.42, 0.6] as const

/** Os moldes: os deitados, por tamanho e giro, os de lado e os do leito, com a sombra de um fio. */
let moldes: { readonly deitados: readonly Molde[]; readonly deLado: readonly Molde[]; readonly doLeito: readonly Molde[] } | null = null
function osMoldes(): NonNullable<typeof moldes> {
  const raio = (i: number): number => RAIO_MENOR + ((RAIO_MAIOR - RAIO_MENOR) * i) / (TAMANHOS - 1)
  moldes ??= {
    deitados: Array.from({ length: TAMANHOS * GIROS }, (_, i) => fazerMolde(raio(Math.floor(i / GIROS)), 1, ((i % GIROS) * Math.PI) / GIROS / 2)),
    doLeito: Array.from({ length: TAMANHOS }, (_, i) => fazerMolde(raio(i), 1, i, CAI_NO_LEITO)),
    deLado: Array.from({ length: ACHATADAS.length * GIROS * 2 }, (_, i) => fazerMolde(0.058, ACHATADAS[i % ACHATADAS.length], (Math.floor(i / ACHATADAS.length) * Math.PI) / (GIROS * 2))),
  }
  return moldes
}

/** O contraste miúdo de uma moeda: quanto o aro acende e apaga, quanto pesa a sombra e quanto uma é mais gasta que a outra. */
interface Traco {
  readonly aro: number
  readonly sombra: number
  readonly gasta: number
}

/** Quanto o relevo anda na escada do metal, do campo ao aro mais aceso. */
const DO_ARO = 1.1

/** Carimba o molde no lugar, no tom da moeda. O meio dela cai sempre num canto de texel: a diferença não se vê. */
function porMoeda(x: number, y: number, m: Molde, metal: Metal, tom: number, traco: Omit<Traco, 'gasta'>): Peca {
  const [mr, mg, mb] = daMoeda(metal, tom)
  const [cr, cg, cb] = daMoeda(metal, tom + DO_ARO)
  const [er, eg, eb] = daMoeda(metal, tom - DO_ARO)
  const [sr, sg, sb] = [metal[0][0] * 0.82, metal[0][1] * 0.82, metal[0][2] * 0.82]
  const { meio, cobre, cai, relevo, de, ate } = m
  const lado = meio * 2
  const pintar = ({ tela }: Bloco, ox: number, oy: number): void => {
    // O texel do molde que cai no primeiro texel do bloco.
    const mx = Math.round(ox * POR_CASA - 0.5) + meio
    const my = Math.round(oy * POR_CASA - 0.5) + meio
    const y1 = Math.min(BLOCO, lado - my)
    for (let ty = Math.max(0, -my); ty < y1; ty += 1) {
      const linha = ty + my
      const x1 = Math.min(BLOCO - 1, ate[linha] - mx)
      for (let tx = Math.max(0, de[linha] - mx); tx <= x1; tx += 1) {
        const k = linha * lado + tx + mx
        const i = (ty * BLOCO + tx) * 3
        const s = cai[k] * traco.sombra
        if (s > 0) puxar(tela, i, sr, sg, sb, s)
        const c = cobre[k]
        if (c <= 0) continue
        const t = relevo[k] * traco.aro
        if (t >= 0) puxar(tela, i, mr + (cr - mr) * t, mg + (cg - mg) * t, mb + (cb - mb) * t, c)
        else puxar(tela, i, mr + (mr - er) * t, mg + (mg - eg) * t, mb + (mb - eb) * t, c)
      }
    }
  }
  return { x: Math.round(x * POR_CASA) / POR_CASA, y: Math.round(y * POR_CASA) / POR_CASA, w: meio * TEXEL, h: meio * TEXEL, pintar }
}

/** Uma pedrinha lapidada no meio das moedas: seis facetas, cada uma de um tom, e a mesa clara. */
function porPedrinha(x: number, y: number, r: number, cor: Rgb, giro: number): Peca {
  const longe = r + MACIO
  const facetas = Array.from({ length: 6 }, (_, k) => {
    const a = giro + ((k + 0.5) * Math.PI) / 3
    return 0.94 + 0.26 * (Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y)
  })
  const pintar = ({ tela }: Bloco, ox: number, oy: number): void => {
    const [x0, x1, y1] = [primeiroTexel(-longe, ox), ultimoTexel(longe, ox), ultimoTexel(longe, oy)]
    for (let ty = primeiroTexel(-longe, oy); ty <= y1; ty += 1) {
      const dy = oy + ty * TEXEL
      for (let tx = x0; tx <= x1; tx += 1) {
        const dx = ox + tx * TEXEL
        const passo = (((Math.atan2(dy, dx) - giro) / (Math.PI * 2) + 2) % 1) * 6
        const k = Math.floor(passo)
        // A distância até o lado da faceta, e não até o meio: é o que faz o contorno de seis lados.
        const doLado = Math.hypot(dx, dy) * Math.cos(((passo - k - 0.5) * Math.PI) / 3)
        const cobre = limitar(0.5 + (r * 0.87 - doLado) / MACIO, 0, 1)
        if (cobre <= 0) continue
        const luz = doLado < r * 0.42 ? 1.24 : facetas[k]
        puxar(tela, (ty * BLOCO + tx) * 3, cor[0] * luz, cor[1] * luz, cor[2] * luz, cobre * 0.9)
      }
    }
  }
  return { x, y, w: longe, h: longe, pintar }
}

/** Um ponto de brilho: a cruzinha macia de um aro que pegou a luz em cheio. */
function porBrilho(x: number, y: number, braco: number, forca: number): Peca {
  const pintar = ({ tela }: Bloco, ox: number, oy: number): void => {
    const [x0, x1, y1] = [primeiroTexel(-braco, ox), ultimoTexel(braco, ox), ultimoTexel(braco, oy)]
    for (let ty = primeiroTexel(-braco, oy); ty <= y1; ty += 1) {
      const dy = Math.abs(oy + ty * TEXEL) / braco
      for (let tx = x0; tx <= x1; tx += 1) {
        const dx = Math.abs(ox + tx * TEXEL) / braco
        const k = Math.max(0, 1 - dx - dy * 3.2, 1 - dy - dx * 3.2)
        if (k > 0) puxar(tela, (ty * BLOCO + tx) * 3, BRILHO[0], BRILHO[1], BRILHO[2], k * forca)
      }
    }
  }
  return { x, y, w: braco, h: braco, pintar }
}

// ---------- o tapete ----------

/** Quanto a beira do tapete ralo se desmancha em moeda solta: a onda que o sorteio soma ou tira. */
const SOLTAS = 1.7

interface Tapete {
  readonly semente: number
  /** Quanto a encosta e a altura dos montes mudam o tom. */
  readonly inclina: number
  readonly sobe: number
  /** Quantas vezes, no mínimo e no máximo, uma onda do relevo cabe no lado do ladrilho. */
  readonly vezes: readonly [number, number]
  /** O leito, quase liso, e as que ficaram por cima, nítidas. */
  readonly leito: Traco
  readonly porCima: Traco
  /** O metal da moeda, pelo sorteio dela e pela mancha larga do lugar (-0,5 a 0,5). */
  readonly metal: (sorte: number, mancha: number) => Metal
  /** O que aparece no vão entre as moedas. */
  readonly fundo: Metal
  /** A parte do chão que tem moeda; ausente = ele todo. */
  readonly rala?: number
  readonly pedrinhas: number
  readonly brilhos: number
  readonly vida: Parameters<typeof formaDaPeca>[5]
}

/** Quantas moedas tem o leito, a malha em que os punhados caem por cima dele e quantas moedas cada punhado pode ter. */
const NO_LEITO = 3400
const MALHA = 14
const NO_PUNHADO = 5
/** A que distância uma moeda do punhado cai da anterior (casas): menos que a largura dela, para uma cobrir a outra. */
const PERTO = 0.05
const LONGE = 0.115
/** A parte delas que ficou quase de lado. */
const DE_LADO = 0.1
/** Quanto a de cima é mais clara que o leito. */
const CLARA_POR_CIMA = 0.34
/** Quanto o contraste da moeda cresce na encosta da luz e some na outra. */
const NITIDA_NA_LUZ = 0.4

/**
 * O leito e os punhados por cima dele. O contraste miúdo que um chão pode ter é pouco, e quem o gasta é a beira das moedas:
 * repartido por igual, o tapete lia como barro rachado; posto na cor de cada uma, como luz fora de foco. O leito fica com a
 * sombra de um fio, que desenha a escama, e o resto vai para uma moeda em cada oito, inteira por cima das outras.
 */
function moedasDo(t: Tapete, montes: Relevo): Peca[] {
  const { deitados, deLado, doLeito } = osMoldes()
  const manchas = tabelaDeRuido(20, 20, t.semente + 61)
  const naMancha = (x: number, y: number): number => daTabela(manchas, (x / CASAS) * LADO_DA_TABELA, (y / CASAS) * LADO_DA_TABELA)
  // A onda a partir da qual há moeda, para o tapete ralo cobrir a parte pedida do chão.
  const limite = t.rala === undefined ? -Infinity : Float32Array.from(montes.onda).sort()[Math.floor((1 - t.rala) * montes.onda.length)]
  const pecas: Peca[] = []
  const por = (x: number, y: number, s: (k: number) => number, traco: Traco, emCima: boolean): void => {
    if (noPonto(montes.onda, x, y) + (s(7) - 0.5) * SOLTAS < limite) return
    const doMonte = noPonto(montes.tom, x, y)
    // Na encosta da luz a moeda se lê melhor; na outra ela se apaga, e o monte tem um lado de cada.
    const forca = 1 + NITIDA_NA_LUZ * doMonte
    const tipos = !emCima ? doLeito : s(4) < DE_LADO ? deLado : deitados
    const metal = emCima || t.rala !== undefined ? t.metal(s(8), naMancha(x, y)) : t.fundo
    pecas.push(porMoeda(x, y, tipos[Math.floor(s(3) * tipos.length)], metal, doMonte + (emCima ? CLARA_POR_CIMA : 0) + (s(9) - 0.5) * traco.gasta, { aro: traco.aro * forca, sombra: traco.sombra * forca }))
  }
  for (let n = 0; n < NO_LEITO; n += 1) {
    const s = (k: number): number => hash(n, k, t.semente)
    por(s(1) * CASAS, s(2) * CASAS, s, t.leito, false)
  }
  for (let n = 0; n < MALHA * MALHA; n += 1) {
    const s = (k: number): number => hash(n, k, t.semente + 31)
    let [x, y] = [(((n % MALHA) + s(1)) * CASAS) / MALHA, ((Math.floor(n / MALHA) + s(2)) * CASAS) / MALHA]
    const quantas = Math.ceil(NO_PUNHADO * s(3) ** 1.4)
    for (let j = 0; j < quantas; j += 1) {
      const m = (k: number): number => hash(n * 8 + j, k, t.semente + 37)
      if (j > 0) {
        const [para, passo] = [m(1) * Math.PI * 2, PERTO + (LONGE - PERTO) * m(2)]
        x += Math.cos(para) * passo
        y += Math.sin(para) * passo
      }
      por(x, y, m, t.porCima, true)
    }
  }
  return pecas
}

/** A parte da lista, no fim dela, em que só há moeda de cima. */
const AS_DE_CIMA = 0.1
/** Quanto o fundo mancha de um lugar para o outro. */
const MANCHINHA = 0.3
/** Em quantos degraus a cor do fundo é contada de uma vez. */
const DEGRAUS_DO_FUNDO = 128
/** O fundo é contado de quatro em quatro texels e pintado em rampa entre eles: um tom só por quadradinho aparecia de perto, como mosaico. */
const CASINHA = 4
const NA_MALHA = LADO_DA_TABELA

/** O tom do fundo em cada canto da malha: o do monte mais a manchinha. */
function malhaDoFundo(semente: number, { tom }: Relevo): Float32Array {
  const manchinhas = tabelaDeRuido(64, 64, semente + 77)
  const passo = GRADE / NA_MALHA
  return manchinhas.map((mancha, i) => {
    const [x, y] = [(i % NA_MALHA) * passo, Math.floor(i / NA_MALHA) * passo]
    const [x0, y0] = [Math.floor(x), Math.floor(y)]
    const em = (dx: number, dy: number): number => tom[((y0 + dy) & (GRADE - 1)) * GRADE + ((x0 + dx) & (GRADE - 1))]
    const cima = em(0, 0) + (em(1, 0) - em(0, 0)) * (x - x0)
    const baixo = em(0, 1) + (em(1, 1) - em(0, 1)) * (x - x0)
    return cima + (baixo - cima) * (y - y0) + MANCHINHA * mancha
  })
}

function tapete(t: Tapete): ReturnType<typeof chaoVelho> {
  let relevo: Relevo | null = null
  const montes = (): Relevo => (relevo ??= fazerMontes(t))
  let malha: Float32Array | null = null
  const degraus = Float32Array.from({ length: DEGRAUS_DO_FUNDO * 3 }, (_, i) => daMoeda(t.fundo, (Math.floor(i / 3) / (DEGRAUS_DO_FUNDO - 1)) * 2 - 1)[i % 3])
  return chaoVelho({
    semente: t.semente,
    grao: 0.005,
    fundo: ({ tela }, x0, y0) => {
      malha ??= malhaDoFundo(t.semente, montes())
      const noCanto = malha
      for (let y = 0; y < BLOCO; y += 1) {
        const [ly, fy] = [Math.floor((y0 + y) / CASINHA), ((y0 + y) % CASINHA) / CASINHA]
        const [deCima, deBaixo] = [(ly & (NA_MALHA - 1)) * NA_MALHA, ((ly + 1) & (NA_MALHA - 1)) * NA_MALHA]
        for (let cx = 0; cx < BLOCO / CASINHA; cx += 1) {
          const [c0, c1] = [(x0 / CASINHA + cx) & (NA_MALHA - 1), (x0 / CASINHA + cx + 1) & (NA_MALHA - 1)]
          let tom = noCanto[deCima + c0] + (noCanto[deBaixo + c0] - noCanto[deCima + c0]) * fy
          const sobe = (noCanto[deCima + c1] + (noCanto[deBaixo + c1] - noCanto[deCima + c1]) * fy - tom) / CASINHA
          for (let x = 0; x < CASINHA; x += 1, tom += sobe) {
            const k = Math.round(limitar((tom + 1) / 2, 0, 1) * (DEGRAUS_DO_FUNDO - 1)) * 3
            const i = (y * BLOCO + cx * CASINHA + x) * 3
            tela[i] = degraus[k]
            tela[i + 1] = degraus[k + 1]
            tela[i + 2] = degraus[k + 2]
          }
        }
      }
    },
    pecas: () => {
      const montesDele = montes()
      const moedas = moedasDo(t, montesDele)
      const pecas = [...moedas]
      const temMoeda = (x: number, y: number): boolean => t.rala === undefined || noPonto(montesDele.onda, x, y) > 0.7
      for (let i = 0, postas = 0; postas < t.pedrinhas && i < t.pedrinhas * 6; i += 1) {
        const [x, y] = [hash(i, 1, t.semente + 91) * CASAS, hash(i, 2, t.semente + 91) * CASAS]
        if (!temMoeda(x, y)) continue
        pecas.push(porPedrinha(x, y, 0.045 + 0.014 * hash(i, 3, t.semente + 91), PEDRINHAS[postas % PEDRINHAS.length], hash(i, 4, t.semente + 91) * Math.PI))
        postas += 1
      }
      for (let i = 0, postos = 0; postos < t.brilhos && i < t.brilhos * 8; i += 1) {
        // O brilho acende no aro de uma moeda das de cima, que são as últimas da lista, e só na encosta da luz.
        const { x, y } = moedas[moedas.length - 1 - Math.floor(hash(i, 1, t.semente + 97) * moedas.length * AS_DE_CIMA)]
        if (noPonto(montesDele.tom, x, y) < 0.05) continue
        pecas.push(porBrilho(x + LUZ_X * RAIO_MENOR * ARO, y + LUZ_Y * RAIO_MENOR * ARO, 0.05 + 0.03 * hash(i, 3, t.semente + 97), 0.62))
        postos += 1
      }
      return pecas
    },
  })
}

// ---------- as quatro formas ----------

/** Quantas são de prata e quantas de ouro velho no meio do ouro: bastante para o olho não guardar onde cada uma está. */
const DE_PRATA_SOLTA = 0.07
const VELHAS = 0.4
const doOuro: Tapete['metal'] = (sorte) => (sorte < DE_PRATA_SOLTA ? PRATA_NO_OURO : sorte < DE_PRATA_SOLTA + VELHAS ? OURO_VELHO : OURO)

const VIDA_DO_OURO: Tapete['vida'] = { tom: [6, 3, -4], luz: 0.02, moita: [-6, -5, -4], broto: [5, 4, 2], meio: rgb('#bd9a58'), ralo: 0.9 }

const EM_MONTES: Tapete = { semente: 16301, inclina: 0.56, sobe: 0.19, vezes: [1.8, 4.8], leito: { aro: 0.1, sombra: 0.68, gasta: 0 }, porCima: { aro: 1.05, sombra: 0.9, gasta: 0.34 }, metal: doOuro, fundo: OURO, pedrinhas: 16, brilhos: 26, vida: VIDA_DO_OURO }
const LISA: Tapete = { ...EM_MONTES, semente: 16331, inclina: 0.2, sobe: 0.04, pedrinhas: 10, brilhos: 18 }
const DE_PRATA: Tapete = {
  ...EM_MONTES,
  semente: 16361,
  porCima: { aro: 0.95, sombra: 0.8, gasta: 0.3 },
  metal: (sorte, mancha) => (sorte < 0.05 ? OURO : sorte + mancha > 0.6 ? COBRE : PRATA),
  fundo: PRATA,
  vida: { tom: [4, 3, -2], luz: 0.02, moita: [-6, -5, -4], broto: [4, 4, 3], meio: rgb('#a8a095'), ralo: 0.9 },
}
const RALA: Tapete = { ...EM_MONTES, semente: 16391, rala: 0.4, inclina: 0.16, sobe: 0.05, vezes: [4.4, 8.4], leito: { aro: 0.5, sombra: 0.5, gasta: 0.24 }, porCima: { aro: 0.9, sombra: 0.75, gasta: 0.2 }, fundo: [rgb('#6b5c48'), rgb('#7a6953'), rgb('#88775f')], pedrinhas: 9, brilhos: 14, vida: { ...VIDA_DO_OURO, meio: rgb('#9a7f53') } }

const forma = (id: string, nome: string, t: Tapete): ReturnType<typeof formaDaPeca> => formaDaPeca('chao-de-moedas', 'Chão coberto de moedas', id, nome, tapete(t), t.vida)

export const textura = forma('chao-de-moedas', 'Ouro, em montes', EM_MONTES)
export const lisa = forma('chao-de-moedas-lisa', 'Ouro, lisa', LISA)
export const prata = forma('chao-de-moedas-prata', 'Prata e cobre', DE_PRATA)
export const rala = forma('chao-de-moedas-rala', 'Rala, no piso escuro', RALA)
