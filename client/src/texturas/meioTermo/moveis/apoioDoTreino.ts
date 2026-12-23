/**
 * APOIO DO TREINO (22/12/2026, família "Música e treino" do item 16 do goal): a flecha (deitada e cravada) e o disco
 * de palha pintado, que o alvo encostado na parede, o par de discos, o alvo caído e as flechas soltas dividem.
 *
 * O alvo é uma corda de palha enrolada em caracol e costurada, com os anéis pintados por cima. O que o separa de um
 * escudo, de uma tampa ou de um tapete visto de cima: a beira de palha nua, mais clara e mais grossa que a tinta, com os
 * pontos da costura; e as flechas.
 *
 * Encostado na parede ele fica quase em pé, e de cima se vê a face achatada numa elipse, com a grossura da palha atrás,
 * rente à parede. A altura quem conta é a sombra: cada fatia do disco faz a dela, a do pé encostada e a do alto longe.
 */
import { misturar, type Rgb } from '../../ruido'
import { cadeia, caixa, capsula, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { fioDePalha } from './apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, tingir, traco } from './apoioDosLivrosEPapeis'
import { coisaEm, cravo, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'
import { contida, limitar, postaEm, type Onde } from './apoioDasArmas'
import { curva } from './apoioDaPolvoraCaixaEMochila'

// ---------- as cores ----------

/** Onde a coisa fica e de que é feita: a tábua do pé, a haste das flechas e a tinta dos anéis e da pena-guia. */
export interface Patio extends Onde {
  readonly madeira: MaterialDaPeca
  readonly haste: MaterialDaPeca
  readonly pintura: Rgb
}

const PALHA: Rgb = [0xce, 0xae, 0x66]
const PALHA_FUNDA: Rgb = [0x9c, 0x7e, 0x46]
/** A tinta clara dos anéis: cal amarelada, nunca branco. */
const CAL: Rgb = [0xe2, 0xd8, 0xc0]
/** O barbante da costura e o fundo do furo de flecha. */
const BARBANTE: Rgb = [0x7e, 0x62, 0x3a]
const FUNDO_DO_FURO: Rgb = [0x4e, 0x3a, 0x24]
/** A vara raspada das flechas, bem clara, e quanto da madeira escolhida entra nela. */
const VARA: Rgb = [0xe8, 0xd6, 0xac]
const MADEIRA_NA_HASTE = 0.4
const PENA: Rgb = [0xce, 0xc2, 0xa2]
const FERRO_DA_PONTA: MaterialDaPeca = { classe: 'metal', rgb: [0x60, 0x64, 0x67] }
const SEM_COR = liso([0, 0, 0])

/** A haste das flechas, na madeira escolhida: clara em todas, para ler em cima do chão escuro, mas cada uma no seu tom. */
export function hasteDe(madeira: MaterialDaPeca): MaterialDaPeca {
  return liso(misturar(VARA, madeira.rgb, MADEIRA_NA_HASTE))
}

// ---------- a flecha ----------

/** A flecha inteira mede meia casa: do entalhe à ponta (px). */
const ENTALHE = -14.6
const PONTA = 14.6
const MEIA_HASTE = 0.8
const SOMBRA_DA_FLECHA: Projecao = { dist: 1.1, forca: 0.36, suave: 0.6 }

/** A haste, redonda e com o veio ao comprido. */
function haste(q: Patio, coisa: Coisa, de: number, ate: number, sem: number): void {
  coisa.por(capsula(de, 0, ate, 0, MEIA_HASTE), q.haste, {
    bisel: 0.75,
    contorno: 0.24,
    projeta: SOMBRA_DA_FLECHA,
    textura: coisa.pintada((px, py, s) => {
      s[3] += ruido(px * 0.12 + sem, py * 2.2) * 0.16
    }),
  })
}

/** O que muda de uma flecha para a outra: onde a barba da pena abriu (0 a 1), se abriu, e de que ave ela é. */
export interface Aspecto {
  readonly falha?: number
  readonly pena?: Rgb
}

/** A pena parda, de ganso cinzento: a segunda flecha do feixe. */
export const PENA_PARDA: Rgb = [0xa2, 0x90, 0x76]

/**
 * As penas, de `de` (perto do entalhe) a `ate`: duas abas que caem da haste, uma na luz e a outra na sombra, e a
 * pena-guia em pé no meio, na cor da tinta.
 */
function penas(q: Patio, coisa: Coisa, de: number, ate: number, larga: number, { falha, pena = PENA }: Aspecto): void {
  const L = ate - de
  for (const lado of [-1, 1] as const) {
    const aba = poligono([[ate, 0.3 * lado], [ate - 0.3 * L, larga * 0.74 * lado], [ate - 0.62 * L, larga * lado], [de, larga * 0.94 * lado], [de + 0.17 * L, 0.3 * lado]])
    coisa.por(aba, liso(pena), {
      bisel: 0.4,
      contorno: 0.2,
      luz: contida(claridade(coisa.luz, 0, -0.5 * lado)) * 0.6,
      projeta: { dist: 1, forca: 0.3, suave: 0.6 },
      textura: coisa.pintada((px, py, s, escala) => {
        // As barbas saem da haste para fora e para trás.
        const t = (px + Math.abs(py) * 1.1 - de) / L
        const barba = t * L * 0.95
        s[3] = Math.min(LUZ_DA_PENA, s[3] + 0.09 * Math.sin(barba * Math.PI * 2) - 0.07 * (Math.abs(py) / larga))
        if (falha !== undefined && lado === 1) s[5] = 1 - traco((t - falha) * L, 0.42, escala) * limitar(Math.abs(py) - 0.9, 0, 1)
      }),
    })
  }
  const guia = poligono([[ate + 0.2, 0], [ate - 0.35 * L, -0.85], [de + 0.2 * L, -0.95], [de + 0.05 * L, -0.2], [de + 0.2 * L, 0.45], [ate - 0.35 * L, 0.4]])
  coisa.por(guia, liso(q.pintura), { bisel: 0.5, contorno: 0.16, projeta: { dist: 0.8, forca: 0.3, suave: 0.4 } })
}

/** A pena clara não passa disto de luz. */
const LUZ_DA_PENA = 0.07

/** As voltas de linha que prendem a pena e a ponta. */
function linha(q: Patio, coisa: Coisa, x: number, larga = 0.7): void {
  coisa.por(caixa(x - larga, -MEIA_HASTE - 0.2, x + larga, MEIA_HASTE + 0.2, 0.3), liso(misturar(q.pintura, [0x40, 0x34, 0x2c], 0.45)), { bisel: 0.6, contorno: 0.2 })
}

const FERRO_DA_FLECHA = poligono([[9.2, -0.95], [10.5, -1.05], [11, -2.35], [PONTA + 0.4, 0], [11, 2.35], [10.5, 1.05], [9.2, 0.95]])

/** A ponta de ferro: a folha de quina no meio, com uma face na luz e a outra na sombra. */
function pontaDeFerro(coisa: Coisa, sem: number): void {
  const [daLuz, daSombra] = [claridade(coisa.luz, 0, 0.7), claridade(coisa.luz, 0, -0.7)]
  coisa.por(FERRO_DA_FLECHA, FERRO_DA_PONTA, {
    tabua: 0,
    bisel: 0.4,
    contorno: 0.2,
    metal: 0.12,
    semente: sem,
    projeta: SOMBRA_DA_FLECHA,
    textura: coisa.pintada((px, py, s) => {
      s[3] += (py < 0 ? daLuz : daSombra) + 0.06 + ruido(px * 0.6 + sem, py) * 0.1
    }),
  })
}

/** Uma flecha deitada, com a ponta para +x. */
export function flecha(q: Patio, posto: Posto, sem: number, aspecto: Aspecto = {}): void {
  const coisa = postaEm(q, posto)
  const silhueta = uniao(capsula(ENTALHE, 0, 10, 0, MEIA_HASTE), poligono([[-5, 0], [-9.6, -2.7], [-13.6, -2.6], [-13.6, 2.6], [-9.6, 2.7]]))
  coisa.sombra(uniao(silhueta, FERRO_DA_FLECHA), 1.9)
  haste(q, coisa, ENTALHE, 10, sem)
  pontaDeFerro(coisa, sem)
  linha(q, coisa, 8.7)
  penas(q, coisa, -13.4, -5, 2.75, aspecto)
  linha(q, coisa, -4.6, 0.6)
  // O entalhe da corda, na ponta de trás.
  coisa.por(caixa(ENTALHE - 0.9, -0.28, ENTALHE + 0.7, 0.28), liso(FUNDO_DO_FURO), { bisel: 0, contorno: 0, alfa: 0.8 })
}

/**
 * Uma flecha cravada: o posto é o furo, e a ponta, já dentro da palha, aponta para `ang`. A sombra nasce no furo e abre
 * até as penas: é isso que a tira da face do alvo e a põe no ar.
 */
export function flechaCravada(q: Patio, posto: Posto, comp: number, sem: number, aspecto: Aspecto = {}): void {
  const { c, cena } = q
  const coisa = coisaEm(c, cena, posto)
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const n = Math.hypot(lx, ly)
  const rabo: Ponto = [posto.x - Math.cos(posto.ang) * comp, posto.y - Math.sin(posto.ang) * comp]
  const cai = (px: number): Ponto => [rabo[0] - (lx / n) * px, rabo[1] - (ly / n) * px]
  const perto = cai(ABRE_A_SOMBRA)
  const naPalha = uniao(capsula(posto.x, posto.y, perto[0], perto[1], 0.9), capsula(perto[0], perto[1], perto[0] + (posto.x - rabo[0]) * 0.36, perto[1] + (posto.y - rabo[1]) * 0.36, 1.9))
  cena.partes.push(c.peca(naPalha, SEM_COR, { alfa: 0, bisel: 0, contorno: 0, projeta: { dist: 0.01, forca: 0.34, suave: 0.8 } }))
  cena.sombras.push({ forma: capsula((posto.x + rabo[0]) / 2, (posto.y + rabo[1]) / 2, rabo[0], rabo[1], 1.7), z: 13, solta: true, forca: 0.2, suave: 1.4 })
  coisa.por(elipse(-0.3, 0, 1.5, 1.35), liso(FUNDO_DO_FURO), { alfa: 0.7, bisel: 0, contorno: 0, suave: 0.8 })
  haste(q, coisa, -comp, -0.2, sem)
  penas(q, coisa, -comp + 0.6, -comp + 6.8, 2.5, aspecto)
  linha(q, coisa, -comp + 7.2, 0.5)
  coisa.por(elipse(-comp, 0, 0.95, 0.95), q.haste, { bisel: 0.6, contorno: 0.24, luz: -0.1 })
}

/** Quanto a sombra da flecha cravada se afasta dela, nas penas (px). */
const ABRE_A_SOMBRA = 3.4

// ---------- o disco de palha ----------

/** Um anel pintado: até onde vai (fração do raio) e se é da tinta escolhida ou da cal. De fora para dentro. */
export interface Anel {
  readonly ate: number
  readonly daTinta: boolean
}

const ANEIS: readonly Anel[] = [{ ate: 0.8, daTinta: true }, { ate: 0.6, daTinta: false }, { ate: 0.31, daTinta: true }]

export interface Disco {
  readonly x: number
  readonly y: number
  readonly R: number
  /** A altura da face vista de cima, em fração da largura: 1 = deitado no chão. */
  readonly achata: number
  readonly sem: number
  readonly aneis?: readonly Anel[]
  /** A partir de onde a tinta falha: menor = mais gasta. */
  readonly gasta?: number
  /** Os furos de flecha que ficaram, na medida do disco deitado. */
  readonly furos?: readonly Ponto[]
}

/** A largura de cada volta da corda de palha (px). */
const VOLTA = 2.7
/** A última volta fica sem tinta e mais grossa: é a beira do alvo. */
const BEIRA = 2.9

/** A cal dos anéis não passa disto de luz, senão estoura em branco. */
const LUZ_DA_CAL = 0.05

/** A palha enrolada e costurada, com os anéis por cima, no referencial do disco. */
function palhaPintada(q: Patio, coisa: Coisa, d: Disco): Textura {
  const { R, achata, sem, aneis = ANEIS, gasta = 0.22, furos = [] } = d
  const daTinta = misturar(q.pintura, PALHA, 0.12)
  return coisa.pintada((px, py, s, escala) => {
    const dy = py / achata
    const r = Math.hypot(px, dy) || 1e-6
    const [cosA, sinA] = [px / r, dy / r]
    const a = Math.atan2(dy, px) / (Math.PI * 2)
    // Quantos px de tela uma volta ocupa onde ela é mais estreita: apertada demais, vira ruído.
    const nitida = limitar((VOLTA * achata * escala - 1) / 2.4, 0.24, 1)
    const volta = r / VOLTA - a
    const n = Math.floor(volta)
    const lombo = Math.sin((volta - n) * Math.PI)
    const pontos = Math.max(5, Math.round((n + 1) * 2.4))
    const f = a * pontos + n * 0.5
    const ateOPonto = Math.abs(f - Math.round(f)) * ((Math.PI * 2 * r) / pontos)
    s[3] += nitida * (0.22 * lombo - 0.15 - 0.15 * traco(ateOPonto, 0.32, escala)) + ruido(px * 0.45 + sem, dy * 0.45) * 0.1 + ruido(px * 1.5, dy * 1.5 + sem) * 0.07
    s[3] += claridade(coisa.luz, (-0.1 * px) / R, (-0.1 * dy) / R)
    // A tinta: o anel torto de quem pintou à mão, falhada onde a flecha e a chuva comeram.
    const porPx = Math.hypot(cosA, sinA / achata)
    const torto = r + ruido(cosA * 2.4 + sem, sinA * 2.4) * 1.1
    const falha = ruido(px * 0.36 + sem, dy * 0.36) + ruido(px * 1.25, dy * 1.25 + sem) * 0.6
    const resta = limitar(0.95 - Math.max(0, falha - gasta) * 3.4, 0.12, 0.95) * (0.88 + 0.12 * lombo)
    for (const anel of aneis) tingir(s, anel.daTinta ? daTinta : CAL, resta * limitar(((anel.ate * R - torto) / porPx) * escala + 0.5, 0, 1))
    // A beira de palha nua: a emenda funda com a volta de dentro e o barbante de través.
    tingir(s, PALHA_FUNDA, 0.7 * traco((r - R + BEIRA) / porPx, 0.3, escala))
    if (r > R - BEIRA) {
      s[3] -= 0.1
      const g = a * Math.round(R * 1.15)
      tingir(s, BARBANTE, 0.62 * traco(Math.abs(g - Math.round(g)) * ((Math.PI * 2 * r) / Math.round(R * 1.15)), 0.3, escala))
    }
    if (s[3] > LUZ_DA_CAL) s[3] = LUZ_DA_CAL
    for (const [fx, fy] of furos) tingir(s, FUNDO_DO_FURO, 0.85 * traco(Math.hypot(px - fx, (dy - fy) * achata), 0.7, escala))
  })
}

/** O disco encostado: além da face, a grossura da palha, a parede de trás e a altura do alto dele. */
export interface DiscoEncostado extends Disco {
  readonly grossura: number
  readonly parede: number
  readonly alto: number
}

/** Quanto a face, quase em pé, fica abaixo da luz do aro, que olha para cima, e o teto da luz dele. */
const LUZ_DA_FACE = -0.02
const LUZ_DO_ARO = 0.01

/** O alvo recostado na parede: o aro de palha atrás, cortado rente a ela, e a face achatada na frente. */
export function alvoEncostado(q: Patio, d: DiscoEncostado): void {
  const { x, y, R, achata, grossura, parede, alto, sem } = d
  const ry = R * achata
  const coisa = coisaEm(q.c, q.cena, { x, y, ang: 0 })
  const FATIAS = 5
  for (let i = 0; i < FATIAS; i += 1) {
    const v = -0.84 + (1.68 * i) / (FATIAS - 1)
    const meia = R * Math.sqrt(1 - v * v)
    const z = 3 + ((alto - 3) * (v + 1)) / 2
    q.cena.sombras.push({ forma: capsula(x - meia, y - ry * v, x + meia, y - ry * v, ry * 0.3), z, solta: true, forca: 0.32 - 0.028 * i, suave: 1.1 + 0.4 * i })
  }
  const corpo = uniao(uniao(elipse(0, -grossura, R, ry), elipse(0, 0, R, ry)), caixa(-R, -grossura, R, 0))
  coisa.por(dentroDe(corpo, caixa(-R - 1, parede - y, R + 1, ry + 1)), liso(PALHA), {
    bisel: 0.95,
    contorno: 0.26,
    textura: coisa.pintada((px, py, s, escala) => {
      // Os feixes de palha do aro, ao comprido, e o barbante que os aperta, mais junto perto das pontas.
      const lado = limitar(px / R, -0.98, 0.98)
      // Junto da parede o aro escurece: é o vão entre os dois que diz que ele está encostado, e não pousado de frente.
      s[3] -= 0.34 * Math.exp((parede - y - py) / 1.1)
      s[3] += Math.min(LUZ_DO_ARO, 0.5 * claridade(coisa.luz, -0.8 * lado, 0.8 * Math.sqrt(1 - lado * lado)) - 0.06 + ruido(px * 0.1 + sem, py * 1.7) * 0.2 + ruido(px * 0.7, py * 2.6 + sem) * 0.08)
      const gomos = Math.round(R * 0.62)
      const k = Math.round((Math.acos(limitar(px / R, -1, 1)) / Math.PI) * gomos)
      tingir(s, BARBANTE, 0.5 * traco(px - R * Math.cos((k * Math.PI) / gomos), 0.32, escala))
    }),
  })
  coisa.por(elipse(0, 0, R - 0.3, ry - 0.2), liso(PALHA), { bisel: 0.9, contorno: 0.2, luz: LUZ_DA_FACE, textura: palhaPintada(q, coisa, d), projeta: { dist: 0.5, forca: 0.2, suave: 0.6 } })
}

/** O disco inteiro deitado no chão, com um pedaço da palha comido (`mordida`, no referencial do disco). */
export function alvoDeitado(q: Patio, d: Disco, giro: number, mordida: Forma): void {
  const { x, y, R, sem } = d
  const coisa = coisaEm(q.c, q.cena, { x, y, ang: giro })
  const rasa: Forma = { b: mordida.b, d: (px, py) => mordida.d(px, py) + 1.7 }
  const fundo = menos(elipse(0, 0, R - 0.5, R - 0.5), rasa)
  coisa.sombra(fundo, 5, 0.34)
  coisa.por(fundo, liso(PALHA_FUNDA), {
    bisel: 0.8,
    contorno: 0.24,
    textura: coisa.pintada((px, py, s) => {
      s[3] += ruido(px * 0.3 + sem, py * 0.3) * 0.2 + Math.sin(Math.hypot(px, py) * 3.4) * 0.08
    }),
  })
  coisa.por(menos(elipse(0, 0, R, R), mordida), liso(PALHA), { bisel: 1.2, contorno: 0.28, textura: palhaPintada(q, coisa, d), projeta: { dist: 1.6, forca: 0.36, suave: 0.8 } })
}

/** A última volta da palha, que soltou do disco e ficou no chão: a mesma corda da beira, com o barbante que a aperta. */
export function voltaSolta(q: Patio, pontos: readonly Ponto[], sem: number): void {
  const fio = curva(pontos, 6)
  const andou = [0]
  for (let i = 1; i < fio.length; i += 1) andou.push(andou[i - 1] + Math.hypot(fio[i][0] - fio[i - 1][0], fio[i][1] - fio[i - 1][1]))
  const coisa = coisaEm(q.c, q.cena, { x: 0, y: 0, ang: 0 })
  const corda = cadeia(fio, BEIRA / 2)
  coisa.sombra(corda, 2.6)
  coisa.por(corda, liso(PALHA), {
    bisel: 1.1,
    contorno: 0.28,
    textura: coisa.pintada((px, py, s, escala) => {
      let perto = 0
      let menor = Infinity
      for (let i = 0; i < fio.length; i += 1) {
        const d = (px - fio[i][0]) ** 2 + (py - fio[i][1]) ** 2
        if (d < menor) [menor, perto] = [d, i]
      }
      const [ax, ay] = fio[Math.max(0, perto - 1)]
      const [bx, by] = fio[Math.min(fio.length - 1, perto + 1)]
      const longo = Math.hypot(bx - ax, by - ay) || 1e-6
      const ao = andou[perto] + ((px - fio[perto][0]) * (bx - ax) + (py - fio[perto][1]) * (by - ay)) / longo
      const passo = ao / 3
      s[3] += ruido(ao * 0.4 + sem, Math.sqrt(menor) * 2) * 0.14 - 0.04
      tingir(s, BARBANTE, 0.55 * traco((passo - Math.round(passo)) * 3, 0.32, escala))
    }),
  })
}

/** Fiapos soltos em volta de um ponto, quase todos no rumo `ang`. */
export function fiapos(q: Patio, lugares: readonly (readonly [x: number, y: number, comp: number, ang: number])[]): void {
  lugares.forEach(([x, y, comp, ang], i) => {
    fioDePalha((forma, mat, o) => {
      q.cena.sombras.push({ forma, z: 0.8, forca: 0.22, suave: 0.6 })
      q.cena.partes.push(q.c.peca(forma, mat, { ...o, eixo: ang }))
    }, x, y, comp, ang, 0.94 + 0.06 * (i % 3))
  })
}

// ---------- o pé ----------

/** Um pedaço de tábua do pé do alvo. */
export function tabua(q: Patio, posto: Posto, meia: Ponto, sem: number, altura = 3, tom = 1): void {
  const [mx, my] = meia
  naMadeira(q, postaEm(q, posto), caixa(-mx, -my, mx, my, 0.4), sem, altura, tom)
}

function naMadeira(q: Patio, coisa: Coisa, forma: Forma, sem: number, altura: number, tom: number): void {
  coisa.sombra(forma, altura)
  coisa.por(forma, q.madeira, { tabua: 0, bisel: 0.9, contorno: 0.24, tom, semente: sem, projeta: { dist: 1, forca: 0.32, suave: 0.6 } })
}

/** A travessa do pé que quebrou: a ponta de +x em farpas, com a madeira nova à mostra, e os dois pregos do toco que caiu. */
export function tabuaPartida(q: Patio, posto: Posto, [mx, my]: Ponto, sem: number): void {
  const coisa = postaEm(q, posto)
  const forma = poligono([[-mx, -my], [mx - 2.2, -my], [mx - 0.6, -my * 0.5], [mx - 2.4, -my * 0.05], [mx, my * 0.4], [mx - 1.4, my], [-mx, my]])
  naMadeira(q, coisa, forma, sem, 2.4, 1)
  coisa.por(forma, liso(VARA), {
    bisel: 0,
    contorno: 0.2,
    textura: coisa.pintada((px, py, s, escala) => {
      s[3] += ruido(px * 0.4 + sem, py * 3) * 0.24 - 0.06
      s[5] = 0.7 * limitar((px - mx + 2.9 + ruido(px, py * 2.6 + sem) * 1.8) * escala, 0, 1)
    }),
  })
  for (const y of [-0.55, 0.55]) cravo(coisa.por, mx - 5.4, y, 0.42, FERRO_DA_PONTA, sem + 3)
}
