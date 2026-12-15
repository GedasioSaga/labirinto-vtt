/**
 * DÍNAMO GIGANTE (14/12/2026, as máquinas pesadas da oficina). Um tambor de ferro pintado, deitado, de 4,2 x 3,4
 * casas, com catorze aletas de arrefecimento em volta (sete de cada lado da faixa do meio), assentado em dois berços
 * sobre uma sapata de ferro fundido aparafusada no piso. No alto da faixa do meio, uma gola com aro aparafusado abre a
 * janela por onde se vê o rotor: seis bobinas de cobre em raio, com as sapatas de ferro dos polos e o cubo com a porca.
 * No flanco, a placa de perigo amarela e preta, sem palavra, só com o raio. À esquerda sai o eixo grosso, com o
 * acoplamento de dois flanges e oito parafusos; à direita, o comutador de cobre com o anel das quatro escovas, e dele
 * dois cabos descem ao quadro de contatos (a caixa com tampo de ardósia e quatro bornes de latão), de onde outros dois
 * cabos seguem pelo chão até a beira da pegada: é por ali que a peça se liga a um cabo.
 *
 * VERSÕES: `girando` (a primeira, aqui): o rotor de cobre vivo e quente, a janela acesa por dentro com o halo da luz em
 * volta, um halo pequeno em cada escova e a faísca numa delas; é a versão que gira (o rotor, `montarDinamoGiganteQueMexe`, sobre a parte fixa, `montarDinamoGiganteFixo`);
 * `parado` (`versoes/dinamoGiganteVersoes.ts`): o cobre apagado e empoeirado, a janela fria; e `queimado`: as bobinas
 * pretas, o verniz escorrido da janela pelos dois flancos, a fuligem em leque na sapata, à direita, e os dois cabos de
 * saída partidos, com as pontas desfiadas. As três saem de `dinamoGiganteNo`. MATERIAIS: `carcaca` (a tinta do tambor,
 * das aletas e das cintas; lista de tecidos, como cor de tinta) e `bobinas` (o cobre das bobinas e do comutador); a
 * sapata, os berços, o eixo, o acoplamento, a gola e a caixa são sempre de ferro; as escovas e os bornes, de latão; o
 * tampo do quadro, de ardósia; os cabos, de borracha escura.
 *
 * ESCALA: o desenho é feito em 336 x 224 (6 x 4 casas) e acompanha o lado mais apertado, centrado; o comprimento que
 * sobra vai metade para o eixo da esquerda e metade para os cabos da direita, e o tambor fica no meio (a janela é o pivô
 * do giro).
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): na 3/4 o tambor sobe quase duas
 * casas, e as aletas, a gola e o comutador aparecem de lado. A peça lê `c.giro` e `c.vista`. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { hash, passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { cadeia, caixa, capsula, elipse, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import { aparece, deitada, ladosDaTela, lugar, naPlanta, noEspaco, novoEixo, NO_TORNO, olharOTronco, porAFrente, porOParafuso, porOsRebites, porOTampo, porOTorneado, projetada, rumo, sombraDoEixo, tomDoTorno, tonsDoMetal, tronco, type DeAte, type Eixo, type Gomo, type Metal, type Mossa, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

type Peca = Parameters<Pintura>[3]
export type EstadoDoDinamo = 'girando' | 'parado' | 'queimado'
/** O dínamo inteiro, só a parte fixa do que gira ou só o rotor. */
type Parte = 'inteira' | 'fixa' | 'gira'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 336
const ALTURA = 224
const GRAUS = Math.PI / 180

/** O tambor: onde começa (a ponta da esquerda), o comprimento, a altura do eixo e o raio do costado. */
const TAMBOR = { de: -117.5, comprido: 235, z: 108, raio: 90 } as const
/** O meio do tambor ao comprido (onde ficam a janela e a placa), a contar da ponta da esquerda. */
const MEIO = -TAMBOR.de
/**
 * As aletas: o raio de fora e a meia grossura; sete de cada lado, a passo igual entre a cinta da ponta e a do meio.
 * Largas, cada uma com a face clara e a sombra no costado ao lado: trinta e tantas finas a passo torto liam como listra.
 */
const ALETA = { raio: 95.5, meia: 2.7, tom: 0.1 } as const
const PASSO_DA_ALETA = 66 / 7
const ALETAS: readonly number[] = [12, 157].flatMap((de) => Array.from({ length: 7 }, (_, i) => de + PASSO_DA_ALETA * (i + 0.5)))
/** A aleta amassada (a quarta da direita): mais baixa e com uma mossa. */
const AMASSADA = 10
/** Os flanges das tampas e as cintas da faixa do meio: de, até e o raio. */
const CINTAS: readonly (readonly [number, number, number])[] = [[8, 12, 94], [78, 82, 93], [153, 157, 93], [223, 227, 94]]
/** As tampas chanfradas das duas pontas. */
const TAMPAS: readonly Gomo[] = [
  { de: 0, ate: 5, r0: 74, r1: 86 },
  { de: 5, ate: 8.2, r0: 86, r1: TAMBOR.raio },
  { de: 226.8, ate: 230, r0: TAMBOR.raio, r1: 86 },
  { de: 230, ate: 235, r0: 86, r1: 74 },
]
const MOSSAS_DO_TAMBOR: readonly Mossa[] = [[60, 0.5, 5], [189.4, 0.25, 4.2], [131, -0.4, 4]]

/** A gola da janela no alto do meio: o raio da gola, o do aro, a abertura, a base, o topo e a altura do rotor. */
const JANELA = { gola: 27.5, aro: 31, abertura: 23, base: 188, topo: 209, rotor: 202 } as const
/** O rotor: o raio, a fase do primeiro polo e as medidas da bobina (de, até, meia largura) e da sapata do polo. */
const ROTOR = { raio: 22, fase: 10 * GRAUS, polos: 6 } as const
const BOBINA = { de: 7.6, ate: 17.2, meia: 6.3 } as const
const SAPATA_DO_POLO = { de: 17, ate: 21.4, meio: 0.46 } as const
const CUBO = { raio: 6.4, porca: 3.6 } as const

/** A placa de perigo no flanco sul do meio: ao comprido, o ângulo a contar do alto, as meias medidas e o raio. */
const PLACA = { em: MEIO, volta: 52 * GRAUS, meiaLargura: 15, meiaAltura: 12, raio: 91.2 } as const
/** O raio da placa, na placa (px a partir do meio dela; y para baixo do flanco). */
const RAIO_DA_PLACA: readonly Ponto[] = [[-1.8, -8.4], [4.6, -8.4], [1.2, -1.6], [5.2, -1.6], [-3.4, 8.8], [-0.6, 1.2], [-4.6, 1.2]]

/** O eixo da esquerda: o raio do cubo, o do eixo, onde começa o acoplamento (sem sobra) e os flanges. */
const EIXO = { cubo: 28, raio: 17, acoplamento: 28, flange: 33, grossura: 6, folga: 1.5, parafusos: 26 } as const
/** O comutador da direita: o cubo, o cobre, o anel das escovas e a tampa do mancal (de, até, raio). */
const COMUTADOR = { cubo: [0, 6.5, 30, 26], cobre: [6.5, 29, 22], anel: [11, 14, 31], tampa: [29, 36, 14, 12] } as const
const LAMELAS = 28
/** As quatro escovas: os ângulos a contar do alto (positivo para o sul) e onde ficam ao comprido. */
const ESCOVAS: readonly number[] = [40, 140, 220, 320].map((g) => g * GRAUS)
const ESCOVA = { em: 12.5, de: 22.6, ate: 37, raio: 4.2 } as const

/** A sapata de ferro fundido, os berços, a caixa do quadro e os bornes. */
const SAPATA = { ao: [-152, 160] as DeAte, a: [-104, 104] as DeAte, alto: 9 } as const
const BERCOS: readonly number[] = [-72, 72]
const QUADRO = { ao: [121, 152] as DeAte, a: [54, 102] as DeAte, alto: 40 } as const
const BORNES: readonly (readonly [number, number])[] = [[129, 66], [144, 66], [129, 90], [144, 90]]
const BORNE = { alto: 8 } as const
/** O cabo: 0,2 casa de grosso. */
const CABO = 5.6
/** O queimado: a fuligem em leque na sapata (de onde sai, para onde abre, quanto abre e até onde vai) e a da ponta do tambor. */
const LEQUE = { ao: -TAMBOR.de + 12, rumo: -1.0, abre: 1.0, raio: 74 } as const
/** O trecho do costado, a contar da ponta da esquerda, que a fuligem da ponta pega (da cinta da direita ao chanfro). */
const PONTA_QUEIMADA: DeAte = [158, 226.5]

