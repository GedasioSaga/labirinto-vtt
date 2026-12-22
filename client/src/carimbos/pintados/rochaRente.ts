/**
 * ROCHA RENTE AO CHÃO (22/12/2026): a laje de pedra natural que aflora no verde, sem altura. Como lê a 25% de zoom: uma
 * mancha cinza clara de contorno mole, mordida de capim. Descansa o olho e não atrapalha a ficha.
 *
 * Oito lajes escritas à mão, como aparecem na tela: girar o carimbo troca a laje. Não há parede nem sombra jogada. O que
 * a prende no chão é a franja de capim que avança por cima dela em dois ou três pontos: lâminas pintadas e, entre elas,
 * MORDIDAS, dentes finos em que a laje não é pintada e o chão de verdade aparece.
 *
 * O que não deu certo: feita com a saia da pedra grande ela lia como seixo de rio; com touceiras na beira, como vaso;
 * mordida na volta inteira, como papel picotado; e com os planos de tom quase igual e a beira limpa, sumia no piso de laje,
 * que tem a mesma luz. É o degrau entre os planos e o anel de terra que a separam de um piso de pedra.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, texturaDaClasse, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { limitar, misturarCor } from '../../texturas/meioTermo/moveis/muroEmRuina'
import { chapa } from '../../texturas/meioTermo/moveis/pedraPartida'
import { porLamina } from './_capimETufos'
import { LUZ_X, LUZ_Y, tomDaEscada, VOLTA } from './_folha'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { corDaLuz, escuroDaRocha, girar, porTrincaDaRocha } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 2.2
const GRAU = Math.PI / 180

/** A pedra no nível do chão é mais fria e mais clara que o granito dos rochedos: nada nela fica na sombra. */
const LAJE: EscadaDaPedra = [rgb('#5f6164'), rgb('#7a7b7b'), rgb('#94948f'), rgb('#b4b4ad'), rgb('#d0d0c8')]
/** A da areia é mais quente e um tom mais funda que a areia em volta: em arenito ela sumia no chão. */
const LAJE_NA_AREIA: EscadaDaPedra = [rgb('#5d5347'), rgb('#7a6d5f'), rgb('#978976'), rgb('#b3a58f'), rgb('#cfc4b0')]
/** Os verdes da franja, do pé à ponta: os da grama do chão, para o capim da beira não ler como planta posta ali. */
const VERDES: readonly Rgb[] = ['#56944e', '#66a75a', '#76b766', '#85c473', '#9acd8c', '#afd3a4'].map(rgb)

/** O quanto a laje se separa do chão em que está. */
interface Contraste {
  /** O degrau entre os planos do tampo, em vezes o tom escrito no desenho. */
  readonly planos: number
  /** A luz de um lado da beira e a sombra do outro. */
  readonly beira: number
  readonly contorno: number
  /** A terra que encosta na beira, quanto ela cobre a pedra e até onde entra: cheia na beira, some `entra` px para dentro. */
  readonly terra: Rgb
  readonly cobre: number
  readonly cheia: number
  readonly entra: number
}
/** Forte: num piso de laje, da mesma luz da pedra, só o degrau dos planos e o anel de terra a recortam. */
const NO_CHAO: Contraste = { planos: 2.2, beira: 0.3, contorno: 0.18, terra: rgb('#59543f'), cobre: 0.68, cheia: 0.85, entra: 8 }
/** A areia já cobre metade dela e tem outra cor. */
const NA_AREIA: Contraste = { planos: 1, beira: 0.16, contorno: 0.1, terra: rgb('#6d6a57'), cobre: 0.42, cheia: 0.62, entra: 9 }

/** Um plano do tampo: do lado `rumo` (graus), a partir de `onde` px do meio da laje, a luz muda `tom`. */
type PlanoDaLaje = readonly [rumo: number, onde: number, tom: number]

interface Laje {
  readonly cantos: readonly Ponto[]
  readonly planos: readonly PlanoDaLaje[]
  readonly trinca?: readonly [Ponto, Ponto]
  /** Os trechos da beira em que o capim pintado avança: de que lado do meio (graus), quanto abre (graus) e o comprimento (px). */
  readonly franjas: readonly (readonly [rumo: number, abre: number, comprimento: number])[]
}

