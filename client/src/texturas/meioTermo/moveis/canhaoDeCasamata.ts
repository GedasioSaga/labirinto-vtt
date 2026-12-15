/**
 * CANHÃO DE CASAMATA (14/12/2026, as peças de torre militar em ruína). Um cano curto e muito grosso, a boca para a direita,
 * feito de cinco luvas em telescópio, da mais larga na culatra à mais fina na boca, cada uma com a cinta na ponta; a última
 * acaba num lábio grosso e queimado. Ele sai de um escudo de chapa pintada, em trapézio, com dez parafusos e uma viseira de
 * vidro esverdeado. Atrás do escudo, em cima do prato de ferro: a culatra com a alavanca, o assento do artilheiro e o
 * volante de mira.
 *
 * VERSÕES: `pronto` (a primeira, aqui) e `recolhido` (`versoes/canhaoDeCasamataVersoes.ts`), em que só as duas primeiras
 * luvas aparecem e as outras estão guardadas dentro delas; a montagem fica no mesmo lugar. MATERIAIS: `cano` (o metal das
 * luvas e da culatra) e `escudo` (a cor da pintura). O prato, o volante e os parafusos são sempre de ferro; o couro do
 * assento e o vidro têm cor própria.
 *
 * ESCALA: o desenho é feito em 280 x 112 (5 x 2 casas) e acompanha o lado mais apertado, centrado; o comprimento que sobra
 * vai para as LUVAS, e a montagem guarda a forma.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): na 3/4 o escudo sobe uma casa e
 * meia e o cano sai dele no ar. A peça lê `c.giro` e `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por, tonsDaPintura } from './domoBlindado'
import { cadeia, capsula, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Peca, type Sombra } from './motor'
import { aparece, argola, bola, deitada, doEixoNaTela, ladosDaTela, lugar, noEspaco, novoEixo, NO_TORNO, olharOTronco, porAFace, porOFuro, porOParafuso, porOsRebites, porOTorneado, projetada, rumo, secao, silhuetaDoCorpo, sombraDoCorpo, sombraDoEixo, tonsDoMetal, tronco, type DeAte, type Eixo, type Gomo, type Metal, type Mossa, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, uniaoDe, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 280
const ALTURA = 112

/** O cano: onde o eixo fura o escudo, a altura dele ali e quanto ele aponta para cima (o seno). */
const CANO = { raiz: -56, altura: 34, sobe: 0.1, alma: 11.2 } as const
const DEITA = Math.sqrt(1 - CANO.sobe * CANO.sobe)

/** As cinco luvas, a contar do escudo: até onde cada uma vai, o raio, a sobra da cinta, o ângulo da emenda e o encardido. */
const LUVAS: readonly { readonly ate: number; readonly raio: number; readonly cinta: number; readonly costura: number; readonly tom: number }[] = [
  { ate: 42, raio: 30.8, cinta: 1.9, costura: 0.66, tom: 0 },
  { ate: 80, raio: 27.4, cinta: 1.8, costura: -0.94, tom: -0.05 },
  { ate: 116, raio: 24.1, cinta: 1.6, costura: 0.3, tom: -0.01 },
  { ate: 150, raio: 20.7, cinta: 1.5, costura: -0.5, tom: -0.06 },
  { ate: 184, raio: 17.4, cinta: 0, costura: 0.86, tom: -0.02 },
]
const RAIZ = -5
const LARGURA_DA_CINTA = 7.4
/** O lábio da boca: o comprimento (0,2 casa) e o raio. */
const LABIO = { comprimento: 11.2, raio: 20 } as const
const BOCA = 195
/** Daqui para a frente as luvas esticam quando sobra comprimento. */
const ESTICA: DeAte = [10, 184]
/** Recolhido, o que aparece das luvas guardadas: quanto cada uma passa da de fora. */
const GUARDADAS: readonly number[] = [2.4, 4.6, 8.4]

/** A culatra, para trás do escudo, no mesmo eixo do cano: a gola, o bloco, a cinta, a porta e o cubo dela. */
const CULATRA: readonly Gomo[] = [
  { de: -31, ate: -22, r0: 27.6, r1: 27.6, anel: true },
  { de: -53, ate: -30, r0: 21.4, r1: 22.6, costura: 0.5 },
  { de: -60, ate: -51, r0: 25, r1: 25, anel: true },
  { de: -64, ate: -59, r0: 16.4, r1: 19.4 },
  { de: -68, ate: -63, r0: 6, r1: 7 },
]
const ALAVANCA = { em: -66, ate: -27, sobe: 7 } as const