/** Um giro do rotor, em ms. */
const VOLTA_MS = 1500

// ---------- as cores ----------

const ARDOSIA: Rgb = [0x3d, 0x43, 0x4d]
const BORRACHA: Rgb = [0x34, 0x30, 0x34]
const AMARELO_DO_AVISO: Rgb = [0xa8, 0x8e, 0x3e]
const PRETO_DO_AVISO: Rgb = [0x2c, 0x28, 0x2a]
const VERNIZ: Rgb = [0x4e, 0x2f, 0x1d]
const FULIGEM: Rgb = [0x27, 0x23, 0x25]
const POEIRA: Rgb = [0x8d, 0x87, 0x7f]
const QUENTE: Rgb = [0xff, 0xc4, 0x86]
const FAISCA: Rgb = [0xff, 0xec, 0xc0]
/**
 * A luz da girando (a ficha pede 3 casas, `#ffe2b0`, 0,6): o calor que sai da janela do rotor e das escovas, pintado
 * como halo (cheio até `de`, some em `ate`, px do desenho). Sem ele a girando só se distinguia da parado de perto.
 */
const LUZ_QUENTE: Rgb = [0xff, 0xe2, 0xb0]
const HALO_DA_JANELA = { de: 29, ate: 72, forca: 0.4 } as const
const HALO_DA_ESCOVA = { de: 2, ate: 15, forca: 0.6 } as const

interface Tintas {
  readonly carcaca: Metal
  readonly tinta: EscalaDeTons
  readonly cobre: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly ferroVelho: Metal
  readonly latao: EscalaDeTons
  readonly ardosia: EscalaDeTons
  readonly borracha: EscalaDeTons
  readonly aviso: EscalaDeTons
  readonly preto: EscalaDeTons
  readonly verniz: EscalaDeTons
}

// ---------- as pinturas ----------

/**
 * A tinta velha do tambor: a cor da ficha puxada para o cinza dela e um nada mais escura, como tinta de máquina que
 * passou anos no escuro. O azul da ficha vira ardósia azulada; as outras cores de tecido ficam tão contidas quanto.
 */
function tintaVelha(cor: Rgb): EscalaDeTons {
  return tonsDe(corVelha(cor), [0.96, 0.97, 1], 0.45)
}

function corVelha(cor: Rgb): Rgb {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const velha = (i: 0 | 1 | 2): number => (cor[i] + (cinza - cor[i]) * 0.42) * 0.9
  return [velha(0), velha(1), velha(2)]
}

/** Para onde a tinta clareia na faixa de luz do tambor: o frio que entra pelo alto. */
const LUZ_FRIA: Rgb = [0xc4, 0xcc, 0xd8]

const paraLinear = (v: number): number => {
  const u = v / 255
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
}
const paraTela = (l: number): number => Math.min(245, 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055))

/** A cor `cor` (misturada `q` com `com`) levada à luminância linear `alvo`, na mesma cromaticidade. */
function naLuz(cor: Rgb, com: Rgb, q: number, alvo: number): Rgb {
  const [r, g, b] = [0, 1, 2].map((i) => paraLinear(cor[i] + (com[i] - cor[i]) * q))
  const f = alvo / Math.max(1e-5, 0.2126 * r + 0.7152 * g + 0.0722 * b)
  return [paraTela(r * f), paraTela(g * f), paraTela(b * f)]
}

/**
 * A tinta do costado numa escala larga: as bordas de cima e de baixo no escuro rente ao piso de luz, o meio na tinta
 * velha e a faixa de luz ao comprido, no terço de cima, clareando para o frio. Na escala curta da tinta velha o tambor
 * lia como caixa chapada. O `#1c2438` pedido para as bordas tem 0,018 de luz linear, abaixo do piso do motor (0,045):
 * voltaria como o escuro da forja, então a borda para no piso.
 */
function tintaDoCostado(cor: Rgb): EscalaDeTons {
  const velha = corVelha(cor)
  const paradas: readonly (readonly [number, Rgb])[] = [
    [0, naLuz(velha, LUZ_FRIA, 0, 0.047)],
    [0.22, naLuz(velha, LUZ_FRIA, 0, 0.058)],
    [0.45, naLuz(velha, LUZ_FRIA, 0.06, 0.08)],
    [0.7, naLuz(velha, LUZ_FRIA, 0.2, 0.125)],
    [1, naLuz(velha, LUZ_FRIA, 0.42, 0.21)],
  ]
  const tons = new Float32Array(256 * 3)
  for (let i = 0; i < 256; i += 1) {
    const t = i / 255
    let j = 1
    while (j < paradas.length - 1 && t > paradas[j][0]) j += 1
    const [de, corDe] = paradas[j - 1]
    const [ate, corAte] = paradas[j]
    const f = Math.max(0, Math.min(1, (t - de) / (ate - de)))
    for (let c = 0; c < 3; c += 1) tons[i * 3 + c] = corDe[c] + (corAte[c] - corDe[c]) * f
  }
  return tons
}

/** O ferro batido, com a ferrugem que escorre para baixo (`desce` cresce para baixo). */
function ferroGasto(tons: EscalaDeTons, ao: number, desce: number, tom: number, ferrugem: number, s: Float32Array, p: Peca): void {
  tingir(s, tons, tom + batida(ao * 1.5, desce * 1.5, p))
  sujar(s, FERRUGEM, ferrugem * escorrido(ao * 1.4, desce * 2, 0.4, p))
}

/** Uma caixa de ferro: a frente (na 3/4) e o tampo. */
function caixaDeFerro(q: Praca, t: Tintas, ao: DeAte, a: DeAte, z: DeAte, semente: number, tomDoTampo = 0.3): void {
  porAFrente(q, ao, a, z, (x, y, h, s, p) => ferroGasto(t.ferro, x + y, z[1] - h, 0.16, 0.5, s, p), { contorno: 0.3, semente })
  porOTampo(q, ao, a, z[1], (x, y, _h, s, p) => ferroGasto(t.ferro, y, x, tomDoTampo, 0.35, s, p), { bisel: 0.8, contorno: 0.3, semente: semente + 1, projeta: projetada(1.6, 0.34, 0.8) }, 0.6)
}

/** A forma `f` só onde ela cai dentro de `g` (o rotor visto pela abertura da janela). */
function dentroDe(f: Forma, g: Forma): Forma {
  return { b: f.b, d: (x, y) => Math.max(f.d(x, y), g.d(x, y)) }
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
}

/** A curva macia que passa pelos pontos. */
function curva(pontos: readonly Vetor[], passos = 6): Vetor[] {
  const ultimo = pontos.length - 1
  const saida: Vetor[] = []
  for (let i = 0; i < ultimo; i += 1) {
    const [p0, p1, p2, p3] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(ultimo, i + 2)]]
    const em = (j: 0 | 1 | 2, t: number): number => catmull(p0[j], p1[j], p2[j], p3[j], t)
    for (let j = 0; j < passos; j += 1) saida.push([em(0, j / passos), em(1, j / passos), em(2, j / passos)])
  }
  saida.push(pontos[ultimo])
  return saida
}

// ---------- a sapata e os berços ----------

function porASapata(q: Praca, t: Tintas, semente: number): void {
  caixaDeFerro(q, t, SAPATA.ao, SAPATA.a, [0, SAPATA.alto], semente, 0.26)
  const parafusos: readonly (readonly [number, number])[] = [[-144, -96], [-144, 96], [-60, -99], [-60, 99], [60, -99], [60, 99], [154, -96]]
  parafusos.forEach(([ao, a], i) => porOParafuso(q, [ao, a, SAPATA.alto], [0, 0, 1], 3.4, t.ferro, semente + 10 + i))
}

function porOsBercos(q: Praca, t: Tintas, semente: number): void {
  BERCOS.forEach((ao, i) => caixaDeFerro(q, t, [ao - 8, ao + 8], [-66, 66], [SAPATA.alto, 52], semente + i * 5, 0.24))
}

