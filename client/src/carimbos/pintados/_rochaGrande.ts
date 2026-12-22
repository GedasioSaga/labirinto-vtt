/**
 * A ROCHA DE PLANOS vista de cima (22/12/2026; não é carimbo): a peça do rochedo (`rochedoFacetado.ts`), das pedras que
 * rolaram no pé do platô e dos blocos da boca de caverna.
 *
 * A pedra é escrita à mão em PLANOS: os lados (para onde olha, onde toca o chão, quanto cai) e os tampos. Em cada ponto
 * manda o plano mais baixo, então silhueta, face e aresta saem da mesma conta e nunca desencontram. O que a separa da
 * pedra média (`_rocha.ts`) é o tamanho: uma face de casa e meia, chapada, lia como papel recortado. Aqui a face
 * escurece para o pé, tem a estria da quebra no rumo em que cai, e a aresta é gasta em alguns trechos e viva em outros.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import { chapa } from '../../texturas/meioTermo/moveis/pedraPartida'
import { dentroDe, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Cena, type CriarPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'
import { tracoQueAfina, type EscadaDaPedra } from './_pedrasSoltas'

const GRAU = Math.PI / 180

/** A média dos canais do escuro da rocha: logo acima do piso de luz do motor. */
const MEDIA_DO_ESCURO = 66

/**
 * O escuro da rocha, de onde nada nela passa: o tom fundo dela mesma. Com um cinza quente igual para todas, a junta da
 * ardósia saía marrom e lia como barro na fresta.
 */
export function escuroDaRocha([fundo]: EscadaDaPedra): Rgb {
  const k = MEDIA_DO_ESCURO / ((fundo[0] + fundo[1] + fundo[2]) / 3)
  // Canais inteiros: o motor lê a luz do piso numa tabela de 0 a 255.
  return [Math.round(fundo[0] * k), Math.round(fundo[1] * k), Math.round(fundo[2] * k)]
}

/** Gira um ponto em volta da origem. */
export function girar(giro: number, [x, y]: Ponto): Ponto {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [x * co - y * si, x * si + y * co]
}

// ---------- a luz ----------

/** A luz dos móveis (`motor.ts`): a altura dela e o tanto que corre no chão. */
const LUZ_ALTA = 0.62
const LUZ_NO_CHAO = 0.784
/** O tanto de luz (o cosseno) em que cada degrau da escada cai: os mesmos da pedra grande. O tampo de nível é 0,62. */
const DEGRAUS = [-0.42, -0.08, 0.36, 0.62, 1] as const

/** A luz de um plano que sobe `gx`, `gy` px por px. */
export function luzDoPlano(gx: number, gy: number): number {
  return (LUZ_ALTA - (gx * LUZ_X + gy * LUZ_Y) * LUZ_NO_CHAO) / Math.sqrt(gx * gx + gy * gy + 1)
}

/** Põe em `s` a cor da escada que aquele tanto de luz dá. */
export function corDaLuz(escada: EscadaDaPedra, luz: number, s: Float32Array): void {
  let i = 0
  while (i < DEGRAUS.length - 2 && luz > DEGRAUS[i + 1]) i += 1
  const k = Math.max(0, Math.min(1, (luz - DEGRAUS[i]) / (DEGRAUS[i + 1] - DEGRAUS[i])))
  const a = escada[i]
  const b = escada[i + 1]
  s[0] = a[0] + (b[0] - a[0]) * k
  s[1] = a[1] + (b[1] - a[1]) * k
  s[2] = a[2] + (b[2] - a[2]) * k
}

// ---------- os planos ----------

/** Um lado: para onde olha (graus na tela; 0 = direita, 90 = embaixo), a que distância do meio toca o chão (px) e a queda. */
export type LadoEscrito = readonly [rumo: number, beira: number, queda: number]
/** Um tampo: para onde ele pende (graus), a que distância do meio está na altura do bloco (px) e quanto pende por px. */
export type TampoEscrito = readonly [rumo: number, onde: number, pende: number]