/** O escudo visto de lado (`ao`, z): o pé da frente, a quebra, a testa, o alto de trás e o pé de trás. */
const PE: Ponto = [-50, 0]
const QUEBRA: Ponto = [-63, 68]
const TESTA: Ponto = [-76, 84]
const TRAS: Ponto = [-84, 84]
const PE_DE_TRAS: Ponto = [-84, 0]
const PERFIL_DO_ESCUDO: readonly Ponto[] = [PE, QUEBRA, TESTA, TRAS, PE_DE_TRAS]
const DENTRO_DO_ESCUDO: Vetor = [-72, 0, 40]

/** Meia largura do escudo: mais estreito na frente e no alto. As bochechas saem planas por esta conta ser de primeiro grau. */
function meiaDoEscudo(ao: number, z: number): number {
  return 31.3 - 0.294 * ao - 0.2 * z
}

function noEscudo([ao, z]: Ponto, lado: number): Vetor {
  return [ao, lado * meiaDoEscudo(ao, z), z]
}

/** O prato de ferro em que a montagem assenta, atrás do escudo. */
const PRATO: readonly Ponto[] = [[-78, -53], [-78, 53], [-117, 53], [-139, 30], [-139, -30], [-117, -53]]
const ALTO_DO_PRATO = 4

/** O posto do artilheiro fica deste lado da culatra. */
const LADO_DO_POSTO = 1
const ASSENTO = { ao: -114, a: 37.5, z: 21, raio: 10.4, encosto: 12.2, z0: 26, z1: 36.5 } as const
const VOLANTE = { ao: -93, a: 38, z: 37, raio: 12.2, fio: 1.6 } as const

// ---------- as cores ----------

/** O couro do assento, vinho de tão velho. */
const COURO: Rgb = [0x50, 0x36, 0x3a]
/** O vidro da viseira e quanto ele brilha por conta própria. */
const VIDRO: Rgb = [0x78, 0x7e, 0x40]
const BRILHO_DO_VIDRO = 0.24
/** Quanto a tinta do escudo perde da cor para o cinza da própria luz: chapa velha, e não tecido. */
const CINZA_DO_ESCUDO = 0.36

interface Tintas {
  readonly cano: Metal
  readonly escudo: EscalaDeTons
  /** A pintura por dentro do escudo e na gola: a mesma cor, encardida. */
  readonly funda: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly couro: EscalaDeTons
}

// ---------- o cano ----------

const MOSSAS: readonly Mossa[] = [[20, -0.5, 4.2], [58, 0.42, 3.4], [94, -0.2, 2.8], [101, 0.16, 3.6]]

function eixoDoCano(q: Planta, olhar: Olhar): Eixo {
  return novoEixo(olhar, lugar(q, CANO.raiz, 0, CANO.altura), rumo(q, DEITA, 0, CANO.sobe))
}

/** Onde cada coisa do cano cai quando sobra comprimento na pegada. */
function comSobra(sobra: number): (s: number) => number {
  return (s) => s + sobra * Math.min(1, Math.max(0, (s - ESTICA[0]) / (ESTICA[1] - ESTICA[0])))
}

interface CanoPronto {
  readonly gomos: Gomo[]
  readonly boca: number
  /** Onde ficam as cintas que levam rebite, e o raio delas. */
  readonly cintas: readonly Ponto[]
}

/** As luvas que aparecem, cada uma com a cinta na ponta e o vão escuro de onde a seguinte sai. */
function luvasDe(recolhido: boolean, sobra: number): CanoPronto {
  const anda = comSobra(recolhido ? 0 : sobra)
  const vistas = recolhido ? 2 : LUVAS.length
  const gomos: Gomo[] = []
  const cintas: Ponto[] = []
  for (let i = 0; i < vistas; i += 1) {
    const { ate, raio, cinta, costura, tom } = LUVAS[i]
    const de = i === 0 ? RAIZ : anda(LUVAS[i - 1].ate) - 2
    const fim = anda(ate)
    gomos.push({ de, ate: fim - (cinta > 0 ? 1 : 0), r0: raio, r1: raio, costura, tom })
    if (cinta === 0) continue
    gomos.push({ de: fim - LARGURA_DA_CINTA, ate: fim, r0: raio + cinta, r1: raio + cinta, anel: true })
    gomos.push({ de: fim - 1, ate: fim + 2.3, r0: LUVAS[i + 1].raio + 0.7, r1: LUVAS[i + 1].raio + 0.7, tom: -0.6 })
    cintas.push([fim - LARGURA_DA_CINTA / 2, raio + cinta])
  }
  if (recolhido) {
    // As três de dentro, guardadas: só a ponta de cada uma passa da de fora.
    const fim = LUVAS[1].ate
    GUARDADAS.forEach((passa, i) => gomos.push({ de: fim - 2, ate: fim + passa, r0: LUVAS[i + 2].raio + 0.6 - i * 0.3, r1: LUVAS[i + 2].raio + 0.6 - i * 0.3, anel: true }))
    return { gomos, boca: fim + GUARDADAS[GUARDADAS.length - 1], cintas }
  }
  const boca = BOCA + sobra
  gomos.push({ de: boca - LABIO.comprimento - 2.4, ate: boca - LABIO.comprimento + 1, r0: LUVAS[4].raio, r1: LABIO.raio - 0.8 })
  gomos.push({ de: boca - LABIO.comprimento, ate: boca, r0: LABIO.raio, r1: LABIO.raio - 0.6, anel: true })
  return { gomos, boca, cintas }
}