// ---------- o tambor ----------

function eixoDoTambor(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, TAMBOR.de, 0, TAMBOR.z), rumo(q, 1, 0, 0))
}

/**
 * O tambor em pedaços (as tampas, o costado entre os anéis, os anéis e as aletas), cada um com a sua silhueta: com a
 * silhueta de todos numa forma só, a sombra dela custava mais que o tambor inteiro. Vão da ponta de longe para a de perto,
 * como no torno.
 */
function porOTambor(q: Praca, t: Tintas, semente: number): void {
  const e = eixoDoTambor(q, q.olhar)
  const aneis: { readonly gomo: Gomo; readonly alto: number }[] = []
  for (const g of TAMPAS) aneis.push({ gomo: g, alto: 1 })
  for (const [de, ate, r] of CINTAS) aneis.push({ gomo: { de, ate, r0: r, r1: r, anel: true }, alto: 2 })
  ALETAS.forEach((em, i) => {
    // Iguais e a passo igual; só o tom varia um nada, e a amassada é mais baixa e mais escura.
    const r = ALETA.raio - (i === AMASSADA ? 1.4 : 0)
    const tom = ALETA.tom + (hash(i, 3, 7310) - 0.5) * 0.04 - (i === AMASSADA ? 0.06 : 0)
    aneis.push({ gomo: { de: em - ALETA.meia, ate: em + ALETA.meia, r0: r, r1: r, anel: true, tom }, alto: 2.6 })
  })
  // O costado entre os anéis; a costura das chapas só no trecho largo (entre as aletas ela virava mais um risco).
  const cortes = [...CINTAS.map(([de, ate]) => [de, ate] as const), ...ALETAS.map((em) => [em - ALETA.meia, em + ALETA.meia] as const)].sort((a, b) => a[0] - b[0])
  let desde = 8.2
  for (const [de, ate] of cortes) {
    if (de > desde + 0.2) aneis.push({ gomo: { de: desde - 0.2, ate: de + 0.2, r0: TAMBOR.raio, r1: TAMBOR.raio, ...(de - desde > 20 ? { costura: 0.75 } : {}) }, alto: 0.6 })
    desde = Math.max(desde, ate)
  }
  if (226.8 > desde + 0.2) aneis.push({ gomo: { de: desde - 0.2, ate: 227, r0: TAMBOR.raio, r1: TAMBOR.raio, costura: 0.75 }, alto: 0.6 })
  const paraCa = e.D[0] < 0 ? -1 : 1
  aneis.sort((x, y) => (x.gomo.de + x.gomo.ate - y.gomo.de - y.gomo.ate) * paraCa)
  aneis.forEach(({ gomo, alto }, i) => porOTorneado(q, e, [gomo], t.carcaca, semente + i * 3, { altura: alto, forca: 0.3 }))
  // Os parafusos dos flanges das tampas.
  const angulos = Array.from({ length: 12 }, (_, i) => (i * 30 + 15) * GRAUS)
  porOsRebites(q, e, 10, 94, angulos, 2.1, t.ferro, semente + 200)
  porOsRebites(q, e, 225, 94, angulos, 2.1, t.ferro, semente + 230)
}

/** O ponto de dentro da placa e o que ele é: o amarelo, a beira preta ou o raio. */
function naPlaca(x: number, y: number): 'amarelo' | 'preto' {
  if (Math.abs(x) > PLACA.meiaLargura - 2.6 || Math.abs(y) > PLACA.meiaAltura - 2.6) return 'preto'
  let dentro = false
  for (let i = 0, j = RAIO_DA_PLACA.length - 1; i < RAIO_DA_PLACA.length; j = i, i += 1) {
    const [xi, yi] = RAIO_DA_PLACA[i]
    const [xj, yj] = RAIO_DA_PLACA[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro ? 'preto' : 'amarelo'
}

/** A placa de perigo, curva com o costado: amarelo velho, a beira e o raio pretos, riscos, ferrugem e quatro rebites. */
function porAPlaca(q: Praca, t: Tintas, estado: EstadoDoDinamo, semente: number): void {
  const e = eixoDoTambor(q, q.olhar)
  const { em, volta, meiaLargura: ml, meiaAltura: ma, raio } = PLACA
  const naCurva = (x: number, y: number): Ponto => {
    const fi = volta + y / raio
    return aparece(q.olhar, noEspaco(e, em + x, Math.sin(fi) * raio, Math.cos(fi) * raio))
  }
  const borda: Ponto[] = []
  for (let i = 0; i <= 4; i += 1) borda.push(naCurva(-ml + (i * 2 * ml) / 4, -ma))
  for (let i = 1; i <= 4; i += 1) borda.push(naCurva(ml, -ma + (i * 2 * ma) / 4))
  for (let i = 1; i <= 4; i += 1) borda.push(naCurva(ml - (i * 2 * ml) / 4, ma))
  for (let i = 1; i < 4; i += 1) borda.push(naCurva(-ml, ma - (i * 2 * ma) / 4))
  // Virada para longe de quem vê (a placa no flanco de lá), ela não aparece.
  const [a0, a1, a2] = [naCurva(-ml, -ma), naCurva(ml, -ma), naCurva(-ml, ma)]
  if ((a1[0] - a0[0]) * (a2[1] - a0[1]) - (a1[1] - a0[1]) * (a2[0] - a0[0]) <= 4) return
  const ver = olharOTronco(e, em - ml - 1, em + ml + 1, raio, raio)
  const tomDe = tomDoTorno(e)
  const queimado = estado === 'queimado'
  por(q, poligono(borda), (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u } = NO_TORNO
    const x = ao - em
    const y = (Math.atan2(l, u) - volta) * raio
    const luz = tomDe(0)
    const gasto = passoSuave(0.12, 0.3, ruido(x * 0.22 + p.su, y * 0.22 + p.sv))
    const risco = passoSuave(0.035, 0.01, Math.abs(ruido(x * 0.05 + p.sv, y * 0.9 + 3.1)))
    const rebite = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => modulo(x - sx * (ml - 1.4), y - sy * (ma - 1.4))))
    if (rebite < 1.15) {
      tingir(s, t.ferro, 0.2 + 0.3 * luz + 0.12 * passoSuave(1.15, 0.2, rebite))
      return
    }
    if (naPlaca(x, y) === 'preto') tingir(s, t.preto, 0.14 + 0.34 * luz + 0.1 * gasto + 0.1 * risco)
    else tingir(s, t.aviso, 0.08 + 0.4 * luz - 0.1 * gasto + 0.08 * risco + pincelada(x * 2, y * 2, p) * 0.3)
    sujar(s, FERRUGEM, 0.55 * passoSuave(0.16, 0.34, ruido(x * 0.3 + p.sv, y * 0.3 + p.su)) + 0.4 * passoSuave(3.5, 0.5, rebite - 1.2))
    if (queimado) sujar(s, FULIGEM, 0.5 * passoSuave(-0.2, 0.3, ruido(x * 0.12 + p.su, y * 0.12 - 4.4)) + 0.25 * passoSuave(ma, -ma, y))
  }, { bisel: 0.6, contorno: 0.32, semente, projeta: projetada(0.8, 0.3, 0.4) })
}

/**
 * O queimado: o verniz que ferveu nas bobinas e escorreu pela janela, pelos dois flancos da faixa do meio, e a fuligem
 * em volta da gola. Por cima do costado, meio transparente onde não há escorrido.
 */
const ESCORRIDOS: readonly (readonly [em: number, lado: 1 | -1, fim: number, largura: number])[] = [
  [MEIO - 22, 1, 78, 2.6], [MEIO - 12, 1, 64, 2], [MEIO + 8, 1, 96, 3], [MEIO + 21, 1, 70, 2.2],
  [MEIO - 25, -1, 66, 2.4], [MEIO - 6, -1, 88, 2.8], [MEIO + 15, -1, 58, 2], [MEIO + 27, -1, 84, 2.6],
]

