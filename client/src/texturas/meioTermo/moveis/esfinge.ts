/**
 * ESFINGE (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Deserto;
 * construção nova, do grupo Monumentos). O leão deitado de cabeça de gente, de arenito, em cima de um PLINTO de
 * blocos, com a frente para o sul: as duas PATAS da frente esticadas, lado a lado, com os dedos marcados; o PEITO e
 * os ombros; o LOMBO comprido com o fio da espinha e a ANCA redonda; as COXAS dobradas nos flancos, com as patas de
 * trás encolhidas para a frente; o RABO, que sai da anca e deita no plinto ao lado da coxa do leste. A CABEÇA, entre os
 * ombros, leva o NEMES, o toucado de pano em gomos (as abas abertas atrás das orelhas, as duas fitas que caem no peito
 * e a trança nas costas), a faixa da testa com a naja (o ureu), o rosto um nada de frente (as órbitas, o nariz e a
 * boca) e a barba postiça no peito. Figura inventada no TIPO da esfinge egípcia, sem copiar nenhuma estátua.
 *
 * DE CIMA COM VOLUME, como o iglu e a tenda: a luz de cima à esquerda arredonda o lombo, a cabeça projeta a sombra no
 * peito e o corpo no plinto. NA 3/4 (derivada) as alturas saem das sombras: o plinto, as patas sobre ele, o corpo e,
 * no alto, a cabeça; o que fica deitado no plinto (o rabo, a areia, os cacos) tem o furo da sua coluna aberto nas de
 * cima, para não subir com elas. Os gomos do nemes são riscos de cinzel (luz e escuro fracos), não listra pintada.
 *
 * EM RUÍNA (`montarEsfingeEmRuina`): o mesmo corpo, gasto. O rosto caiu (fica a quebra, funda e áspera), a aba do
 * oeste do nemes partiu e o pedaço jaz no plinto ao lado da pata, a barba e a ponta do rabo sumiram, a pedra rachou no
 * lombo, o canto do sudeste do plinto desabou (os blocos caídos no chão) e a areia que o vento trouxe enterra o canto
 * do noroeste e junta entre as patas.
 *
 * Desenhada em 112 x 224 px (2 x 4 casas); esticada, escala pelo menor lado e fica no meio. Material: `pedra` (o
 * plinto e a estátua; arenito de partida). A areia e o escuro das fendas são fixos.
 */