/** Os rebites das duas primeiras cintas: os ângulos são desencontrados de uma para a outra. */
const REBITES_DAS_CINTAS: readonly { readonly angulos: readonly number[]; readonly tamanho: number }[] = [
  { angulos: [-2.3, -1.62, -0.98, -0.3, 0.36, 1.04, 1.7, 2.36], tamanho: 1.9 },
  { angulos: [-2.06, -1.3, -0.56, 0.2, 0.94, 1.7, 2.44], tamanho: 1.7 },
]

function porOCano(q: Praca, { cano, funda }: Tintas, recolhido: boolean, sobra: number, semente: number): void {
  const e = eixoDoCano(q, q.olhar)
  // A gola de chapa por onde o cano sai do escudo.
  porOTorneado(q, e, [{ de: -4, ate: 4.6, r0: 35.4, r1: 35.4, anel: true }], { tons: funda, brilho: 0.62, ferrugem: 0.5 }, semente, { altura: 7, forca: 0.36 })
  const { gomos, boca, cintas } = luvasDe(recolhido, sobra)
  const metal: Metal = { ...cano, fogo: { em: boca, alcance: recolhido ? 12 : 34, forca: cano.fogo?.forca ?? 0.7 } }
  porOTorneado(q, e, gomos, metal, semente + 4, { altura: 16, forca: 0.38 })
  REBITES_DAS_CINTAS.forEach(({ angulos, tamanho }, i) => porOsRebites(q, e, cintas[i][0], cintas[i][1], angulos, tamanho, metal.tons, semente + 40 + i * 12))
  porOFuro(q, e, boca, CANO.alma, metal.tons, semente + 70, 9)
}

function porACulatra(q: Praca, { cano, ferro }: Tintas, semente: number): void {
  const e = eixoDoCano(q, q.olhar)
  // O berço que segura a culatra no prato.
  for (const [ao, meia] of [[-92, 15], [-107, 13]] as const) {
    const [x0, y0] = aparece(q.olhar, lugar(q, ao, -meia, 9))
    const [x1, y1] = aparece(q.olhar, lugar(q, ao, meia, 9))
    por(q, capsula(x0, y0, x1, y1, 4.4), (_X, _Y, s) => tingir(s, ferro, 0.1), { bisel: 3, contorno: 0.32, semente, projeta: projetada(5, 0.36, 1.6) })
  }
  // Uma sombra só no prato, a da culatra inteira: com cada parte fazendo a sua, elas se somavam em listras.
  por(q, uniaoDe(CULATRA.map((g) => tronco(e, g.de, g.ate, g.r0, g.r1))), (_X, _Y, s) => tingir(s, cano.tons, 0), { contorno: 0.3, semente: semente + 1, projeta: projetada(15, 0.46, 5.4) })
  porOTorneado(q, e, CULATRA, cano, semente + 2, { altura: 2, forca: 0.3 })
  // A alavanca que abre a porta: sai do cubo para o lado de lá do posto, com o punho na ponta.
  const [x0, y0] = doEixoNaTela(e, ALAVANCA.em)
  const ponta = noEspaco(e, ALAVANCA.em - 1.5, ALAVANCA.ate * LADO_DO_POSTO, ALAVANCA.sobe)
  const [x1, y1] = aparece(q.olhar, ponta)
  por(q, capsula(x0, y0, x1, y1, 2), (_X, _Y, s) => tingir(s, ferro, 0.36), { bisel: 1.8, contorno: 0.32, semente: semente + 20, projeta: projetada(6, 0.36, 1.4) })
  por(q, bola(q.olhar, ponta, 3.6), (_X, _Y, s) => tingir(s, ferro, 0.3), { bisel: 3, contorno: 0.34, semente: semente + 21, projeta: projetada(6, 0.36, 1.4) })
}