function porOVerniz(q: Praca, t: Tintas, semente: number): void {
  const e = eixoDoTambor(q, q.olhar)
  const [de, ate] = [MEIO - 34, MEIO + 34]
  const raio = TAMBOR.raio + 0.4
  const ver = olharOTronco(e, de, ate, raio, raio)
  const tomDe = tomDoTorno(e)
  por(q, tronco(e, de, ate, raio, raio), (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u, face } = NO_TORNO
    if (face === 1) {
      s[5] = 0
      return
    }
    const fi = Math.atan2(l, u)
    const arco = fi * raio
    const daGola = modulo(ao - MEIO, arco) - JANELA.aro
    let verniz = 0
    let beira = 0
    for (let i = 0; i < ESCORRIDOS.length; i += 1) {
      const [em, lado, fim, largura] = ESCORRIDOS[i]
      const desce = fi * lado
      if (desce < 18 * GRAUS || desce > fim * GRAUS + 0.06) continue
      // O escorrido desce quase reto: grosso na fonte, afina, e junta a gota no fim.
      const gota = passoSuave(fim * GRAUS - 0.12, fim * GRAUS, desce)
      const fonte = passoSuave(0.55, 0.32, desce)
      const w = largura * (0.8 + 0.3 * ruido(desce * 5 + i, 2.2) + 0.6 * gota + 0.5 * fonte)
      const dx = ao - em - 0.6 * Math.sin(desce * 3.5 + i * 1.7)
      const no = passoSuave(w + 0.6, w - 0.6, Math.abs(dx)) * passoSuave(fim * GRAUS + 0.06, fim * GRAUS + 0.01, desce)
      if (no > verniz) [verniz, beira] = [no, dx / w]
    }
    const fuligem = passoSuave(16, 0, daGola) * (0.7 + 0.3 * ruido(ao * 0.2 + p.su, arco * 0.2 + p.sv))
    if (verniz <= 0.002 && fuligem <= 0.002) {
      s[5] = 0
      return
    }
    const luz = tomDe(0)
    if (verniz > fuligem) {
      tingir(s, t.verniz, 0.1 + 0.3 * luz + 0.22 * passoSuave(-0.75, -0.35, beira) * passoSuave(0, -0.3, beira))
      s[5] = verniz * 0.92
      return
    }
    tingir(s, t.verniz, 0.04 + 0.1 * luz)
    sujar(s, FULIGEM, 0.7)
    s[5] = fuligem * 0.75
  }, { contorno: 0, semente })
}

/**
 * A fuligem em leque que as escovas soltaram pelo costado: línguas escuras ao comprido, saindo da ponta do comutador,
 * fortes perto da tampa. Por cima do costado e das aletas, meio transparente; some antes da beira do tambor (de cima e
 * na 3/4), onde as aletas passam do costado: senão as pontas delas ficariam limpas no meio do preto.
 */
function porAFuligemDaPonta(q: Praca, semente: number): void {
  const e = eixoDoTambor(q, q.olhar)
  const [de, ate] = PONTA_QUEIMADA
  const raio = TAMBOR.raio + 0.4
  const ver = olharOTronco(e, de, ate, raio, raio)
  por(q, tronco(e, de, ate, raio, raio), (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u, face } = NO_TORNO
    const fi = Math.atan2(l, u)
    const torto = fi + 0.22 * ruido(ao * 0.06 + p.su, 3.3)
    const lado = passoSuave(-0.96, -0.45, torto) * passoSuave(1.4, 0.9, torto)
    if (face === 1 || lado <= 0) {
      s[5] = 0
      return
    }
    // Cada língua vai mais longe onde o ruído de través sobe e afina na ponta: um leque, não um bloco.
    const lingua = ruido(fi * 7 + p.sv, ao * 0.012 + p.su)
    const daPonta = ate - ao - 30 * lingua + 8 * ruido(fi * 3 + p.su, 7.7)
    const forca = passoSuave(52, 4, daPonta) * (0.72 + 0.28 * lingua) * lado
    if (forca <= 0.004) {
      s[5] = 0
      return
    }
    tingir(s, ESCALA_DA_FULIGEM, 0.12 + 0.1 * ruido(ao * 0.3 + p.sv, fi * 20))
    s[5] = 0.86 * forca
  }, { contorno: 0, semente })
}

// ---------- a janela e o rotor ----------

function eixoDaGola(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, 0, 0, JANELA.base), [0, 0, 1])
}

/**
 * O halo de luz quente em volta do ponto da tela (cx, cy): cheio até `de`, some em `ate`, do claro da ficha no miolo ao
 * âmbar na beira, sem contorno nem brilho de metal. `soDaBocaParaBaixo`: na 3/4 a janela está no alto do tambor e a luz não sobe
 * para o chão de trás; o halo fica só da boca para baixo.
 */
function porOHalo(q: Praca, cx: number, cy: number, { de, ate, forca }: { readonly de: number; readonly ate: number; readonly forca: number }, semente: number, soDaBocaParaBaixo = false): void {
  por(q, elipse(cx, cy, ate, ate), (X, Y, s) => {
    const d = modulo(X - cx, Y - cy)
    const f = passoSuave(ate, de, d) * (soDaBocaParaBaixo ? passoSuave(cy - de - 4, cy - de * 0.4, Y) : 1)
    const ambar = passoSuave(de, ate, d)
    for (let i = 0; i < 3; i += 1) s[i] = LUZ_QUENTE[i] + (QUENTE[i] - LUZ_QUENTE[i]) * ambar
    s[4] = 0.8
    s[5] = forca * f * f
  }, { contorno: 0, metal: 0, semente })
}

/** A gola de ferro com o aro aparafusado e, por dentro, o escuro da janela (quente na girando, preto no queimado). */
function porAJanela(q: Praca, t: Tintas, estado: EstadoDoDinamo, semente: number): void {
  const e = eixoDaGola(q, q.olhar)
  const altura = JANELA.topo - JANELA.base
  porOTorneado(q, e, [{ de: 0, ate: altura - 3.6, r0: JANELA.gola, r1: JANELA.gola }, { de: altura - 3.8, ate: altura, r0: JANELA.aro, r1: JANELA.aro, anel: true }], t.ferroVelho, semente, { altura: 3, forca: 0.32 })
  const queimado = estado === 'queimado'
  // O tampo do aro: ferro batido, a beira de fora acesa do lado da luz, a fuligem no queimado.
  const [ax, ay] = aparece(q.olhar, lugar(q, 0, 0, JANELA.topo))
  por(q, elipse(ax, ay, JANELA.aro - 0.4, JANELA.aro - 0.4), deitada(q, JANELA.topo, (x, y, _z, s, p) => {
    const r = modulo(x, y)
    const [wx, wy] = [x * q.ux - y * q.uy, x * q.uy + y * q.ux]
    const beira = passoSuave(JANELA.aro - 5, JANELA.aro - 1, r) * -(wx * 0.62 + wy * 0.48) / Math.max(r, 1)
    ferroGasto(t.ferro, x, y, 0.22 + 0.12 * beira, 0.3, s, p)
    if (queimado) sujar(s, FULIGEM, 0.75 * passoSuave(JANELA.aro, JANELA.abertura, r + ruido(Math.atan2(y, x) * 3 + p.su, 1.7) * 5))
  }), { bisel: 0.9, contorno: 0.3, semente: semente + 20 })
  for (let i = 0; i < 8; i += 1) {
    const fi = (i * 45 + 22.5) * GRAUS
    porOParafuso(q, [27.2 * Math.cos(fi), 27.2 * Math.sin(fi), JANELA.topo], [0, 0, 1], 1.9, t.ferro, semente + 30 + i)
  }
  const girando = estado === 'girando'
  if (girando) porOHalo(q, ax, ay, HALO_DA_JANELA, semente + 50, q.olhar === 1)
  // O fundo: a parede de dentro, que aparece na 3/4 do lado de lá, e o escuro em volta do rotor.
  por(q, elipse(ax, ay, JANELA.abertura, JANELA.abertura), deitada(q, JANELA.topo, (x, y, _z, s, p) => {
    const r = modulo(x, y)
    tingir(s, t.ferro, 0.05 + 0.04 * passoSuave(JANELA.abertura - 3, JANELA.abertura, r) + batida(x * 2, y * 2, p) * 0.2)
    if (girando) {
      sujar(s, QUENTE, 0.45)
      s[4] = 0.5
    }
    if (queimado) sujar(s, FULIGEM, 0.8)
  }), { contorno: 0.36, semente: semente + 40 })
}

/**
 * O rotor visto pela janela: o disco escuro de trás, as seis bobinas de cobre enroladas em volta dos polos, as sapatas
 * de ferro dos polos e o cubo com a porca. Na 3/4 ele fica um nada para dentro da gola, cortado pela abertura.
 */
