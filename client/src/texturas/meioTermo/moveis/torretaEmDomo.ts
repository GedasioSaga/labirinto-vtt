/**
 * TORRETA EM DOMO (14/12/2026, as peças de torre militar em ruína). Uma meia esfera blindada de oito gomos, deslocada
 * para trás, sentada num anel de ferro com dezesseis rebites; na frente (à direita) um vão retangular escuro de onde
 * saem os canos, e fora do centro uma escotilha redonda com dobradiça. O gomo de cima à esquerda leva a luz forte, o de
 * baixo à direita a sombra larga.
 *
 * VERSÕES: `dupla` (a primeira, aqui), `simples` e `tripla` (`versoes/torretaEmDomoVersoes.ts`). Todas saem de
 * `montarTorreta`, que recebe os canos. MATERIAIS: `domo` (o casco, a soleira e a escotilha: um tecido usado como cor de
 * pintura) e `canos` (os canos, o anel, a tampa do alto e as ferragens).
 *
 * ESCALA: o desenho é feito em 168 x 168 (3 x 3 casas) e acompanha o menor lado, centrado.
 *
 * AS DUAS VISTAS saem da mesma conta (`domoBlindado.ts` e `montarNasDuasVistas`): na 3/4 o domo sobe uma casa e os canos
 * ficam na altura do meio dele. A peça lê `c.giro` e `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta:
 * 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, pincelada, FERRUGEM, modulo, naEscala, sujar, tingir, tonsDe, type EscalaDeTons } from './canhaoColossal'
import { cadeia, capsula, dentroDe, elipse, uniao, type Forma } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { assentoNoCasco, disco, doDomoNaTela, NA_CHAPA, paredeRedonda, porATampa, porOCano, porOCasco, porOsParafusos, por, silhuetaDaCalota, tetoDoCasco, tonsDaPintura, trechoDaLuva, type Bancada, type ChapaDoDomo, type CanoDoDomo, type Domo, type Fenda, type LuzNoPonto, type Mossa } from './domoBlindado'
import { deslocada } from './pipaDeitada'
import { montarNasDuasVistas, naTela, sombraDaCorrente, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

/** A pegada em que o desenho foi feito (px do protótipo). */
const LADO = 168
/** Quanto o domo recua: com o anel de 2,6 casas, é o que cabe na pegada. */
const RECUO = 11.6
const RAIO_DO_DOMO = 64.4
const ALTO_DO_DOMO = 49
/** O anel de base: o raio, a altura e os rebites. */
const ANEL = { raio: 72.2, alto: 7, rebites: 16, raioDosRebites: 68.4, rebite: 2.2 } as const
/** O vão: 0,5 casa de fundo por 1,5 de largura, e a soleira na frente dele. */
const FENDA: Fenda = { de: 17.6, soleira: 45.2, meia: 42, zFundo: 10, zSoleira: 17.5 }
/**
 * O alto do vão (15/12/2026, a crítica: na 3/4 o vão aberto para o alto decepava o lado direito do domo): o vão é uma
 * janela de 0,5 casa de alto na chapa, da soleira até aqui, e por cima dela o casco segue inteiro e curvo.
 */
