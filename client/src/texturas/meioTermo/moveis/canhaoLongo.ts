/**
 * CANHÃO LONGO (14/12/2026, as peças de torre militar em ruína). Um cano de ferro fino de sete casas, a boca para a
 * direita e para o alto: três camisas de aço enfiadas uma na outra, cada vez mais finas, e oito cintas de cobre batido a
 * distâncias que aumentam rumo à boca. Atrás, a culatra cilíndrica com a porta em cima, a alavanca e o contrapeso
 * redondo; dois tirantes de aço em V saem dela e seguram o cano pelo meio. Tudo assenta num berço baixo de duas chapas.
 *
 * VERSÕES: `pronto` (a primeira, aqui) e `quebrado` (`versoes/canhaoLongoVersoes.ts`): o último terço dobrou para baixo e
 * um pouco para o lado, a dobra enrugou e rasgou, a ponta rachou e abriu, e o tirante do lado da dobra arrebentou. As duas
 * saem de `canhaoLongoNo`. MATERIAIS: `cano` (o ferro da culatra e do cano) e `cintas` (o cobre); o berço é sempre de ferro
 * e os tirantes, de aço.
 *
 * ESCALA: o desenho é feito em 448 x 56 (8 x 1 casas). Ele acompanha a altura da pegada, e o comprimento que sobra ou
 * falta vai para o CANO, com as cintas redistribuídas na mesma proporção; a culatra guarda a forma. O cano encurta no
 * máximo uma casa: daí para baixo quem encolhe é a peça inteira.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): de cima, a boca abre numa fatia
 * escura; na 3/4 o cano sobe quase duas casas rumo a ela. A peça lê `c.giro` e `c.vista`. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { caixa, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Sombra } from './motor'
import { aparece, bola, doEixoNaTela, escalar, ladosDaTela, lugar, naPlanta, noEspaco, novoEixo, NO_TORNO, olharOTronco, porAFace, porAFrente, porOFuro, porOParafuso, porOsRebites, porOTampo, porOTorneado, projetada, rumo, silhuetaDoCorpo, sombraDoCorpo, sombraDoEixo, tomDoTorno, tonsDoMetal, tronco, type DeAte, type Eixo, type Gomo, type Metal, type Mossa, type NoAr, type PinturaDaChapa, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, uniaoDe, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 448
const ALTURA = 56
/** Quanto o cano pode encurtar para a peça encher uma pegada mais curta que a dela. */
const ENCURTA = 56

/** Quanto o cano aponta para cima: o seno, e quanto dele fica deitado. */
const SOBE = 0.25
const DEITA = Math.sqrt(1 - SOBE * SOBE)
/** Onde a culatra acaba e o cano começa. Todo comprimento (`s`) se conta daqui: para trás a culatra, para a frente o cano. */
const EMENDA = { ao: -143, z: 41 } as const
const COMPRIMENTO = 376
const ALMA = 5.6

/** A culatra, de trás para a frente: a porca, o contrapeso redondo, o pescoço, a tampa, as duas abas, o corpo e a gola. */
const CULATRA: readonly Gomo[] = [
  { de: -82, ate: -79, r0: 4.6, r1: 5.4 },
  { de: -79.5, ate: -76.5, r0: 9, r1: 13.4 },
  { de: -76.5, ate: -73.5, r0: 13.4, r1: 15.8 },
  { de: -73.5, ate: -67.5, r0: 16.8, r1: 16.8, anel: true },
  { de: -67.5, ate: -64, r0: 15.8, r1: 12.6 },
  { de: -64.5, ate: -58, r0: 7.6, r1: 8.6 },
  { de: -59, ate: -55, r0: 14.6, r1: 21.4 },
  { de: -55.5, ate: -47, r0: 25.2, r1: 25.2, anel: true },
  { de: -47.5, ate: -8.5, r0: 23.2, r1: 23.2, costura: 1.2 },
  { de: -9, ate: 0, r0: 25.2, r1: 25.2, anel: true },
  { de: -0.5, ate: 7, r0: 19.6, r1: 17.2 },
]

/** As cintas, da culatra para a boca: o meio, a largura e os parafusos (o ângulo de cada um, a contar do alto). */
const CINTAS: readonly { readonly em: number; readonly largura: number; readonly parafusos: readonly number[] }[] = [
  { em: 17, largura: 10.5, parafusos: [-0.95, 0.2, 1.25] },
  { em: 39, largura: 9.5, parafusos: [-0.7, 0.5] },
  { em: 65, largura: 10, parafusos: [-1.1, 0.05, 1.1] },
  { em: 97, largura: 8.5, parafusos: [-0.4, 0.85] },
  { em: 138, largura: 8, parafusos: [-0.85, 0.35] },
  { em: 190, largura: 10, parafusos: [-0.5, 0.4] },
  { em: 254, largura: 7.5, parafusos: [-0.75, 0.6] },
  { em: 334, largura: 7, parafusos: [-0.3, 1] },
]
/** Quanto a cinta sai do cano. */
const SAI_A_CINTA = 2.1
/** A cinta em que os tirantes se prendem: a do meio do cano. */
const DOS_TIRANTES = 5
/** As três camisas do cano: até onde cada uma vai (a última acaba na boca) e o raio nas duas pontas. */
const CAMISAS: readonly { readonly ate: number; readonly r0: number; readonly r1: number }[] = [
  { ate: 65, r0: 15.4, r1: 14.8 },
  { ate: 190, r0: 13.7, r1: 12.3 },
  { ate: COMPRIMENTO, r0: 11.2, r1: 8.4 },
]
/** A boca: onde o cano engrossa, onde começa o anel e o raio dele. */
const BOCA = { engrossa: 350, anel: 361, raio: 10.6 } as const