// ---------- o escudo ----------

/** Largura da moldura de cada chapa do escudo (px). */
const MOLDURA = 7

/**
 * A chapa pintada. `u` e `v` = o ponto na face (`v` para cima), `beira` = quantos px até a beira dela: a moldura é uma tira
 * por cima, com o sulco na divisa, a tinta gasta na quina e a ferrugem que escorre do sulco.
 */
function chapa(tons: EscalaDeTons, u: number, v: number, beira: number, luz: number, s: Float32Array, p: Peca): void {
  const doSulco = Math.abs(beira - MOLDURA)
  const gasta = passoSuave(2.6, 0.4, beira + ruido(u * 0.3 + p.su, v * 0.3 + p.sv) * 3)
  const mancha = ruido(u * 0.042 + p.sv, v * 0.06 + p.su)
  const t = luz + (beira < MOLDURA ? 0.045 : 0) - 0.13 * passoSuave(1.1, 0.3, doSulco) + gasta * (0.04 + luz * 0.3) + batida(u, v, p) * 0.9 + mancha * 0.16 + pincelada(v * 0.8, u * 1.2, p) * 0.3
  tingir(s, tons, t)
  const fonte = 0.62 * passoSuave(16, 0, beira - MOLDURA) * (beira < MOLDURA - 1 ? 0.4 : 1)
  sujar(s, FERRUGEM, 0.72 * escorrido(u * 1.3, -v * 1.1, fonte, p))
}

/** Os parafusos da chapa da frente (três de cada lado) e da testa (dois de cada lado): dez ao todo. */
const PARAFUSOS: readonly { readonly de: Ponto; readonly ate: Ponto; readonly em: readonly number[] }[] = [
  { de: PE, ate: QUEBRA, em: [0.15, 0.47, 0.79] },
  { de: QUEBRA, ate: TESTA, em: [0.26, 0.74] },
]

/** A viseira, na testa: meia largura, de onde a onde vai na altura da chapa (0 a 1) e os montantes, desencontrados. */
const VISEIRA = { meia: 25, de: 0.24, ate: 0.8, montantes: [-11.4, 2.6, 14] } as const

function porAViseira(q: Praca, t: Tintas, semente: number): void {
  const [ao0, z0] = QUEBRA
  const [ao1, z1] = TESTA
  const naTesta = (f: number, a: number): Vetor => [ao0 + (ao1 - ao0) * f, a, z0 + (z1 - z0) * f]
  const { meia, de, ate, montantes } = VISEIRA
  const folga = 0.1
  porAFace(q, [naTesta(de - folga, -meia - 2.4), naTesta(de - folga, meia + 2.4), naTesta(ate + folga, meia + 2.4), naTesta(ate + folga, -meia - 2.4)], DENTRO_DO_ESCUDO, (_ao, a, _z, luz, s, p) => tingir(s, t.ferro, luz * 0.8 + batida(a * 2, 3, p)), { bisel: 0.8, contorno: 0.34, semente })
  porAFace(q, [naTesta(de, -meia), naTesta(de, meia), naTesta(ate, meia), naTesta(ate, -meia)], DENTRO_DO_ESCUDO, (_ao, a, z, luz, s, p) => {
    const alto = ((z - z0) / (z1 - z0) - de) / (ate - de)
    let daBarra = Infinity
    for (const m of montantes) daBarra = Math.min(daBarra, Math.abs(a - m))
    if (daBarra < 0.95) {
      tingir(s, t.ferro, luz * 0.7 + 0.08)
      return
    }
    // O vidro sujo, aceso por dentro: mais claro no alto, com o reflexo atravessado e uma lasca de rachadura.
    const reflexo = passoSuave(2.6, 0.8, Math.abs(a * 0.5 - alto * 9 + 7)) + 0.6 * passoSuave(1.4, 0.5, Math.abs(a * 0.5 - alto * 9 + 2.4))
    const racha = passoSuave(0.5, 0.15, Math.abs(a - 7.6 - alto * 3.4 + ruido(alto * 6, 4.4) * 2)) * passoSuave(0.9, 0.5, alto)
    const claro = 0.7 + 0.16 * alto + ruido(a * 0.16 + p.su, alto) * 0.18 - 0.3 * racha - 0.18 * passoSuave(2.4, 0.6, meia - Math.abs(a))
    for (let i = 0; i < 3; i += 1) s[i] = VIDRO[i] * claro + reflexo * [22, 22, 20][i]
    s[4] = BRILHO_DO_VIDRO
  }, { contorno: 0.36, semente: semente + 1, recesso: { k: 1.2, forca: 0.36 } })
}