const ALTO_DO_VAO = FENDA.zSoleira + 28
/** Quanto o casco posto de volta passa da beira do vão: cobre a moldura e o rebaixo dela (6,2 px), que subiam até o alto. */
const BEIRA_DO_LINTEL = 6.5
/** O domo sem vão nenhum: o casco que é posto de volta por cima da janela. */
const SEM_VAO: Fenda = { de: 1e4, soleira: 1e4, meia: 0, zFundo: 0, zSoleira: 0 }
/** A moldura do alto da janela: meia grossura do cordão (a moldura dos lados tem 4,6 px) e quantos pontos ele tem. */
const MEIA_MOLDURA_DO_ALTO = 2
const PONTOS_DA_MOLDURA = 24
/** A altura do eixo dos canos: a metade da altura do domo. */
const ALTURA_DOS_CANOS = 28
const RAIO_DO_CANO = 7.84
/** A boca: meia largura da elipse em que ela aparece com o cano de perfil, e o raio da alma. */
const BOCA = 2.75
const ALMA = 6
/** Um cano: a luva da raiz, a do meio, o tubo e o anel da boca (px a contar do fundo do vão: 1,3 casa fora a luva da raiz). */
const COMPRIMENTO_DO_CANO = 77.8 - BOCA
const LUVAS: CanoDoDomo['luvas'] = [
  { de: 0, ate: 6, raio: 11 },
  { de: 6, ate: 30, raio: 9 },
  { de: 30, ate: COMPRIMENTO_DO_CANO - 7.5, raio: RAIO_DO_CANO },
  { de: COMPRIMENTO_DO_CANO - 8, ate: COMPRIMENTO_DO_CANO, raio: 9.8 },
]
/**
 * Na 3/4 o cano deitado de través se vê de frente e de cima ao mesmo tempo, uma vez e meia mais grosso: pesava mais que o
 * domo, e os três anéis da tripla se encostavam. Afinado por tanto, ele volta à grossura que tem de cima.
 */
const AFINA_NA_3_4 = 0.785
const GOMOS = 8
/** A sombra do domo no anel: a distância (px) e a força. */
const SOMBRA_NO_ANEL = { dist: 4.6, forca: 0.26 } as const
const RAIO_DA_TAMPA = 8.6
/** A escotilha: 0,6 casa de boca, para trás e para um lado do alto. */
const ESCOTILHA = { ao: -22, a: 19, raio: 16.4 } as const
const MOSSAS: readonly Mossa[] = [
  [-38, -27, 4.6],
  [-31, -35, 2.8],
  [10, 49, 3.8],
]

/** Os canos de uma torreta, pela distância de través de cada um. */
export function canosDaTorreta(deTraves: readonly number[]): CanoDoDomo[] {
  return deTraves.map((a) => ({ de: FENDA.de, a, z: ALTURA_DOS_CANOS, luvas: LUVAS, alma: ALMA, boca: BOCA }))
}

/** O cano como a 3/4 o desenha quando ele está de través. */
function afinado(c: CanoDoDomo): CanoDoDomo {
  return { ...c, alma: c.alma * AFINA_NA_3_4, luvas: c.luvas.map((l) => ({ ...l, raio: l.raio * AFINA_NA_3_4 })) }
}

/** O anel de base: a parede de fora (só na 3/4), o alto deitado e os dezesseis rebites. */
function porOAnel(b: Bancada, d: Domo, ferro: EscalaDeTons): void {
  const { cx, cy, olhar } = d
  const sobe = olhar * ANEL.alto
  const alto = disco(cx, cy - sobe, ANEL.raio)
  if (olhar === 1) {
    por(b, paredeRedonda(cx, cy - sobe, cy, ANEL.raio), (X, Y, s, p) => {
      const x = X - cx
      const z = cy + Math.sqrt(Math.max(0, ANEL.raio * ANEL.raio - x * x)) - Y
      tingir(s, ferro, 0.07 + 0.13 * passoSuave(ANEL.raio * 0.5, -ANEL.raio * 0.8, x) + 0.1 * passoSuave(ANEL.alto - 2.4, ANEL.alto, z) - 0.06 * passoSuave(2.4, 0, z) + batida(x, z * 2, p) * 0.6)
      sujar(s, FERRUGEM, 0.5 * escorrido(X, Y, 0.5, p))
    }, { contorno: 0.3, semente: 62001 })
  }
  por(b, alto, (X, Y, s, p) => {
    const x = X - cx
    const y = Y - cy + sobe
    const r = modulo(x, y)
    const rumo = -(x * 0.79 + y * 0.61) / Math.max(r, 1)
    // A beira de fora pega a luz do lado dela; a de dentro está no escuro do pé do domo.
    let t = 0.21 + 0.1 * rumo + batida(x, y, p) * 0.9
    t += 0.17 * rumo * passoSuave(ANEL.raio - 3.2, ANEL.raio - 0.8, r)
    t -= 0.13 * passoSuave(RAIO_DO_DOMO + 3, RAIO_DO_DOMO - 1, r)
    tingir(s, ferro, t)
    sujar(s, FERRUGEM, 0.42 * escorrido(Math.atan2(y, x) * 60, (r - RAIO_DO_DOMO) * 4, 0.34, p))
  }, { bisel: 1.1, contorno: 0.26, semente: 62002 })
  for (let i = 0; i < ANEL.rebites; i += 1) {
    const a = ((i + 0.5) / ANEL.rebites) * Math.PI * 2
    const x = cx + Math.cos(a) * ANEL.raioDosRebites
    const y = cy - sobe + Math.sin(a) * ANEL.raioDosRebites
    por(b, elipse(x, y, ANEL.rebite, ANEL.rebite), (_X, _Y, s) => tingir(s, ferro, 0.33), { bisel: ANEL.rebite * 0.95, contorno: 0.28, semente: 62010 + i, projeta: { dist: 1.5, forca: 0.36, suave: 0.8 } })
  }
}