/** Amassados de estilhaço: onde ao comprido, o ângulo a contar do alto e o raio. */
const MOSSAS: readonly Mossa[] = [[-30, -0.9, 3.4], [-20, 0.95, 2.6], [52, 0.3, 2.6], [116, -0.5, 3], [123, -0.2, 2], [166, 0.6, 2.4], [221, -0.1, 2.8], [300, 0.45, 2.2]]

/** Os tirantes: de onde saem na aba da frente (ao comprido, de través, para cima) e onde chegam, ao lado da cinta. */
const TIRANTE = { de: -4.5, deLado: 25, deAlto: 7, ateAlto: 2.4, raio: 1.7, esticador: 0.46, meioEsticador: 8 } as const

/** O berço: a chapa do chão e as duas chapas de pé (o perfil, `ao` e `z`), com o munhão da culatra no alto. */
const CHAO_DO_BERCO = { ao: [-211, -104], a: [-26.4, 26.4], z: 4 } as const
const CHAPA_DO_BERCO = { dentro: 19.4, fora: 24.4 } as const
const PERFIL_DO_BERCO: readonly Ponto[] = [[-205, 4], [-205, 10], [-183, 30], [-177, 35.5], [-152, 35.5], [-145, 31], [-110, 10], [-110, 4]]
const MUNHAO = { em: -24, raio: 8.4 } as const

/** O quebrado: onde o cano dobrou (logo depois da sétima cinta), o seno da descida da ponta e quanto ela entortou de lado (rad). */
const DOBRA = { em: 266, desce: 0.57, guina: 0.2 } as const
/** As rugas da dobra, como amassados (o ângulo a contar do alto, o raio e quanto recuam da dobra): a barriga fechou em pregas. */
const RUGAS: readonly (readonly [volta: number, raio: number, recua: number])[] = [[Math.PI, 4.6, 2.5], [2.25, 4.2, 4], [-2.3, 4, 1.5], [1.45, 3.6, 5.5], [-1.4, 3.4, 3.5], [0.15, 2.4, 6.5]]
/** A racha da ponta: em que ângulo do lombo (rad, a contar do alto rumo a quem vê na 3/4), quanto abre na boca (rad) e até onde volta (px). */
const RACHA = { volta: 0.5, abre: 0.8, comprida: 38, levanta: 1.8 } as const

type Estado = 'pronto' | 'quebrado'

// ---------- as cores ----------

/** O azinhavre do cobre velho, que fica nas beiras e do lado da sombra. */
const AZINHAVRE: Rgb = [0x66, 0x7a, 0x72]

interface Tintas {
  readonly cano: Metal
  readonly cobre: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly aco: Metal
}

// ---------- o referencial ----------

/** O cano com o comprimento que a pegada lhe dá: `para` leva uma distância do desenho para a da peça. */
interface Medidas {
  readonly comprimento: number
  para(s: number): number
}

function medidasCom(sobra: number): Medidas {
  const comprimento = COMPRIMENTO + sobra / DEITA
  const estica = comprimento / COMPRIMENTO
  return { comprimento, para: (s) => (s > 0 ? s * estica : s) }
}

/** O eixo do canhão, com o comprimento a contar da emenda. `guina` = quanto ele está torto para o lado (radianos). */
function eixoDoCanhao(p: Planta, olhar: Olhar, guina = 0): Eixo {
  return novoEixo(olhar, lugar(p, EMENDA.ao, 0, EMENDA.z), rumo(p, DEITA * Math.cos(guina), DEITA * Math.sin(guina), SOBE))
}

/** O raio do cano (sem as cintas) a `s` px do desenho. */
function raioDoCano(s: number): number {
  const i = CAMISAS.findIndex((c) => s <= c.ate)
  const camisa = CAMISAS[i < 0 ? CAMISAS.length - 1 : i]
  const de = i <= 0 ? 0 : CAMISAS[i - 1].ate
  return camisa.r0 + ((camisa.r1 - camisa.r0) * (s - de)) / (camisa.ate - de)
}

/** Uma cinta como gomo do torneado, no lugar dela na peça. */
function gomoDaCinta(med: Medidas, i: number): Gomo {
  const { em, largura } = CINTAS[i]
  const meio = med.para(em)
  const raio = raioDoCano(em) + SAI_A_CINTA
  return { de: meio - largura / 2, ate: meio + largura / 2, r0: raio, r1: raio, anel: true }
}

/** Quanto um pedaço entra por baixo do vizinho, para a emenda não abrir. */
const ENTRA = 0.5

/** O cano entre `de` e `ate` (px do desenho): um pedaço entre cada duas cintas, e as cintas. */
function pedacosDoCano(med: Medidas, de: number, ate: number): Gomo[] {
  const gomos: Gomo[] = []
  let onde = de
  const pedaco = (fim: number): void => {
    // O raio é o do meio para dentro: a ponta cai debaixo da cinta, que é onde uma camisa acaba e a outra começa.
    const meio = (onde + fim) / 2
    const inclina = (raioDoCano(meio + 2) - raioDoCano(meio - 2)) / 4
    const raio = raioDoCano(meio)
    if (fim - onde > 1) gomos.push({ de: med.para(onde) - ENTRA, ate: med.para(fim) + ENTRA, r0: raio - inclina * (meio - onde), r1: raio + inclina * (fim - meio) })
  }
  const estica = med.comprimento / COMPRIMENTO
  CINTAS.forEach(({ em, largura }, i) => {
    const meia = largura / 2 / estica
    if (em + meia <= de || em - meia >= ate) return
    pedaco(em - meia)
    gomos.push(gomoDaCinta(med, i))
    onde = em + meia
  })
  pedaco(ate)
  return gomos
}

// ---------- o cobre ----------

/** Quanto a ponta tem de estar virada para quem vê para o que vem depois dela contar. */
function cruzam([ax0, ay0, ax1, ay1]: Caixa, [bx0, by0, bx1, by1]: Caixa): boolean {
  return ax0 < bx1 && bx0 < ax1 && ay0 < by1 && by0 < ay1
}