interface Desenho {
  readonly lajes: readonly Laje[]
  /** Na areia: de que lado ela cobre (graus) e a que distância do meio do carimbo ela para (px). */
  readonly areia: readonly [rumo: number, para: number]
}

const DESENHOS: readonly Desenho[] = [
  // Oval comprida.
  {
    lajes: [{ cantos: [[59, -8], [53, 14], [35, 24], [14, 27], [-4, 37], [-32, 34], [-50, 22], [-60, 2], [-48, -18], [-22, -24], [-2, -36], [30, -32], [48, -24]], planos: [[64, 7, -0.15], [196, 26, -0.07]], trinca: [[20, 26], [2, -6]], franjas: [[146, 34, 13], [-36, 26, 11], [32, 18, 9]] }],
    areia: [100, 12],
  },
  // Feijão.
  {
    lajes: [{ cantos: [[58, -14], [55, 10], [39, 27], [20, 26], [4, 13], [-15, 15], [-28, 31], [-46, 31], [-59, 11], [-55, -14], [-35, -29], [-8, -31], [16, -41], [45, -33]], planos: [[24, 16, -0.14], [150, 24, -0.08]], trinca: [[-6, -32], [2, -10]], franjas: [[82, 46, 13], [-150, 24, 11], [-8, 18, 9]] }],
    areia: [84, 8],
  },
  // Quatro placas com fendas largas.
  {
    lajes: [
      { cantos: [[-58, -18], [-46, -36], [-24, -41], [-8, -34], [-8, -12], [-22, 0], [-44, 0]], planos: [[70, 6, -0.13]], franjas: [[176, 40, 9]] },
      { cantos: [[3, -39], [28, -36], [48, -28], [56, -12], [44, 3], [20, 4], [3, -8]], planos: [[30, 10, -0.12]], franjas: [[-60, 36, 9]] },
      { cantos: [[-52, 10], [-30, 9], [-12, 4], [0, 14], [-2, 30], [-14, 41], [-40, 40]], planos: [[120, 6, -0.1]], trinca: [[-36, 40], [-20, 20]], franjas: [[110, 36, 9]] },
      { cantos: [[11, 14], [32, 11], [54, 14], [59, 28], [42, 41], [16, 42], [8, 28]], planos: [[-30, 8, -0.12]], franjas: [[18, 44, 9]] },
    ],
    areia: [130, 18],
  },
  // Cunha arredondada.
  {
    lajes: [{ cantos: [[50, -28], [58, -10], [51, 10], [30, 22], [14, 37], [-12, 42], [-40, 32], [-55, 12], [-52, -10], [-28, -18], [-8, -30], [18, -37]], planos: [[58, 8, -0.15], [-60, 22, 0.08]], trinca: [[-54, 4], [-20, 10]], franjas: [[34, 30, 13], [-140, 34, 12]] }],
    areia: [40, 14],
  },
  // Duas placas.
  {
    lajes: [
      { cantos: [[-59, -8], [-50, -28], [-26, -34], [0, -39], [14, -22], [8, -4], [12, 14], [-8, 28], [-34, 31], [-54, 18]], planos: [[72, 6, -0.14], [186, 20, -0.07]], trinca: [[11, 6], [-18, -2]], franjas: [[128, 34, 12], [-88, 22, 9]] },
      { cantos: [[24, -24], [44, -22], [58, -6], [56, 14], [42, 31], [22, 32], [14, 16], [22, -4]], planos: [[20, 6, -0.12]], franjas: [[104, 40, 11]] },
    ],
    areia: [96, 12],
  },
  // Redonda e rachada.
  {
    lajes: [{ cantos: [[42, -26], [47, -8], [54, 6], [40, 28], [16, 34], [-2, 43], [-30, 36], [-42, 18], [-52, 0], [-40, -26], [-18, -34], [2, -43], [28, -38]], planos: [[48, 10, -0.14], [220, 20, 0.07]], trinca: [[-30, -31], [14, 6]], franjas: [[38, 28, 13], [178, 30, 12], [-92, 20, 9]] }],
    areia: [66, 12],
  },
  // Comprida, na diagonal.
  {
    lajes: [{ cantos: [[42, -42], [58, -38], [60, -18], [44, 2], [24, 10], [8, 28], [-16, 34], [-34, 43], [-56, 36], [-58, 16], [-38, 2], [-20, -10], [-4, -26], [20, -32]], planos: [[52, 5, -0.15], [214, 14, 0.06]], trinca: [[26, 10], [8, -12]], franjas: [[62, 40, 13], [-130, 36, 12]] }],
    areia: [56, 8],
  },
  // Uma grande e as lascas dela.
  {
    lajes: [
      { cantos: [[-58, -2], [-46, -26], [-22, -32], [4, -41], [28, -30], [36, -12], [30, 12], [10, 22], [-6, 33], [-36, 30], [-52, 16]], planos: [[46, 8, -0.14], [176, 22, -0.07]], trinca: [[34, -4], [6, 2]], franjas: [[134, 32, 12], [-74, 24, 10]] },
      { cantos: [[44, -14], [57, -8], [56, 8], [46, 13], [38, 4]], planos: [], franjas: [] },
      { cantos: [[32, 22], [48, 20], [56, 30], [48, 41], [30, 40]], planos: [[60, 2, -0.12]], franjas: [[150, 60, 8]] },
    ],
    areia: [110, 12],
  },
]