/**
 * Onde o casco fica por cima da janela do vão: o ponto da chapa que aparece em (X, Y) está na frente do fundo do vão,
 * dentro da largura dele e acima do alto da janela. A conta do ponto é a de `olharOCasco` (`domoBlindado.ts`).
 */
function porCimaDoVao(d: Domo): Forma {
  const { olhar, cx, cy, ux, uy, base, fenda } = d
  const A = 1 / (d.raio * d.raio)
  const P = olhar * A + 1 / (d.alto * d.alto)
  return {
    b: silhuetaDaCalota(d).b,
    d: (X, Y) => {
      const x = X - cx
      const y0 = Y - cy + olhar * base
      const q = olhar * y0 * A
      const disc = q * q - P * ((x * x + y0 * y0) * A - 1)
      if (disc <= 0) return 1
      const w = (Math.sqrt(disc) - q) / P
      if (w <= 0) return 1
      const y = y0 + olhar * w
      const ao = x * ux + y * uy
      const a = y * ux - x * uy
      return Math.max(fenda.de - BEIRA_DO_LINTEL - ao, Math.abs(a) - fenda.meia - BEIRA_DO_LINTEL, ALTO_DO_VAO - (base + w))
    },
  }
}

/**
 * O casco de volta por cima da janela (só na 3/4): o domo sem vão, recortado onde ele cobre o alto do vão. Sem contorno
 * nem bisel (15/12/2026, a segunda crítica): a beira do recorte assenta onde as duas chapas têm a mesma pintura, e com o
 * contorno dela uma linha clara cortava o domo de cima a baixo, ao lado do lanternim, em duas metades. A beira de baixo,
 * o alto da janela, leva a moldura em cordão.
 */
function porOLintel(b: Bancada, d: Domo, chapa: ChapaDoDomo, ferro: EscalaDeTons): void {
  const casco: PecaNaVista[] = []
  porOCasco({ k: b.k, pecas: casco }, { ...d, fenda: SEM_VAO }, chapa, ferro, [])
  const corte = naEscala(porCimaDoVao(d), b.k)
  for (const p of casco) {
    const forma = dentroDe(p.forma, corte)
    // As peças do vão do domo sem vão (a moldura, a soleira) ficam longe, fora do recorte: caixa vazia, não entram.
    if (forma.b[0] < forma.b[2] && forma.b[1] < forma.b[3]) b.pecas.push({ ...p, forma, o: { ...p.o, contorno: 0, bisel: 0 } })
  }
  porAMolduraDoAlto(b, d, chapa.tons)
}