type Face = 'frente' | 'testa' | 'alto' | 'costas' | 'bochechas'

const FACES: Readonly<Record<Exclude<Face, 'bochechas'>, readonly [Ponto, Ponto]>> = { frente: [PE, QUEBRA], testa: [QUEBRA, TESTA], alto: [TESTA, TRAS], costas: [TRAS, PE_DE_TRAS] }

/**
 * As faces pedidas do escudo, com o que vai em cada uma; as que olham para o outro lado não saem. `lados` = de que lados
 * (do `a`) vão as bochechas.
 */
function porOEscudo(q: Praca, t: Tintas, faces: readonly Face[], semente: number, lados: readonly number[] = [-1, 1]): void {
  const opcoes = (i: number): PecaNaVista['o'] => ({ bisel: 1.1, contorno: 0.34, semente: semente + i })
  // A sombra sai da silhueta das faces pedidas, por baixo delas: com cada face fazendo a sua, uma sujava a outra.
  const linhas = faces.flatMap((face) => (face === 'bochechas' ? PERFIL_DO_ESCUDO : FACES[face]))
  por(q, silhuetaDoCorpo(q, lados.flatMap((lado) => linhas.map((v) => noEscudo(v, lado)))), (_X, _Y, s) => tingir(s, t.funda, 0.04), { contorno: 0.34, semente, projeta: projetada(12, 0.42, 2.6) })
  for (const face of faces) {
    if (face === 'bochechas') {
      for (const lado of lados)
        porAFace(q, PERFIL_DO_ESCUDO.map((v) => noEscudo(v, lado)), DENTRO_DO_ESCUDO, (ao, _a, z, luz, s, p) => {
          const daFrente = z < QUEBRA[1] ? PE[0] + ((QUEBRA[0] - PE[0]) * z) / QUEBRA[1] - ao : (QUEBRA[0] + ((TESTA[0] - QUEBRA[0]) * (z - QUEBRA[1])) / (TESTA[1] - QUEBRA[1]) - ao) * 0.7
          chapa(t.escudo, ao * 1.2, z, Math.min(daFrente, ao - TRAS[0], TESTA[1] - z, z + 2) + 2.2, luz, s, p)
        }, opcoes(2 + lado))
      continue
    }
    const [de, ate] = FACES[face]
    const comprida = modulo(ate[0] - de[0], ate[1] - de[1])
    const tons = face === 'costas' ? t.funda : t.escudo
    porAFace(q, [noEscudo(de, -1), noEscudo(de, 1), noEscudo(ate, 1), noEscudo(ate, -1)], DENTRO_DO_ESCUDO, (ao, a, z, luz, s, p) => {
      const anda = modulo(ao - de[0], z - de[1])
      const beira = Math.min(meiaDoEscudo(ao, z) - Math.abs(a), anda + 2, comprida - anda + 2)
      // O alto é estreito demais para moldura; por trás, duas nervuras soldadas.
      const nervura = face === 'costas' ? 0.1 * passoSuave(3.4, 2.4, Math.abs(Math.abs(a) - 33)) : 0
      chapa(tons, a, face === 'costas' ? -anda : anda, face === 'alto' ? beira + MOLDURA + 4 : beira, luz + nervura, s, p)
    }, opcoes(6 + faces.indexOf(face)))
    if (face === 'testa') porAViseira(q, t, semente + 20)
    if (face === 'alto') porOsOlhais(q, t.ferro, semente + 24)
    for (const { de: p0, ate: p1, em } of PARAFUSOS) {
      if (p0 !== de) continue
      for (const f of em) {
        const [ao, z] = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f]
        const a = meiaDoEscudo(ao, z) - 4.3
        for (const lado of [-1, 1]) porOParafuso(q, [ao, lado * a, z], [p1[1] - p0[1], 0, p0[0] - p1[0]], 2.3, t.ferro, semente + 30)
      }
    }
  }
}

/** Os dois olhais de içar, soldados no alto do escudo. */
function porOsOlhais(q: Praca, ferro: EscalaDeTons, semente: number): void {
  for (const [a, ao] of [[-23, -80.4], [24.6, -79.6]] as const) {
    por(q, argola(q.olhar, lugar(q, ao, a, TESTA[1] + 2.4), rumo(q, 0.12, 1, 0.1), 2.7, 1.2), (_X, _Y, s) => tingir(s, ferro, 0.42), { bisel: 1, contorno: 0.34, semente, projeta: projetada(3, 0.4, 0.9) })
  }
}