export interface BlocoEscrito {
  /** O meio do bloco, em px, como ele aparece na tela. */
  readonly x: number
  readonly y: number
  /** A altura do tampo, em px. */
  readonly alto: number
  readonly lados: readonly LadoEscrito[]
  readonly tampos: readonly TampoEscrito[]
  /** Quantas quinas de cima perderam uma lasca. */
  readonly lascas: number
  /** As trincas: de onde nascem e até onde vão (px, na tela). A primeira de cada par é a ponta grossa. */
  readonly trincas?: readonly (readonly [Ponto, Ponto])[]
}

interface Plano {
  readonly c: number
  readonly gx: number
  readonly gy: number
  readonly luz: number
  /** Quanto este plano escurece para o pé: o tampo, nada. */
  readonly encosta: boolean
}

export interface BlocoPronto {
  readonly x: number
  readonly y: number
  readonly alto: number
  readonly planos: readonly Plano[]
  readonly contorno: readonly Ponto[]
  readonly numero: number
}

/** Quanto o sorteio muda a luz de cada plano: pela conta, dois lados vizinhos saíam iguais e a aresta sumia. */
const SORTEIO_DO_PLANO = 0.12
/**
 * O ombro: cada lado é partido em dois planos, o pé e, dali para cima, um mais deitado e um pouco virado. Com um plano só
 * por lado o rochedo lia como pedra lapidada.
 */
const OMBRO = { queda: [0.5, 0.8], vira: 20, altura: [0.3, 0.72] } as const
/** Quanto a lasca entra na quina, em fração da altura do bloco. */
const LASCA_MENOR = 0.1
const LASCA_MAIOR = 0.2

/** Um lado que cai mais que isto é quase parede: não tem ombro. */
const A_PRUMO = 2.1

/** Corta o polígono pela reta: fica o lado em que `x * nx + y * ny <= d`. */
function cortar(pontos: readonly Ponto[], nx: number, ny: number, d: number): Ponto[] {
  const saida: Ponto[] = []
  pontos.forEach(([ax, ay], i) => {
    const [bx, by] = pontos[(i + 1) % pontos.length]
    const da = ax * nx + ay * ny - d
    const db = bx * nx + by * ny - d
    if (da <= 0) saida.push([ax, ay])
    if (da * db < 0) saida.push([ax + ((bx - ax) * da) / (da - db), ay + ((by - ay) * da) / (da - db)])
  })
  return saida
}

const alturaEm = (p: Pick<Plano, 'c' | 'gx' | 'gy'>, x: number, y: number): number => p.c + p.gx * x + p.gy * y

/** A quina de cima entre dois lados vizinhos: sobe pela aresta deles, do pé, até bater no primeiro outro plano. */
function quinaDeCima(a: Plano, b: Plano, planos: readonly Plano[], pe: Ponto): { readonly x: number; readonly y: number; readonly teto: Plano } | null {
  // Na aresta os dois têm a mesma altura: ela corre atravessada à diferença dos dois.
  let ux = -(a.gy - b.gy)
  let uy = a.gx - b.gx
  if (a.gx * ux + a.gy * uy < 0) {
    ux = -ux
    uy = -uy
  }
  const sobe = a.gx * ux + a.gy * uy
  let menor = Infinity
  let teto: Plano | null = null
  for (const p of planos) {
    if (p === a || p === b) continue
    const fecha = sobe - (p.gx * ux + p.gy * uy)
    if (fecha <= 1e-6) continue
    const t = (alturaEm(p, pe[0], pe[1]) - alturaEm(a, pe[0], pe[1])) / fecha
    if (t <= 0 || t >= menor) continue
    menor = t
    teto = p
  }
  return teto === null ? null : { x: pe[0] + ux * menor, y: pe[1] + uy * menor, teto }
}

