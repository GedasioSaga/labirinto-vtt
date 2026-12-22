/**
 * BOLHA NA ÁGUA (22/12/2026): a cúpula que sobe e para na superfície do líquido, vista de cima. Uma por vez, onde o mestre
 * quiser dizer "tem coisa viva aí embaixo". As irmãs: a grande, com as ondas dela; o trio; a que está estourando; a que já
 * estourou; e a de lava.
 *
 * Como lê a 25% de zoom: um redondo de beira escura com um ponto branco no alto à esquerda.
 *
 * Por que é assim: a bolha não tem cor própria (`_superficieDaAgua.ts`), então serve em qualquer líquido. Só a de lava tem:
 * é pele de pedra mole, com o furo por onde se vê o fogo. A que estoura guarda a roda e um resto de cúpula, com o alto
 * aberto e as tiras de película enrolando para fora, juntas de um lado e ralas do outro. Tentado e largado, nela: bicos por
 * igual em volta do furo (flor), furo de cantos retos (caco de gelo) e meia cúpula com a beira em arcos (casca de ovo). Na de
 * lava: placas iguais (bola de futebol) e furo em estrela (estrela-do-mar).
 */
import { limitar01, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { caixaDe, emGrade, folha, juntos, noGiro as noGiroDoChao, type Disco } from './_chaoSujo'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { AGUA, BRASA, girado, pesoDaLuz, porOndas, PX, type Pincelada } from './_ondas'
import { BRILHO, CLARO, cobrir, firme, FUNDURA, porBolhas, porGotas, type Bolha, type Feitio, type Gota } from './_superficieDaAgua'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

type Sorte = ReturnType<typeof sorteioDaPeca>

/** Uma bolha escrita à mão, em casas e antes do giro. */
type Escrita = readonly [x: number, y: number, raio: number, oval: number, vira: number, feitio: Feitio, desvia: number, lua?: number]

function noGiro(giro: number, [x, y, raio, oval, vira, feitio, desvia, lua]: Escrita): Bolha {
  const [px, py] = girado(giro, [x * PX, y * PX])
  return { x: px, y: py, raio: raio * PX, oval, vira: vira + giro, feitio, desvia, lua }
}

/** Um arco de onda em volta do meio: a que distância dele (casas), onde começa e quanto da volta cobre (0 a 1). */
type Arco = readonly [raio: number, comeca: number, cobre: number, meia: number, forca: number]

/** Os arcos: riscos de água que tremem de leve e nascem e morrem em ponta. */
function porArcos(c: ContextoDoCarimbo, cena: Cena, arcos: readonly Arco[], salto: number, casas: number): void {
  const pinceladas = arcos.map(([longe, comeca, cobre, meia, forca], k): Pincelada => {
    const raio = longe * PX
    const [de, quanto] = [c.giro + comeca * VOLTA, cobre * VOLTA]
    const passos = Math.max(6, Math.round((quanto * raio) / 2.4))
    const semente = salto + c.semente * 13 + k
    const treme = Math.min(3.2, raio * 0.07)
    const pontos = Array.from({ length: passos + 1 }, (_, i): Ponto => {
      const a = de + (quanto * i) / passos
      const r = raio + treme * ruido(a * raio * 0.05 + semente * 3.1, semente * 1.7) + treme * 0.4 * ruido(a * raio * 0.15 + semente * 5.3, semente * 2.9)
      return [Math.cos(a) * r, Math.sin(a) * r]
    })
    const ponta = Math.min(24, quanto * raio * 0.42)
    return { pontos, meia, forca, nasce: ponta * 0.7, morre: ponta, semente, peso: (t) => pesoDaLuz(Math.cos(de + quanto * t), Math.sin(de + quanto * t)) }
  })
  porOndas(c, cena, pinceladas, AGUA, (casas * PX) / 2)
}

function bolhas(id: string, nome: string, casas: number, desenhos: readonly (readonly Escrita[])[], arcos?: (semente: number) => readonly Arco[]): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const emVolta = arcos?.(c.semente) ?? []
    if (emVolta.length > 0) porArcos(c, cena, emVolta, 9300, casas)
    porBolhas(c, cena, desenhos[c.semente % desenhos.length].map((b) => noGiro(c.giro, b)), 1)
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- sozinha, trio e grande ----------

const SOZINHAS: readonly (readonly Escrita[])[] = [
  [[0, 0, 0.38, 0.015, 0, 'gota', 0]],
  [[0, 0, 0.31, 0.05, 0.4, 'losango', 0.14, 0.8]],
  [[0, 0, 0.385, 0.02, 1.2, 'virgula', 0.1, 1.25]],
  [[0, 0, 0.33, 0.045, 2, 'gota', -0.22, 1.1]],
  [[0, 0, 0.39, 0.05, 1, 'losango', -0.1, 0.75]],
  [[0, 0, 0.29, 0.02, 0.2, 'gota', 0.2]],
  [[0, 0, 0.35, 0.065, 2.6, 'virgula', -0.12, 0.7]],
  [[0, 0, 0.37, 0.035, 0.8, 'losango', 0.24, 1.2]],
]
/** As menores ainda balançam a água em volta. */
const BALANCO: readonly (readonly Arco[])[] = [[], [[0.375, 0.08, 0.3, 0.75, 0.55]], [], [[0.395, 0.55, 0.26, 0.7, 0.5], [0.395, 0.05, 0.14, 0.6, 0.4]], [], [[0.35, 0.3, 0.34, 0.75, 0.55], [0.4, 0.72, 0.18, 0.6, 0.38]], [], []]

const TRIOS: readonly (readonly Escrita[])[] = [
  [[-0.11, 0.05, 0.28, 0.02, 0, 'gota', 0], [0.27, -0.12, 0.165, 0.03, 1, 'losango', 0], [0.2, 0.19, 0.095, 0, 0, 'gota', 0]],
  [[0.1, 0.06, 0.27, 0.04, 0.6, 'losango', 0.1], [-0.28, 0.02, 0.155, 0.02, 0, 'gota', 0], [-0.13, -0.27, 0.085, 0, 0, 'gota', 0]],
  [[-0.02, -0.12, 0.28, 0.02, 1, 'virgula', 0], [0.13, 0.26, 0.15, 0.03, 0, 'gota', 0.1], [-0.2, 0.27, 0.08, 0, 0, 'gota', 0]],
  [[0.12, -0.05, 0.26, 0.05, 2, 'gota', -0.2], [-0.23, 0.16, 0.17, 0.02, 0, 'losango', 0], [-0.24, -0.17, 0.09, 0, 0, 'gota', 0]],
  [[-0.14, -0.07, 0.28, 0.03, 1, 'losango', 0], [0.25, 0.05, 0.15, 0.02, 0, 'gota', 0], [0.07, 0.29, 0.1, 0, 0, 'gota', 0]],
  [[0.03, 0.13, 0.27, 0.02, 0, 'gota', 0.15], [0.02, -0.27, 0.16, 0.03, 0.4, 'gota', 0], [0.33, -0.17, 0.08, 0, 0, 'gota', 0]],
  [[0.13, 0, 0.275, 0.05, 2.4, 'virgula', 0], [-0.25, -0.13, 0.15, 0.02, 0, 'losango', 0], [-0.22, 0.2, 0.1, 0, 0, 'gota', 0]],
  [[-0.07, 0.1, 0.28, 0.03, 0.8, 'losango', 0.2], [0.2, -0.23, 0.16, 0.02, 0, 'gota', 0], [-0.22, -0.26, 0.09, 0, 0, 'gota', 0]],
]

const GRANDES: readonly (readonly Escrita[])[] = [
  [[0, 0, 0.55, 0.012, 0, 'gota', 0]],
  [[0, 0, 0.52, 0.04, 0.5, 'losango', 0.12, 0.8]],
  [[0, 0, 0.57, 0.02, 1.2, 'virgula', 0.05, 1.2]],
  [[0, 0, 0.54, 0.03, 2, 'gota', -0.2, 1.1]],
  [[0, 0, 0.56, 0.035, 1, 'losango', -0.1, 0.75]],
  [[0, 0, 0.52, 0.02, 0.2, 'gota', 0.18]],
  [[0, 0, 0.55, 0.045, 2.6, 'virgula', -0.12, 0.75]],
  [[0, 0, 0.54, 0.025, 0.8, 'losango', 0.2, 1.15]],
]
/** As ondas da grande: a que distância do meio (casas), quantas, quanto da volta cobrem somadas, a meia grossura e a força. */
const ONDAS = [
  { raio: 0.85, quantas: 2, cobre: 0.66, meia: 1.35, forca: 0.72 },
  { raio: 1.15, quantas: 2, cobre: 0.4, meia: 1, forca: 0.44 },
] as const

function ondasDaGrande(semente: number): Arco[] {
  const sorte = sorteioDaPeca(semente, 9300)
  return ONDAS.flatMap(({ raio, quantas, cobre, meia, forca }, f) => {
    const de = sorte(f, 1)
    return Array.from({ length: quantas }, (_, k): Arco => [raio, de + (k + 0.24 * sorte(f * 10 + k, 3)) / quantas, (cobre / quantas) * (0.72 + 0.56 * sorte(f * 10 + k, 2)), meia, forca])
  })
}

// ---------- estourando ----------

/** Uma tira de película: de onde sai (voltas), o quanto passa da roda (frações do raio) e o quanto enrola, para um lado ou para o outro. */
type Tira = readonly [rumo: number, passa: number, enrola: number]
interface Rasgo {
  readonly bolha: Escrita
  /** O meio do furo, em frações do raio da bolha. */
  readonly meio: Ponto
  /** As tiras vêm juntas de um lado e ralas do outro. */
  readonly tiras: readonly Tira[]
}
const RASGOS: readonly Rasgo[] = [
  { bolha: [0, 0, 0.36, 0.02, 0, 'gota', 0], meio: [0.12, -0.02], tiras: [[0.9, 0.34, 0.9], [0.02, 0.44, 0.7], [0.13, 0.26, 1.1], [0.36, 0.3, -0.8], [0.66, 0.2, 0.9]] },
  { bolha: [0, 0, 0.34, 0.05, 0.4, 'losango', 0.1], meio: [-0.04, 0.12], tiras: [[0.18, 0.46, -0.8], [0.29, 0.3, -1], [0.44, 0.22, 0.9], [0.84, 0.36, 0.7]] },
  { bolha: [0, 0, 0.37, 0.03, 1.2, 'virgula', 0], meio: [0.08, 0.1], tiras: [[0.98, 0.24, -1], [0.1, 0.4, 0.8], [0.2, 0.3, 0.9], [0.5, 0.34, -0.7], [0.62, 0.2, 1], [0.8, 0.28, 0.8]] },
  { bolha: [0, 0, 0.35, 0.045, 2, 'gota', -0.1], meio: [0.02, -0.12], tiras: [[0.7, 0.42, 0.8], [0.8, 0.3, 0.9], [0.95, 0.24, -1], [0.3, 0.36, -0.8]] },
  { bolha: [0, 0, 0.35, 0.05, 1, 'losango', 0.45], meio: [-0.1, 0.06], tiras: [[0.42, 0.44, 0.7], [0.54, 0.26, 1], [0.64, 0.34, 0.8], [0.06, 0.3, -0.9], [0.24, 0.2, 1]] },
  { bolha: [0, 0, 0.37, 0.02, 0.2, 'gota', 0.15], meio: [0.1, 0.08], tiras: [[0.04, 0.4, -0.8], [0.16, 0.28, -0.9], [0.4, 0.22, 1], [0.76, 0.38, 0.8]] },
  { bolha: [0, 0, 0.34, 0.06, 2.6, 'virgula', -0.5], meio: [0.06, -0.08], tiras: [[0.86, 0.3, 0.9], [0.96, 0.46, 0.7], [0.12, 0.24, 1], [0.34, 0.26, -0.9], [0.52, 0.36, -0.7]] },
  { bolha: [0, 0, 0.36, 0.035, 0.8, 'losango', 0.6], meio: [0, 0.12], tiras: [[0.22, 0.36, 0.8], [0.32, 0.46, 0.7], [0.58, 0.24, -1], [0.72, 0.3, -0.8], [0.02, 0.26, 0.9]] },
]
/** O furo: o raio dele em frações do raio da bolha, o quanto a beira ondula, e o quanto abre mais no pé de cada tira. */
const FURO = { raio: 0.56, ondula: 0.13, noPe: 0.16 } as const

function montarEstourando(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 9340)
  const { bolha, meio, tiras } = RASGOS[c.semente % RASGOS.length]
  const R = bolha[2] * PX
  const [mx, my] = girado(c.giro, [meio[0] * R, meio[1] * R])
  /** Até onde vai o furo no rumo `a` (radianos, antes do giro), em px. */
  const ate = (a: number): number => {
    const [cx, cy] = [Math.cos(a), Math.sin(a)]
    let r = FURO.raio + FURO.ondula * 2 * (ruido(cx * 1.1 + c.semente * 5.1, cy * 1.1) + 0.5 * ruido(cx * 3 + c.semente * 5.1, cy * 3 + 7))
    for (const [rumo] of tiras) {
      let q = a - rumo * VOLTA
      q -= Math.round(q / VOLTA) * VOLTA
      r += FURO.noPe * Math.max(0, 1 - Math.abs(q) / 0.3)
    }
    return R * r
  }
  const LADOS = 64
  const furo = poligono(
    Array.from({ length: LADOS }, (_, i): Ponto => {
      const a = (i / LADOS) * VOLTA
      const r = ate(a)
      return [mx + Math.cos(a + c.giro) * r, my + Math.sin(a + c.giro) * r]
    }),
  )
  const lado = R * 1.1
  // O brilho vai para a roda que ficou de pé: no lugar de sempre, o furo o cortaria.
  porBolhas(c, cena, [{ ...noGiro(c.giro, bolha), brilho: 0.84 }], 1, emGrade([-lado, -lado, lado, lado], 0.7, furo.d))
  const pontas: Gota[] = []
  const pinceladas = tiras.map(([rumo, passa, enrola], k): Pincelada => {
    const a = rumo * VOLTA
    const raiz = ate(a) - 1.5
    let [x, y] = [mx + Math.cos(a + c.giro) * raiz, my + Math.sin(a + c.giro) * raiz]
    let vai = Math.atan2(y, x) - enrola * 0.45
    const longa = R * (1.06 + passa) - Math.hypot(x, y)
    const passos = Math.max(6, Math.round((longa * 1.12) / 1.1))
    const pontos: Ponto[] = [[x, y]]
    for (let i = 0; i < passos; i += 1) {
      // Enrola cada vez mais para a ponta.
      vai += (enrola * 2.6 * (i + 1)) / (passos * passos)
      x += Math.cos(vai) * 1.1
      y += Math.sin(vai) * 1.1
      pontos.push([x, y])
    }
    if (sorte(k, 7) < 0.7) pontas.push({ x: x + Math.cos(vai) * (2.2 + 2 * sorte(k, 8)), y: y + Math.sin(vai) * (2.2 + 2 * sorte(k, 8)), raio: 1 + 1.1 * sorte(k, 9), rumo: vai, estica: 0.35 * sorte(k, 10) })
    return { pontos, meia: 0.95 + 0.45 * sorte(k, 5), forca: 0.86, nasce: 2.5, morre: longa * 0.72, semente: 9345 + c.semente * 7 + k }
  })
  porOndas(c, cena, pinceladas, AGUA, 0.65 * PX)
  porGotas(c, cena, [...pontas, ...gotasEmVolta(c, sorte, 1 + (c.semente % 2), R * 1.2, R * 1.4)], 60)
}