/** O cordão da moldura no alto da janela: a beira da chapa à altura `ALTO_DO_VAO`, de um lado da janela ao outro. */
function porAMolduraDoAlto(b: Bancada, d: Domo, tons: EscalaDeTons): void {
  const { de, meia } = d.fenda
  const sobe = (ALTO_DO_VAO - d.base) / d.alto
  const raioNoAlto = d.raio * Math.sqrt(Math.max(0, 1 - sobe * sobe))
  const pontos = Array.from({ length: PONTOS_DA_MOLDURA + 1 }, (_, i) => {
    const a = meia * ((2 * i) / PONTOS_DA_MOLDURA - 1)
    const ao = Math.max(de, Math.sqrt(Math.max(0, raioNoAlto * raioNoAlto - a * a)))
    return doDomoNaTela(d, ao, a, Math.min(ALTO_DO_VAO, tetoDoCasco(d, ao, a)))
  })
  por(
    b,
    cadeia(pontos, MEIA_MOLDURA_DO_ALTO),
    (X, Y, s, p) => tingir(s, tons, 0.4 - (0.26 * ((X - d.cx) * 0.79 + (Y - d.cy + d.alto * 0.7) * 0.61)) / d.raio + ruido(X * 0.12 + p.su, Y * 0.12 + p.sv) * 0.3),
    { bisel: 1.2, contorno: 0.22, semente: 62190, projeta: { dist: 1.6, forca: 0.3, suave: 1 } },
  )
}

// ---------- a janela da 3/4 de lado ----------

/**
 * A JANELA DA 3/4 COM OS CANOS DE LADO (15/12/2026, a terceira crítica: na 3/4 a fenda virou uma moldura curva em ponto
 * de interrogação, que saía do pino do alto e contornava os canos, e o escuro do vão quase sumia; os canos pareciam
 * grudados na casca). Com os canos para a esquerda ou a direita, a 3/4 desenha a fenda como a de cima: uma abertura
 * escura de 0,5 casa de largo por ~1,3 de alto no lado dos canos, na altura deles, com o lado de dentro reto e o de fora
 * (a soleira) em arco manso, que segue a curva do casco sem sair dele; a moldura de chapa em volta e o escuro de dentro
 * em volta da raiz de cada cano. O lado de dentro reto deixa a moldura longe da tampa do alto (com os dois lados em
 * arco, a ponta de cima encostava nela, e a abertura voltava a ligar ao pino). O vão de verdade não serve aqui: no casco
 * de 2,3 casas visto a 3/4, a metade de trás de um vão de 1,5 casa some atrás da silhueta, e o recorte comia a beira do
 * domo. As medidas são da tela, no referencial do domo: `u` a partir do meio dele para o lado dos canos, `v` a partir do
 * meio do pé para baixo. `de`/`ate`: as linhas de cima e de baixo (cabem os três canos da tripla, de -63,6 a 7,6);
 * `largura`: no meio; `arco`: quanto o lado de fora recua nas pontas; `folga`: entre a moldura e a silhueta.
 */
const JANELA = { de: -63, ate: 11, largura: 28, arco: 13, folga: 1.5 } as const
const MOLDURA_DA_JANELA = 4.6
const MEIO_DA_JANELA = (JANELA.de + JANELA.ate) / 2
const MEIA_ALTURA_DA_JANELA = (JANELA.ate - JANELA.de) / 2
/** O escuro de dentro: o motor ergue para o escuro da forja (o piso de luz), mais claro que ele não fica. */
const ESCURO_DE_DENTRO: Rgb = [0x1e, 0x1c, 0x26]
/** O tom da moldura em cada lado: o de dentro (o do alto do casco), o de fora (a soleira), o de cima e o de baixo. */
const TOM_DA_MOLDURA = [0.5, 0.36, 0.44, 0.2] as const

/** A meia largura da silhueta do domo na 3/4, na linha `v` (a conta de `silhuetaDaCalota`). */
function meiaLarguraNa34(v: number): number {
  const m = v + ANEL.alto
  const alta = modulo(RAIO_DO_DOMO, ALTO_DO_DOMO)
  return m < 0 ? RAIO_DO_DOMO * Math.sqrt(Math.max(0, 1 - (m / alta) ** 2)) : Math.sqrt(Math.max(0, RAIO_DO_DOMO * RAIO_DO_DOMO - m * m))
}