// ---------- o posto do artilheiro ----------

/** Uma faixa estreita de pé (o encosto), de `z[0]` a `z[1]`, pela linha dos pontos (`ao`, `a`) da planta. */
function faixaDePe(q: Praca, pontos: readonly Ponto[], z: DeAte, raio: number): Forma {
  const deCima = cadeia(pontos.map(([ao, a]) => aparece(q.olhar, lugar(q, ao, a, z[1]))), raio)
  const desce = q.olhar * (z[1] - z[0])
  if (desce === 0) return deCima
  const passos = Math.ceil(desce / (raio * 0.4))
  return {
    b: [deCima.b[0], deCima.b[1], deCima.b[2], deCima.b[3] + desce],
    d(x, y) {
      let menor = Infinity
      for (let j = 0; j <= passos; j += 1) menor = Math.min(menor, deCima.d(x, y - (desce * j) / passos))
      return menor
    },
  }
}

function porOAssento(q: Praca, { ferro, couro }: Tintas, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, ASSENTO.ao, ASSENTO.a, 0), [0, 0, 1])
  const deFerro: Metal = { tons: ferro, brilho: 0.7, ferrugem: 0.3 }
  porOTorneado(q, e, [{ de: ALTO_DO_PRATO - 0.5, ate: 8, r0: 6.4, r1: 4.6 }, { de: 7, ate: ASSENTO.z, r0: 2.9, r1: 2.9 }], deFerro, semente, { altura: 5, forca: 0.34 })
  const encosto = (): void => {
    const arco = Array.from({ length: 9 }, (_, i): Ponto => {
      const volta = (i / 8 - 0.5) * 2.1
      return [ASSENTO.ao - Math.cos(volta) * ASSENTO.encosto, ASSENTO.a + Math.sin(volta) * ASSENTO.encosto]
    })
    const faixa: DeAte = [ASSENTO.z0, ASSENTO.z1]
    // A chapa dobrada que segura o encosto no pé do assento.
    const [x0, y0] = aparece(q.olhar, lugar(q, ASSENTO.ao - 2, ASSENTO.a, 15))
    const [x1, y1] = aparece(q.olhar, lugar(q, ASSENTO.ao - ASSENTO.encosto, ASSENTO.a, ASSENTO.z0 + 3))
    por(q, capsula(x0, y0, x1, y1, 2.2), (_X, _Y, s) => tingir(s, ferro, 0.24), { bisel: 1.6, contorno: 0.32, semente: semente + 9 })
    por(q, faixaDePe(q, arco, faixa, 2.7), (X, Y, s, p) => tingir(s, couro, 0.25 + batida(X * 1.6, Y * 1.6, p)), { bisel: 1.6, contorno: 0.34, semente: semente + 10, projeta: projetada(12, 0.36, 2) })
    por(q, faixaDePe(q, arco, [ASSENTO.z1 - 0.1, ASSENTO.z1], 2.1), (X, Y, s, p) => tingir(s, couro, 0.38 + ruido(X * 0.3 + p.su, Y * 0.3) * 0.2), { bisel: 2, contorno: 0.2, semente: semente + 11 })
  }
  const deCostas = q.olhar === 1 && q.uy < -0.5
  if (!deCostas) encosto()
  porOTorneado(q, e, [{ de: ASSENTO.z - 0.6, ate: ASSENTO.z + 3.4, r0: ASSENTO.raio - 0.6, r1: ASSENTO.raio }], { tons: couro, brilho: 0.5, ferrugem: 0 }, semente + 14, { altura: 13, forca: 0.38 })
  const alto = ASSENTO.z + 4.6
  const almofada = secao(e, alto, ASSENTO.raio - 0.7)
  const ver = olharOTronco(e, alto - 1, alto, ASSENTO.raio, ASSENTO.raio)
  if (almofada !== null)
    por(q, almofada, (X, Y, s, p) => {
      ver(X, Y)
      const { l, u } = NO_TORNO
      const r = modulo(l, u)
      // Três pregas do couro até o botão, e o meio polido de tanto uso.
      let prega = Infinity
      for (const volta of [0.5, 2.5, 4.5]) prega = Math.min(prega, l * Math.cos(volta) + u * Math.sin(volta) < 0 ? Infinity : Math.abs(u * Math.cos(volta) - l * Math.sin(volta)))
      tingir(s, couro, 0.31 + 0.08 * passoSuave(7, 2, r) - 0.17 * passoSuave(0.9, 0.2, prega) - 0.2 * passoSuave(1.9, 1.2, r) + batida(l * 1.8, u * 1.8, p) * 0.9)
    }, { bisel: 4.4, contorno: 0.28, semente: semente + 18 })
  if (deCostas) encosto()
}