import { hash } from '../../ruido'
import { caixa, cadeia, capsula, dentroDe, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'

/** A pegada do desenho (px do protótipo): 2 x 4 casas. */
const LARGURA_DO_DESENHO = 2 * G
const ALTURA_DO_DESENHO = 4 * G

// ---------- as alturas da 3/4 (px do protótipo; as sombras com `z` viram as colunas da 3/4) ----------

const ALTURA_DO_PLINTO = 0.22 * G
const ALTURA_DAS_PATAS = 0.42 * G
const ALTURA_DO_CORPO = 0.95 * G
const ALTURA_DA_CABECA = 1.45 * G

// ---------- as medidas (px do desenho; meio da pegada em 0, 0; y para baixo, a frente ao sul) ----------

/** O degrau de baixo do plinto e o tampo dele. */
const DEGRAU = { x: 55, norte: -108, sul: 110 } as const
const TAMPO = { x: 50, norte: -103, sul: 105 } as const
/** Os blocos do tampo: o comprimento e a fiada (as fiadas correm de leste a oeste, com a junta desencontrada). */
const BLOCO = { comprido: 25, fiada: 21 } as const
/** As patas da frente: o x de cada uma, do ombro (y) até a ponta (y), o raio da perna e a pata. */
const PATA = { x: 17.5, ombro: 2, ponta: 79, raio: 8.8, rx: 10.8, ry: 9.6 } as const
/** O ponto atrás da cabeça de onde saem os gomos do nemes. */
const NUCA = { x: 0, y: -4 } as const

// ---------- as cores fixas ----------

/** A areia que o vento junta (a mesma família do chão Areia, contida). */
const AREIA: MaterialDaPeca = { classe: 'liso', rgb: [0xc8, 0xb0, 0x86] }
/** O fundo das fendas, das órbitas e da quebra. */
const FENDA: MaterialDaPeca = { classe: 'liso', rgb: [0x5c, 0x4c, 0x3b] }

/** Sorteio fixo de 0 a 1: a mesma esfinge em toda tela. */
function sorteio(i: number, semente: number): number {
  return hash(i, semente, 1201)
}

/** Um bloco de pedra deitado no chão, girado de `a` radianos. */
function blocoGirado(x: number, y: number, rx: number, ry: number, a: number): Forma {
  const co = Math.cos(a)
  const si = Math.sin(a)
  const ponto = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
  return poligono([ponto(-rx, -ry), ponto(rx, -ry), ponto(rx, ry), ponto(-rx, ry)])
}

/** A forma desenhada em px do desenho, levada para a pegada (escala `k`, meio no meio). */
function escalar(f: Forma, k: number): Forma {
  return { b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }
}

/** O meio da caixa da forma: é por ele que a 3/4 escolhe a coluna em que a peça sobe. */
function meioDa(f: Forma): Ponto {
  return [(f.b[0] + f.b[2]) / 2, (f.b[1] + f.b[3]) / 2]
}

/** A mesma forma com a caixa esticada para o leste: o meio dela sai do corpo e a peça fica deitada no plinto na 3/4. */
function foraDoCorpo(f: Forma): Forma {
  return { b: [f.b[0], f.b[1], Math.max(f.b[2], 2 * 46 - f.b[0]), f.b[3]], d: (x, y) => f.d(x, y) }
}

/** A mesma forma com a caixa esticada para o sul até `y`: o meio dela desce (a pata não sobe com a cabeça na 3/4). */
function paraOSul(f: Forma, y: number): Forma {
  return { b: [f.b[0], f.b[1], f.b[2], Math.max(f.b[3], y)], d: (x, yy) => f.d(x, yy) }
}

/** A coluna com um furo miúdo em cada ponto: a peça baixa cujo meio cai ali não sobe com ela. */
function furada(f: Forma, pontos: readonly Ponto[]): Forma {
  return pontos.reduce((forma, [x, y]) => menos(forma, elipse(x, y, 0.6, 0.6)), f)
}

// ---------- as texturas (a da pedra da classe, com o que o cinzel e o tempo deixaram) ----------

const PEDRA_DA_CLASSE = texturaDaClasse('pedra')

/** O tempo na pedra: manchas largas e fracas (mais fortes na ruína) e o grão da classe. */
function texGasta(k: number, forca: number, camadas = false): Textura {
  return (u, v, x, y, p, s, escala) => {
    // As camadas do arenito (a textura da classe) só no plinto: na estátua lavrada elas liam listra (1a folha).
    if (camadas && PEDRA_DA_CLASSE !== null) PEDRA_DA_CLASSE(u, v, x, y, p, s, escala)
    const xd = x / k
    const yd = y / k
    s[3] += ruido(xd * 0.045 + 11, yd * 0.045) * 0.1 * forca + ruido(xd * 0.16, yd * 0.16 + 7) * 0.05 * forca + ruido(xd * 1.3, yd * 1.3 + 2) * 0.045
  }
}

/** Os blocos do tampo do plinto: a junta funda e, do lado da luz de cada bloco, a aresta clara. */
function texDasJuntas(k: number, forca: number): Textura {
  const gasta = texGasta(k, forca, true)
  return (u, v, x, y, p, s, escala) => {
    gasta(u, v, x, y, p, s, escala)
    const xd = x / k
    const yd = y / k
    const fiada = Math.floor((yd - TAMPO.norte) / BLOCO.fiada)
    const desloca = (fiada % 2) * BLOCO.comprido * 0.5 + sorteio(fiada, 3) * 6
    const fx = (((xd + desloca) % BLOCO.comprido) + BLOCO.comprido) % BLOCO.comprido
    const fy = (((yd - TAMPO.norte) % BLOCO.fiada) + BLOCO.fiada) % BLOCO.fiada
    const junta = Math.min(Math.min(fx, BLOCO.comprido - fx), Math.min(fy, BLOCO.fiada - fy))
    if (junta < 0.8) s[3] -= 0.2 * (1 - junta / 0.8)
    else if ((fx < 2.2 && fx > 0.8) || (fy < 2.2 && fy > 0.8)) s[3] += 0.045
  }
}

/**
 * Os gomos do nemes: as faixas do pano que dão a volta na cabeça, de lado a lado, curvadas para a frente no meio (o
 * alto redondo da cabeça); cinzeladas, luz e escuro, sem tinta. Os raios saindo da nuca liam leque de concha (1a folha).
 */
function texDoNemes(k: number, forca: number): Textura {
  const gasta = texGasta(k, forca)
  return (u, v, x, y, p, s, escala) => {
    gasta(u, v, x, y, p, s, escala)
    const xd = x / k - NUCA.x
    const gomo = Math.sin((y / k + 0.016 * xd * xd) * 1.6)
    s[3] += (gomo > 0 ? 0.05 : -0.08) * Math.min(1, Math.abs(gomo) * 2.2)
  }
}

/** As fitas do nemes no peito: os gomos deitados, de lado a lado da fita. */
function texDaFita(k: number): Textura {
  const gasta = texGasta(k, 1)
  return (u, v, x, y, p, s, escala) => {
    gasta(u, v, x, y, p, s, escala)
    const gomo = Math.sin((y / k) * 1.75)
    s[3] += (gomo > 0 ? 0.05 : -0.08) * Math.min(1, Math.abs(gomo) * 2.2)
  }
}

/** A areia: grão miúdo e a ondinha que o vento deixa, deitada de oeste para leste. */
function texDaAreia(k: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const xd = x / k
    const yd = y / k
    s[3] += ruido(xd * 0.9, yd * 0.9) * 0.06 + Math.sin(yd * 0.7 + ruido(xd * 0.08, yd * 0.08) * 5) * 0.025
  }
}