/** O raio (px) do canto gasto e quanto a beira é roída. */
const CANTO = 6
const ROIDA = 2.6
/** Quantos lugares da volta a tabela das mordidas guarda. */
const LUGARES = 720
/** Até onde (px) um dente entra, e quanto ele deita: px de lado por px que entra. É o penteado do capim. */
const DENTE_FUNDO = 11
const DEITA = 0.75
/** Quanto o trecho mordido passa do trecho em que o capim é pintado: na ponta dele a franja vai rareando. */
const ALEM_DA_FRANJA = 1.7

interface LajePronta {
  /** A laje inteira, com as mordidas da beira. */
  readonly forma: Forma
  /** Sem as mordidas: é nela que a luz da beira é medida. */
  readonly inteira: Forma
  readonly meio: Ponto
}

/** A laje na tela: o contorno e, onde o capim avança, os dentes finos em que o chão entra por cima dela. */
function fazerLaje(laje: Laje, giro: number, numero: number, mordidaDeCapim: boolean): LajePronta {
  const cantos = laje.cantos.map((q) => girar(giro, q))
  const inteira = chapa(cantos, CANTO, ROIDA, numero)
  const meio: Ponto = [cantos.reduce((s, p) => s + p[0], 0) / cantos.length, cantos.reduce((s, p) => s + p[1], 0) / cantos.length]
  if (!mordidaDeCapim) return { forma: inteira, inteira, meio }
  const raio = cantos.reduce((s, [x, y]) => s + Math.hypot(x - meio[0], y - meio[1]), 0) / cantos.length
  const porPx = LUGARES / (VOLTA * raio)
  const mordida = new Float32Array(LUGARES)
  laje.franjas.forEach(([rumo, abre, comprimento], i) => {
    const larga = ((abre * ALEM_DA_FRANJA) / 360) * LUGARES
    const comeca = ((rumo * GRAU + giro) / VOLTA) * LUGARES - larga / 2
    for (let k = 0, lugar = 0; lugar < larga; k += 1) {
      lugar += (1.6 + 3.6 * hash(k, numero * 7 + i, 9101) ** 2) * porPx
      const cheio = Math.sin((Math.PI * lugar) / larga)
      const funda = Math.min(DENTE_FUNDO, comprimento * 0.85) * cheio * (0.3 + 0.7 * hash(k, numero * 7 + i, 9102))
      const meia = (0.7 + 0.7 * hash(k, numero * 7 + i, 9103)) * porPx
      for (let j = Math.floor(comeca + lugar - meia); j <= comeca + lugar + meia; j += 1) {
        const n = ((j % LUGARES) + LUGARES) % LUGARES
        mordida[n] = Math.max(mordida[n], funda * Math.max(0, 1 - Math.abs(j - comeca - lugar) / meia))
      }
    }
  })
  const forma: Forma = {
    b: inteira.b,
    d: (x, y) => {
      const d = inteira.d(x, y)
      if (d < -DENTE_FUNDO || d > 2) return d
      const a = (Math.atan2(y - meio[1], x - meio[0]) / VOLTA + 2) * LUGARES + d * DEITA * porPx
      const i = Math.floor(a)
      const de = mordida[i % LUGARES]
      return d + de + (mordida[(i + 1) % LUGARES] - de) * (a - i)
    },
  }
  return { forma, inteira, meio }
}

