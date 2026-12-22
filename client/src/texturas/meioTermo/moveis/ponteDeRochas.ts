/**
 * PONTE DE ROCHAS CAÍDAS (22/12/2026, item 16; `docs/design/fontes-2026-12-22/`): a passagem de margem a margem, vista de
 * cima. Como lê a 25% de zoom: uma fila torta de manchas claras e chatas, cada uma com o lado de baixo escuro, e o fundo
 * aparecendo entre elas.
 *
 * NOVE BLOCOS de 0,6 a 1,5 casa, encostados uns nos outros: o tampo quase de nível, claro, é por onde se pisa; os lados
 * caem curtos para a luz e largos para a sombra. É o corte de pedra do rochedo (`carimbos/pintados/_rochaGrande.ts`), mais
 * baixo e mais chato. Umas pedras miúdas ficam nas frestas.
 *
 * Os lugares foram escritos para a pegada de 4 x 2,5 casas. Ela corre no lado MAIOR; esticada, ganha outro trecho de nove
 * blocos a cada quatro casas, com as pedras de cima trocadas com as de baixo.
 *
 * Quatro versões no mesmo tipo (`versoes/ponteDeRochasVersoes.ts`):
 * - DE GRANITO (a 1ª, `montarPonteDeRochas`);
 * - ESCURA: a ardósia, com a luz da lava subindo pelo pé dos lados;
 * - EM BRASA: a crosta escura com o meio aceso, ligada por pescoços finos, e pedra comum nas duas pontas;
 * - COM VÃO: sem as pedras do meio, uma casa para pular, e o que caiu lá embaixo.
 *
 * Materiais: `pedra`. A luz da lava e a brasa são fixas e acesas por si (emissão): o objeto não ilumina o mapa.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { ARDOSIA, type EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import {
  contornoReto,
  escuroDaRocha,
  fazerBloco,
  formaDoBloco,
  girar,
  pedraSolta,
  porLascaSaltada,
  porTrincaDaRocha,
  texturaDoBloco,
  type BlocoEscrito,
  type BlocoPronto,
  type LadoEscrito,
} from '../../../carimbos/pintados/_rochaGrande'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, type Ponto } from './formas'
import { contato, ruido, type Cena, type Textura } from './motor'
import { escadaDaRocha } from './apoioDasPontesDeFerroEDeRocha'
import { tingir } from './apoioDosLivrosEPapeis'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'

/** A altura das rochas, em casas. */
export const ALTURA_DA_PONTE_DE_ROCHAS = 0.5
/** A pegada para a qual os lugares foram escritos, em px: 4 x 2,5 casas. */
const COMPRIDA = 224
const LARGA = 140
const GRAU = Math.PI / 180

// ---------- os blocos ----------

interface Pedra extends BlocoEscrito {
  /** É das pontas: na ponte em brasa, fica de pedra comum. */
  readonly daPonta?: true
  /** A lasca que saltou do tampo, em px, na tela. */
  readonly lasca?: readonly Ponto[]
}