// ---------- o montador ----------

interface Desenho {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly k: number
}

/** Põe uma peça desenhada em px do desenho (a forma e os px das opções levados pela escala). */
function por(d: Desenho, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca = {}): void {
  const k = d.k
  const projeta = o.projeta === undefined ? undefined : { ...o.projeta, dist: o.projeta.dist * k }
  d.cena.partes.push(d.c.peca(escalar(forma, k), mat, { ...o, bisel: (o.bisel ?? 0) * k, projeta }))
}

/** Uma coluna da 3/4 (e a sombra dela no chão). */
function coluna(d: Desenho, forma: Forma, z: number, forca: number, suave = 1.4): void {
  d.cena.sombras.push({ forma: escalar(forma, d.k), z: z * d.k, suave, forca })
}

// ---------- as formas (as mesmas nas duas versões; a ruína recorta) ----------

function pataDa(s: number): Forma {
  return uniao(uniao(capsula(s * PATA.x, PATA.ombro, s * PATA.x, PATA.ponta - 5, PATA.raio), elipse(s * (PATA.x + 0.8), PATA.ombro + 4, PATA.raio + 2.4, 11)), elipse(s * PATA.x, PATA.ponta, PATA.rx, PATA.ry))
}
const PATA_OESTE = pataDa(-1)
const PATA_LESTE = pataDa(1)
const PEITO = elipse(0, 1, 28.5, 23)
const LOMBO = elipse(0, -47, 23.5, 44)
const ANCA = elipse(0, -86, 26, 17)
const COXAS = [-1, 1].map((s) => elipseGirada(s * 22.2, -80, 8.2, 17.5, s * 0.1))
const PATAS_DE_TRAS = [-1, 1].map((s) => uniao(capsula(s * 25.2, -67, s * 27.4, -52, 5.1), elipse(s * 27.4, -49.5, 6.1, 5.2)))
const RABO: readonly Ponto[] = [
  [4, -101],
  [16, -104.5],
  [27.5, -100],
  [33.4, -88],
  [34.4, -72],
]
const RABO_PARTIDO: readonly Ponto[] = RABO.slice(0, 3)
const NEMES = poligono([
  [-9.5, 4.5],
  [9.5, 4.5],
  [17, 11.5],
  [24, 21.5],
  [26.6, 30.5],
  [25, 37],
  [-25, 37],
  [-26.6, 30.5],
  [-24, 21.5],
  [-17, 11.5],
])
const FITAS = [-1, 1].map((s) => capsula(s * 21, 34, s * 20.4, 48.5, 4.3))
const ROSTO = elipse(0, 41.6, 9.3, 7.3)
/** O pedaço da aba do oeste que parte na ruína. */
const ABA_PARTIDA = poligono([
  [-31, 15],
  [-14.5, 24],
  [-18.5, 41],
  [-31, 41],
])