/** Quanto os lados compridos recuam na linha `v`: nada no meio, `arco` nas pontas. */
function recuoDoArco(v: number): number {
  return JANELA.arco * ((v - MEIO_DA_JANELA) / MEIA_ALTURA_DA_JANELA) ** 2
}

/** O lado de fora da janela (o da soleira) no meio dela: o maior que deixa a moldura dentro da silhueta em toda linha. */
const FORA_DA_JANELA = (() => {
  let fora = Infinity
  for (let v = JANELA.de - MOLDURA_DA_JANELA; v <= JANELA.ate + MOLDURA_DA_JANELA; v += 0.5) {
    const naLinha = Math.min(JANELA.ate, Math.max(JANELA.de, v))
    fora = Math.min(fora, meiaLarguraNa34(v) - MOLDURA_DA_JANELA - JANELA.folga + recuoDoArco(naLinha))
  }
  return fora
})()

/** As distâncias (com sinal, positivas fora) do ponto (u, v) aos lados da janela, em `AOS_LADOS`: dentro, fora, cima, baixo. */
const AOS_LADOS = new Float64Array(4)
function aosLados(u: number, v: number): void {
  const vv = Math.min(JANELA.ate, Math.max(JANELA.de, v))
  const dobra = (2 * JANELA.arco * (vv - MEIO_DA_JANELA)) / (MEIA_ALTURA_DA_JANELA * MEIA_ALTURA_DA_JANELA)
  const inclina = Math.sqrt(1 + dobra * dobra)
  AOS_LADOS[0] = FORA_DA_JANELA - JANELA.largura - u
  AOS_LADOS[1] = (u - FORA_DA_JANELA + recuoDoArco(vv)) / inclina
  AOS_LADOS[2] = JANELA.de - v
  AOS_LADOS[3] = v - JANELA.ate
}

/** A janela (crescida `mais` px) como forma, na tela, para o domo `d` com os canos de lado. */
function formaDaJanela(d: Domo, mais: number): Forma {
  const lado = Math.sign(d.ux)
  const dentro = FORA_DA_JANELA - JANELA.largura - mais
  const fora = FORA_DA_JANELA + mais
  const [x0, x1] = lado > 0 ? [d.cx + dentro, d.cx + fora] : [d.cx - fora, d.cx - dentro]
  return {
    b: [x0 - 1, d.cy + JANELA.de - mais - 1, x1 + 1, d.cy + JANELA.ate + mais + 1],
    d(X, Y) {
      aosLados(lado * (X - d.cx), Y - d.cy)
      return Math.max(AOS_LADOS[0], AOS_LADOS[1], AOS_LADOS[2], AOS_LADOS[3]) - mais
    },
  }
}

/** A luz na raiz dos canos: dentro do casco, a sombra da janela; fora dele, o sol. */
function luzNaJanela(d: Domo): LuzNoPonto {
  return (ao, a, z) => {
    const sobe = (z - d.base) / d.alto
    return passoSuave(-2, 6, modulo(ao, a) - d.raio * Math.sqrt(Math.max(0, 1 - sobe * sobe)))
  }
}

/** O casco inteiro, sem vão: as peças do `porOCasco` que ficam dentro da silhueta (as do vão vazio ficam longe). */
function porOCascoInteiro(b: Bancada, d: Domo, chapa: ChapaDoDomo, ferro: EscalaDeTons): void {
  const casco: PecaNaVista[] = []
  porOCasco({ k: b.k, pecas: casco }, { ...d, fenda: SEM_VAO }, chapa, ferro, [])
  const corte = naEscala(silhuetaDaCalota(d), b.k)
  for (const p of casco) {
    const forma = dentroDe(p.forma, corte)
    if (forma.b[0] < forma.b[2] && forma.b[1] < forma.b[3]) b.pecas.push({ ...p, forma })
  }
}