function porORotor(q: Praca, t: Tintas, estado: EstadoDoDinamo, semente: number): void {
  const z = JANELA.rotor
  const [ax, ay] = aparece(q.olhar, lugar(q, 0, 0, JANELA.topo))
  const abertura = elipse(ax, ay, JANELA.abertura - 0.3, JANELA.abertura - 0.3)
  const naRoda = (r: number, fi: number, h: number): Ponto => aparece(q.olhar, lugar(q, r * Math.cos(fi), r * Math.sin(fi), h))
  const [cx, cy] = naRoda(0, 0, z)
  const girando = estado === 'girando'
  const parado = estado === 'parado'
  const queimado = estado === 'queimado'
  // O disco de trás: ferro em lâminas, preto entre os polos.
  por(q, dentroDe(elipse(cx, cy, ROTOR.raio, ROTOR.raio), abertura), deitada(q, z, (x, y, _z, s, p) => {
    const r = modulo(x, y)
    tingir(s, t.ferro, 0.06 + 0.06 * passoSuave(ROTOR.raio - 4, ROTOR.raio, r) + batida(x * 2.4, y * 2.4, p) * 0.2)
    if (girando) {
      // Entre os polos, o calor das bobinas acende o fundo.
      sujar(s, QUENTE, 0.42)
      s[4] = 0.5
    }
    if (queimado) sujar(s, FULIGEM, 0.7)
  }), { contorno: 0.3, semente })
  const cobre = (tom: number, s: Float32Array, p: Peca, x: number, y: number): void => {
    if (queimado) {
      tingir(s, t.ferro, 0.04 + tom * 0.25)
      sujar(s, FULIGEM, 0.55)
      // Um fio de cobre que ainda aparece entre o preto.
      if (ruido(x * 0.5 + p.su, y * 0.5 + p.sv) > 0.32) tingir(s, t.cobre, 0.1 + tom * 0.3)
      return
    }
    tingir(s, t.cobre, tom + (parado ? -0.06 : 0.04))
    if (girando) {
      sujar(s, QUENTE, 0.26)
      s[4] = 0.45
    }
    if (parado) sujar(s, POEIRA, 0.3 * passoSuave(-0.25, 0.25, ruido(x * 0.3 + p.sv, y * 0.3 + p.su)))
  }
  for (let k = 0; k < ROTOR.polos; k += 1) {
    const fi = ROTOR.fase + (k * 2 * Math.PI) / ROTOR.polos
    const [c, sn] = [Math.cos(fi), Math.sin(fi)]
    const canto = (r: number, tt: number): Ponto => aparece(q.olhar, lugar(q, r * c - tt * sn, r * sn + tt * c, z + 2.4))
    const bobina = poligono([canto(BOBINA.de, -BOBINA.meia), canto(BOBINA.ate, -BOBINA.meia - 0.6), canto(BOBINA.ate, BOBINA.meia + 0.6), canto(BOBINA.de, BOBINA.meia)])
    por(q, dentroDe(bobina, abertura), deitada(q, z + 2.4, (x, y, _z, s, p) => {
      const rho = x * c + y * sn
      const tt = (-x * sn + y * c) / BOBINA.meia
      // As voltas do fio, de través do polo, e o lombo da bobina aceso no meio.
      const voltas = Math.sin((rho * 2 * Math.PI) / 2.3 + ruido(rho * 0.4 + k, tt * 2) * 1.2)
      cobre(0.26 + 0.16 * (1 - tt * tt) + 0.05 * voltas, s, p, x, y)
    }), { bisel: 2.2, contorno: 0.3, semente: semente + 10 + k })
    const arco: Ponto[] = []
    for (let i = 0; i <= 6; i += 1) arco.push(naRoda(SAPATA_DO_POLO.ate, fi - SAPATA_DO_POLO.meio + (i * 2 * SAPATA_DO_POLO.meio) / 6, z + 2.4))
    for (let i = 6; i >= 0; i -= 1) arco.push(naRoda(SAPATA_DO_POLO.de, fi - SAPATA_DO_POLO.meio * 0.8 + (i * 1.6 * SAPATA_DO_POLO.meio) / 6, z + 2.4))
    por(q, dentroDe(poligono(arco), abertura), deitada(q, z + 2.4, (x, y, _z, s, p) => {
      tingir(s, t.ferro, 0.2 + batida(x * 3, y * 3, p) * 0.4 + 0.04 * Math.sin(modulo(x, y) * 2.6))
      if (queimado) sujar(s, FULIGEM, 0.5)
    }), { bisel: 1.2, contorno: 0.3, semente: semente + 20 + k })
  }
  const [hx, hy] = naRoda(0, 0, z + 4)
  por(q, dentroDe(elipse(hx, hy, CUBO.raio, CUBO.raio), abertura), (X, Y, s, p) => tingir(s, t.ferro, 0.22 + batida(X * 3, Y * 3, p) * 0.4), { bisel: 1.6, contorno: 0.3, semente: semente + 30 })
  const sextavado = Array.from({ length: 6 }, (_, i) => naRoda(CUBO.porca, ROTOR.fase + (i * Math.PI) / 3, z + 5.6))
  por(q, dentroDe(poligono(sextavado), abertura), (X, Y, s, p) => tingir(s, t.ferro, 0.3 + batida(X * 3, Y * 3, p) * 0.4), { bisel: 0.9, contorno: 0.3, semente: semente + 31 })
}

// ---------- o eixo da esquerda ----------

function eixoDaEsquerda(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, TAMBOR.de, 0, TAMBOR.z), rumo(q, -1, 0, 0))
}

/** Até onde vai o eixo (a beira da pegada) e onde começa o acoplamento, os dois a contar da tampa. */
function medidasDoEixo(sobra: number): { readonly fim: number; readonly acoplamento: number } {
  return { fim: LARGURA / 2 + TAMBOR.de + sobra / 2, acoplamento: EIXO.acoplamento + sobra / 2 }
}

function perfilDoEixo(sobra: number): readonly Gomo[] {
  const { fim, acoplamento: c } = medidasDoEixo(sobra)
  const f = EIXO.grossura
  return [
    { de: 0, ate: 7, r0: EIXO.cubo + 2, r1: EIXO.cubo - 3 },
    { de: 7, ate: c, r0: EIXO.raio, r1: EIXO.raio },
    { de: c, ate: c + f, r0: EIXO.flange, r1: EIXO.flange, anel: true },
    { de: c + f + EIXO.folga, ate: c + 2 * f + EIXO.folga, r0: EIXO.flange, r1: EIXO.flange, anel: true },
    { de: c + 2 * f + EIXO.folga, ate: fim, r0: EIXO.raio, r1: EIXO.raio },
  ]
}

/** O cubo do mancal na tampa, o eixo grosso, o acoplamento de dois flanges e os oito parafusos que os atravessam. */
function porOEixo(q: Praca, t: Tintas, sobra: number, semente: number): void {
  const e = eixoDaEsquerda(q, q.olhar)
  porOTorneado(q, e, perfilDoEixo(sobra), t.ferroVelho, semente, { altura: 4, forca: 0.32 })
  const { acoplamento: c } = medidasDoEixo(sobra)
  const comprido = 2 * EIXO.grossura + EIXO.folga
  for (let i = 0; i < 8; i += 1) {
    const volta = (i * 45 + 22.5) * GRAUS
    const [l, u] = [Math.sin(volta), Math.cos(volta)]
    const paraFora: Vetor = [e.L[0] * l + e.U[0] * u, e.L[1] * l + e.U[1] * u, e.L[2] * l + e.U[2] * u]
    if (q.olhar * paraFora[1] + paraFora[2] < -0.35) continue
    const pe = novoEixo(q.olhar, noEspaco(e, c - 2.8, l * EIXO.parafusos, u * EIXO.parafusos), e.F)
    porOTorneado(q, pe, [{ de: 0, ate: 2.8, r0: 3.9, r1: 3.9, anel: true }, { de: 2.8, ate: comprido + 2.8, r0: 2.4, r1: 2.4 }, { de: comprido + 2.8, ate: comprido + 5.6, r0: 3.9, r1: 3.9, anel: true }], { tons: t.ferro, brilho: 0.8, ferrugem: 0.3 }, semente + 10 + i * 3, { altura: 1.2, forca: 0.3 })
  }
}