const DO_COMECO: readonly Pedra[] = [
  { x: -84, y: 31, alto: 17, lascas: 1, daPonta: true, lados: [[-6, 22, 2.3], [44, 20, 1.8], [94, 19, 2.2], [150, 25, 2.8], [206, 23, 3.4], [268, 18, 3.4], [322, 20, 2.6]], tampos: [[214, 0, 0.05], [60, 7, 0.13]] },
  { x: -87, y: -12, alto: 22, lascas: 1, daPonta: true, lados: [[10, 25, 2.3], [62, 27, 1.8], [108, 25, 2.2], [158, 26, 3], [204, 25, 3.5], [252, 27, 3.4], [304, 26, 2.7]], tampos: [[208, 0, 0.05], [40, 10, 0.13]] },
  { x: -42, y: 6, alto: 27, lascas: 2, lados: [[6, 31, 2.3], [52, 35, 1.8], [96, 31, 2.2], [142, 33, 2.7], [190, 27, 3.5], [238, 33, 3.4], [282, 31, 3.1], [328, 33, 2.4]], tampos: [[212, 0, 0.05], [48, 13, 0.14]], trincas: [[[-62, 24], [-34, -8]]] },
]
const DO_MEIO: readonly Pedra[] = [
  { x: -6, y: -30, alto: 20, lascas: 1, lados: [[16, 27, 2.2], [70, 22, 1.9], [118, 25, 2.4], [176, 24, 3.2], [226, 25, 3.5], [276, 23, 3.1], [326, 26, 2.4]], tampos: [[216, 0, 0.05], [30, 9, 0.13]] },
  { x: 0, y: 24, alto: 22, lascas: 1, lados: [[0, 23, 2.3], [50, 25, 1.8], [92, 24, 2.2], [144, 25, 2.7], [198, 23, 3.4], [250, 24, 3.4], [310, 25, 2.5]], tampos: [[206, 0, 0.05], [66, 9, 0.13]] },
  { x: 40, y: -2, alto: 28, lascas: 2, lados: [[12, 33, 2.2], [56, 33, 1.8], [104, 31, 2.3], [152, 31, 2.9], [196, 27, 3.5], [244, 33, 3.4], [290, 32, 2.9], [334, 34, 2.3]], tampos: [[210, 0, 0.05], [38, 13, 0.14]], lasca: [[38, -28], [52, -26], [60, -14], [52, -5], [43, -12]] },
]
const DO_FIM: readonly Pedra[] = [
  { x: 64, y: -37, alto: 15, lascas: 1, lados: [[4, 20, 2.3], [58, 17, 1.8], [112, 18, 2.3], [170, 19, 3.2], [228, 20, 3.4], [286, 18, 3], [336, 20, 2.4]], tampos: [[214, 0, 0.05]] },
  { x: 72, y: 30, alto: 21, lascas: 1, daPonta: true, lados: [[8, 24, 2.3], [60, 26, 1.8], [102, 23, 2.2], [150, 25, 2.7], [208, 24, 3.4], [262, 22, 3.3], [318, 25, 2.4]], tampos: [[210, 0, 0.05], [54, 9, 0.13]] },
  { x: 92, y: -8, alto: 23, lascas: 1, daPonta: true, lados: [[0, 20, 2.3], [46, 25, 1.8], [96, 24, 2.2], [152, 23, 2.9], [206, 24, 3.5], [258, 25, 3.2], [312, 24, 2.5]], tampos: [[208, 0, 0.05], [36, 9, 0.13]], trincas: [[[108, 8], [90, -8]]] },
]
/** Do outro lado do vão: a pedra que ficou na beira, no lugar das do meio. */
const DEPOIS_DO_VAO: Pedra = { x: 68, y: -4, alto: 26, lascas: 2, lados: [[10, 28, 2.2], [58, 30, 1.8], [104, 28, 2.2], [154, 29, 3], [198, 25, 3.5], [246, 29, 3.3], [296, 29, 2.8], [338, 29, 2.3]], tampos: [[212, 0, 0.05], [44, 11, 0.14]], trincas: [[[42, 4], [66, -8]]] }

/** As pedras miúdas, encostadas nas frestas: x, y e raio, em px da pegada escrita. */
const MIUDAS: readonly (readonly [number, number, number])[] = [
  [-62, -29, 6.5],
  [-59, 42, 7],
  [102, 20, 5.5],
  [30, 42, 7],
  [32, -41, 6],
]
/** Das miúdas, as que ficam quando as pedras do meio caem. */
const MIUDAS_DAS_PONTAS = 3
/** O que caiu, preso na beira do vão: mais fundo e mais escuro. */
const CAIDAS: readonly (readonly [number, number, number])[] = [
  [-6, 30, 13],
  [45, -25, 8],
]

export interface FeitioDaPonteDeRochas {
  readonly escada: (doMaterial: EscadaDaPedra) => EscadaDaPedra
  /** A luz da lava no pé dos lados. */
  readonly lava: boolean
  readonly brasa: boolean
  /** Sem as pedras do meio. */
  readonly vao: boolean
}

// ---------- a lava e a brasa ----------

const BRASA_FUNDA: Rgb = rgb('#9c4632')
const BRASA: Rgb = rgb('#de7a48')
const BRASA_CLARA: Rgb = rgb('#ecb858')
/** A crosta que esfriou: o basalto do chão com brasa, um nada mais quente. */
const CROSTA: EscadaDaPedra = [rgb('#423836'), rgb('#524642'), rgb('#6a5b54'), rgb('#85756a'), rgb('#a19082')]
/** A ardósia escura da ponte sobre a lava. */
const ESCURECE_A_ARDOSIA = 0.84

/** A escada da pedra puxada para outra: da pedra do mestre fica um quinto, o bastante para a cor dele aparecer. */
function puxada(de: EscadaDaPedra, para: EscadaDaPedra, k: number): EscadaDaPedra {
  const tom = (i: number): Rgb => misturar(de[i], [para[i][0] * k, para[i][1] * k, para[i][2] * k], 0.8)
  return [tom(0), tom(1), tom(2), tom(3), tom(4)]
}