function porOVolante(q: Praca, { ferro }: Tintas, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, VOLANTE.ao, VOLANTE.a, VOLANTE.z), rumo(q, -0.8, 0, 0.6))
  const [hx, hy] = aparece(q.olhar, lugar(q, TRAS[0] + 1, VOLANTE.a, VOLANTE.z - 7))
  const [cx, cy] = doEixoNaTela(e, -1)
  por(q, capsula(hx, hy, cx, cy, 2.6), (_X, _Y, s) => tingir(s, ferro, 0.2), { bisel: 2.2, contorno: 0.32, semente, projeta: projetada(9, 0.34, 1.6) })
  const naRoda = (volta: number, raio: number): Ponto => doEixoNaTela(e, 0, Math.sin(volta) * raio, Math.cos(volta) * raio)
  const raios = [0.42, 2, 3.56, 5.12].map((volta) => capsula(cx, cy, ...naRoda(volta, VOLANTE.raio), 1.15))
  por(q, uniaoDe(raios), (_X, _Y, s) => tingir(s, ferro, 0.32), { bisel: 1, contorno: 0.32, semente: semente + 1, projeta: projetada(9, 0.3, 1.4) })
  por(q, argola(q.olhar, noEspaco(e, 0, 0, 0), e.F, VOLANTE.raio, VOLANTE.fio), (X, Y, s, p) => tingir(s, ferro, 0.4 - ((X - cx) * 0.5 + (Y - cy) * 0.4) * 0.014 + ruido(X * 0.24 + p.su, Y * 0.24) * 0.2), { bisel: 1.5, contorno: 0.36, semente: semente + 2, projeta: projetada(9, 0.36, 1.4) })
  const cubo = secao(e, 1, 3.5)
  if (cubo !== null) por(q, cubo, (_X, _Y, s) => tingir(s, ferro, 0.44), { bisel: 2.4, contorno: 0.34, semente: semente + 3, projeta: projetada(2, 0.36, 0.9) })
  // O punho que gira a roda.
  const punho = noEspaco(e, 4, Math.sin(0.42) * VOLANTE.raio, Math.cos(0.42) * VOLANTE.raio)
  por(q, bola(q.olhar, punho, 2.6), (_X, _Y, s) => tingir(s, ferro, 0.36), { bisel: 2.2, contorno: 0.34, semente: semente + 4, projeta: projetada(4, 0.36, 1) })
}

// ---------- o prato ----------

function porOPrato(q: Praca, { ferro }: Tintas, semente: number): void {
  const naAltura = (z: number): Ponto[] => PRATO.map(([ao, a]) => aparece(q.olhar, lugar(q, ao, a, z)))
  if (q.olhar === 1) {
    const borda = uniaoDe([0, 1.4, 2.8].map((z) => poligono(naAltura(z))))
    por(q, borda, (_X, _Y, s) => tingir(s, ferro, 0.07), { contorno: 0.32, semente })
  }
  const tampo = poligono(naAltura(ALTO_DO_PRATO))
  por(q, tampo, (X, Y, s, p) => deitada(q, ALTO_DO_PRATO, (ao, a, _z, aqui, peca) => {
    const beira = -tampo.d(X, Y)
    // Duas chapas emendadas, a moldura da beira e o brilho de onde o artilheiro pisa.
    const daEmenda = Math.abs(ao + 108 + ruido(a * 0.05, 6.1) * 0.8)
    const pisa = passoSuave(17, 5, modulo((ao + 100) * 0.8, a - 30)) + 0.7 * passoSuave(13, 4, modulo(ao + 122, a + 16))
    tingir(aqui, ferro, 0.21 + 0.06 * pisa + (beira < 4.6 ? 0.07 : 0) - 0.13 * passoSuave(1, 0.3, Math.abs(beira - 4.6)) - 0.13 * passoSuave(1, 0.3, daEmenda) + batida(ao * 0.8, a * 0.8, peca) * 1.1)
    sujar(aqui, FERRUGEM, 0.34 * passoSuave(0.12, 0.34, ruido(ao * 0.07 + peca.su, a * 0.07 + peca.sv)) + 0.3 * passoSuave(4, 0.6, daEmenda) * passoSuave(0, 0.3, ruido(a * 0.1, 2.4 + peca.su)))
  })(X, Y, s, p), { bisel: 1, contorno: 0.32, semente: semente + 1 })
  for (const [ao, a] of [[-128, 35], [-134.5, -9], [-112, -47.5], [-89, -47.8], [-90, 47.6]] as const) porOParafuso(q, [ao, a, ALTO_DO_PRATO], [0, 0, 1], 2, ferro, semente + 6)
}