/**
 * O cobre de uma cinta, por cima do ferro que `porOTorneado` já pôs no lugar dela (e que fez as sombras), menos onde o que
 * está mais perto de quem vê passa na frente. Cobre batido: facetas curtas do martelo, a quina gasta do lado da luz e o
 * azinhavre nas beiras.
 */
function porACinta(q: Praca, e: Eixo, g: Gomo, outros: readonly Gomo[], tons: EscalaDeTons, semente: number): void {
  const inteira = tronco(e, g.de, g.ate, g.r0, g.r1)
  const paraCa = e.D[0] < 0 ? -1 : 1
  const naFrente = outros.filter((o) => (o.de + o.ate - g.de - g.ate) * paraCa > 0).map((o) => tronco(e, o.de, o.ate, o.r0, o.r1)).filter((f) => cruzam(f.b, inteira.b))
  const tapa = naFrente.length === 0 ? null : uniaoDe(naFrente)
  const forma: Forma = tapa === null ? inteira : { b: inteira.b, d: (x, y) => Math.max(inteira.d(x, y), -tapa.d(x, y)) }
  const ver = olharOTronco(e, g.de, g.ate, g.r0, g.r1)
  const tomDe = tomDoTorno(e)
  const [ls] = e.luz
  const meia = (g.ate - g.de) / 2
  const daFace = (e.D[0] > 0 ? ls : -ls) > 0 ? 0.34 : 0.2
  por(
    q,
    forma,
    (X, Y, s, p) => {
      ver(X, Y)
      const { s: ao, l, u } = NO_TORNO
      if (NO_TORNO.face === 1) {
        tingir(s, tons, daFace + batida(l * 2, u * 2, p) * 0.6)
        return
      }
      const luz = tomDe(ruido(ao * 0.3 + p.su, 4.1) * 9)
      const emVolta = NO_TORNO.volta * g.r0
      const v = (ao - g.de) / meia - 1
      const paraALuz = ls < 0 ? -v : v
      const martelo = ruido(ao * 0.42 + p.su, emVolta * 0.3 + p.sv)
      let t = 0.13 + 0.66 * luz + batida(ao * 2.1, emVolta * 1.7, p) * 0.7 + martelo * 0.14 * (0.4 + luz)
      t += 0.2 * passoSuave(0.5, 0.86, paraALuz) * (0.35 + t) - 0.2 * passoSuave(0.5, 0.95, -paraALuz)
      tingir(s, tons, t)
      const beira = passoSuave(0.4, 1, Math.abs(v))
      sujar(s, AZINHAVRE, 0.42 * passoSuave(0.05, 0.4, ruido(ao * 0.22 + p.sv, emVolta * 0.17 + p.su) + beira * 0.3 - luz * 0.35))
    },
    { bisel: 0.9, contorno: 0.34, semente },
  )
}

// ---------- o que vai por cima da culatra ----------

/** Um retângulo de cantos redondos assentado no lombo do torneado: entre dois `s` e duas voltas (px ao longo da chapa). */
function noLombo(e: Eixo, [s0, s1]: DeAte, raio: number, [v0, v1]: DeAte, canto: number): Forma {
  const corpo = tronco(e, s0, s1, raio, raio)
  const ver = olharOTronco(e, s0, s1, raio, raio)
  const [sm, meioS, vm, meioV] = [(s0 + s1) / 2, (s1 - s0) / 2 - canto, (v0 + v1) / 2, (v1 - v0) / 2 - canto]
  return {
    b: corpo.b,
    d(x, y) {
      const fora = corpo.d(x, y)
      if (fora > 1.5) return fora
      ver(x, y)
      const ds = Math.abs(NO_TORNO.s - sm) - meioS
      const dv = Math.abs(Math.atan2(NO_TORNO.l, NO_TORNO.u) * raio - vm) - meioV
      const dentro = ds > dv ? ds : dv
      const noCanto = ds > 0 && dv > 0 ? modulo(ds, dv) : dentro
      return Math.max(fora, noCanto - canto)
    },
  }
}

/** A pintura de uma chapa curva assentada no torneado. */
function chapaCurva(e: Eixo, [s0, s1]: DeAte, raio: number, tons: EscalaDeTons, brilho: number): Pintura {
  const ver = olharOTronco(e, s0, s1, raio, raio)
  const tomDe = tomDoTorno(e)
  return (X, Y, s, p) => {
    ver(X, Y)
    const { s: ao } = NO_TORNO
    const luz = tomDe(ruido(ao * 0.05 + p.su, 2.7) * 8)
    const emVolta = NO_TORNO.volta * raio
    tingir(s, tons, 0.07 + brilho * luz + batida(ao * 1.5, emVolta * 1.5, p) * 0.9)
    sujar(s, FERRUGEM, 0.4 * escorrido(ao * 1.7, Math.abs(emVolta) * 1.3, 0.44, p))
  }
}

/** A porta por onde a bala entra, em cima da culatra: a chapa grossa, o trinco atravessado e os parafusos dos cantos. */
function porAPorta(q: Praca, e: Eixo, { cano }: Tintas, semente: number): void {
  const aoLongo: DeAte = [-41, -15]
  const raio = 25
  const forma = noLombo(e, aoLongo, raio, [-13.4, 13.4], 3)
  por(q, forma, chapaCurva(e, aoLongo, raio, cano.tons, cano.brilho * 0.94), { bisel: 1.3, contorno: 0.42, semente, projeta: projetada(2.2, 0.42, 1) })
  for (const [s, volta] of [[-37.6, -0.4], [-37.6, 0.4], [-18.4, -0.4], [-18.4, 0.4]] as const) porOsRebites(q, e, s, raio + 0.4, [volta], 1.7, cano.tons, semente + 2)
  // O trinco: uma barra redonda deitada de través, presa em dois olhais.
  const barra = novoEixo(q.olhar, noEspaco(e, -28, -11, raio + 1.4), e.L)
  porOTorneado(q, barra, [{ de: 0, ate: 3.6, r0: 2.7, r1: 2.7 }, { de: 3, ate: 19, r0: 1.7, r1: 1.7 }, { de: 18.4, ate: 22, r0: 2.7, r1: 2.7 }], { ...cano, ferrugem: 0, mossas: undefined, fogo: undefined }, semente + 6, { altura: 3, forca: 0.44 })
}