/** Do bloco escrito aos planos na tela, com o `giro` que falta e as quinas lascadas. */
export function fazerBloco(e: BlocoEscrito, giro: number, numero: number): BlocoPronto {
  const [x, y] = girar(giro, [e.x, e.y])
  const luzSorteada = (i: number): number => (hash(i, numero, 8701) - 0.5) * SORTEIO_DO_PLANO
  const tampos = e.tampos.map(([rumo, onde, pende], i): Plano => {
    const r = rumo * GRAU + giro
    const gx = -Math.cos(r) * pende
    const gy = -Math.sin(r) * pende
    return { c: e.alto + onde * pende, gx, gy, luz: luzDoPlano(gx, gy) + luzSorteada(i) * 0.4, encosta: false }
  })
  const lados = e.lados.map(([rumo, beira, queda], i): Plano => {
    const r = rumo * GRAU + giro
    const gx = -Math.cos(r) * queda
    const gy = -Math.sin(r) * queda
    return { c: beira * queda, gx, gy, luz: luzDoPlano(gx, gy) + luzSorteada(i + 20), encosta: true }
  })
  const longe = Math.max(...e.lados.map((l) => l[1])) * 3
  let contorno: Ponto[] = [[-longe, -longe], [longe, -longe], [longe, longe], [-longe, longe]]
  for (const [rumo, beira] of e.lados) contorno = cortar(contorno, Math.cos(rumo * GRAU + giro), Math.sin(rumo * GRAU + giro), beira)
  const entre = ([de, ate]: readonly [number, number], i: number, k: number): number => de + (ate - de) * hash(i, numero, k)
  const ombros = e.lados.flatMap(([rumo, beira, queda], i): Plano[] => {
    if (queda > A_PRUMO) return []
    const z = e.alto * entre(OMBRO.altura, i, 8705)
    const de = rumo * GRAU + giro
    // Passa por um ponto da face, fora do meio dela, e cai menos: acima da linha manda ele, abaixo manda o pé.
    const lado = (hash(i, numero, 8706) - 0.5) * 30
    const longeDoMeio = beira - z / queda
    const qx = Math.cos(de) * longeDoMeio - Math.sin(de) * lado
    const qy = Math.sin(de) * longeDoMeio + Math.cos(de) * lado
    const r = de + (hash(i, numero, 8707) - 0.5) * 2 * OMBRO.vira * GRAU
    const cai = queda * entre(OMBRO.queda, i, 8708)
    const gx = -Math.cos(r) * cai
    const gy = -Math.sin(r) * cai
    return [{ c: z - gx * qx - gy * qy, gx, gy, luz: luzDoPlano(gx, gy) + luzSorteada(i + 60), encosta: true }]
  })
  const planos = [...tampos, ...lados, ...ombros]
  // As lascas: cada canto do pé é o começo de uma aresta; a quina de cima dela perde um tanto.
  const quinas = contorno.flatMap(([px, py], i) => {
    const nestes = lados.filter((l) => Math.abs(alturaEm(l, px, py)) < 1e-3)
    if (nestes.length < 2) return []
    const quina = quinaDeCima(nestes[0], nestes[1], planos, [px, py])
    return quina === null ? [] : [{ quina, a: nestes[0], b: nestes[1], ordem: hash(i, numero, 8702) }]
  })
  quinas.sort((p, q) => p.ordem - q.ordem)
  const lascas = quinas.slice(0, e.lascas).map(({ quina, a, b }, i): Plano => {
    const { teto } = quina
    const torta = (hash(i, numero, 8703) - 0.5) * 0.3
    const gx = (a.gx * (0.5 + torta) + b.gx * (0.5 - torta)) * 0.62 + teto.gx * 0.38
    const gy = (a.gy * (0.5 + torta) + b.gy * (0.5 - torta)) * 0.62 + teto.gy * 0.38
    const funda = e.alto * (LASCA_MENOR + (LASCA_MAIOR - LASCA_MENOR) * hash(i, numero, 8704))
    return { c: alturaEm(a, quina.x, quina.y) - funda - gx * quina.x - gy * quina.y, gx, gy, luz: luzDoPlano(gx, gy) + 0.05 + luzSorteada(i + 40), encosta: true }
  })
  return { x, y, alto: e.alto, planos: [...planos, ...lascas], contorno: contorno.map(([px, py]): Ponto => [x + px, y + py]), numero }
}