function plinto(d: Desenho, ruina: boolean): void {
  const pedra = d.c.m.pedra
  // O canto do sudeste que desabou na ruína: um corte torto nos dois degraus.
  const desabou = poligono([
    [56, 62],
    [33, 112],
    [60, 112],
  ])
  const degrau = caixa(-DEGRAU.x, DEGRAU.norte, DEGRAU.x, DEGRAU.sul, 1.5)
  const tampo = caixa(-TAMPO.x, TAMPO.norte, TAMPO.x, TAMPO.sul, 1.2)
  const forca = ruina ? 1.8 : 1
  por(d, ruina ? menos(degrau, desabou) : degrau, pedra, { tabua: 0, bisel: 1.6, contorno: 0.3, tom: ruina ? 0.74 : 0.78, textura: texGasta(d.k, forca), semente: 1200 })
  por(d, ruina ? menos(tampo, desabou) : tampo, pedra, { tabua: 0, bisel: 2.2, contorno: 0.28, tom: ruina ? 0.87 : 0.9, textura: texDasJuntas(d.k, forca), semente: 1201, projeta: { dist: 1.3, forca: 0.3 } })
  if (!ruina) return
  // A quebra do canto: a faixa de pedra de dentro, mais escura, ao longo do corte; e os blocos caídos no chão que o
  // canto deixou à mostra.
  const beiraDoCorte = menos(poligono([[56, 53], [28, 112], [60, 112]]), desabou)
  por(d, dentroDe(menos(degrau, desabou), beiraDoCorte), FENDA, { tabua: 0, bisel: 0.6, contorno: 0, alfa: 0.32, semente: 1202 })
  const caidos: readonly (readonly [number, number, number, number, number])[] = [
    [47, 101, 7, 4.6, 0.5],
    [52.5, 85, 3.6, 3, 1.1],
    [39, 108.5, 5, 3.2, -0.3],
  ]
  caidos.forEach(([x, y, rx, ry, a], i) => {
    const forma = blocoGirado(x, y, rx, ry, a)
    coluna(d, forma, 0.12 * G, 0.32, 1)
    d.cena.sombras.push(contato(escalar(forma, d.k), 0.3))
    por(d, forma, pedra, { tabua: 0, bisel: 1.6, contorno: 0.3, tom: 0.86 + 0.08 * sorteio(i, 5), textura: texGasta(d.k, 1.8), semente: 1205 + i })
  })
}

/** O monte de areia do canto do noroeste: por cima do degrau e da beira do tampo, encostado na anca. */
function monteDeAreia(): Forma {
  const beira: Ponto[] = []
  for (let i = 0; i <= 12; i += 1) {
    const t = i / 12
    const onda = (Math.sin(t * 11) * 2.2 + (sorteio(i, 9) - 0.5) * 2) * Math.sin(Math.PI * t)
    beira.push([-8 - 41 * t - 7 * t * t + onda, -112 + 70 * t * t + 14 * t - onda * 0.6])
  }
  return poligono([[-56, -112], ...beira, [-56, -28]])
}