/** A alavanca da culatra, do lado direito de quem aponta: o braço que sai da tampa e o punho redondo. */
function porAAlavanca(q: Praca, e: Eixo, { cano }: Tintas, semente: number): void {
  const pe = noEspaco(e, -58, 9, 11)
  const ponta = noEspaco(e, -68, 20.6, 22)
  const braco = novoEixo(q.olhar, pe, [ponta[0] - pe[0], ponta[1] - pe[1], ponta[2] - pe[2]])
  const comprido = Math.hypot(ponta[0] - pe[0], ponta[1] - pe[1], ponta[2] - pe[2])
  porOTorneado(q, braco, [{ de: 0, ate: 4, r0: 3, r1: 2.4 }, { de: 3.5, ate: comprido, r0: 1.7, r1: 1.5 }], { ...cano, ferrugem: 0, mossas: undefined, fogo: undefined }, semente, { altura: 8, forca: 0.34 })
  const [x, y] = aparece(q.olhar, ponta)
  por(q, bola(q.olhar, ponta, 3.2), (X, Y, s) => tingir(s, cano.tons, 0.3 - ((X - x) * 0.5 + (Y - y) * 0.34) * 0.06 + 0.4 * passoSuave(2, 0.3, modulo(X - x + 1, Y - y + 1))), { bisel: 1.8, contorno: 0.34, semente: semente + 5, projeta: projetada(8, 0.34, 2) })
}

// ---------- os tirantes ----------

/** De onde a onde vai o tirante de um lado. */
function pontasDoTirante(e: Eixo, med: Medidas, lado: 1 | -1): readonly [Vetor, Vetor] {
  const cinta = gomoDaCinta(med, DOS_TIRANTES)
  return [noEspaco(e, TIRANTE.de, lado * TIRANTE.deLado, TIRANTE.deAlto), noEspaco(e, (cinta.de + cinta.ate) / 2, lado * (cinta.r0 + 1.6), TIRANTE.ateAlto)]
}

/** Um tirante de aço, da aba da culatra à cinta do meio, com o esticador. `inteiro` = não arrebentou. */
function porOTirante(q: Praca, e: Eixo, med: Medidas, lado: 1 | -1, inteiro: boolean, { aco, ferro }: Tintas, semente: number): void {
  const [de, ate] = pontasDoTirante(e, med, lado)
  const para: Vetor = [ate[0] - de[0], ate[1] - de[1], ate[2] - de[2]]
  const comprido = Math.hypot(...para)
  const fio = novoEixo(q.olhar, de, para)
  const meio = comprido * TIRANTE.esticador
  const { raio, meioEsticador } = TIRANTE
  const acaba = inteiro ? comprido : meio + meioEsticador + comprido * 0.09
  const gomos: Gomo[] = [
    { de: 0, ate: meio - meioEsticador + 0.5, r0: raio, r1: raio },
    { de: meio - meioEsticador, ate: meio - meioEsticador + 3, r0: 2.5, r1: 3 },
    { de: meio - meioEsticador + 2.6, ate: meio + meioEsticador - 2.6, r0: 3.1, r1: 3.1, anel: true },
    { de: meio + meioEsticador - 3, ate: meio + meioEsticador, r0: 3, r1: 2.5 },
    { de: meio + meioEsticador - 0.5, ate: acaba, r0: raio, r1: inteiro ? raio : 1.2 },
  ]
  porOTorneado(q, fio, gomos, aco, semente, { altura: 13, forca: 0.36 })
  if (!inteiro) {
    // O resto ficou pendurado na cinta, dobrado para fora.
    const resto = novoEixo(q.olhar, ate, [-para[0] * 0.9 + e.L[0] * lado * comprido * 0.2, -para[1] * 0.9 + e.L[1] * lado * comprido * 0.2, -para[2] - comprido * 0.34])
    porOTorneado(q, resto, [{ de: 0, ate: 21, r0: raio, r1: 1.1 }], aco, semente + 8, { altura: 10, forca: 0.3 })
  }
  // Os dois olhais: o da aba e o da cinta.
  const orelha = (em: number, deLado: number, alto: number, ao: number, s: number): void => {
    const eixo = novoEixo(q.olhar, noEspaco(e, ao, lado * (deLado - 2.6), alto), [e.L[0] * lado, e.L[1] * lado, e.L[2] * lado])
    porOTorneado(q, eixo, [{ de: 0, ate: 4.4, r0: em, r1: em }, { de: 4, ate: 5, r0: em * 0.6, r1: em * 0.5 }], { tons: ferro, brilho: 0.84, ferrugem: 0.2 }, s, { altura: 2, forca: 0.34 })
  }
  const cinta = gomoDaCinta(med, DOS_TIRANTES)
  orelha(3.6, TIRANTE.deLado - 0.4, TIRANTE.deAlto, TIRANTE.de, semente + 12)
  orelha(2.9, cinta.r0 + 1.4, TIRANTE.ateAlto, (cinta.de + cinta.ate) / 2, semente + 16)
}

// ---------- o berço ----------