// ---------- o comutador e as escovas ----------

function eixoDaDireita(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, -TAMBOR.de, 0, TAMBOR.z), rumo(q, 1, 0, 0))
}

/** O cobre do comutador: as lamelas ao comprido, separadas por um fio escuro de mica, e a trilha polida das escovas. */
function pinturaDoComutador(e: Eixo, t: Tintas, estado: EstadoDoDinamo): Pintura {
  const [de, ate, raio] = COMUTADOR.cobre
  const ver = olharOTronco(e, de, ate, raio, raio)
  const tomDe = tomDoTorno(e)
  return (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao, l, u, face } = NO_TORNO
    if (face === 1) {
      tingir(s, t.cobre, 0.2 + batida(l * 2, u * 2, p) * 0.3)
      return
    }
    const volta = Math.atan2(l, u)
    const lamela = Math.abs(((((volta / (2 * Math.PI)) * LAMELAS) % 1) + 1) % 1 - 0.5)
    const mica = passoSuave(0.4, 0.47, lamela)
    const trilha = passoSuave(3, 0.5, Math.abs(ao - ESCOVA.em))
    const luz = tomDe(ruido(ao * 0.1 + p.su, 1.3) * 4)
    let tom = 0.06 + 0.5 * luz + 0.08 * trilha - 0.2 * mica
    if (estado === 'parado') tom -= 0.05
    if (estado === 'queimado') {
      tingir(s, t.ferro, 0.04 + 0.2 * luz)
      sujar(s, FULIGEM, 0.6 - 0.3 * trilha)
      return
    }
    tingir(s, t.cobre, tom)
    sujar(s, ESCURO_DA_FORJA, 0.35 * passoSuave(0.1, 0.35, ruido(ao * 0.3 + p.sv, volta * 4)) * (1 - trilha))
  }
}

/** O cubo na tampa, o comutador de cobre, a tampa do mancal, o anel das escovas e as quatro escovas de latão. */
function porOComutador(q: Praca, t: Tintas, estado: EstadoDoDinamo, semente: number): void {
  const e = eixoDaDireita(q, q.olhar)
  const [c0, c1, r0, r1] = COMUTADOR.cubo
  const [m0, m1, m2, m3] = COMUTADOR.tampa
  porOTorneado(q, e, [{ de: c0, ate: c1, r0, r1 }, { de: m0, ate: m1, r0: m2, r1: m3 }], t.ferroVelho, semente, { altura: 3, forca: 0.32 })
  const [de, ate, raio] = COMUTADOR.cobre
  por(q, tronco(e, de, ate, raio, raio), pinturaDoComutador(e, t, estado), { bisel: 0.8, contorno: 0.3, semente: semente + 5, projeta: projetada(2, 0.32, 0.8) })
  const [a0, a1, ar] = COMUTADOR.anel
  // As escovas de trás antes do anel; as de cá depois.
  const escovas = ESCOVAS.map((volta) => {
    const [l, u] = [Math.sin(volta), Math.cos(volta)]
    const paraFora: Vetor = [e.L[0] * l + e.U[0] * u, e.L[1] * l + e.U[1] * u, e.L[2] * l + e.U[2] * u]
    return { volta, l, u, paraFora, frente: q.olhar * paraFora[1] + paraFora[2] }
  }).sort((x, y) => x.frente - y.frente)
  const umaEscova = ({ l, u, paraFora }: (typeof escovas)[number], i: number): void => {
    const pe = novoEixo(q.olhar, noEspaco(e, ESCOVA.em, l * ESCOVA.de, u * ESCOVA.de), paraFora)
    const comprido = ESCOVA.ate - ESCOVA.de
    porOTorneado(q, pe, [{ de: 0, ate: comprido - 3, r0: ESCOVA.raio, r1: ESCOVA.raio }, { de: comprido - 3.2, ate: comprido, r0: ESCOVA.raio + 1, r1: ESCOVA.raio + 0.6, anel: true }], { tons: t.latao, brilho: 0.85, ferrugem: 0.1 }, semente + 20 + i * 3, { altura: 1.5, forca: 0.3 })
  }
  escovas.forEach((escova, i) => {
    if (escova.frente < -0.45) return
    if (escova.frente < 0) umaEscova(escova, i)
  })
  porOTorneado(q, e, [{ de: a0, ate: a1, r0: ar, r1: ar, anel: true }], t.ferroVelho, semente + 10, { altura: 1.5, forca: 0.3 })
  escovas.forEach((escova, i) => {
    if (escova.frente >= 0) umaEscova(escova, i)
  })
  if (estado !== 'girando') return
  // O calor em cada escova de cá, onde ela assenta no cobre.
  for (const { l, u, frente } of escovas) {
    if (frente < -0.45) continue
    const [hx, hy] = aparece(q.olhar, noEspaco(e, ESCOVA.em, l * (raio + 1), u * (raio + 1)))
    porOHalo(q, hx, hy, HALO_DA_ESCOVA, semente + 50)
  }
  // A faísca na escova de cima do lado sul: um ponto de luz no cobre e o halo em volta.
  const volta = ESCOVAS[0] + 7 * GRAUS
  const onde = aparece(q.olhar, noEspaco(e, ESCOVA.em - 0.5, Math.sin(volta) * (raio + 0.6), Math.cos(volta) * (raio + 0.6)))
  por(q, elipse(onde[0], onde[1], 5.5, 5.5), (X, Y, s) => {
    const d = modulo(X - onde[0], Y - onde[1])
    tingir(s, t.latao, 0.9)
    sujar(s, FAISCA, 1)
    s[4] = 0.9
    s[5] = 0.85 * passoSuave(5.5, 0.6, d) * passoSuave(5.5, 1.2, d) + 0.15 * passoSuave(1.6, 0.4, d)
  }, { contorno: 0, semente: semente + 40 })
}

// ---------- o quadro de contatos e os cabos ----------

/** A caixa do quadro: a frente de ferro e o tampo de ardósia, com a fuligem em leque por cima no queimado. */
function porOQuadro(q: Praca, t: Tintas, estado: EstadoDoDinamo, semente: number): void {
  const { ao, a, alto } = QUADRO
  porAFrente(q, ao, a, [SAPATA.alto, alto], (x, y, h, s, p) => ferroGasto(t.ferro, x + y, alto - h, 0.15, 0.45, s, p), { contorno: 0.3, semente })
  const queimado = estado === 'queimado'
  porOTampo(q, ao, a, alto, (x, y, _h, s, p) => {
    const beira = Math.min(x - ao[0], ao[1] - x, y - a[0], a[1] - y)
    tingir(s, t.ardosia, 0.28 + 0.05 * passoSuave(2.5, 0.5, beira) + pincelada(x * 1.6, y * 0.5, p) * 0.4 + 0.04 * ruido(x * 0.4 + p.su, y * 0.08 + p.sv))
    if (beira < 2.2) ferroGasto(t.ferro, x, y, 0.24, 0.2, s, p)
    // No queimado, o tampo enegrece em volta dos bornes de baixo, onde os cabos de saída arrebentaram.
    if (queimado) sujar(s, FULIGEM, 0.75 * passoSuave(21, 3, modulo(x - 136.5, (y - 90) * 1.3) + 6 * ruido(x * 0.2 + p.su, y * 0.2 + p.sv)))
  }, { bisel: 0.7, contorno: 0.3, semente: semente + 1, projeta: projetada(1.6, 0.34, 0.8) }, 0.6)
  BORNES.forEach(([bx, by], i) => {
    const pe = novoEixo(q.olhar, lugar(q, bx, by, alto), [0, 0, 1])
    porOTorneado(q, pe, [{ de: 0, ate: 2, r0: 4.8, r1: 4.8, anel: true }, { de: 2, ate: BORNE.alto - 2.4, r0: 2.6, r1: 2.6 }, { de: BORNE.alto - 2.6, ate: BORNE.alto, r0: 3.8, r1: 3.6, anel: true }], { tons: t.latao, brilho: 0.85, ferrugem: 0.15 }, semente + 10 + i * 3, { altura: 1.6, forca: 0.3 })
  })
}

/**
 * A fuligem em leque que saiu das escovas: forte perto do comutador e em raios para o canto de lá da sapata (o lado de
 * cá fica sob o comutador e o quadro).
 */