/** A areia que junta entre as patas, e o punhado que cobre a ponta da pata do oeste. */
const AREIA_ENTRE_AS_PATAS = poligono([
  [-8.5, 57],
  [8.5, 57],
  [11, 78],
  [12.5, 94],
  [6, 100],
  [-7, 101.5],
  [-13.5, 93],
  [-10.5, 76],
])
const PUNHADO = elipse(-18, 89.5, 11, 6.5)

function corpo(d: Desenho, ruina: boolean): void {
  const pedra = d.c.m.pedra
  const gasta = texGasta(d.k, ruina ? 1.8 : 1)
  // O rabo deitado no plinto (na ruína, partido), por baixo da anca.
  por(d, foraDoCorpo(cadeia(ruina ? RABO_PARTIDO : RABO, 3)), pedra, { tabua: 0, bisel: 2.4, contorno: 0.32, tom: 0.98, textura: gasta, semente: 1213 })
  if (!ruina) por(d, elipseGirada(34.2, -67.4, 4.2, 5.6, 0.04), pedra, { tabua: 0, bisel: 2.6, contorno: 0.32, tom: 1, textura: gasta, semente: 1214 })
  // As coxas dobradas: por baixo do lombo, só o volume que sai dele (soltas por cima, liam orelhas na anca).
  COXAS.forEach((coxa, i) => {
    por(d, coxa, pedra, { tabua: 0, bisel: 6, contorno: 0.3, tom: 0.98, textura: gasta, semente: 1218 + i })
  })
  // As patas de trás, encolhidas para a frente ao lado do lombo.
  PATAS_DE_TRAS.forEach((pata, i) => {
    por(d, pata, pedra, { tabua: 0, bisel: 3.6, contorno: 0.32, tom: 0.98, textura: gasta, semente: 1210 + i })
  })
  // O lombo e a anca, com o fio da espinha (um nada mais claro) e a sombra que jogam no plinto.
  por(d, uniao(LOMBO, ANCA), pedra, { tabua: 0, bisel: 11, contorno: 0.34, tom: 1.04, textura: gasta, semente: 1215, projeta: { dist: 3.4, forca: 0.34, suave: 1.6 } })
  por(d, capsula(0, -95, 0, -14, 2.2), pedra, { tabua: 0, bisel: 2.2, contorno: 0, tom: 1.12, alfa: 0.5, textura: gasta, semente: 1216 })
  if (ruina) por(d, cadeia([[-7, -96], [-1, -78], [-6, -62], [3, -44], [1, -26]], 0.75), FENDA, { tabua: 0, bisel: 0.4, contorno: 0, alfa: 0.7, semente: 1217 })
  // As patas da frente, por baixo do peito, com os dedos marcados.
  for (const [s, pata] of [
    [-1, PATA_OESTE],
    [1, PATA_LESTE],
  ] as const) {
    por(d, paraOSul(pata, 122), pedra, { tabua: 0, bisel: 5.4, contorno: 0.34, tom: 1.02, textura: gasta, semente: 1221 + s, projeta: { dist: 1.8, forca: 0.32 } })
    const dedos = ruina && s === 1 ? 2 : 3
    for (let i = 0; i < dedos; i += 1) {
      const x = s * PATA.x + (i - 1) * 4.7
      por(d, capsula(x, PATA.ponta + 3.4, x, PATA.ponta + 8.8, 0.8), FENDA, { tabua: 0, bisel: 0.3, contorno: 0, alfa: 0.55, semente: 1224 + i })
    }
  }
  if (ruina) por(d, dentroDe(PATA_LESTE, elipse(PATA.x + 6, PATA.ponta + 6, 7, 5)), FENDA, { tabua: 0, bisel: 0.8, contorno: 0, alfa: 0.4, semente: 1228 })
  // O peito e os ombros, por cima das patas.
  por(d, PEITO, pedra, { tabua: 0, bisel: 9.5, contorno: 0.34, tom: 1.06, textura: gasta, semente: 1230, projeta: { dist: 2.8, forca: 0.32, suave: 1.4 } })
}