/** Uma chapa grossa de pé ao comprido da peça: o perfil (`ao`, `z`), sem reentrância, entre os dois `a`. */
function porAChapaDePe(q: Praca, perfil: readonly Ponto[], [a0, a1]: DeAte, tons: EscalaDeTons, semente: number): void {
  const n = perfil.length
  const meio = perfil.reduce<Ponto>(([x, z], p) => [x + p[0] / n, z + p[1] / n], [0, 0])
  const dentro: Vetor = [meio[0], (a0 + a1) / 2, meio[1]]
  const noLado = (a: number): Vetor[] => perfil.map(([ao, z]): Vetor => [ao, a, z])
  por(q, silhuetaDoCorpo(q, [...noLado(a0), ...noLado(a1)]), (_X, _Y, s) => tingir(s, tons, 0.08), { contorno: 0.34, semente, projeta: projetada(7, 0.36, 2.4) })
  const beiras = perfil.map((de, i): Vetor[] => {
    const para = perfil[(i + 1) % n]
    return [[de[0], a0, de[1]], [para[0], a0, para[1]], [para[0], a1, para[1]], [de[0], a1, de[1]]]
  })
  const pintura: PinturaDaChapa = (ao, a, z, luz, s, p) => {
    tingir(s, tons, luz * 0.94 + batida(ao * 1.4, (z + a) * 1.4, p) - 0.07 * passoSuave(9, 3, z))
    sujar(s, FERRUGEM, 0.55 * escorrido(ao * 1.5, 40 - z, 0.26 + 0.3 * passoSuave(14, 4, z), p))
  }
  ;[noLado(a0), noLado(a1), ...beiras].forEach((face, i) => porAFace(q, face, dentro, pintura, { bisel: 0.9, contorno: 0.32, semente: semente + 1 + i }))
}

/** A chapa do chão, com os parafusos. */
function porOChaoDoBerco(q: Praca, { ferro }: Tintas, semente: number): void {
  const { ao, a, z } = CHAO_DO_BERCO
  porAFrente(q, ao, a, [0, z], (x, y, h, s, p) => tingir(s, ferro, 0.14 + batida((x + y) * 1.5, h * 2, p) * 0.7), { contorno: 0.34, semente })
  porOTampo(q, ao, a, z, (x, y, _z, s, p) => {
    tingir(s, ferro, 0.25 + batida(x * 1.3, y * 1.3, p))
    sujar(s, FERRUGEM, 0.5 * passoSuave(0.02, 0.2, ruido(x * 0.07 + p.su, y * 0.09 + p.sv) + 0.1 * passoSuave(6, 1, Math.min(x - ao[0], ao[1] - x, y - a[0], a[1] - y))))
  }, { bisel: 1, contorno: 0.32, semente: semente + 1 }, 3)
  for (const [x, y] of [[-207.4, -13], [-207.4, 13.6], [-107.6, -22.4], [-107.6, 0.4], [-107.8, 22.2]] as const) porOParafuso(q, [x, y, z], [0, 0, 1], 2, ferro, semente + 2)
}

/** Uma chapa do berço com o munhão da culatra no alto dela: o mancal, a ponta do pino e os parafusos da face. */
function porOLadoDoBerco(q: Praca, e: Eixo, lado: 1 | -1, { ferro }: Tintas, semente: number): void {
  const { dentro, fora } = CHAPA_DO_BERCO
  porAChapaDePe(q, PERFIL_DO_BERCO, lado > 0 ? [dentro, fora] : [-fora, -dentro], ferro, semente)
  for (const [ao, z] of [[-196, 10.6], [-173, 13], [-150, 13], [-124, 10.6]] as const) porOParafuso(q, [ao, lado * fora, z], [0, lado, 0], 2.1, ferro, semente + 12)
  const meio = noEspaco(e, MUNHAO.em, 0, 0)
  const pino = novoEixo(q.olhar, [meio[0] + e.L[0] * lado * 20.6, meio[1] + e.L[1] * lado * 20.6, meio[2]], [e.L[0] * lado, e.L[1] * lado, 0])
  porOTorneado(q, pino, [{ de: 0, ate: 5, r0: MUNHAO.raio, r1: MUNHAO.raio, anel: true }, { de: 4.6, ate: 7, r0: 5.2, r1: 4.8 }], { tons: ferro, brilho: 0.86, ferrugem: 0.3 }, semente + 14, { altura: 3, forca: 0.36 })
}

// ---------- o cano inteiro ----------

/** Quantos gomos vão, no máximo, num torneado só: a silhueta do cano inteiro fazia a conta de todos em cada ponto dela. */
const GOMOS_POR_TRECHO = 8

/**
 * O torneado em trechos de poucos gomos, cada um com a sua silhueta, do mais longe de quem vê para o mais perto. O corte cai
 * ao lado de um anel, do lado em que a sombra dele não precisa passar para o gomo vizinho (a luz vem do lado de `de` quando
 * `luz[0] < 0`: corte antes do anel; senão, depois dele).
 */
function porOTorneadoEmTrechos(q: Praca, e: Eixo, gomos: readonly Gomo[], m: Metal, semente: number, noAr: NoAr): void {
  const n = gomos.length
  const quantos = Math.ceil(n / GOMOS_POR_TRECHO)
  const serve = (i: number): boolean => (e.luz[0] < 0 ? gomos[i].anel === true : gomos[i - 1].anel === true)
  const cortes: number[] = []
  for (let k = 1; k < quantos; k += 1) {
    const alvo = Math.round((k * n) / quantos)
    const antes = cortes.length === 0 ? 0 : cortes[cortes.length - 1]
    const certo = [0, 1, -1, 2, -2].map((d) => alvo + d).find((i) => i > antes && i < n && serve(i))
    cortes.push(certo ?? alvo)
  }
  const trechos = [0, ...cortes].map((de, i) => gomos.slice(de, i < cortes.length ? cortes[i] : n))
  const fila = e.D[0] < 0 ? [...trechos.keys()].reverse() : [...trechos.keys()]
  for (const i of fila) porOTorneado(q, e, trechos[i], m, semente + i * 40, noAr)
}