export const naArdosia = (doMaterial: EscadaDaPedra): EscadaDaPedra => puxada(doMaterial, ARDOSIA, ESCURECE_A_ARDOSIA)

/** Para onde a luz da lava acende mais: a face que olha para baixo na tela, um nada à direita. */
const DE_BAIXO: Ponto = [0.42, 0.91]

/**
 * A luz da lava no ponto da pedra, de 0 a 1: sobe pelo pé dos lados e acaba antes do tampo. Vai inteira nas faces de
 * baixo e a um terço nas de cima: igual em toda a volta, ela lia como contorno de néon.
 */
function lavaNoPe(b: BlocoPronto, x: number, y: number): number {
  let menor = Infinity
  let face = b.planos[0]
  for (const q of b.planos) {
    const z = q.c + q.gx * (x - b.x) + q.gy * (y - b.y)
    if (z >= menor) continue
    menor = z
    face = q
  }
  if (!face.encosta) return 0
  const olha = -(face.gx * DE_BAIXO[0] + face.gy * DE_BAIXO[1]) / Math.hypot(face.gx, face.gy)
  const sobe = menor / b.alto + ruido(x * 0.09 + b.numero * 3, y * 0.09) * 0.5
  return passoSuave(0.78, 0.04, sobe) * (0.3 + 0.7 * passoSuave(-0.35, 0.5, olha))
}

/** A luz da lava no pé dos lados: laranja embaixo, vinho até o meio da face, e nada no tampo. */
function comLuzDaLava(b: BlocoPronto, base: Textura): Textura {
  return (u, v, x, y, p, s, escala) => {
    base(u, v, x, y, p, s, escala)
    const k = lavaNoPe(b, x, y)
    if (k <= 0) return
    const viva = passoSuave(0.4, 0.95, k)
    for (let i = 0; i < 3; i += 1) s[i] += (BRASA_FUNDA[i] + (BRASA[i] - BRASA_FUNDA[i]) * viva - s[i]) * k * 0.88
    s[3] *= 1 - k * 0.7
    s[4] = k * 0.8
  }
}

/**
 * Põe em `s` a brasa na força `g` (menos de 0,4 = crosta): o fio vinho na beira, o laranja no meio e o amarelo só nos
 * pontos mais quentes (`quente`, 0 a 1). A crosta encostada nela já esquenta.
 */
function pintarBrasa(s: Float32Array, g: number, quente: number): void {
  const clarao = passoSuave(-0.6, 0.4, g)
  if (clarao <= 0) return
  tingir(s, BRASA_FUNDA, clarao * 0.3)
  const funda = passoSuave(0.4, 0.46, g)
  if (funda <= 0) return
  tingir(s, BRASA_FUNDA, funda)
  tingir(s, BRASA, passoSuave(0.49, 0.57, g))
  tingir(s, BRASA_CLARA, passoSuave(0.6, 0.72, g) * quente * 0.92)
  s[3] *= 1 - funda * 0.85
  s[4] = funda * 0.88
}

/** A distância entre os meios de duas placas da crosta, em px, e até onde elas vão, em raios do bloco. */
const PLACA = 12.5
const COBRE_O_BLOCO = 1.7
/**
 * Meia largura da racha entre duas placas, em px: um risco perto da beira do bloco, uma poça no meio dele. `varia` = o
 * quanto ela engrossa e quase fecha pelo caminho: toda da mesma largura, o bloco lia como casco de tartaruga.
 */
const RACHA = { naBeira: 0.68, noMeio: 4.6, varia: 1.3 } as const

/** Os meios das placas da crosta, em volta do meio do bloco (x, y, x, y...): uma grade torta, sorteada pelo número dele. */
function meiosDasPlacas(raio: number, numero: number): Float64Array {
  const meios: number[] = []
  const n = Math.ceil((raio * COBRE_O_BLOCO) / PLACA) + 1
  for (let j = -n; j <= n; j += 1) {
    for (let i = -n; i <= n; i += 1) {
      const x = (i + (j % 2 === 0 ? 0 : 0.5) + (hash(i, j, 9210 + numero * 2) - 0.5) * 0.7) * PLACA
      const y = (j * 0.88 + (hash(i, j, 9211 + numero * 2) - 0.5) * 0.7) * PLACA
      if (Math.hypot(x, y) < raio * COBRE_O_BLOCO) meios.push(x, y)
    }
  }
  return Float64Array.from(meios)
}