function cabeca(d: Desenho, ruina: boolean): void {
  const pedra = d.c.m.pedra
  const forca = ruina ? 1.8 : 1
  const gasta = texGasta(d.k, forca)
  // As fitas que caem no peito (a do oeste some com a aba, na ruína) e a trança nas costas.
  FITAS.forEach((fita, i) => {
    if (ruina && i === 0) return
    por(d, fita, pedra, { tabua: 0, bisel: 2.6, contorno: 0.32, tom: 1.02, textura: texDaFita(d.k), semente: 1240 + i })
  })
  por(d, capsula(0, 7, 0, -9, 3.2), pedra, { tabua: 0, bisel: 2.4, contorno: 0.32, tom: 1, textura: gasta, semente: 1243 })
  // O nemes inteiro, do alto da cabeça às abas, redondo pelo chanfro largo.
  por(d, ruina ? menos(NEMES, ABA_PARTIDA) : NEMES, pedra, { tabua: 0, bisel: 7.5, contorno: 0.34, tom: 1.1, textura: texDoNemes(d.k, forca), semente: 1244, projeta: { dist: 2.8, forca: 0.36, suave: 1.3 } })
  if (ruina) {
    // O rosto caiu: a quebra funda e áspera no lugar dele; a racha que desce do alto da cabeça.
    const quebra = poligono([
      [-11, 34],
      [-4, 32.5],
      [5, 34.5],
      [11, 33],
      [12, 42],
      [6, 48.5],
      [-3, 47],
      [-10, 44],
    ])
    por(d, quebra, pedra, { tabua: 0, bisel: 1.8, contorno: 0.32, tom: 0.84, textura: texGasta(d.k, 3), semente: 1250 })
    por(d, dentroDe(quebra, elipse(-1, 42, 8, 5)), FENDA, { tabua: 0, bisel: 1.2, contorno: 0, alfa: 0.36, semente: 1251 })
    por(d, cadeia([[-10, 13], [-5, 21], [-7, 30]], 0.65), FENDA, { tabua: 0, bisel: 0.3, contorno: 0, alfa: 0.62, semente: 1252 })
    return
  }
  // A faixa da testa, o rosto um nada de frente (a sombra da faixa, as órbitas, o nariz e a boca), a barba e o ureu.
  por(d, ROSTO, pedra, { tabua: 0, bisel: 3.6, contorno: 0.32, tom: 1.06, textura: gasta, semente: 1253 })
  por(d, capsula(-6.6, 37.9, 6.6, 37.9, 1.2), FENDA, { tabua: 0, bisel: 0.6, contorno: 0, alfa: 0.3, semente: 1254 })
  por(d, capsula(-12.6, 35.8, 12.6, 35.8, 1.7), pedra, { tabua: 0, bisel: 1, contorno: 0.28, tom: 0.96, textura: gasta, semente: 1255 })
  for (const s of [-1, 1]) {
    por(d, elipse(s * 3.8, 40.2, 1.9, 1), FENDA, { tabua: 0, bisel: 0.6, contorno: 0, alfa: 0.55, semente: 1256 + s })
  }
  por(d, capsula(0, 39, 0, 44.6, 1.2), pedra, { tabua: 0, bisel: 0.8, contorno: 0, tom: 1.18, textura: gasta, semente: 1259 })
  por(d, elipse(0, 34.6, 2.1, 2.6), pedra, { tabua: 0, bisel: 1.3, contorno: 0.3, tom: 1.16, textura: gasta, semente: 1262 })
}