/** Os dois gomos da boca: onde o cano engrossa e o anel. */
function gomosDaBoca(med: Medidas): Gomo[] {
  return [
    { de: med.para(BOCA.engrossa) - ENTRA, ate: med.para(BOCA.anel) + ENTRA, r0: raioDoCano(BOCA.engrossa), r1: BOCA.raio - 0.8 },
    { de: med.para(BOCA.anel), ate: med.comprimento, r0: BOCA.raio, r1: BOCA.raio - 0.3, anel: true },
  ]
}

/** A cinta `i` com o cobre e os parafusos, num eixo que começa `desloca` px depois da emenda. */
function porACintaInteira(q: Praca, e: Eixo, med: Medidas, i: number, gomos: readonly Gomo[], t: Tintas, desloca: number): void {
  const inteira = gomoDaCinta(med, i)
  const g: Gomo = { ...inteira, de: inteira.de - desloca, ate: inteira.ate - desloca }
  porACinta(q, e, g, gomos, t.cobre, 65200 + i)
  porOsRebites(q, e, med.para(CINTAS[i].em) - desloca, g.r0, CINTAS[i].parafusos, 1.5, t.cobre, 65220 + i * 4)
}

function porOCanoInteiro(q: Praca, t: Tintas, med: Medidas, estado: Estado): void {
  const e = eixoDoCanhao(q, q.olhar)
  if (estado === 'quebrado') {
    porOCanoQuebrado(q, t, med, e)
    return
  }
  const boca = med.comprimento
  const gomos: Gomo[] = [...CULATRA, ...pedacosDoCano(med, 6.5, BOCA.engrossa), ...gomosDaBoca(med)]
  const metal: Metal = { ...t.cano, fogo: { em: boca, alcance: 46, forca: 0.62 } }
  porOTorneadoEmTrechos(q, e, gomos, metal, 65100, { altura: 17, forca: 0.36 })
  porOFuro(q, e, boca, ALMA, metal.tons, 65180)
  CINTAS.forEach((_, i) => porACintaInteira(q, e, med, i, gomos, t, 0))
}

// ---------- o quebrado ----------

/** O eixo do pedaço que dobrou: nasce na dobra e desce rumo ao chão, torto para o lado `a` positivo da planta. */
function eixoDaPonta(p: Planta, olhar: Olhar, e: Eixo, med: Medidas): Eixo {
  const deita = Math.sqrt(1 - DOBRA.desce * DOBRA.desce)
  return novoEixo(olhar, noEspaco(e, med.para(DOBRA.em), 0, 0), rumo(p, deita * Math.cos(DOBRA.guina), deita * Math.sin(DOBRA.guina), -DOBRA.desce))
}

/** O raio de fora do cano perto da boca (px do desenho, sem esticar), com o anel. */
function raioPertoDaBoca(s: number): number {
  if (s >= BOCA.anel) return BOCA.raio
  if (s < BOCA.engrossa) return raioDoCano(s)
  const r0 = raioDoCano(BOCA.engrossa)
  return r0 + ((BOCA.raio - 0.8 - r0) * (s - BOCA.engrossa)) / (BOCA.anel - BOCA.engrossa)
}

/**
 * A racha da ponta: a fenda que abre na boca e fecha para trás, no lado do lombo que se vê nas duas vistas. Em volta, o lábio
 * levantado do ferro rasgado, que pega a luz; dentro, o escuro do cano.
 */
function porARacha(q: Praca, ponta: Eixo, med: Medidas, tons: EscalaDeTons, semente: number): void {
  const dobra = med.para(DOBRA.em)
  const n = 9
  const beira = (lado: 1 | -1, alarga: number): Ponto[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n
      const s = COMPRIMENTO - t * RACHA.comprida
      // A fenda não é reta: entorta um nada para cada lado, como o ferro rasga.
      const torce = 0.07 * Math.sin(t * 5.3 + 0.6)
      const v = RACHA.volta + torce + lado * ((RACHA.abre / 2) * Math.pow(1 - t, 1.6) + 0.012 + alarga * (1 - t * 0.5))
      // Os dois lábios abriram para fora, mais perto da boca.
      const r = raioPertoDaBoca(s) + 0.35 + RACHA.levanta * (1 - t) * (1 - t)
      return doEixoNaTela(ponta, med.para(s) - dobra, r * Math.sin(v), r * Math.cos(v))
    })
  const fenda = (alarga: number): Forma => poligono([...beira(-1, alarga), ...beira(1, alarga).reverse()])
  por(q, fenda(0.12), (X, Y, s, p) => tingir(s, tons, 0.5 + batida(X * 2.2, Y * 2.2, p) * 0.8), { bisel: 0.5, contorno: 0.3, semente })
  por(q, fenda(0), (X, Y, s, p) => tingir(s, tons, 0.015 + 0.06 * passoSuave(-0.1, 0.3, ruido(X * 0.4 + p.su, Y * 0.4 + p.sv))), { contorno: 0.5, semente: semente + 1 })
}

/** O ponto da bola de raio 1 que aparece em (a, b), a contar do centro dela na tela e em raios: de cima ou na 3/4. */
function naBola(olhar: Olhar, a: number, b: number): Vetor {
  if (olhar === 0) return [a, b, Math.sqrt(Math.max(0, 1 - a * a - b * b))]
  const z = (Math.sqrt(Math.max(0, 2 - 2 * a * a - b * b)) - b) / 2
  return [a, z + b, z]
}

/**
 * O joelho da dobra: o canto de fora entre os dois pedaços, que é a fatia da bola do raio do cano que fica depois da boca do
 * tronco e antes da boca da ponta. Ele esconde a tampa dos dois, e a luz passa de uma para a outra: a do tronco na beira
 * dele, a da ponta na beira dela. O lombo esticou e rasgou de través. As pregas da barriga são os amassados dos dois pedaços.
 */