/** Uma pedra solta escrita por sorteio: seis lados desiguais e um tampo que pende. `raio` em px. */
export function pedraSolta(x: number, y: number, raio: number, numero: number): BlocoEscrito {
  const sorte = (i: number, salto: number): number => hash(i, numero, 8720 + salto)
  const comeca = sorte(0, 0) * 60
  const comprida = 0.72 + 0.24 * sorte(0, 1)
  const deita = sorte(0, 2) * 180
  const lados = Array.from({ length: 6 }, (_, i): LadoEscrito => {
    const rumo = comeca + i * 60 + (sorte(i, 3) - 0.5) * 34
    const atravessa = Math.abs(Math.sin((rumo - deita) * GRAU))
    return [rumo, raio * (1 - (1 - comprida) * atravessa) * (0.86 + 0.14 * sorte(i, 4)), 1.2 + 1.1 * sorte(i, 5)]
  })
  return { x, y, alto: raio * 0.72, lados, tampos: [[190 + 50 * sorte(0, 6), 0, 0.12], [20 + 50 * sorte(0, 7), raio * 0.1, 0.4]], lascas: raio > 9 ? 1 : 0 }
}

/** Mais longe da beira que isto, em px, o valor exato da distância não muda nada: nem a sombra borra tanto. */
const LONGE_DA_BEIRA = 7

/**
 * O contorno do bloco só pelas retas dele, sem canto gasto nem beira roída. É a conta curta: serve à sombra, que é borrada,
 * e ao miolo da rocha. Longe da beira basta a distância até o meio, que uma sombra comprida pergunta vinte vezes por ponto.
 * `fatia` menor que 1 encolhe o contorno em volta do meio: é o alto da rocha, mais estreito que o pé.
 */
export function contornoReto(b: BlocoPronto, fatia = 1): Forma {
  const contorno = b.contorno.map(([x, y]): Ponto => [b.x + (x - b.x) * fatia, b.y + (y - b.y) * fatia])
  const n = contorno.length
  // Três números por reta: para onde ela olha e a que distância da origem passa.
  const retas = new Float64Array(n * 3)
  contorno.forEach(([ax, ay], i) => {
    const [bx, by] = contorno[(i + 1) % n]
    const comprimento = Math.hypot(bx - ax, by - ay) || 1
    const nx = (by - ay) / comprimento
    const ny = -(bx - ax) / comprimento
    const c = ax * nx + ay * ny
    // Para fora do meio do bloco, que fica sempre do lado de dentro.
    const lado = b.x * nx + b.y * ny - c > 0 ? -1 : 1
    retas.set([nx * lado, ny * lado, c * lado], i * 3)
  })
  const xs = contorno.map((q) => q[0])
  const ys = contorno.map((q) => q[1])
  const fora = Math.max(...contorno.map(([x, y]) => Math.hypot(x - b.x, y - b.y)))
  let dentro = Infinity
  for (let i = 0; i < retas.length; i += 3) dentro = Math.min(dentro, retas[i + 2] - b.x * retas[i] - b.y * retas[i + 1])
  const longe = (fora + LONGE_DA_BEIRA) ** 2
  const perto = Math.max(0, dentro - LONGE_DA_BEIRA) ** 2
  return {
    b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    d(x, y) {
      const doMeio = (x - b.x) ** 2 + (y - b.y) ** 2
      if (doMeio > longe) return Math.sqrt(doMeio) - fora
      if (doMeio < perto) return Math.sqrt(doMeio) - dentro
      let d = -Infinity
      for (let i = 0; i < retas.length; i += 3) {
        const dela = x * retas[i] + y * retas[i + 1] - retas[i + 2]
        if (dela > d) d = dela
      }
      return d
    },
  }
}

/**
 * A silhueta: o canto gasto e a beira roída, que só perde pedra. Quase todo ponto da rocha está longe da beira, e lá basta
 * o contorno reto: a conta inteira em todo ponto era a metade do tempo de pintar um rochedo.
 */
export function formaDoBloco(b: BlocoPronto, canto = 3, roida = 1.2): Forma {
  const beira = chapa(b.contorno, canto, roida, b.numero * 3.1)
  const reto = contornoReto(b)
  // Até aqui a beira roída ainda mexe na conta (`chapa`); na pedra miúda, quase nada.
  const longe = canto + 1.8 + 1.7 * roida
  return {
    b: beira.b,
    d(x, y) {
      const d = reto.d(x, y)
      return d > longe || d < -longe ? d : beira.d(x, y)
    },
  }
}