/** A distância do ponto até a racha entre as duas placas mais perto dele, em px: no encontro de três, a racha abre. */
function ateARacha(meios: Float64Array, x: number, y: number): number {
  let perto = Infinity
  let segundo = Infinity
  for (let i = 0; i < meios.length; i += 2) {
    const dx = x - meios[i]
    const dy = y - meios[i + 1]
    const d = dx * dx + dy * dy
    if (d < perto) {
      segundo = perto
      perto = d
    } else if (d < segundo) segundo = d
  }
  return (Math.sqrt(segundo) - Math.sqrt(perto)) / 2
}

/**
 * O bloco aceso: a crosta rachada em placas, com a brasa nas rachas. Elas abrem para o meio, onde as placas já derreteram.
 * Antes o meio era uma mancha com riscos em volta, e de perto lia como flor.
 */
function comBrasaNoMeio(b: BlocoPronto, base: Textura): Textura {
  const reto = contornoReto(b)
  const fundo = -reto.d(b.x, b.y)
  const meios = meiosDasPlacas(fundo, b.numero)
  return (u, v, x, y, p, s, escala) => {
    base(u, v, x, y, p, s, escala)
    const aberta = passoSuave(0.35, 1, -reto.d(x, y) / fundo)
    const racha = ateARacha(meios, x - b.x, y - b.y) + ruido(x * 0.22 + b.numero * 3, y * 0.22) * 1.7
    const quente = passoSuave(-0.05, 0.15, ruido(x * 0.12 + b.numero * 11, y * 0.12 + 60) * 0.6 + aberta - 0.55)
    const larga = (RACHA.naBeira + (RACHA.noMeio - RACHA.naBeira) * aberta) * (1 + RACHA.varia * ruido(x * 0.085 + b.numero * 5, y * 0.085 + 20) * (1 - aberta))
    pintarBrasa(s, 1 - racha / (2 * larga), quente)
  }
}

/** A aresta mais clara que isto virava risco branco, nos quartos de volta em que a face larga olha para a luz. */
const BRILHO_DA_ARESTA = 0.08

function semRiscoBranco(base: Textura): Textura {
  return (u, v, x, y, p, s, escala) => {
    base(u, v, x, y, p, s, escala)
    if (s[3] > BRILHO_DA_ARESTA) s[3] = BRILHO_DA_ARESTA
  }
}

/** Quanto do tom mais claro da pedra a face virada para a luz recebe. */
const CLARO_DA_FACE = 0.15
/** O tanto de luz do tampo de nível: é o que a cova da lasca escurece. */
const LUZ_DO_TAMPO = 0.66

// ---------- pôr na cena ----------

interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly escada: EscadaDaPedra
  readonly feitio: FeitioDaPonteDeRochas
  /** O giro em que tudo é montado, já na tela. */
  readonly giro: number
  /** Quanto as medidas escritas esticam ao comprido, de través e, para a altura, a menor das duas. */
  readonly kx: number
  readonly ky: number
  readonly k: number
}

/** Uma rocha na cena. `embaixo` = quanto ela escurece por estar mais funda que as outras. */
function porRocha(o: Obra, b: BlocoEscrito & Pick<Pedra, 'lasca'>, numero: number, acesa: boolean, embaixo = 0): void {
  const { c, cena, feitio, giro } = o
  const pronto = fazerBloco(b, giro, numero)
  const miuda = b.alto < 12
  const escada = acesa ? CROSTA : o.escada
  const forma = formaDoBloco(pronto, miuda ? 1.4 : 2.6, miuda ? 0.5 : 1.1)
  // A sombra é borrada: basta o contorno reto, que custa bem menos que a beira roída.
  const reto = contornoReto(pronto)
  // Dois degraus soltos no lugar da sombra arrastada do pé: a pedra é larga, a emenda não aparece, e custa um quinto.
  const alta = b.alto * (1 - embaixo)
  cena.sombras.push(contato(reto, 0.34), { forma: reto, z: alta * 0.5, forca: 0.34, suave: 1.6, solta: true }, { forma: reto, z: alta, forca: 0.34, suave: miuda ? 1.4 : 2.8, solta: true })
  const pedra = semRiscoBranco(texturaDoBloco(pronto, escada, embaixo * 0.5))
  const textura = acesa ? comBrasaNoMeio(pronto, pedra) : feitio.lava ? comLuzDaLava(pronto, pedra) : pedra
  cena.partes.push(
    c.peca(forma, { classe: 'pedra', rgb: c.m.pedra.rgb }, { bisel: 1, contorno: 0.2, semente: 1 + numero * 7, textura, projeta: { dist: miuda ? 2.4 : 5, forca: 0.42, suave: miuda ? 1.4 : 3 } }),
  )
  if (acesa) return
  b.trincas?.forEach(([de, ate], i) => porTrincaDaRocha(c.peca, cena, girar(giro, de), girar(giro, ate), forma, escada, 1.5, numero * 3 + i))
  if (b.lasca !== undefined) porLascaSaltada(c.peca, cena, b.lasca.map((p) => girar(giro, p)), forma, escada, LUZ_DO_TAMPO, numero)
}