function porOJoelho(q: Praca, e: Eixo, ponta: Eixo, metal: Metal, semente: number): void {
  const raio = raioDoCano(DOBRA.em) + 0.15
  const meio = novoEixo(q.olhar, ponta.de, [e.F[0] + ponta.F[0], e.F[1] + ponta.F[1], e.F[2] + ponta.F[2]])
  const [tomDoTronco, tomDaPonta] = [tomDoTorno(e), tomDoTorno(ponta)]
  const [cx, cy] = aparece(q.olhar, ponta.de)
  const inteira = bola(q.olhar, ponta.de, raio)
  const aqui = (x: number, y: number): Vetor => naBola(q.olhar, (x - cx) / raio, (y - cy) / raio)
  const fatia: Forma = {
    b: inteira.b,
    d(x, y) {
      const fora = inteira.d(x, y)
      if (fora > 1) return fora
      const n = aqui(x, y)
      return Math.max(fora, Math.max(-escalar(n, e.F), escalar(n, ponta.F)) * raio)
    },
  }
  /** A luz de um dos dois canos no ponto `n` da bola. */
  const luzNo = (eixo: Eixo, tomDe: (onda: number) => number, n: Vetor, onda: number): number => {
    NO_TORNO.l = escalar(n, eixo.L) * raio
    NO_TORNO.u = escalar(n, eixo.U) * raio
    return tomDe(onda)
  }
  por(
    q,
    fatia,
    (X, Y, s, p) => {
      const n = aqui(X, Y)
      const [deUm, deOutro] = [escalar(n, e.F), -escalar(n, ponta.F)]
      const passa = deUm / Math.max(1e-3, deUm + deOutro)
      const onda = ruido(p.su, 2.7) * 9
      const luz = luzNo(e, tomDoTronco, n, onda) * (1 - passa) + luzNo(ponta, tomDaPonta, n, onda) * passa
      const ao = escalar(n, meio.F) * raio
      const volta = Math.atan2(escalar(n, meio.L), escalar(n, meio.U))
      let t = 0.03 + metal.brilho * luz
      t += pincelada(ao * 1.3, volta * raio * 1.2, p) * (0.36 + t * 0.62)
      // O rasgo do lombo: um risco torto de través, só no alto, com a beira de cá acesa.
      const rasgo = ao + ruido(volta * 2.4 + p.sv, 1.3) * 2.2
      const noAlto = passoSuave(1.3, 0.5, Math.abs(volta))
      t -= noAlto * (0.34 * passoSuave(0.9, 0.2, Math.abs(rasgo)) - 0.12 * passoSuave(0.6, 1.4, rasgo) * passoSuave(2.4, 1.4, rasgo))
      tingir(s, metal.tons, t)
      sujar(s, FERRUGEM, 0.5 * noAlto * passoSuave(2.2, 0.4, Math.abs(rasgo)))
    },
    { contorno: 0.22, semente },
  )
}

/**
 * O cano quebrado: o tronco (culatra e os dois primeiros terços) no eixo de sempre, e a ponta noutro eixo, que nasce na dobra.
 * Os dois acabam na dobra; quem fica mais longe de quem vê vai primeiro, e o joelho fecha o canto por cima.
 */
function porOCanoQuebrado(q: Praca, t: Tintas, med: Medidas, e: Eixo): void {
  const ponta = eixoDaPonta(q, q.olhar, e, med)
  const dobra = med.para(DOBRA.em)
  const fim = med.comprimento - dobra
  const doTronco: Gomo[] = [...CULATRA, ...pedacosDoCano(med, 6.5, DOBRA.em)]
  const daPonta: Gomo[] = [...pedacosDoCano(med, DOBRA.em, BOCA.engrossa), ...gomosDaBoca(med)].map((g) => ({ ...g, de: g.de - dobra, ate: g.ate - dobra }))
  const metalDoTronco: Metal = { ...t.cano, mossas: [...MOSSAS.filter(([em]) => em < DOBRA.em - 12), ...RUGAS.map(([volta, raio, recua]): Mossa => [dobra - recua - 5, volta - 0.3, raio * 0.85])] }
  const metalDaPonta: Metal = {
    ...t.cano,
    mossas: [...MOSSAS.filter(([em]) => em > DOBRA.em + 12).map(([em, volta, raio]): Mossa => [em - DOBRA.em, volta, raio]), ...RUGAS.map(([volta, raio, recua]): Mossa => [recua + 1, volta + 0.4, raio * 0.9])],
    fogo: { em: fim, alcance: 46, forca: 0.62 },
  }
  const porOTronco = (): void => {
    porOTorneadoEmTrechos(q, e, doTronco, metalDoTronco, 65100, { altura: 17, forca: 0.36 })
    CINTAS.forEach((c, i) => {
      if (c.em < DOBRA.em) porACintaInteira(q, e, med, i, doTronco, t, 0)
    })
  }
  const porAPonta = (): void => {
    porOTorneadoEmTrechos(q, ponta, daPonta, metalDaPonta, 65140, { altura: 14, forca: 0.34 })
    porOFuro(q, ponta, fim, ALMA, metalDaPonta.tons, 65180)
    CINTAS.forEach((c, i) => {
      if (c.em > DOBRA.em) porACintaInteira(q, ponta, med, i, daPonta, t, dobra)
    })
    porARacha(q, ponta, med, t.cano.tons, 65190)
  }
  const visto: Vetor = [0, q.olhar, 1]
  if (escalar(ponta.F, visto) < -escalar(e.F, visto)) {
    porAPonta()
    porOTronco()
  } else {
    porOTronco()
    porAPonta()
  }
  porOJoelho(q, e, ponta, metalDoTronco, 65170)
}