function fuligemEmLeque(x: number, y: number, p: Peca): number {
  const [dx, dy] = [x - LEQUE.ao, y]
  const d = modulo(dx, dy)
  const desvio = Math.atan2(dy, dx) - LEQUE.rumo
  if (Math.abs(desvio) > LEQUE.abre) return 0
  const raios = 0.5 + 0.5 * passoSuave(-0.25, 0.25, ruido(desvio * 9 + p.su, d * 0.04 + p.sv))
  return passoSuave(LEQUE.raio, 30, d) * passoSuave(LEQUE.abre, LEQUE.abre * 0.55, Math.abs(desvio)) * raios
}

/** Os cabos: dois das escovas aos bornes de cima e dois dos bornes de baixo, pelo chão, até a beira da pegada. */
function caminhosDosCabos(estado: EstadoDoDinamo, sobra: number): { readonly caminho: readonly Vetor[]; readonly desfia: 'nada' | 'fim' | 'comeco' }[] {
  const beira = LARGURA / 2 + sobra / 2
  const z = QUADRO.alto + BORNE.alto - 1
  const r = COMUTADOR.anel[2]
  const naDireita = -TAMBOR.de + (COMUTADOR.anel[0] + COMUTADOR.anel[1]) / 2
  const doAnel = (graus: number): Vetor => [naDireita, Math.sin(graus * GRAUS) * r, TAMBOR.z + Math.cos(graus * GRAUS) * r]
  const cabos: { caminho: readonly Vetor[]; desfia: 'nada' | 'fim' | 'comeco' }[] = [
    { caminho: [doAnel(62), [137, 40, 112], [142, 56, 78], [144, 64, z + 6], [144, 66, z]], desfia: 'nada' },
    { caminho: [doAnel(118), [129, 40, 88], [129, 56, 68], [129, 64, z + 6], [129, 66, z]], desfia: 'nada' },
  ]
  const saida1: Vetor[] = [[144, 90, z], [148, 92, z + 3], [154, 94, QUADRO.alto - 2], [157.5, 95, 18], [160, 95, CABO], [164, 94, CABO], [beira, 92, CABO]]
  const saida2: Vetor[] = [[129, 90, z], [130.5, 98, z + 3], [132, 104.5, QUADRO.alto - 4], [133.5, 105.5, 18], [137, 105.5, CABO], [150, 104.5, CABO], [beira, 101, CABO]]
  if (estado !== 'queimado') return [...cabos, { caminho: saida1, desfia: 'nada' }, { caminho: saida2, desfia: 'nada' }]
  // Partidos: o toco preso no borne, com a ponta desfiada, e o resto caído um pouco adiante.
  return [
    ...cabos,
    { caminho: [[144, 90, z], [147, 91.5, z + 2.4], [150.5, 92.6, z]], desfia: 'fim' },
    { caminho: [[156, 97.5, 12], [158.5, 97, CABO], [163, 95.5, CABO], [beira, 93, CABO]], desfia: 'comeco' },
    { caminho: [[129, 90, z], [130, 95.5, z + 2.4], [131, 100, z - 1]], desfia: 'fim' },
    { caminho: [[136.5, 108.5, CABO], [142, 107.5, CABO], [152, 105.5, CABO], [beira, 102, CABO]], desfia: 'comeco' },
  ]
}

/** Um cabo de borracha: a beira de cima à esquerda acesa e o lombo, como um tubo; na ponta partida, os fios de cobre. */
function porOCabo(q: Praca, t: Tintas, caminho: readonly Vetor[], desfia: 'nada' | 'fim' | 'comeco', semente: number): void {
  const pontos = curva(caminho)
  const naVista = pontos.map(([ao, a, z]) => aparece(q.olhar, lugar(q, ao, a, z)))
  const n = naVista.length
  const X0 = Float64Array.from(naVista, (ponto) => ponto[0])
  const Y0 = Float64Array.from(naVista, (ponto) => ponto[1])
  const r = CABO
  por(q, cadeia(naVista, r), (x, y, s, p) => {
    let menor = Infinity
    let deTraves = 0
    let rumoX = 1
    let rumoY = 0
    let aoLongo = 0
    for (let i = 1; i < n; i += 1) {
      const dx = X0[i] - X0[i - 1]
      const dy = Y0[i] - Y0[i - 1]
      const l2 = dx * dx + dy * dy || 1e-9
      const px = x - X0[i - 1]
      const py = y - Y0[i - 1]
      let h = (px * dx + py * dy) / l2
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const [qx, qy] = [px - dx * h, py - dy * h]
      const d2 = qx * qx + qy * qy
      if (d2 >= menor) continue
      menor = d2
      const l = Math.sqrt(l2)
      deTraves = (qy * dx - qx * dy) / l
      rumoX = dx / l
      rumoY = dy / l
      aoLongo = i + h
    }
    const q2 = Math.max(-1, Math.min(1, deTraves / r))
    const paraALuz = (-rumoY * -0.62 + rumoX * -0.62) * q2
    const roda = Math.sqrt(1 - q2 * q2)
    tingir(s, t.borracha, 0.12 + 0.22 * roda + 0.16 * paraALuz + pincelada(aoLongo * 3, deTraves * 2, p) * 0.3)
    sujar(s, ESCURO_DA_FORJA, 0.25 * passoSuave(-0.1, 0.4, ruido(aoLongo * 0.6 + p.sv, 3.3)))
  }, { bisel: r * 0.6, contorno: 0.32, semente, projeta: projetada(2.2, 0.36, 1) })
  if (desfia === 'nada') return
  // A ponta partida: a borracha queimada e os fios de cobre abertos em leque.
  const [i0, i1] = desfia === 'fim' ? [n - 1, n - 2] : [0, 1]
  const [ex, ey] = naVista[i0]
  const [rx, ry] = [ex - naVista[i1][0], ey - naVista[i1][1]]
  const lr = modulo(rx, ry) || 1
  const fios: Forma[] = []
  for (let i = 0; i < 6; i += 1) {
    const abre = (hash(i, 1, semente) - 0.5) * 1.5
    const [c, sn] = [Math.cos(abre), Math.sin(abre)]
    const [ux, uy] = [(rx * c - ry * sn) / lr, (rx * sn + ry * c) / lr]
    const comprido = 3 + 4.5 * hash(i, 2, semente)
    const [ox, oy] = [ex - uy * (hash(i, 3, semente) - 0.5) * r, ey + ux * (hash(i, 3, semente) - 0.5) * r]
    fios.push(capsula(ox, oy, ox + ux * comprido, oy + uy * comprido, 0.55))
  }
  por(q, elipse(ex, ey, r * 0.95, r * 0.95), (X, Y, s, p) => {
    tingir(s, t.ferro, 0.05 + batida(X * 3, Y * 3, p) * 0.3)
    sujar(s, FULIGEM, 0.6)
  }, { bisel: 1, contorno: 0.3, semente: semente + 5 })
  fios.forEach((fio, i) => por(q, fio, (_X, _Y, s) => tingir(s, t.cobre, 0.3 + 0.1 * hash(i, 4, semente)), { bisel: 0.4, contorno: 0.3, semente: semente + 6 + i, projeta: projetada(0.8, 0.3, 0.4) }))
}

/** A fuligem em leque na sapata, à direita, saindo do comutador (só no queimado). */
function porAFuligem(q: Praca, semente: number): void {
  const z = SAPATA.alto + 0.2
  const leque = [0, 1, 2, 3, 4, 5, 6].map((i): Ponto => {
    const ang = LEQUE.rumo - LEQUE.abre + (i * 2 * LEQUE.abre) / 6
    const ao = Math.max(-TAMBOR.de - 8, Math.min(SAPATA.ao[1] - 1, LEQUE.ao + LEQUE.raio * Math.cos(ang)))
    const a = Math.max(SAPATA.a[0] + 1, Math.min(SAPATA.a[1] - 1, LEQUE.raio * Math.sin(ang)))
    return aparece(q.olhar, lugar(q, ao, a, z))
  })
  por(q, poligono([aparece(q.olhar, lugar(q, LEQUE.ao, 0, z)), ...leque]), deitada(q, z, (x, y, _z, s, p) => {
    tingir(s, ESCALA_DA_FULIGEM, 0.2)
    s[5] = 0.86 * fuligemEmLeque(x, y, p) * (x < SAPATA.ao[1] ? 1 : 0)
  }), { contorno: 0, semente })
}