/**
 * A 3/4 com os canos de lado: o casco inteiro, o escuro da janela, a moldura e os canos, que só aparecem do lado de
 * dentro da janela para fora (a raiz, mais para dentro, fica atrás do casco).
 */
function porAJanelaDeLado(b: Bancada, d: Domo, chapa: ChapaDoDomo, ferro: EscalaDeTons, canos: readonly CanoDoDomo[]): void {
  const lado = Math.sign(d.ux)
  porOCascoInteiro(b, d, chapa, ferro)
  const silhueta = silhuetaDaCalota(d)
  const janela = formaDaJanela(d, 0)
  por(b, dentroDe(janela, silhueta), (_X, _Y, s) => {
    s[0] = ESCURO_DE_DENTRO[0]
    s[1] = ESCURO_DE_DENTRO[1]
    s[2] = ESCURO_DE_DENTRO[2]
  }, { contorno: 0, semente: 62400 })
  // A moldura: a chapa grossa em volta, aparafusada; o lado de dentro (o do alto do casco) e o de cima pegam a luz, a
  // soleira pega a de cima, e o de baixo fica na sombra. Ela faz sombra no escuro de dentro: a abertura ganha fundo.
  const moldura = formaDaJanela(d, MOLDURA_DA_JANELA)
  por(
    b,
    dentroDe({ b: moldura.b, d: (X, Y) => Math.max(moldura.d(X, Y), -janela.d(X, Y)) }, silhueta),
    (X, Y, s, p) => {
      aosLados(lado * (X - d.cx), Y - d.cy)
      let qual = 0
      for (let i = 1; i < 4; i += 1) if (AOS_LADOS[i] > AOS_LADOS[qual]) qual = i
      const t = TOM_DA_MOLDURA[qual] - (0.16 * ((X - d.cx) * 0.79 + (Y - d.cy + d.alto * 0.7) * 0.61)) / d.raio + ruido(X * 0.12 + p.su, Y * 0.12 + p.sv) * 0.25 + batida(X, Y, p) * 0.4
      tingir(s, chapa.tons, t)
      sujar(s, FERRUGEM, 0.4 * escorrido(X * 1.2, Y * 1.2, 0.3, p))
    },
    { bisel: 1.2, contorno: 0.26, semente: 62410, projeta: { dist: 1.8, forca: 0.36, suave: 1 } },
  )
  // Três parafusos no lado de dentro, onde os canos não passam.
  const dentro = FORA_DA_JANELA - JANELA.largura - MOLDURA_DA_JANELA / 2
  const parafusos: readonly (readonly [number, number])[] = [
    [dentro, JANELA.de - MOLDURA_DA_JANELA / 2],
    [dentro, MEIO_DA_JANELA],
    [dentro, JANELA.ate + MOLDURA_DA_JANELA / 2],
  ]
  parafusos.forEach(([u, v], i) => {
    por(b, elipse(d.cx + lado * u, d.cy + v, 1.55, 1.55), (_X, _Y, s) => tingir(s, ferro, 0.4), { bisel: 1.3, contorno: 0.3, semente: 62420 + i, projeta: { dist: 1, forca: 0.34, suave: 0.7 } })
  })
  // Os canos, o de mais longe primeiro, cortados no lado de dentro da janela.
  const cortados: PecaNaVista[] = []
  const acesa = luzNaJanela(d)
  const emFila = [...canos].sort((p, q) => (p.a - q.a) * lado)
  emFila.forEach((cano, i) => porOCano({ k: b.k, pecas: cortados }, d, cano, ferro, 62200 + i * 20, { altura: cano.z - FENDA.zSoleira - 1, acesa }))
  const doLadoDeDentro: Forma = {
    b: [-LADO * 2, -LADO * 2, LADO * 2, LADO * 2],
    d(X, Y) {
      aosLados(lado * (X - d.cx), Y - d.cy)
      return AOS_LADOS[0]
    },
  }
  const corte = naEscala(doLadoDeDentro, b.k)
  for (const p of cortados) b.pecas.push({ ...p, forma: dentroDe(p.forma, corte) })
}