/** As gotinhas que saltaram, em volta do meio, entre dois raios: em leque torto, nunca em roda. */
function gotasEmVolta(c: ContextoDoCarimbo, sorte: Sorte, quantas: number, de: number, ate: number): Gota[] {
  let a = c.giro + sorte(0, 41) * VOLTA
  return Array.from({ length: quantas }, (_, i): Gota => {
    a += (VOLTA / quantas) * (0.45 + 1.1 * sorte(i, 42))
    const longe = de + (ate - de) * sorte(i, 43)
    return { x: Math.cos(a) * longe, y: Math.sin(a) * longe, raio: 1.3 + 2 * sorte(i, 44) ** 1.5, rumo: a, estica: 0.4 * sorte(i, 45) }
  })
}

// ---------- estourada ----------

const RAIO_DO_ANEL = 0.33
/** Quantas gotinhas tem cada um dos oito desenhos. */
const GOTINHAS = [5, 3, 7, 4, 8, 5, 3, 6] as const

function montarEstourada(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 9360)
  const R = RAIO_DO_ANEL * PX
  const onde = c.semente * 17.3
  /** O ruído na volta do anel, sem emenda: lido num círculo. */
  const naVolta = (a: number, miudo: number, k: number): number => ruido(Math.cos(a) * miudo + onde + k * 9.1, Math.sin(a) * miudo + onde * 0.7 + k * 5.3) * 2
  const vao = c.giro + sorte(0, 1) * VOLTA
  const doVao = 0.16 + 0.24 * sorte(0, 2)
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    s[5] = 0
    const r = Math.hypot(x, y)
    if (r < 1e-3) return
    const naTela = Math.atan2(y, x)
    const a = naTela - c.giro
    const meio = R * (1 + 0.13 * naVolta(a, 1.1, 1) + 0.055 * naVolta(a, 3.2, 2))
    let q = naTela - vao
    q -= Math.round(q / VOLTA) * VOLTA
    const falha = passoSuave(doVao * 0.4, doVao + 0.35, Math.abs(q))
    const meia = (1.9 + 1.5 * naVolta(a, 2.1, 3) + 0.8 * naVolta(a, 5, 4)) * falha
    const v = r - meio
    const paraALuz = (x * LUZ_X + y * LUZ_Y) / r
    // O fundo que sobrou: a água que ainda desce no meio.
    cobrir(s, FUNDURA, 0.13 * passoSuave(0, -R * 0.55, v) * (0.7 + 0.5 * paraALuz))
    if (meia < 0.25) return
    const corpo = firme(Math.abs(v) - meia, escala)
    const desce = v - 1.1 * -paraALuz
    cobrir(s, FUNDURA, 0.3 * passoSuave(1.4, -0.4, Math.abs(desce) - meia) * (1 - corpo))
    if (corpo <= 0) return
    // O anel é um cordão de água: a encosta que olha para a luz clareia, a outra escurece.
    const olha = (v / meia) * paraALuz
    cobrir(s, CLARO, corpo * 0.42)
    cobrir(s, FUNDURA, corpo * 0.36 * passoSuave(0.05, 0.7, -olha))
    cobrir(s, BRILHO, corpo * 0.86 * passoSuave(0.12, 0.42, olha))
  }
  const folga = R * 1.35 + 5
  cena.partes.push(c.peca(folha([-folga, -folga, folga, folga]), { classe: 'liso', rgb: CLARO }, { bisel: 0, contorno: 0, semente: 1, textura }))
  porGotas(c, cena, gotasEmVolta(c, sorte, GOTINHAS[c.semente % GOTINHAS.length], R * 1.28, R * 1.66), 60)
}