// ---------- a peça ----------

/** O canhão inteiro, na ordem em que cada vista empilha as partes. */
function porOConjunto(q: Praca, t: Tintas, recolhido: boolean, sobra: number): void {
  const { deTraves, sul } = ladosDaTela(q)
  const cano = (): void => porOCano(q, t, recolhido, sobra, 64100)
  const culatra = (): void => porACulatra(q, t, 64200)
  const posto = (): void => {
    porOVolante(q, t, 64300)
    porOAssento(q, t, 64320)
  }
  const escudo = (faces: readonly Face[], lados?: readonly number[]): void => porOEscudo(q, t, faces, 64400, lados)
  porOPrato(q, t, 64000)
  if (q.olhar === 0) {
    culatra()
    posto()
    escudo(['frente', 'bochechas'])
    cano()
    escudo(['testa', 'alto'])
    return
  }
  if (deTraves) {
    // O que está mais perto de quem olha vem depois.
    if (sul !== LADO_DO_POSTO) posto()
    culatra()
    if (sul === LADO_DO_POSTO) posto()
    escudo(['frente'])
    cano()
    escudo(['bochechas'], [sul])
    escudo(['testa', 'alto'])
    return
  }
  if (q.uy > 0) {
    posto()
    culatra()
    escudo(['alto', 'bochechas', 'testa', 'frente'])
    cano()
    return
  }
  cano()
  escudo(['testa', 'frente', 'bochechas', 'alto', 'costas'])
  culatra()
  posto()
}

/** As sombras no chão: o pé do prato, o escudo alto e o cano no ar. */
function sombrasDoCanhao(p: Planta, k: number, recolhido: boolean, sobra: number): Sombra[] {
  const prato = poligono(PRATO.map(([ao, a]) => aparece(0, lugar(p, ao, a, 0))))
  const doEscudo = sombraDoCorpo(p, [-1, 1].flatMap((lado) => PERFIL_DO_ESCUDO.map((v) => noEscudo(v, lado))))
  const { boca } = luvasDe(recolhido, sobra)
  const perfil: readonly Ponto[] = recolhido ? [[-4, 35], [LUVAS[0].ate, 32], [LUVAS[1].ate, 28], [boca, 18]] : [[-4, 35], [60 + sobra * 0.3, 30], [boca, 19.4]]
  return [
    contato(naEscala(prato, k), 0.44),
    { forma: naEscala(doEscudo, k), z: 0, suave: 3.4 * k, forca: 0.38 },
    { forma: naEscala(sombraDoEixo(eixoDoCano(p, 0), perfil), k), z: 0, suave: 4.4 * k, forca: 0.34 },
  ]
}

/** O canhão inteiro, com as cinco luvas para fora ou recolhido nas duas primeiras. */
export function canhaoDeCasamataNo(estado: 'pronto' | 'recolhido'): MontarMovel {
  const recolhido = estado === 'recolhido'
  return (c, cena) => {
    const k = Math.min(c.w / LARGURA, c.h / ALTURA)
    const sobra = c.w / k - LARGURA
    const [r, g, b] = c.m.escudo.rgb
    const cinza = 0.3 * r + 0.59 * g + 0.11 * b
    const pintura: Rgb = [r + (cinza - r) * CINZA_DO_ESCUDO, g + (cinza - g) * CINZA_DO_ESCUDO, b + (cinza - b) * CINZA_DO_ESCUDO]
    const t: Tintas = {
      cano: { tons: tonsDoMetal(c.m.cano.rgb), brilho: 0.84, ferrugem: 0.42, mossas: MOSSAS, fogo: { em: 0, alcance: 34, forca: 0.72 } },
      escudo: tonsDaPintura(pintura),
      funda: tonsDaPintura(pintura, 0.78),
      ferro: tonsDe(materialDaPeca('ferro').rgb),
      couro: tonsDe(COURO, [0.94, 0.84, 0.9]),
    }
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const planta: Planta = { ux, uy, anda: -sobra / 2 }
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          porOConjunto({ ...planta, k, pecas, olhar }, t, recolhido, sobra)
          return pecas
        },
        sombras: sombrasDoCanhao(planta, k, recolhido, sobra),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

export const montarCanhaoDeCasamata: MontarMovel = canhaoDeCasamataNo('pronto')