/** Quanto a aresta sai da reta, em px: larga e miúda. */
const TREME_LARGO = 3.4
const TREME_MIUDO = 1.3
/** Meia largura do fio da aresta, em px, no trecho vivo e no gasto. */
const FIO_VIVO = 0.8
const FIO_GASTO = 1.9
/** Quanto a cor desbota por tanto de brilho da aresta. */
const DESBOTA_NA_ARESTA = 0.9
/** Quanto do grão da pedra dos móveis fica. */
const GRAO = 0.6
const PONTILHADO = 0.42

/** As faces, a aresta gasta, a estria da quebra e o grão. `escurece`: o tanto de luz que falta à pedra que está na sombra. */
export function texturaDoBloco(b: BlocoPronto, escada: EscadaDaPedra, escurece = 0): Textura {
  const grao = texturaDaClasse('pedra')
  const { planos } = b
  const n = planos.length
  const r1 = b.numero * 17.3
  const r2 = b.numero * 5.1
  // Na pedra pequena a aresta sai menos da reta, senão a face some.
  const treme = Math.min(1, b.alto / 26)
  // O rumo em que cada encosta cai, para a estria correr por ele.
  const cai = planos.map(({ gx, gy }) => {
    const g = Math.hypot(gx, gy) || 1
    return [gx / g, gy / g] as const
  })
  return (u, v, x, y, p, s, escala) => {
    const largo = ruido(x * 0.05 + r1, y * 0.05 + r2)
    const px = x - b.x + (largo * TREME_LARGO + ruido(x * 0.19 + r2, y * 0.19 + r1) * TREME_MIUDO) * treme
    const py = y - b.y + (ruido(x * 0.05 + r2 + 40, y * 0.05 + r1) * TREME_LARGO + ruido(x * 0.19 + r1, y * 0.19 + 70) * TREME_MIUDO) * treme
    let menor = Infinity
    let segundo = Infinity
    let qual = 0
    let vizinho = 0
    for (let i = 0; i < n; i += 1) {
      const q = planos[i]
      const z = q.c + q.gx * px + q.gy * py
      if (z < menor) {
        segundo = menor
        vizinho = qual
        menor = z
        qual = i
      } else if (z < segundo) {
        segundo = z
        vizinho = i
      }
    }
    const a = planos[qual]
    const outro = planos[vizinho]
    const dx = a.gx - outro.gx
    const dy = a.gy - outro.gy
    const daAresta = (segundo - menor) / Math.sqrt(dx * dx + dy * dy + 1e-9)
    // No pixel em que a aresta passa entram as duas faces: escolhida uma só, ela sai em escada.
    const daVizinha = Math.max(0, 0.5 - daAresta * escala)
    let luz = a.luz + (outro.luz - a.luz) * daVizinha
    const sobe = Math.max(0, Math.min(1, menor / b.alto))
    if (a.encosta) {
      const [cx, cy] = cai[qual]
      const atravessa = -cy * px + cx * py
      const aoLongo = cx * px + cy * py
      luz += (sobe - 0.62) * 0.2 + ruido(atravessa * 0.2 + r1 + qual * 9, aoLongo * 0.035 + r2) * 0.12
    }
    const mancha = ruido(x * 0.022 + r2, y * 0.022 + r1)
    luz += largo * 0.1 + mancha * 0.14 - escurece
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    corDaLuz(escada, luz, s)
    // A pedra puxa um nada para o quente num lado e para o frio no outro.
    const morna = (mancha - largo * 0.6) * 7
    s[0] += morna
    s[1] += morna * 0.3
    s[2] -= morna
    // A aresta: viva num trecho e gasta no outro. A que olha para a luz brilha; a da sombra só clareia um nada.
    if (daAresta < FIO_GASTO) {
      const gasta = Math.max(0, Math.min(1, ruido(x * 0.05 + 31 + r2, y * 0.05 + r1) * 3.4 + 0.42))
      const meia = FIO_VIVO + (FIO_GASTO - FIO_VIVO) * gasta
      const clara = Math.max(a.luz, outro.luz)
      const brilho = Math.max(0, 1 - daAresta / meia) * gasta * (0.03 + 0.24 * Math.max(0, Math.min(1, (clara - 0.42) / 0.4)))
      s[3] += brilho
      // Só clareada, a aresta do arenito ia ao laranja vivo: onde ela brilha a cor também desbota.
      const media = (s[0] + s[1] + s[2]) / 3
      for (let i = 0; i < 3; i += 1) s[i] += (media - s[i]) * brilho * DESBOTA_NA_ARESTA
    }
    // O pé da encosta entra na sombra do chão.
    if (sobe < 0.2) s[3] -= (0.2 - sobe) * 0.7
  }
}