// ---------- a de lava ----------

const CASCA: Rgb = rgb('#a5432b')
const CASCA_ESCURA: Rgb = rgb('#62291f')
const CASCA_CLARA: Rgb = rgb('#c96d43')
const CROSTA: Rgb = rgb('#3d1f1a')
const GEMA: Rgb = BRASA.crista
const FOGO: Rgb = BRASA.fraca
const GEMA_CLARA: Rgb = rgb('#edd6a2')
const RAIO_DA_LAVA = 0.38

/** A pele de cada desenho, em frações do raio da bolha: os discos que somados fazem o furo, e as rachas que saem dele. */
interface Pele {
  readonly furo: readonly Disco[]
  /** Para onde vai (voltas), até onde e o quanto entorta. */
  readonly rachas: readonly (readonly [rumo: number, ate: number, torce: number])[]
}
const PELES: readonly Pele[] = [
  { furo: [[-0.16, -0.08, 0.26], [0.1, 0.04, 0.2]], rachas: [[0.08, 0.86, 0.5], [0.44, 0.8, -0.4], [0.72, 0.7, 0.3]] },
  { furo: [[0.12, -0.2, 0.2], [0.26, 0, 0.2]], rachas: [[0.38, 0.9, 0.5], [0.62, 0.86, -0.3]] },
  { furo: [[-0.26, 0.1, 0.18], [-0.04, 0.02, 0.24], [0.18, -0.1, 0.13]], rachas: [[0.96, 0.8, -0.4], [0.3, 0.76, 0.5]] },
  { furo: [[0, 0.1, 0.34], [0.2, -0.08, 0.2]], rachas: [[0.52, 0.86, 0.3], [0.18, 0.84, -0.5], [0.8, 0.8, 0.4]] },
  { furo: [[-0.1, -0.22, 0.2]], rachas: [[0.2, 0.92, 0.6], [0.36, 0.7, -0.3], [0.9, 0.84, 0.4]] },
  { furo: [[0.16, 0.14, 0.26], [-0.34, -0.2, 0.11]], rachas: [[0.58, 0.86, 0.4], [0.86, 0.8, -0.3]] },
  { furo: [[-0.12, 0.06, 0.3], [0.16, 0.12, 0.26], [0.04, -0.16, 0.2]], rachas: [[0.02, 0.9, 0.3], [0.4, 0.86, -0.5]] },
  { furo: [[0.1, 0.24, 0.13], [0.02, 0.06, 0.12], [-0.08, -0.12, 0.13]], rachas: [[0.24, 0.94, 0.3], [0.68, 0.94, -0.3], [0.5, 0.7, 0.4]] },
]