/** A aba do nemes partida, jogada no plinto ao lado da pata do oeste (só na ruína). */
const ABA_CAIDA = poligono([
  [-47, 50],
  [-34, 45],
  [-30, 58],
  [-40, 66],
  [-47.5, 61],
])

function montar(c: ContextoDoMovel, cena: Cena, ruina: boolean): void {
  const k = Math.min(c.w / LARGURA_DO_DESENHO, c.h / ALTURA_DO_DESENHO)
  const d: Desenho = { c, cena, k }
  // O PLINTO fica raso na 3/4 (sem coluna): a 3/4 pinta as colunas da base mais ao norte para a mais ao sul, e a do
  // plinto, a mais ao sul de todas, saía por cima da estátua inteira (1a e 2a folhas, 28/11/2026). A sombra dele no
  // chão é pintada à parte, caída para baixo à direita. As peças do plinto não podem subir com o corpo: o meio da
  // caixa delas (o meio da pegada) fica num furo miúdo da coluna do corpo.
  const meioDoPlinto = meioDa(caixa(-DEGRAU.x, DEGRAU.norte, DEGRAU.x, DEGRAU.sul))
  cena.sombras.push({ forma: escalar(caixa(-DEGRAU.x + 3.2, DEGRAU.norte + 2.6, DEGRAU.x + 3.2, DEGRAU.sul + 2.6, 2), k), z: 0, suave: 2.6, forca: 0.3 })
  cena.sombras.push(contato(escalar(caixa(-DEGRAU.x - 1, DEGRAU.norte - 1, DEGRAU.x + 1, DEGRAU.sul + 1, 2), k), 0.36))
  // As colunas da 3/4: as patas sobre o plinto, o corpo e, no alto, a cabeça (com as fitas).
  // As colunas são formas simples (a cápsula do corpo, a elipse da cabeça): a varredura da 3/4 custa por forma, e com
  // as uniões do desenho o portão passava de 8 s (3a folha, 28/11/2026). As peças de cima cobrem a diferença.
  coluna(d, uniao(capsula(-PATA.x, PATA.ombro, -PATA.x, PATA.ponta, PATA.rx), capsula(PATA.x, PATA.ombro, PATA.x, PATA.ponta, PATA.rx)), ALTURA_DAS_PATAS, 0.12)
  coluna(d, furada(capsula(0, -86, 0, 1, 25), [meioDoPlinto]), ALTURA_DO_CORPO, 0.14)
  coluna(d, elipse(0, 28, 28, 22), ALTURA_DA_CABECA, 0.1)
  plinto(d, ruina)
  if (ruina) por(d, monteDeAreia(), AREIA, { tabua: 0, bisel: 11, contorno: 0.06, tom: 0.95, textura: texDaAreia(k), semente: 1290 })
  corpo(d, ruina)
  if (ruina) {
    por(d, AREIA_ENTRE_AS_PATAS, AREIA, { tabua: 0, bisel: 6, contorno: 0.06, tom: 0.95, textura: texDaAreia(k), semente: 1291 })
    por(d, PUNHADO, AREIA, { tabua: 0, bisel: 4.5, contorno: 0.06, tom: 0.98, textura: texDaAreia(k), semente: 1292 })
    coluna(d, ABA_CAIDA, ALTURA_DO_PLINTO + 0.12 * G, 0.3, 1)
    por(d, ABA_CAIDA, c.m.pedra, { tabua: 0, bisel: 2.2, contorno: 0.32, tom: 1.02, textura: texDoNemes(k, 1.8), semente: 1270, projeta: { dist: 1.6, forca: 0.3 } })
  }
  cabeca(d, ruina)
}

/** ESFINGE inteira: o plinto de blocos, o leão deitado e a cabeça com o nemes. */
export const montarEsfinge: MontarMovel = (c, cena) => montar(c, cena, false)

/** ESFINGE em ruína: o rosto caído, a aba partida, as rachas, o canto desabado e a areia do vento. */
export const montarEsfingeEmRuina: MontarMovel = (c, cena) => montar(c, cena, true)