/**
 * A escotilha (15/12/2026, a crítica: as duas tiras da dobradiça, o pino e a alça liam como um plugue em E): a gola, a
 * tampa redonda lisa e abaulada, UMA alça perto da beira de cá e a dobradiça como um bloco só na beira de lá.
 */
function porAEscotilhaLisa(b: Bancada, d: Domo, ao: number, a: number, raio: number, chapa: EscalaDeTons, ferro: EscalaDeTons, semente: number): void {
  const onde = assentoNoCasco(d, ao, a)
  const [lu, lv] = onde.rumoDaLuz
  const grossa = 3.2
  por(b, onde.disco(raio + 1.8, -0.4), (X, Y, s, p) => tingir(s, ferro, 0.1 + 0.16 * Math.max(0, onde.luz) + batida(X, Y, p) * 0.5), { bisel: 1.2, contorno: 0.26, semente })
  por(b, uniao(onde.disco(raio, 0), onde.disco(raio, grossa)), (X, Y, s, p) => tingir(s, chapa, 0.07 + batida(X, Y, p) * 0.4), { contorno: 0.3, semente: semente + 1, projeta: { dist: 2.8, forca: 0.36, suave: 1.1 } })
  por(b, onde.disco(raio - 0.5, grossa), (X, Y, s, p) => {
    onde.naChapa(X, Y, grossa)
    const [u, v] = NA_CHAPA
    const longe = modulo(u, v)
    const rumo = (u * lu + v * lv) / Math.max(longe, 0.5)
    tingir(s, chapa, 0.1 + 0.36 * Math.max(0, onde.luz) + (0.15 * rumo * longe) / raio - 0.08 * passoSuave(raio * 0.8, raio, longe) + batida(u * 1.2, v * 1.2, p))
    sujar(s, FERRUGEM, 0.42 * escorrido(v * 1.2, u, 0.3 + 0.4 * passoSuave(-raio, raio, u), p))
  }, { bisel: 1.8, contorno: 0.16, semente: semente + 2 })
  const peca = (u0: number, v0: number, u1: number, v1: number, w: number, r: number, tom: number, dist: number, n: number): void => {
    const [ax, ay] = onde.naTela(u0, v0, w)
    const [bx, by] = onde.naTela(u1, v1, w)
    por(b, capsula(ax, ay, bx, by, r), (X, Y, s, p) => tingir(s, ferro, tom + pincelada(X * 2, Y * 2, p) * 0.5), { bisel: r * 0.95, contorno: 0.3, semente: semente + 3 + n, projeta: { dist, forca: 0.36, suave: 0.8 } })
  }
  // A dobradiça: um bloco só, curto e grosso, na beira de lá (ladeira acima).
  peca(-raio - 1.4, -raio * 0.28, -raio - 1.4, raio * 0.28, grossa + 0.8, 3.1, 0.36, 1.6, 0)
  // A alça: uma só, curta, perto da beira de cá.
  peca(raio * 0.56, -raio * 0.2, raio * 0.56, raio * 0.2, grossa + 2.4, 1.5, 0.5, 2, 1)
}