/** Quanto o risco entre dois planos do tampo treme, em px, e a meia largura do degrau raso que ele é. */
const TREME_DO_PLANO = 5
const DEGRAU = 1.3

/** O tampo em dois ou três planos de tom parecido, a beira gasta e suja de terra e, na areia, o lado que ela cobre. */
function texturaDaLaje(laje: Laje, pronta: LajePronta, giro: number, escada: EscadaDaPedra, numero: number, areia: Desenho['areia'] | null, contraste: Contraste): Textura {
  const grao = texturaDaClasse('pedra')
  const { inteira, meio } = pronta
  const r1 = numero * 11.3
  const r2 = numero * 6.7
  const planos = laje.planos.map(([rumo, onde, tom]) => {
    const r = rumo * GRAU + giro
    // O degrau que olha para a luz tem a beira clara; o outro, escura.
    return { co: Math.cos(r), si: Math.sin(r), onde, tom: tom * contraste.planos, vira: Math.cos(r) * LUZ_X + Math.sin(r) * LUZ_Y }
  })
  const cobre = areia === null ? null : { co: Math.cos(areia[0] * GRAU + giro), si: Math.sin(areia[0] * GRAU + giro), para: areia[1] }
  return (u, v, x, y, p, s, escala) => {
    const miudo = ruido(x * 0.16 + r1, y * 0.16 + r2)
    const treme = ruido(x * 0.045 + r2, y * 0.045 + r1) * TREME_DO_PLANO + miudo * 1.6
    let luz = 0.63 + passoSuave(-0.04, 0.1, ruido(x * 0.034 + r1, y * 0.034 + r2) + miudo * 0.08) * 0.07 + miudo * 0.07
    for (const q of planos) {
      const passou = (x - meio[0]) * q.co + (y - meio[1]) * q.si + treme - q.onde
      luz += q.tom * limitar(passou * escala + 0.5, 0, 1)
      if (Math.abs(passou) < DEGRAU) luz += (1 - Math.abs(passou) / DEGRAU) * (passou < 0 ? 0.1 : 0.12 * q.vira - 0.03)
    }
    const d = inteira.d(x, y)
    if (d > -7) {
      // A beira quase não tem altura: um nada de luz de um lado, um nada de sombra do outro, e a terra que encosta.
      const nx = inteira.d(x + 0.8, y) - inteira.d(x - 0.8, y)
      const ny = inteira.d(x, y + 0.8) - inteira.d(x, y - 0.8)
      const k = 1 + d / 7
      luz += ((nx * LUZ_X + ny * LUZ_Y) / 1.6) * contraste.beira * k * k
    }
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= 0.55
    s[6] *= 0.45
    corDaLuz(escada, luz, s)
    const suja = limitar(contraste.cheia + d / contraste.entra + miudo * 0.9 + treme * 0.03, 0, 1)
    if (suja > 0) misturarCor(s, contraste.terra, suja * contraste.cobre)
    if (cobre !== null) {
      // A areia afina sobre a pedra: primeiro um véu com grão, depois a pedra limpa.
      const falta = cobre.para - (x * cobre.co + y * cobre.si) + ruido(x * 0.045 + r1, y * 0.045 + r2) * 22 + miudo * 5
      s[5] = passoSuave(0, 7, falta + (hash(Math.round(x * 2.4), Math.round(y * 2.4), numero) - 0.5) * 6)
    }
  }
}