/** Uma trinca de um ponto a outro: passos de tamanho e rumo desiguais. Alternando os lados ela lia como raio. */
function linhaDaTrinca([ax, ay]: Ponto, [bx, by]: Ponto, numero: number): Ponto[] {
  const comprimento = Math.hypot(bx - ax, by - ay) || 1
  const ux = (bx - ax) / comprimento
  const uy = (by - ay) / comprimento
  const linha: Ponto[] = [[ax, ay]]
  let anda = 0
  let sai = 0
  for (let i = 1; anda < comprimento; i += 1) {
    const passo = 4 + 13 * hash(i, numero, 8711) ** 1.5
    anda = Math.min(comprimento, anda + passo)
    // O desvio volta para a linha aos poucos, para a trinca chegar aonde foi mandada.
    sai = (sai * 0.6 + (hash(i, numero, 8712) - 0.5) * passo * 1.25) * Math.min(1, (comprimento - anda) / 14)
    linha.push([ax + ux * anda - uy * sai, ay + uy * anda + ux * sai])
  }
  return linha
}

/** Põe a trinca na pedra: o risco fundo que afina e, do lado de baixo dele, a beira que pega luz. */
export function porTrincaDaRocha(peca: CriarPeca, cena: Cena, de: Ponto, ate: Ponto, pedra: Forma, escada: EscadaDaPedra, grossa: number, numero: number): void {
  const dentro: Forma = { b: pedra.b, d: (x, y) => pedra.d(x, y) + 0.6 }
  const linha = linhaDaTrinca(de, ate, numero)
  cena.partes.push(
    peca(dentroDe(tracoQueAfina(linha.map(([x, y]): Ponto => [x + 1.1, y + 0.9]), grossa, 0.3), dentro), { classe: 'liso', rgb: escada[4] }, { bisel: 0, contorno: 0, alfa: 0.5, suave: 0.9, semente: 200 + numero }),
    peca(dentroDe(tracoQueAfina(linha, grossa, 0.25), dentro), { classe: 'liso', rgb: escada[0] }, { bisel: 0, contorno: 0, tom: 0.84, alfa: 0.88, suave: 0.6, semente: 220 + numero }),
  )
}

/** Quanto a cova de uma lasca escurece o tampo, e a largura da beira dela, em px. */
const FUNDO_DA_LASCA = 0.1
const BEIRA_DA_LASCA = 2.4

/**
 * Uma lasca que saltou do tampo: um raso de fundo chapado. A beira de cima à esquerda fica na sombra e a de baixo à
 * direita pega luz. `corDoTampo` é o tanto de luz do tampo em volta.
 */
export function porLascaSaltada(peca: CriarPeca, cena: Cena, pontos: readonly Ponto[], pedra: Forma, escada: EscadaDaPedra, corDoTampo: number, numero: number): void {
  const raso = chapa(pontos, 4, 1.6, numero * 2.7)
  const forma = dentroDe(raso, { b: pedra.b, d: (x, y) => pedra.d(x, y) + 1.5 })
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const d = raso.d(x, y)
    let luz = corDoTampo - FUNDO_DA_LASCA + ruido(x * 0.09 + numero, y * 0.09) * 0.12
    if (d > -BEIRA_DA_LASCA) {
      const nx = raso.d(x + 0.7, y) - raso.d(x - 0.7, y)
      const ny = raso.d(x, y + 0.7) - raso.d(x, y - 0.7)
      luz -= ((nx * LUZ_X + ny * LUZ_Y) / 1.4) * 0.3 * (1 + d / BEIRA_DA_LASCA)
    }
    corDaLuz(escada, luz, s)
  }
  cena.partes.push(peca(forma, { classe: 'liso', rgb: escada[3] }, { bisel: 0, contorno: 0, alfa: 0.85, suave: 0.8, semente: 240 + numero, textura }))
}