/** Os rebites das duas abas da culatra. Falta um na de trás. */
function porOsRebitesDaCulatra(q: Praca, e: Eixo, tons: EscalaDeTons): void {
  porOsRebites(q, e, -51.2, 25.2, [-2.1, -1.45, -0.8, -0.15, 1.15, 1.8], 1.9, tons, 65260)
  porOsRebites(q, e, -4.4, 25.2, [-2.2, -1.1, -0.45, 0.3, 1, 2.1], 1.9, tons, 65270)
}

// ---------- a peça ----------

/** O canhão na ordem em que cada vista o empilha. No quebrado, o tirante do lado `a` positivo arrebentou. */
function porOConjunto(q: Praca, t: Tintas, med: Medidas, estado: Estado): void {
  const { deTraves, sul } = ladosDaTela(q)
  const norte: 1 | -1 = sul === 1 ? -1 : 1
  const e = eixoDoCanhao(q, q.olhar)
  const tirante = (lado: 1 | -1): void => porOTirante(q, e, med, lado, !(estado === 'quebrado' && lado === 1), t, 65300 + (lado + 1) * 20)
  const lado = (qual: 1 | -1): void => porOLadoDoBerco(q, e, qual, t, 65400 + (qual + 1) * 20)
  porOChaoDoBerco(q, t, 65480)
  lado(norte)
  const deTras = q.olhar === 1 && (deTraves || q.uy < 0)
  if (!(q.olhar === 1 && deTraves)) lado(sul)
  if (deTras) tirante(norte)
  if (deTras && !deTraves) tirante(sul)
  porOCanoInteiro(q, t, med, estado)
  porOsRebitesDaCulatra(q, e, t.cano.tons)
  porAPorta(q, e, t, 65500)
  porAAlavanca(q, e, t, 65530)
  if (q.olhar === 1 && deTraves) lado(sul)
  if (!deTras) tirante(norte)
  if (!deTras || deTraves) tirante(sul)
}

/**
 * As sombras no chão: o berço, a culatra e o cano, que se afasta dela e se esfuma rumo à boca. No quebrado, a ponta que
 * desceu faz a dela mais perto e mais firme.
 */
function sombrasDoCanhao(p: Planta, k: number, med: Medidas, estado: Estado): Sombra[] {
  const e = eixoDoCanhao(p, 0)
  const { ao, a } = CHAO_DO_BERCO
  const berco = caixa(...naPlanta(p, ao, a), 3)
  const corpo = sombraDoCorpo(p, [[-211, -26, 0], [-211, 26, 0], [-104, -26, 0], [-104, 26, 0], [-190, 25, 40], [-190, -25, 40], [-146, 25, 46], [-146, -25, 46]])
  const de = (eixo: Eixo, desloca: number, s0: number, s1: number, suave: number, forca: number): Sombra => {
    const n = 6
    const perfil = Array.from({ length: n + 1 }, (_, i): Ponto => {
      const s = s0 + ((s1 - s0) * i) / n
      return [med.para(s) - desloca, (s > BOCA.engrossa ? raioPertoDaBoca(s) : raioDoCano(s)) + 1]
    })
    return { forma: naEscala(sombraDoEixo(eixo, perfil), k), z: 0, suave: suave * k, forca }
  }
  // O cano sobe e a sombra dele desbota: em trechos que se encavalam, cada um um pouco mais fraco e mais mole que o de
  // trás, para a sombra clarear sem degrau (com três trechos o degrau aparecia de perto).
  const desbota = (ate: number, [f0, f1]: DeAte, [m0, m1]: DeAte, trechos: number): Sombra[] =>
    Array.from({ length: trechos }, (_, i) => {
      const passo = (ate - 0.1) / trechos
      const t = i / (trechos - 1)
      const mole = m0 + (m1 - m0) * t
      return de(e, 0, 0.1 + passo * i, Math.min(ate, 0.1 + passo * (i + 1) + 2 * mole), mole, f0 + (f1 - f0) * t)
    })
  const comuns = [
    contato(naEscala(berco, k), 0.46),
    { forma: naEscala(corpo, k), z: 0, suave: 3 * k, forca: 0.38 },
    { forma: naEscala(sombraDoEixo(e, [[-80, 12], [-74, 16], [-66, 16], [-58, 22], [-54, 25], [0, 25], [8, 17]]), k), z: 0, suave: 3 * k, forca: 0.36 },
  ]
  if (estado === 'pronto') return [...comuns, ...desbota(COMPRIMENTO, [0.34, 0.22], [4, 7], 6)]
  const ponta = eixoDaPonta(p, 0, e, med)
  return [...comuns, ...desbota(DOBRA.em, [0.34, 0.27], [4, 5.5], 4), de(ponta, med.para(DOBRA.em), DOBRA.em - 4, COMPRIMENTO, 5, 0.27)]
}

/** O canhão inteiro, pronto ou quebrado. */
export function canhaoLongoNo(estado: Estado): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.h / ALTURA, c.w / (LARGURA - ENCURTA))
    const sobra = c.w / k - LARGURA
    const med = medidasCom(sobra)
    const ferro = tonsDe(materialDaPeca('ferro').rgb)
    const t: Tintas = {
      cano: { tons: tonsDoMetal(c.m.cano.rgb), brilho: 0.88, ferrugem: 0.42, mossas: MOSSAS },
      cobre: tonsDoMetal(c.m.cintas.rgb),
      ferro,
      aco: { tons: tonsDe(materialDaPeca('inox').rgb, [0.72, 0.68, 0.76]), brilho: 0.8, ferrugem: 0.2 },
    }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: -sobra / 2 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          porOConjunto({ ...planta, k, pecas, olhar }, t, med, estado)
          return pecas
        },
        sombras: sombrasDoCanhao(planta, k, med, estado),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

export const montarCanhaoLongo: MontarMovel = canhaoLongoNo('pronto')