/** O capim pintado: uma fila de lâminas que nasce fora da beira e avança por cima da laje. */
function porFranja(c: ContextoDoCarimbo, cena: Cena, { inteira, meio }: LajePronta, rumo: number, abre: number, comprimento: number, numero: number): void {
  const naBeira = (a: number): number => {
    let dentro = 0
    let fora = CASAS * 40
    for (let i = 0; i < 9; i += 1) {
      const r = (dentro + fora) / 2
      if (inteira.d(meio[0] + Math.cos(a) * r, meio[1] + Math.sin(a) * r) < 0) dentro = r
      else fora = r
    }
    return dentro
  }
  const arco = abre * GRAU * naBeira(rumo)
  // O mesmo penteado das mordidas da beira.
  const penteado = Math.atan(DEITA)
  for (const camada of [0, 1]) {
    const quantas = Math.max(3, Math.round(arco / (camada === 0 ? 1.7 : 2.3)))
    for (let i = 0; i < quantas; i += 1) {
      const sorte = (salto: number): number => hash(i + camada * 50, numero, 9120 + salto)
      const t = (i + 0.5 + (sorte(0) - 0.5) * 0.8) / quantas
      const a = rumo + (t - 0.5) * abre * GRAU
      const r = naBeira(a) + 1 + 4 * sorte(1)
      // Mais comprido no meio do trecho: nas pontas a franja se perde na grama.
      const cheio = 0.5 + 0.5 * Math.sin(Math.PI * t)
      const tom = (camada === 0 ? 0.6 : 2.6) + 1.6 * sorte(2)
      porLamina(
        c,
        cena,
        {
          x: meio[0] + Math.cos(a) * r,
          y: meio[1] + Math.sin(a) * r,
          rumo: a + Math.PI + penteado + (sorte(3) - 0.5) * 0.9,
          comprimento: 4 + comprimento * cheio * (camada === 0 ? 1.1 : 0.8) * (0.65 + 0.6 * sorte(4)),
          largura: 1.5 + 0.7 * sorte(5),
          arco: (sorte(6) - 0.5) * 0.3,
          bojo: 0.8,
        },
        { cor: tomDaEscada(VERDES, tom), fio: tomDaEscada(VERDES, tom + 1), forcaDoFio: 0.3, dobra: 0.05, fundo: VERDES[2], pe: 0.4, nasce: 0.4 },
        { semente: 300 + camada * 40 + i, alto: 1.4, sombra: camada === 0 ? 0.2 : 0, bisel: 0.4, contorno: 0.03, projeta: 0.18 },
      )
    }
  }
}

function rente(id: string, nome: string, escada: EscadaDaPedra, naAreia = false): CarimboPintado {
  const contraste = naAreia ? NA_AREIA : NO_CHAO
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(escada)
    const desenho = DESENHOS[c.semente % DESENHOS.length]
    // As lajes foram escritas como aparecem na tela, já no giro do desenho delas.
    const giro = c.giro - (c.semente * Math.PI) / 4
    const prontas = desenho.lajes.map((laje, k) => {
      const numero = c.semente * 5 + k + 1
      const pronta = fazerLaje(laje, giro, numero, !naAreia)
      if (!naAreia) cena.sombras.push(contato(pronta.forma, 0.36))
      cena.partes.push(c.peca(pronta.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 0, contorno: contraste.contorno, semente: 1 + k * 7, textura: texturaDaLaje(laje, pronta, giro, escada, numero, naAreia ? desenho.areia : null, contraste) }))
      if (laje.trinca !== undefined && !naAreia) porTrincaDaRocha(c.peca, cena, girar(giro, laje.trinca[0]), girar(giro, laje.trinca[1]), pronta.forma, escada, 0.8, numero)
      return { laje, pronta, numero }
    })
    if (naAreia) return
    for (const { laje, pronta, numero } of prontas) {
      laje.franjas.forEach(([rumo, abre, comprimento], i) => porFranja(c, cena, pronta, rumo * GRAU + giro, abre, comprimento, numero * 13 + i))
    }
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

export const carimbo = rente('rocha-rente', 'Rocha rente ao chão', LAJE)
/** Meia enterrada: a areia cobre um lado e só a beira do outro fica à mostra. Sem capim. */
export const areia = rente('rocha-rente-na-areia', 'Rocha rente na areia', LAJE_NA_AREIA, true)

export const paleta: readonly Rgb[] = [...LAJE, ...LAJE_NA_AREIA, ...VERDES, NO_CHAO.terra, NA_AREIA.terra]