function montarLava(c: ContextoDoCarimbo, cena: Cena): void {
  const R = RAIO_DA_LAVA * PX
  cena.corDoPiso = CROSTA
  const { furo, rachas } = PELES[c.semente % PELES.length]
  const [ox, oy] = [c.semente * 13.7, c.semente * 7.9]
  /** O ruído preso na peça: gira com ela. */
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const naPele = (x: number, y: number, onda: number, k: number): number => ruido((x * co + y * si) / onda + ox + k * 11.3, (-x * si + y * co) / onda + oy + k * 5.7) * 2
  const discos = noGiroDoChao(furo, c.giro, R)
  const aberto = juntos(discos, 5)
  const fogo = emGrade(caixaDe(discos, 5), 0.8, (x, y) => aberto(x, y) + 1.5 * naPele(x, y, 7, 1) + 0.8 * naPele(x, y, 2.8, 2))
  const [mx, my] = [discos.reduce((q, d) => q + d.x, 0) / discos.length, discos.reduce((q, d) => q + d.y, 0) / discos.length]
  /** A distância até a racha mais perto menos a meia grossura dela, em px. */
  const ateRacha = (x: number, y: number): number => {
    const ro = Math.hypot(x - mx, y - my)
    const fi = Math.atan2(y - my, x - mx)
    let d = Infinity
    rachas.forEach(([rumo, ate, torce], i) => {
      const fim = ate * R
      if (ro > fim) return
      let q = fi - rumo * VOLTA - c.giro - (torce * ro) / R - 0.3 * ruido(ro * 0.3 + i * 9 + ox, 3)
      q -= Math.round(q / VOLTA) * VOLTA
      d = Math.min(d, Math.abs(q) * ro - 1.5 * (1 - ro / fim))
    })
    return d
  }
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    s[5] = 0
    const r = Math.hypot(x, y)
    const d = r - R * (1 + 0.03 * naPele(x, y, 14, 3) + 0.012 * naPele(x, y, 4, 4))
    const dentro = firme(d, escala)
    s[4] = 1
    if (dentro < 1) {
      // O clarão no pé da casca, mais forte aqui e ali.
      cobrir(s, FOGO, 0.56 * limitar01(0.45 + 0.75 * naPele(x, y, 12, 5)) * passoSuave(6, 0, d) ** 1.5 * (1 - dentro))
      cobrir(s, CROSTA, 0.55 * passoSuave(1.6, -0.6, Math.hypot(x + LUZ_X * 2.6, y + LUZ_Y * 2.6) - R) * (1 - dentro))
    }
    if (dentro <= 0) return
    const q = Math.min(1, r / R)
    const paraALuz = r < 1e-3 ? 0 : (x * LUZ_X + y * LUZ_Y) / r
    // As rugas: a pele esfria em dobras que dão a volta, uma por dentro da outra.
    const dobra = Math.sin((q + 0.16 * naPele(x, y, 12, 6)) * 19 + 2.2 * naPele(x, y, 9, 7)) * passoSuave(-0.2, 0.4, naPele(x, y, 10, 9))
    const plano = 0.5 + 0.56 * paraALuz * q ** 1.3 - 0.14 * q + 0.12 * dobra * passoSuave(0.35, 0.65, q) + 0.1 * naPele(x, y, 3.4, 8)
    const tom = plano > 0.5 ? passoSuave(0.52, 0.98, plano) : -passoSuave(0.5, 0.02, plano)
    for (let k = 0; k < 3; k += 1) s[k] = CASCA[k] + (tom >= 0 ? (CASCA_CLARA[k] - CASCA[k]) * tom : (CASCA_ESCURA[k] - CASCA[k]) * -tom)
    s[5] = Math.max(s[5], dentro)
    // Para a beira a pele já esfriou: escurece em línguas, até a cor da crosta em volta.
    cobrir(s, CROSTA, dentro * 0.72 * passoSuave(0.66, 1.02, q + 0.16 * naPele(x, y, 5, 10) - 0.1 * paraALuz) * (0.8 - 0.3 * paraALuz))
    const racha = ateRacha(x, y)
    cobrir(s, CROSTA, dentro * 0.5 * passoSuave(1.7, 0.1, racha))
    cobrir(s, FOGO, dentro * 0.92 * firme(racha, escala))
    cobrir(s, GEMA, dentro * 0.8 * firme(racha + 0.6, escala))
    const dFuro = fogo.d(x, y)
    if (dFuro > 5) return
    // Em volta do furo a pele ainda está quente; a beira dela é grossa, escura do lado da luz e acesa do outro.
    cobrir(s, FOGO, dentro * 0.3 * passoSuave(5, 0, dFuro))
    const beico = passoSuave(-0.8, 0.8, fogo.d(x - LUZ_X * 1.5, y - LUZ_Y * 1.5) - dFuro)
    cobrir(s, CROSTA, dentro * 0.7 * (1 - beico) * passoSuave(2.2, 0.4, dFuro))
    cobrir(s, CASCA_CLARA, dentro * 0.8 * beico * firme(Math.abs(dFuro - 1) - 0.7, escala))
    cobrir(s, FOGO, dentro * firme(dFuro, escala))
    cobrir(s, GEMA, dentro * passoSuave(-0.9, -2.2, dFuro))
    // O fundo claro foge da luz: a beira de cá faz sombra no fogo.
    cobrir(s, GEMA_CLARA, dentro * 0.7 * passoSuave(-2.4, -5.6, fogo.d(x + LUZ_X * 1.4, y + LUZ_Y * 1.4)))
  }
  const folga = R * 1.1 + 8
  cena.partes.push(c.peca(folha([-folga, -folga, folga, folga]), { classe: 'liso', rgb: CASCA }, { bisel: 0, contorno: 0, semente: 1, textura }))
}

export const carimbo = bolhas('bolha-na-agua', 'Bolha na água', 0.9, SOZINHAS, (semente) => BALANCO[semente % BALANCO.length])
export const grande = bolhas('bolha-na-agua-grande', 'Bolha grande com ondas', 2.5, GRANDES, ondasDaGrande)
export const trio = bolhas('bolha-na-agua-trio', 'Três bolhas na água', 1.1, TRIOS)
export const estourando = carimboPintado({ id: 'bolha-na-agua-estourando', nome: 'Bolha estourando', casas: 1.4, altura: 0, sombra: 'nenhuma', montar: montarEstourando })
export const estourada = carimboPintado({ id: 'bolha-na-agua-estourada', nome: 'Bolha estourada', casas: 1.2, altura: 0, sombra: 'nenhuma', montar: montarEstourada })
export const deLava = carimboPintado({ id: 'bolha-na-agua-lava', nome: 'Bolha de lava', casas: 1, altura: 0, sombra: 'nenhuma', montar: montarLava })

export const paleta: readonly Rgb[] = [CLARO, BRILHO, FUNDURA, CASCA, CASCA_ESCURA, CASCA_CLARA, CROSTA, FOGO, GEMA, GEMA_CLARA]