/** Um pescoço de pedra derretida entre dois blocos: a brasa no meio e a crosta fina nas duas beiras. */
function porPescoco({ c, cena, giro }: Obra, de: Ponto, ate: Ponto, meia: number, numero: number): void {
  const meio: Ponto = [(de[0] + ate[0]) / 2 + (hash(numero, 1, 9201) - 0.5) * 7, (de[1] + ate[1]) / 2 + (hash(numero, 2, 9201) - 0.5) * 7]
  const pontos = [de, meio, ate].map((p) => girar(giro, p))
  const eixo = cadeia(pontos, 0)
  const forma = cadeia(pontos, meia)
  cena.sombras.push(contato(forma, 0.3))
  cena.partes.push(
    c.peca(forma, { classe: 'pedra', rgb: CROSTA[2] }, {
      bisel: 1.6,
      contorno: 0.22,
      semente: 300 + numero,
      textura: (_u, _v, x, y, _p, s) => pintarBrasa(s, 1.12 - eixo.d(x, y) / meia + ruido(x * 0.2 + numero, y * 0.2) * 0.4, passoSuave(0, 0.14, ruido(x * 0.12 + numero, y * 0.12))),
    }),
  )
}

/** O bloco escrito na pegada que veio: o lado acompanha o comprimento ou a largura conforme para onde olha. */
function naPegada(o: Obra, b: Pedra, x0: number, troca: 1 | -1, encolhe: number): Pedra {
  const lados = b.lados.map(([rumo, beira, queda]): LadoEscrito => {
    const co = Math.cos(rumo * GRAU)
    return [rumo, beira * (o.kx * co * co + o.ky * (1 - co * co)) * encolhe, queda]
  })
  const leva = ([x, y]: Ponto): Ponto => [x0 + x * o.kx, y * troca * o.ky]
  const trincas = troca === 1 ? b.trincas?.map(([de, ate]) => [leva(de), leva(ate)] as const) : undefined
  const lasca = troca === 1 ? b.lasca?.map(leva) : undefined
  const [x, y] = leva([b.x, b.y])
  return { ...b, x, y, alto: b.alto * o.k, lados, trincas, lasca }
}

/** Na brasa os blocos encolhem um tanto, para os pescoços aparecerem entre eles. */
const ENCOLHE_NA_BRASA = 0.8
const MEIO_PESCOCO = 7.5
/** Quem liga com quem na ponte em brasa, pela ordem das pedras do trecho. */
const PESCOCOS: readonly (readonly [number, number])[] = [
  [1, 2],
  [0, 2],
  [2, 3],
  [2, 4],
  [3, 5],
  [4, 5],
  [5, 6],
  [5, 7],
  [5, 8],
]

/** E entre um trecho e o seguinte, que é espelhado: da pedra do trecho de antes à deste. */
const ENTRE_TRECHOS: readonly (readonly [number, number])[] = [
  [8, 1],
  [8, 0],
]
/** Onde dois trechos se encontram, as pedras das pontas chegam isto mais perto, em px: escritas na beira, só se tocavam. */
const CHEGA_NA_EMENDA = 5

/** Um trecho de quatro casas da ponte. */
interface Trecho {
  readonly x0: number
  /** -1 = as pedras de cima trocadas com as de baixo. */
  readonly troca: 1 | -1
  readonly comeco: boolean
  readonly fim: boolean
  readonly sorte: number
}

interface PedraPosta {
  readonly b: Pedra
  readonly acesa: boolean
  readonly numero: number
}