/** A torreta inteira, com os canos pedidos. */
export function montarTorreta(canos: readonly CanoDoDomo[]): MontarMovel {
  return (c: ContextoDoMovel, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const chapa = tonsDaPintura(c.m.domo.rgb)
    const ferro = tonsDe(c.m.canos.rgb)
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, 1, 0)
      const domoEm = (olhar: Olhar): Domo => ({ olhar, cx: -RECUO * ux, cy: -RECUO * uy, ux, uy, base: ANEL.alto, raio: RAIO_DO_DOMO, alto: ALTO_DO_DOMO, fenda: FENDA })
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          const b: Bancada = { k, pecas }
          const d = domoEm(olhar)
          const daVista = olhar === 1 && uy === 0 ? canos.map(afinado) : canos
          porOAnel(b, d, ferro)
          const casco: ChapaDoDomo = { tons: chapa, gomos: GOMOS, semente: 62100, mossas: MOSSAS, tampa: RAIO_DA_TAMPA, sombra: SOMBRA_NO_ANEL, brilho: 1 }
          if (olhar === 1 && Math.abs(uy) < 0.5) {
            // Na 3/4 com os canos de lado, a fenda é a janela desenhada como a de cima (a terceira crítica).
            porAJanelaDeLado(b, d, casco, ferro, daVista)
          } else {
            porOCasco(b, d, casco, ferro, daVista)
            porOsParafusos(b, d, ferro, 62180)
            // Depois dos parafusos: o casco por cima da janela tapa os dois que ficavam na moldura do alto. Só na 3/4: de
            // cima a fenda é o retângulo de 0,5 x 1,5 casa com a moldura em volta, e o gomo da frente segue até ela.
            if (olhar === 1) porOLintel(b, d, casco, ferro)
          }
          porATampa(b, d, RAIO_DA_TAMPA, ferro, 62200)
          porAEscotilhaLisa(b, d, ESCOTILHA.ao, ESCOTILHA.a, ESCOTILHA.raio, chapa, ferro, 62300)
          return pecas
        },
        sombras: sombrasDaTorreta(domoEm(0), canos, k),
        corDoPiso: ESCURO_DA_FORJA,
      }
    })
  }
}

/**
 * As frações da altura dos canos em que a sombra arrastada da 3/4 é posta: a faixa vai do pé do cano e passa um pouco
 * da sombra dele, para ler como faixa que cai para baixo e à direita, e não como um quadrado solto (crítica de 15/12).
 */
const FRACOES_DO_ARRASTO: readonly number[] = [0, 0.5, 1, 1.5]

/** As sombras no chão: o contato do anel, o corpo do domo e cada cano. */
function sombrasDaTorreta(d: Domo, canos: readonly CanoDoDomo[], k: number): Sombra[] {
  // A sombra do corpo vai um pouco mais longe que antes (0,62), para a faixa dos canos sair dela (15/12/2026). As sombras
  // são as mesmas nas duas vistas: a 3/4 desta peça nasce da cena de cima (`montarNasDuasVistas`).
  const meia = (ANEL.alto + ALTO_DO_DOMO) * 0.8
  const corpo = capsula(d.cx, d.cy, d.cx + SOMBRA_X * meia, d.cy + SOMBRA_Y * meia, ANEL.raio - 3)
  const sombras: Sombra[] = [
    { ...contato(naEscala(elipse(d.cx, d.cy, ANEL.raio, ANEL.raio), k), 0.4) },
    { forma: naEscala(corpo, k), z: 0, suave: 5 * k, forca: 0.3 },
    { forma: naEscala(deslocada(elipse(d.cx, d.cy, ANEL.raio, ANEL.raio), 2.2, 1.8), k), z: 0, suave: 2 * k, forca: 0.36 },
  ]
  for (const cano of canos) {
    const inteiro = trechoDaLuva(d, cano, { de: 0, ate: COMPRIMENTO_DO_CANO, raio: RAIO_DO_CANO })
    const s = sombraDaCorrente([inteiro], ALTURA_DOS_CANOS, 2.4 * k, 0.3)
    // Na 3/4 o cano aparece um palmo acima do chão, e a sombra dele, só deslocada, ficava um quadrado solto (15/12/2026):
    // ela vai arrastada desde debaixo do cano, numa faixa só que sai de debaixo do domo para baixo à direita.
    const forma = FRACOES_DO_ARRASTO.map((t) => sombraDaCorrente([inteiro], ALTURA_DOS_CANOS * t, 0, 0).forma).reduce((x, y) => uniao(x, y))
    sombras.push({ ...s, forma: naEscala(forma, k) })
  }
  return sombras
}

export const montarTorretaEmDomo: MontarMovel = montarTorreta(canosDaTorreta([-18, 18]))