const ESCALA_DA_FULIGEM: EscalaDeTons = tonsDe(FULIGEM, [1, 1, 1], 0.3)

// ---------- a peça ----------

/** O conjunto, na ordem em que cada vista o empilha: de longe para perto na 3/4, de baixo para cima na de cima. */
function porOConjunto(q: Praca, t: Tintas, estado: EstadoDoDinamo, sobra: number, parte: Parte): void {
  if (parte === 'gira') {
    porORotor(q, t, estado, 91000)
    return
  }
  const cabos = caminhosDosCabos(estado, sobra)
  const doQuadro = (): void => {
    cabos.slice(2).forEach(({ caminho, desfia }, i) => porOCabo(q, t, caminho, desfia, 90700 + i * 20))
    porOQuadro(q, t, estado, 90600)
  }
  const daDireita = (): void => {
    porOComutador(q, t, estado, 90500)
    cabos.slice(0, 2).forEach(({ caminho, desfia }, i) => porOCabo(q, t, caminho, desfia, 90800 + i * 20))
  }
  const doMeio = (): void => {
    porOTambor(q, t, 90100)
    if (estado === 'queimado') {
      porOVerniz(q, t, 90300)
      porAFuligemDaPonta(q, 90320)
    }
    porAPlaca(q, t, estado, 90350)
    porAJanela(q, t, estado, 90400)
    if (parte === 'inteira') porORotor(q, t, estado, 91000)
  }
  porASapata(q, t, 90000)
  if (estado === 'queimado') porAFuligem(q, 90050)
  porOsBercos(q, t, 90060)
  if (q.olhar === 0) {
    doQuadro()
    porOEixo(q, t, sobra, 90200)
    daDireita()
    doMeio()
    return
  }
  // Na 3/4, cada grupo pela fundura do pé dele (o que fica mais para cima na tela vai antes).
  const fundura = (ao: number, a: number): number => lugar(q, ao, a, 0)[1]
  const grupos: { readonly y: number; readonly por: () => void }[] = [
    { y: fundura(-150, 0), por: () => porOEixo(q, t, sobra, 90200) },
    { y: fundura(0, 0), por: doMeio },
    { y: fundura(-TAMBOR.de + 18, 0), por: daDireita },
    { y: fundura((QUADRO.ao[0] + QUADRO.ao[1]) / 2, (QUADRO.a[0] + QUADRO.a[1]) / 2) + 0.5, por: doQuadro },
  ]
  const { deTraves } = ladosDaTela(q)
  if (deTraves) {
    // De través o eixo, o tambor e o comutador estão na mesma fundura: só o quadro troca de lado.
    const quadro = grupos[3]
    if (quadro.y < 0) quadro.por()
    grupos[0].por()
    grupos[1].por()
    grupos[2].por()
    if (quadro.y >= 0) quadro.por()
    return
  }
  ;[...grupos].sort((x, y) => x.y - y.y).forEach((g) => g.por())
}

/** O retângulo arrastado do pé até a altura `z`, para onde a sombra cai. */
function arrastado([x0, y0, x1, y1]: Caixa, z: number): Forma {
  const [dx, dy] = [SOMBRA_X * z, SOMBRA_Y * z]
  return poligono([[x0, y0], [x1, y0], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x0 + dx, y1 + dy], [x0, y1]])
}

/** As sombras no chão: a sapata, o tambor alto, o eixo, o comutador, a caixa do quadro e os cabos no chão. */
function sombrasDoDinamo(p: Planta, k: number, estado: EstadoDoDinamo, sobra: number, parte: Parte): Sombra[] {
  if (parte === 'gira') return []
  const sombras: Sombra[] = []
  const [x0, y0, x1, y1] = naPlanta(p, SAPATA.ao, SAPATA.a)
  sombras.push(contato(naEscala(caixa(x0 - 1, y0 - 1, x1 + 1, y1 + 1, 2), k), 0.46))
  const tambor = naPlanta(p, [TAMBOR.de + 6, -TAMBOR.de - 6], [-TAMBOR.raio + 8, TAMBOR.raio - 8])
  sombras.push({ forma: naEscala(arrastado(tambor, 150), k), z: 0, suave: 9 * k, forca: 0.34 })
  const perfil = perfilDoEixo(sobra).flatMap((g): [number, number][] => [[g.de, g.r0], [g.ate, g.r1]])
  sombras.push({ forma: naEscala(sombraDoEixo(eixoDaEsquerda(p, 0), perfil), k), z: 0, suave: 6 * k, forca: 0.22 })
  const [c0, c1, r0, r1] = COMUTADOR.cubo
  const [m0, m1, m2, m3] = COMUTADOR.tampa
  sombras.push({ forma: naEscala(sombraDoEixo(eixoDaDireita(p, 0), [[c0, r0], [c1, r1], [c1, COMUTADOR.anel[2]], [m0, COMUTADOR.anel[2]], [m0, m2], [m1, m3]]), k), z: 0, suave: 3 * k, forca: 0.3 })
  const quadro = naPlanta(p, QUADRO.ao, QUADRO.a)
  sombras.push({ forma: naEscala(arrastado(quadro, QUADRO.alto), k), z: 0, suave: 2.5 * k, forca: 0.3 })
  for (const { caminho } of caminhosDosCabos(estado, sobra)) {
    const noChao = curva(caminho).filter(([, , z]) => z <= CABO + 1)
    if (noChao.length < 2) continue
    const chao = noChao.map(([ao, a]): Ponto => {
      const [x, y] = lugar(p, ao, a, 0)
      return [x + 0.8, y + 0.7]
    })
    sombras.push(contato(naEscala(cadeia(chao, CABO + 0.6), k), 0.42))
  }
  return sombras
}

/** O dínamo inteiro (ou só uma das partes do que gira) no estado pedido. */
function dinamoNo(estado: EstadoDoDinamo, parte: Parte): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w / LARGURA, c.h / ALTURA)
    const sobra = Math.max(0, c.w / k - LARGURA)
    const ferro = tonsDoMetal(materialDaPeca('ferro').rgb)
    const tinta = tintaVelha(c.m.carcaca.rgb)
    const t: Tintas = {
      carcaca: { tons: tintaDoCostado(c.m.carcaca.rgb), brilho: 0.74, ferrugem: 0.4, mossas: MOSSAS_DO_TAMBOR },
      tinta,
      cobre: tonsDoMetal(c.m.bobinas.rgb),
      ferro,
      ferroVelho: { tons: ferro, brilho: 0.75, ferrugem: 0.35 },
      latao: tonsDoMetal(materialDaPeca('latao').rgb),
      ardosia: tonsDe(ARDOSIA, [0.96, 0.98, 1], 0.4),
      borracha: tonsDe(BORRACHA, [1, 1, 1], 0.4),
      aviso: tonsDe(AMARELO_DO_AVISO, [1, 0.97, 0.9], 0.3),
      preto: tonsDe(PRETO_DO_AVISO, [1, 1, 1], 0.4),
      verniz: tonsDe(VERNIZ, [1, 0.94, 0.86], 0.3),
    }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: 0 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          porOConjunto({ ...planta, k, pecas, olhar }, t, estado, sobra, parte)
          return pecas
        },
        sombras: sombrasDoDinamo(planta, k, estado, sobra, parte),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

/** O dínamo inteiro em cada versão (a das versões usa esta). */
export function dinamoGiganteNo(estado: EstadoDoDinamo): MontarMovel {
  return dinamoNo(estado, 'inteira')
}

export const montarDinamoGigante: MontarMovel = dinamoNo('girando', 'inteira')
/** Na `girando`: a parte fixa (tudo menos o rotor) e o rotor que gira por cima, sem sombra no chão. */
export const montarDinamoGiganteFixo: MontarMovel = dinamoNo('girando', 'fixa')
export const montarDinamoGiganteQueMexe: MontarMovel = dinamoNo('girando', 'gira')
/** O rotor dá uma volta a cada 1,5 s em volta do meio da pegada, onde fica a janela. */
export const ANIMACAO_DO_DINAMO_GIGANTE: AnimacaoDoMovel = { animador: 'girar', pivo: { x: 0.5, y: 0.5 }, periodoMs: VOLTA_MS }