function pedrasDoTrecho(o: Obra, { x0, troca, comeco, fim, sorte }: Trecho): PedraPosta[] {
  const escritas = o.feitio.vao ? [...DO_COMECO, DEPOIS_DO_VAO, ...DO_FIM] : [...DO_COMECO, ...DO_MEIO, ...DO_FIM]
  return escritas.map((b, i) => {
    const naMargem = (b.x < 0 && comeco) || (b.x > 0 && fim)
    const acesa = o.feitio.brasa && !(b.daPonta === true && naMargem)
    const chega = b.daPonta === true && !naMargem ? Math.sign(b.x) * CHEGA_NA_EMENDA * o.kx : 0
    return { b: naPegada(o, b, x0 + chega, troca, acesa ? ENCOLHE_NA_BRASA : 1), acesa, numero: sorte + i }
  })
}

/** O que fica por baixo das pedras de um trecho: as que caíram e as miúdas das frestas ou, na brasa, os pescoços. */
function porOQueFicaEmbaixo(o: Obra, { x0, troca, sorte }: Trecho, pedras: readonly PedraPosta[], antes: readonly PedraPosta[] | undefined): void {
  const { feitio } = o
  if (feitio.brasa) {
    const liga = (de: PedraPosta, ate: PedraPosta, i: number): void => porPescoco(o, [de.b.x, de.b.y], [ate.b.x, ate.b.y], MEIO_PESCOCO * o.k, sorte + i)
    PESCOCOS.forEach(([a, b], i) => liga(pedras[a], pedras[b], i))
    if (antes !== undefined) ENTRE_TRECHOS.forEach(([a, b], i) => liga(antes[a], pedras[b], 30 + i))
    return
  }
  const solta = ([x, y, raio]: readonly [number, number, number], i: number, embaixo = 0): void => {
    porRocha(o, pedraSolta(x0 + x * o.kx, y * troca * o.ky, raio * o.k, sorte + i), sorte + i, false, embaixo)
  }
  if (feitio.vao) CAIDAS.forEach((pedra, i) => solta(pedra, 40 + i, 0.5))
  const miudas = feitio.vao ? MIUDAS.slice(0, MIUDAS_DAS_PONTAS) : MIUDAS
  miudas.forEach((pedra, i) => solta(pedra, 20 + i))
}

export function ponteDeRochasCom(feitio: FeitioDaPonteDeRochas): MontarMovel {
  return (c, cena) => {
    const deitada = c.w >= c.h
    const [comprida, larga] = deitada ? [c.w, c.h] : [c.h, c.w]
    const quartos = quartosDoGiro(c.giro)
    // Os planos da rocha pegam a luz da tela: com um quarto de volta, a cena é montada já girada e devolvida ao objeto.
    const tela: Cena = quartos === 0 ? cena : { partes: [], sombras: [] }
    const [fundo, sombra, meio, tampo, claro] = feitio.escada(escadaDaRocha(c.m.pedra))
    // A face que olha para a luz já é clara: com o tom mais alto da escada, a beira dela ia ao branco.
    const escada: EscadaDaPedra = [fundo, sombra, meio, tampo, misturar(tampo, claro, CLARO_DA_FACE)]
    tela.corDoPiso = escuroDaRocha(feitio.brasa ? CROSTA : escada)
    const n = Math.max(1, Math.round(comprida / COMPRIDA))
    const [kx, ky] = [comprida / (n * COMPRIDA), larga / LARGA]
    const o: Obra = { c, cena: tela, escada, feitio, giro: quartos * QUARTO + (deitada ? 0 : QUARTO), kx, ky, k: Math.min(kx, ky) }
    const trechos = Array.from({ length: n }, (_, i): Trecho => ({ x0: ((i + 0.5) / n - 0.5) * comprida, troca: i % 2 === 0 ? 1 : -1, comeco: i === 0, fim: i === n - 1, sorte: 1 + i * 60 }))
    const pedras = trechos.map((trecho) => pedrasDoTrecho(o, trecho))
    trechos.forEach((trecho, i) => porOQueFicaEmbaixo(o, trecho, pedras[i], pedras[i - 1]))
    // As mais altas por cima.
    for (const { b, acesa, numero } of pedras.flat().sort((p, q) => p.b.alto - q.b.alto)) porRocha(o, b, numero, acesa)
    if (quartos !== 0) desgirarCena(tela, quartos, cena)
  }
}

export const DE_GRANITO: FeitioDaPonteDeRochas = { escada: (doMaterial) => doMaterial, lava: false, brasa: false, vao: false }

export const montarPonteDeRochas: MontarMovel = ponteDeRochasCom(DE_GRANITO)
