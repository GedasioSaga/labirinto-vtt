/**
 * ENGRENAGEM de cima com volume (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`;
 * temas Torre do relógio, Steampunk e Clockpunk): a roda dentada deitada, num eixo curto, a um palmo do chão, presa
 * num PÉ de ferro fundido em cruz, aparafusado no piso, com uma mancha de óleo velha embaixo.
 *
 * A RODA de metal: os dentes de flanco curvo (as pontas polidas de tanto engrenar), o aro, a alma rebaixada com as
 * JANELAS entre os raios (o piso e o pé aparecem por elas), o cubo saliente com dois parafusos de trava e a porca
 * sextavada do eixo. A roda de MADEIRA (o clockpunk, quando o material da roda é uma madeira): o aro de veio
 * corrido, as CAVILHAS enfiadas no aro como dentes (o topo delas, mais claro, é a madeira de topo), a cruz de duas
 * tábuas no lugar dos raios e a chapa de ferro pregada no meio. O desenho lê `c.m.engrenagem.classe`.
 *
 * As três versões (a mesma pegada, os mesmos lugares de material):
 * - SIMPLES: uma roda de 26 dentes no pé em cruz;
 * - PAR ENGRENADO: a grande (20 dentes) e a pequena (11) engrenadas na diagonal, numa ponte de ferro com duas orelhas;
 * - COM CATRACA: a roda de dentes de serra e a LINGUETA de ferro que encosta nas pontas, com a mola de lâmina.
 *
 * AS PEÇAS QUE GIRAM (contrato do I0-e, `lib/mobilia/animadores.ts`, animador `girar`): a parte parada de cada versão
 * (o pé, a ponte, a lingueta, a mola, a mancha e as sombras: a sombra da roda NÃO gira) e a roda em repouso. A roda
 * tem janelas: girada, mostra por elas o pé da parte parada, que fica embaixo. No PAR, a pequena gira ao CONTRÁRIO e
 * mais depressa (20/11 do período da grande), e os dentes continuam engrenados em qualquer instante (o repouso põe
 * um dente da grande no vão da pequena, na linha dos centros). O `girar` de hoje só gira no sentido horário: a lista
 * `PECAS_QUE_GIRAM_DA_ENGRENAGEM` diz o sentido de cada roda (o integrador decide como ligar o -1).
 *
 * O desenho é feito em 112 x 112 px (2 x 2 casas) e escala inteiro com o menor lado, centrado: a roda fica redonda
 * em pegada esticada. Os pivôs abaixo valem para a pegada quadrada (a de partida). Materiais: `engrenagem` (as
 * rodas: latão, ferro, inox, cobre ou uma madeira) e `base` (o pé, a ponte, a lingueta, a mola e a chapa da roda de
 * madeira). O óleo e o furo são fixos.
 */
import { hash, passoSuave } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { DENTES_DA_RODA, MODULO_DAS_RODAS, periodoDaRoda, raioDaPonta, raioDaRaiz, raioPrimitivo, type RodaDentada } from '../../../regras/engrenagem/rodas'
import { anel, barra, cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

/** O lado do desenho (px do protótipo): duas casas. */
const LADO_DO_DESENHO = 112
/** A roda corre a esta altura do chão (px do desenho): a 3/4 a sobe como tampo solto, no eixo do mancal. */
const ALTURA_DA_RODA = 9
/** O raio da coluna do eixo (a sombra presa ao chão que a 3/4 vira coluna). */
const RAIO_DO_EIXO = 5

type PerfilDoDente = 'reto' | 'serra'

/** Uma roda, em px do desenho (meio da pegada em 0, 0; y para baixo). A conta dos dentes está em `regras/engrenagem/rodas.ts`. */
export interface Roda extends RodaDentada {
  readonly perfil: PerfilDoDente
  /** Quantos raios de metal (0 = alma cheia com quatro furos). A roda de madeira tem sempre a cruz. */
  readonly raios: number
  readonly semente: number
  /** A largura do aro, da raiz para dentro. Ausente = uma vez e meia o módulo; a roda grande pede mais, para não virar arame. */
  readonly aro?: number
  /** Os pedaços arrancados da beira: o ângulo do meio e a meia largura de cada um, em radianos. */
  readonly partida?: readonly (readonly [number, number])[]
}

/** SIMPLES: a roda de 26 dentes, no meio. */
const RODA_SIMPLES: Roda = { cx: 0, cy: 0, dentes: DENTES_DA_RODA.media, modulo: MODULO_DAS_RODAS, fase: -Math.PI / 2, perfil: 'reto', raios: 6, semente: 41000 }

/** PAR: a grande em cima à esquerda e a pequena embaixo à direita, na diagonal, com a distância dos raios primitivos. */
const MODULO_DO_PAR = 3.3
const CENTRO_DA_GRANDE: Ponto = [-15, -13]
const DENTES_DA_GRANDE = 20
const DENTES_DA_PEQUENA = 11
const RUMO_DO_PAR = Math.PI / 4
const DISTANCIA_DO_PAR = (MODULO_DO_PAR * (DENTES_DA_GRANDE + DENTES_DA_PEQUENA)) / 2
const RODA_GRANDE: Roda = {
  cx: CENTRO_DA_GRANDE[0],
  cy: CENTRO_DA_GRANDE[1],
  dentes: DENTES_DA_GRANDE,
  modulo: MODULO_DO_PAR,
  // Um dente da grande aponta para a pequena...
  fase: RUMO_DO_PAR,
  perfil: 'reto',
  raios: 5,
  semente: 41100,
}
const RODA_PEQUENA: Roda = {
  cx: CENTRO_DA_GRANDE[0] + Math.cos(RUMO_DO_PAR) * DISTANCIA_DO_PAR,
  cy: CENTRO_DA_GRANDE[1] + Math.sin(RUMO_DO_PAR) * DISTANCIA_DO_PAR,
  dentes: DENTES_DA_PEQUENA,
  modulo: MODULO_DO_PAR,
  // ... e a pequena tem o vão do lado da grande (meio passo depois do rumo de volta).
  fase: RUMO_DO_PAR + Math.PI + Math.PI / DENTES_DA_PEQUENA,
  perfil: 'reto',
  raios: 0,
  semente: 41200,
}

/** CATRACA: a roda de serra um nada acima à esquerda, para a lingueta caber embaixo à direita. */
const RODA_DA_CATRACA: Roda = { cx: -7, cy: -6, dentes: 18, modulo: 4, fase: -Math.PI / 2, perfil: 'serra', raios: 4, semente: 41300 }
/** A lingueta: o pino (em volta do qual ela pende), o rumo da ponta a partir do meio da roda e o raio em que encosta. */
const PINO_DA_LINGUETA: Ponto = [44, 23]
const RUMO_DA_LINGUETA = (19 * Math.PI) / 180

/** Os períodos de uma volta (ms): roda pesada, devagar; a pequena do par na razão dos dentes. */
const PERIODO_DA_SIMPLES = periodoDaRoda(DENTES_DA_RODA.media)
const PERIODO_DA_GRANDE = 14000
const PERIODO_DA_CATRACA = 24000

/** O furo escuro (eixo, janela da madeira) e a mancha de óleo no piso. */
const FURO: MaterialDaPeca = { classe: 'liso', rgb: [0x2b, 0x27, 0x24] }
const OLEO: MaterialDaPeca = { classe: 'liso', rgb: [0x2e, 0x2a, 0x26] }
/** O escuro em que o pixel escuro demais é levantado: o pardo quente do metal velho. */
const ESCURO_DO_METAL: [number, number, number] = [0x4a, 0x43, 0x3a]

const DO_METAL = texturaDaClasse('metal')

// ---------- as formas ----------

/** Quanto o dente sobe (0 na raiz, 1 na ponta) em `f`, a posição no passo (-0,5 a 0,5; 0 = meio do dente). */
function alturaDoDente(perfil: PerfilDoDente, f: number): number {
  if (perfil === 'serra') {
    // A face a prumo logo no começo do passo, a ponta curta e a rampa comprida até a raiz do próximo.
    const t = f + 0.5
    if (t < 0.07) return passoSuave(0, 0.07, t)
    if (t < 0.2) return 1
    return 1 - passoSuave(0.2, 0.96, t)
  }
  // O dente reto: o topo largo e o flanco curvo que abre para a raiz.
  return 1 - passoSuave(0.12, 0.3, Math.abs(f))
}

/**
 * A roda dentada como distância com sinal, em polares: o raio da beira em cada ângulo e a distância corrigida pela
 * inclinação do flanco (sem isso o chanfro sairia fino no flanco e grosso na ponta). Barata: três contas por pixel,
 * sem polígono de centenas de lados.
 */
export function formaDaRoda(r: RodaDentada & { readonly perfil: PerfilDoDente }, k: number): Forma {
  const cx = r.cx * k
  const cy = r.cy * k
  const raiz = raioDaRaiz(r) * k
  const ponta = raioDaPonta(r) * k
  const passo = (2 * Math.PI) / r.dentes
  const raioEm = (angulo: number): number => {
    let f = (angulo - r.fase) / passo
    f -= Math.round(f)
    return raiz + (ponta - raiz) * alturaDoDente(r.perfil, f)
  }
  const eps = 0.003
  return {
    b: [cx - ponta - 1, cy - ponta - 1, cx + ponta + 1, cy + ponta + 1],
    d: (x, y) => {
      const dx = x - cx
      const dy = y - cy
      const raio = Math.hypot(dx, dy)
      if (raio < 1e-6) return -raiz
      const angulo = Math.atan2(dy, dx)
      const beira = raioEm(angulo)
      const inclinacao = (raioEm(angulo + eps) - raioEm(angulo - eps)) / (2 * eps) / raio
      return (raio - beira) / Math.sqrt(1 + inclinacao * inclinacao)
    },
  }
}

/** A forma aumentada de `folga` px em volta (a distância menos a folga): arredonda as quinas de dentro. */
function inchada(f: Forma, folga: number): Forma {
  const b: Caixa = [f.b[0] - folga, f.b[1] - folga, f.b[2] + folga, f.b[3] + folga]
  return { b, d: (x, y) => f.d(x, y) - folga }
}

/** O sextavado da porca, de raio `r` até o canto. */
function sextavado(cx: number, cy: number, r: number, giro: number): Forma {
  const pontos: Ponto[] = []
  for (let i = 0; i < 6; i += 1) pontos.push([cx + Math.cos(giro + (i * Math.PI) / 3) * r, cy + Math.sin(giro + (i * Math.PI) / 3) * r])
  return poligono(pontos)
}

/** As janelas entre os raios: a coroa da alma menos os raios, com a quina de dentro arredondada (o filete da fundição). */
function janelas(cx: number, cy: number, fora: number, dentro: number, raios: number, larguraDoRaio: number, giro: number, filete: number): Forma {
  let barras: Forma | null = null
  for (let i = 0; i < raios; i += 1) {
    const a = giro + (i * 2 * Math.PI) / raios
    const b = barra(cx, cy, cx + Math.cos(a) * (fora + 4), cy + Math.sin(a) * (fora + 4), larguraDoRaio + 2 * filete)
    barras = barras === null ? b : uniao(barras, b)
  }
  const coroa = anel(cx, cy, fora - filete, fora - filete, dentro + filete, dentro + filete)
  return inchada(barras === null ? coroa : menos(coroa, barras), filete)
}

// ---------- a textura das rodas de metal ----------

/** O metal da roda: as pontas dos dentes polidas (mais claras) e a pátina miúda, em manchas, nunca em listra. */
function texDaRoda(cx: number, cy: number, primitivo: number, ponta: number): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (DO_METAL !== null) DO_METAL(u, v, x, y, p, s, escala)
    const raio = Math.hypot(x - cx, y - cy)
    s[3] += 0.17 * passoSuave(primitivo, ponta, raio)
    const mancha = ruido(x * 0.28 + p.su, y * 0.28 + p.sv) + ruido(x * 0.8 + p.sv, y * 0.8) * 0.3
    s[3] -= Math.max(0, mancha - 0.28) * 0.14
  }
}

// ---------- as peças ----------

/** Um rebite ou cabeça de parafuso redonda que pega a luz. */
function rebite(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, mat: MaterialDaPeca, semente: number): void {
  cena.partes.push(c.peca(elipse(x, y, r, r), mat, { tabua: 0, bisel: r * 0.9, tom: 1.24, metal: 0.55, contorno: 0.24, semente }))
}

/** O pedaço arrancado da beira: a cunha de borda torta, que come os dentes e um tanto do aro. */
function lascaArrancada(r: Roda, k: number, rumo: number, meia: number): Forma {
  const longe = (raioDaPonta(r) + 4) * k
  const fundo = (raioDaRaiz(r) - 3) * k
  const em = (a: number, raio: number): Ponto => [r.cx * k + Math.cos(a) * raio, r.cy * k + Math.sin(a) * raio]
  return poligono([em(rumo - meia, longe), em(rumo - meia * 0.86, fundo), em(rumo - meia * 0.3, fundo - 2.4 * k), em(rumo + meia * 0.14, fundo + 1.8 * k), em(rumo + meia * 0.62, fundo - 1.2 * k), em(rumo + meia, longe), em(rumo, longe + 3 * k)])
}

/** A roda de metal: o corpo com os dentes e as janelas, a alma rebaixada, o cubo, os parafusos e a porca do eixo. */
function rodaDeMetal(c: ContextoDoMovel, cena: Cena, r: Roda, k: number): void {
  const P = c.peca
  const mat = c.m.engrenagem
  const cx = r.cx * k
  const cy = r.cy * k
  const primitivo = raioPrimitivo(r) * k
  const raiz = raioDaRaiz(r) * k
  const aro = (r.aro ?? Math.max(2.2, 1.5 * r.modulo)) * k
  const cubo = Math.max(5.5, 0.23 * raioPrimitivo(r)) * k
  const fora = raiz - aro
  const dentro = cubo + 2.4 * k
  const vazado =
    r.raios > 0
      ? janelas(cx, cy, fora, dentro, r.raios, Math.max(3.2, 0.15 * raioPrimitivo(r)) * k, r.fase + Math.PI / r.raios, 1.6 * k)
      : furosDaAlma(cx, cy, (fora + dentro) / 2, (fora - dentro) * 0.34, r.fase)
  const corpo = (r.partida ?? []).reduce((resta, [rumo, meia]) => menos(resta, lascaArrancada(r, k, rumo, meia)), menos(formaDaRoda(r, k), vazado))
  const tex = texDaRoda(cx, cy, primitivo, raioDaPonta(r) * k)
  cena.partes.push(P(corpo, mat, { tabua: 0, bisel: 1.5 * k, tom: 0.95, metal: 0.5, contorno: 0.3, projeta: { dist: 1.4 * k, forca: 0.3 }, textura: tex, semente: r.semente }))
  // A alma rebaixada (entre o aro e o cubo): mais escura, com a beira de cima à esquerda fazendo sombra dentro.
  const alma = menos(elipse(cx, cy, fora, fora), vazado)
  cena.partes.push(P(alma, mat, { tabua: 0, bisel: 0.7 * k, tom: 0.8, metal: 0.36, contorno: 0.12, recesso: { k: 1.1 * k, forca: 0.32 }, textura: tex, semente: r.semente + 1 }))
  // O cubo saliente, os dois parafusos de trava e a porca do eixo com o furo de centro.
  cena.partes.push(P(elipse(cx, cy, cubo, cubo), mat, { tabua: 0, bisel: cubo * 0.42, tom: 1.06, metal: 0.56, contorno: 0.3, projeta: { dist: 1 * k, forca: 0.32 }, textura: tex, semente: r.semente + 2 }))
  for (const lado of [0, Math.PI]) {
    const a = r.fase + Math.PI / 2 + lado
    rebite(c, cena, cx + Math.cos(a) * cubo * 0.64, cy + Math.sin(a) * cubo * 0.64, 0.9 * k, mat, r.semente + 3 + lado)
  }
  const porca = cubo * 0.5
  cena.partes.push(P(sextavado(cx, cy, porca, r.fase), c.m.base, { tabua: 0, bisel: 0.9 * k, tom: 1.12, metal: 0.58, contorno: 0.32, projeta: { dist: 0.7 * k, forca: 0.3 }, semente: r.semente + 6 }))
  cena.partes.push(P(elipse(cx, cy, porca * 0.36, porca * 0.36), FURO, { bisel: 0, contorno: 0, alfa: 0.55, semente: r.semente + 7 }))
}

/** A alma cheia da roda pequena: quatro furos redondos de alívio. */
function furosDaAlma(cx: number, cy: number, raio: number, tamanho: number, giro: number): Forma {
  let furos: Forma | null = null
  for (let i = 0; i < 4; i += 1) {
    const a = giro + Math.PI / 4 + (i * Math.PI) / 2
    const furo = elipse(cx + Math.cos(a) * raio, cy + Math.sin(a) * raio, tamanho, tamanho)
    furos = furos === null ? furo : uniao(furos, furo)
  }
  return furos ?? elipse(cx, cy, 0, 0)
}

/**
 * A roda de madeira (clockpunk): o aro de veio corrido, as cavilhas como dentes (a de serra é o próprio aro
 * recortado), a cruz de duas tábuas e a chapa de ferro pregada no meio, com o eixo.
 */
function rodaDeMadeira(c: ContextoDoMovel, cena: Cena, r: Roda, k: number): void {
  const P = c.peca
  const mat = c.m.engrenagem
  const cx = r.cx * k
  const cy = r.cy * k
  const primitivo = raioPrimitivo(r) * k
  const raiz = raioDaRaiz(r) * k
  const aroDeFora = r.perfil === 'serra' ? raioDaPonta(r) * k : raiz + 0.35 * r.modulo * k
  const aroDeDentro = raiz - Math.max(3, 1.9 * r.modulo) * k
  const meio = (aroDeFora + aroDeDentro) / 2
  const passo = (2 * Math.PI) / r.dentes

  // A cruz: duas tábuas que atravessam a roda, encaixadas por baixo do aro.
  const largura = Math.max(4.5, 0.21 * raioPrimitivo(r)) * k
  for (let i = 0; i < 2; i += 1) {
    const a = r.fase + Math.PI / 4 + (i * Math.PI) / 2
    const [dx, dy] = [Math.cos(a) * (aroDeDentro + 1.5 * k), Math.sin(a) * (aroDeDentro + 1.5 * k)]
    cena.partes.push(P(barra(cx - dx, cy - dy, cx + dx, cy + dy, largura), mat, { tabua: 0, eixo: a, bisel: 1.1 * k, tom: 0.9 - 0.06 * i, contorno: 0.3, projeta: { dist: 1 * k, forca: 0.28 }, semente: r.semente + 10 + i }))
  }
  // O aro, de veio ao longo da volta.
  const aro = r.perfil === 'serra' ? menos(formaDaRoda(r, k), elipse(cx, cy, aroDeDentro, aroDeDentro)) : anel(cx, cy, aroDeFora, aroDeFora, aroDeDentro, aroDeDentro)
  cena.partes.push(P(aro, mat, { tabua: 0, arco: { cx, cy, r: meio, a0: r.fase }, bisel: 1.4 * k, tom: 0.96, contorno: 0.3, projeta: { dist: 1.3 * k, forca: 0.3 }, semente: r.semente + 12 }))
  // As cavilhas: um toco redondo por dente, enfiado no aro; o topo da madeira mais claro.
  if (r.perfil === 'reto') {
    const ponta = raioDaPonta(r) * k
    const meiaLargura = Math.min(0.56 * r.modulo, 0.3 * primitivo * passo) * k
    for (let i = 0; i < r.dentes; i += 1) {
      const a = r.fase + i * passo
      const [ux, uy] = [Math.cos(a), Math.sin(a)]
      const de = aroDeFora - 1.2 * k
      const ate = ponta - meiaLargura
      const cavilha = capsula(cx + ux * de, cy + uy * de, cx + ux * ate, cy + uy * ate, meiaLargura)
      cena.partes.push(P(cavilha, mat, { tabua: 0, eixo: a, bisel: meiaLargura * 0.7, tom: 1.1 + 0.06 * (hash(i, r.semente, 7) - 0.5), contorno: 0.32, projeta: { dist: 0.8 * k, forca: 0.26 }, semente: r.semente + 20 + i }))
    }
  }
  // A chapa de ferro pregada no cruzamento, os quatro pregos e o eixo.
  const chapa = Math.max(5.5, 0.27 * raioPrimitivo(r)) * k
  const cantos: Ponto[] = []
  for (let i = 0; i < 4; i += 1) cantos.push([cx + Math.cos(r.fase + (i * Math.PI) / 2) * chapa, cy + Math.sin(r.fase + (i * Math.PI) / 2) * chapa])
  cena.partes.push(P(poligono(cantos), c.m.base, { tabua: 0, bisel: 0.9 * k, tom: 0.88, metal: 0.4, contorno: 0.32, projeta: { dist: 0.8 * k, forca: 0.3 }, semente: r.semente + 60 }))
  cantos.forEach(([x, y], i) => rebite(c, cena, cx + (x - cx) * 0.58, cy + (y - cy) * 0.58, 0.8 * k, c.m.base, r.semente + 61 + i))
  cena.partes.push(P(elipse(cx, cy, chapa * 0.34, chapa * 0.34), c.m.base, { tabua: 0, bisel: chapa * 0.2, tom: 1.16, metal: 0.56, contorno: 0.3, semente: r.semente + 66 }))
  cena.partes.push(P(elipse(cx, cy, chapa * 0.13, chapa * 0.13), FURO, { bisel: 0, contorno: 0, alfa: 0.5, semente: r.semente + 67 }))
}

/** Uma roda, de metal ou de madeira conforme o material escolhido. */
export function roda(c: ContextoDoMovel, cena: Cena, r: Roda, k: number): void {
  cena.corDoPiso = ESCURO_DO_METAL
  if (c.m.engrenagem.classe === 'madeira') rodaDeMadeira(c, cena, r, k)
  else rodaDeMetal(c, cena, r, k)
}

/**
 * As sombras da roda, soltas na altura dela: a COROA dos dentes (da raiz até o meio deles) e o CUBO. Ficam na parte
 * PARADA (a sombra não gira). Por entre as duas, as janelas deixam a luz passar, de cima e na 3/4: as peças da roda
 * têm o meio no cubo e sobem com ele, e o pé e a ponte, que moram no chão, aparecem pelas janelas também na 3/4. A
 * coroa é estreita de propósito: a 3/4 sobe a peça cujo meio cai dentro dela, e o meio dos braços e da ponte fica
 * entre o cubo e a raiz.
 */
export function sombrasDaRoda(cena: Cena, r: Roda, k: number): void {
  const [cx, cy] = [r.cx * k, r.cy * k]
  const meioDosDentes = ((raioDaRaiz(r) + raioDaPonta(r)) / 2) * k
  const fundoDaJanela = (raioDaRaiz(r) - 0.5) * k
  const cubo = (Math.max(5.5, 0.23 * raioPrimitivo(r)) + RAIO_DO_EIXO * 0.5) * k
  const z = ALTURA_DA_RODA * k
  cena.sombras.push({ forma: anel(cx, cy, meioDosDentes, meioDosDentes, fundoDaJanela, fundoDaJanela), z, solta: true, suave: 2 * k, forca: 0.32 })
  cena.sombras.push({ forma: elipse(cx, cy, cubo, cubo), z, solta: true, suave: 1.6 * k, forca: 0.3 })
}

// ---------- a parte parada ----------

/** A mancha de óleo velha no piso, embaixo do eixo: torta, rala, sem borda. */
function manchaDeOleo(c: ContextoDoMovel, cena: Cena, x: number, y: number, raio: number, semente: number): void {
  const pontos: Ponto[] = []
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * 2 * Math.PI
    const kr = raio * (0.72 + 0.42 * hash(i, semente, 3))
    pontos.push([x + Math.cos(a) * kr, y + Math.sin(a) * kr * 0.78])
  }
  cena.partes.push(c.peca(poligono(pontos), OLEO, { bisel: 0, contorno: 0, alfa: 0.2, suave: raio * 0.3, semente }))
}

/** O mancal: o pedestal redondo do eixo, com o colar; quase todo escondido pela roda (aparece pelas janelas). */
function mancal(c: ContextoDoMovel, cena: Cena, x: number, y: number, raio: number, semente: number): void {
  const P = c.peca
  cena.partes.push(P(elipse(x, y, raio, raio), c.m.base, { tabua: 0, bisel: raio * 0.3, tom: 0.92, metal: 0.4, contorno: 0.3, projeta: { dist: 1, forca: 0.3 }, semente }))
  cena.partes.push(P(anel(x, y, raio * 0.62, raio * 0.62, raio * 0.4, raio * 0.4), c.m.base, { tabua: 0, bisel: raio * 0.12, tom: 1.12, metal: 0.5, contorno: 0.2, semente: semente + 1 }))
  cena.partes.push(P(elipse(x, y, raio * 0.4, raio * 0.4), FURO, { bisel: 0, contorno: 0, alfa: 0.45, recesso: { k: 1, forca: 0.3 }, semente: semente + 2 }))
}

/** Um braço de ferro fundido do centro até `(x, y)`, afinando, com a sapata redonda e o parafuso no fim. */
function braco(c: ContextoDoMovel, cena: Cena, x0: number, y0: number, x: number, y: number, k: number, semente: number): void {
  const P = c.peca
  const [dx, dy] = [x - x0, y - y0]
  const l = Math.hypot(dx, dy) || 1
  const [nx, ny] = [-dy / l, dx / l]
  const [larguraNoMeio, larguraNaPonta] = [6 * k, 3.6 * k]
  const forma = poligono([
    [x0 + nx * larguraNoMeio, y0 + ny * larguraNoMeio],
    [x + nx * larguraNaPonta, y + ny * larguraNaPonta],
    [x - nx * larguraNaPonta, y - ny * larguraNaPonta],
    [x0 - nx * larguraNoMeio, y0 - ny * larguraNoMeio],
  ])
  const sapata = elipse(x, y, 6.2 * k, 6.2 * k)
  cena.sombras.push(contato(uniao(forma, sapata), 0.3))
  cena.partes.push(P(forma, c.m.base, { tabua: 0, eixo: Math.atan2(dy, dx), bisel: 1.6 * k, tom: 0.86, metal: 0.34, contorno: 0.3, projeta: { dist: 0.8 * k, forca: 0.28 }, semente }))
  cena.partes.push(P(sapata, c.m.base, { tabua: 0, bisel: 1.5 * k, tom: 0.9, metal: 0.36, contorno: 0.3, semente: semente + 1 }))
  cena.partes.push(P(sextavado(x, y, 2.6 * k, hash(semente, 1, 5) * Math.PI), c.m.base, { tabua: 0, bisel: 0.8 * k, tom: 1.18, metal: 0.55, contorno: 0.3, projeta: { dist: 0.6 * k, forca: 0.3 }, semente: semente + 2 }))
}

/** O pé em cruz: quatro braços para os cantos, aparafusados, e o mancal no meio. */
function peEmCruz(c: ContextoDoMovel, cena: Cena, r: Roda, k: number, alcance: number, semente: number): void {
  const [cx, cy] = [r.cx * k, r.cy * k]
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    braco(c, cena, cx, cy, cx + Math.cos(a) * alcance * k, cy + Math.sin(a) * alcance * k, k, semente + i * 4)
  }
  mancal(c, cena, cx, cy, 11 * k, semente + 20)
}

const reguaDe = (c: ContextoDoMovel, lado = LADO_DO_DESENHO): number => Math.min(c.w, c.h) / lado

/** SIMPLES, a parte parada: o óleo, o pé em cruz e as sombras da roda. */
export const montarEngrenagem: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_METAL
  // O óleo escorreu do mancal e aparece por baixo da roda, embaixo à direita (fora da coroa: mora no chão na 3/4).
  manchaDeOleo(c, cena, 37 * k, 35 * k, 15 * k, 41500)
  sombrasDaRoda(cena, RODA_SIMPLES, k)
  peEmCruz(c, cena, RODA_SIMPLES, k, 66, 41510)
}

/** PAR, a parte parada: a ponte de ferro entre os dois eixos, as orelhas aparafusadas nos outros cantos e os mancais. */
const montarEngrenagemParParada: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  const P = c.peca
  cena.corDoPiso = ESCURO_DO_METAL
  const [gx, gy, px, py] = [RODA_GRANDE.cx * k, RODA_GRANDE.cy * k, RODA_PEQUENA.cx * k, RODA_PEQUENA.cy * k]
  manchaDeOleo(c, cena, 4 * k, 44 * k, 12 * k, 41600)
  sombrasDaRoda(cena, RODA_GRANDE, k)
  sombrasDaRoda(cena, RODA_PEQUENA, k)
  // As orelhas: do meio da ponte para os dois cantos vazios (em cima à direita e embaixo à esquerda).
  const [mx, my] = [(gx + px) / 2, (gy + py) / 2]
  for (const lado of [-1, 1]) {
    const a = RUMO_DO_PAR + (lado * Math.PI) / 2
    braco(c, cena, mx, my, mx + Math.cos(a) * 54 * k, my + Math.sin(a) * 54 * k, k, 41610 + lado * 4)
  }
  const ponte = capsula(gx, gy, px, py, 12 * k)
  cena.sombras.push(contato(ponte, 0.3))
  cena.partes.push(P(ponte, c.m.base, { tabua: 0, eixo: RUMO_DO_PAR, bisel: 1.8 * k, tom: 0.84, metal: 0.34, contorno: 0.3, projeta: { dist: 0.9 * k, forca: 0.28 }, semente: 41620 }))
  mancal(c, cena, gx, gy, 10 * k, 41630)
  mancal(c, cena, px, py, 8 * k, 41640)
}

/** CATRACA, a parte parada: o pé em cruz, o bloco do pino, a lingueta que encosta nas pontas e a mola de lâmina. */
const montarEngrenagemCatracaParada: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  const P = c.peca
  cena.corDoPiso = ESCURO_DO_METAL
  const r = RODA_DA_CATRACA
  const [cx, cy] = [r.cx * k, r.cy * k]
  manchaDeOleo(c, cena, -38 * k, 36 * k, 12 * k, 41700)
  sombrasDaRoda(cena, r, k)
  peEmCruz(c, cena, r, k, 56, 41710)
  // O bloco do pino da lingueta, aparafusado no piso, na altura da roda (coluna na 3/4).
  const z = ALTURA_DA_RODA * k
  const [bx, by] = [PINO_DA_LINGUETA[0] * k, PINO_DA_LINGUETA[1] * k]
  const bloco = caixa(bx - 7 * k, by - 6 * k, bx + 7 * k, by + 7 * k, 2.2 * k)
  cena.sombras.push({ forma: bloco, z, forca: 0.3 })
  cena.partes.push(P(bloco, c.m.base, { tabua: 0, bisel: 1.8 * k, tom: 0.86, metal: 0.36, contorno: 0.3, semente: 41740 }))
  for (const [x, y] of [[-4.6, -3.6], [4.6, 4.6]] as const) rebite(c, cena, bx + x * k, by + y * k, 1 * k, c.m.base, 41741 + x)
  // A lingueta: o dedo curvo e grosso, do pino até a ponta, que encosta nas pontas dos dentes; por cima do bloco.
  const ponta = (raioDaPonta(r) + 0.5) * k
  const [tx, ty] = [cx + Math.cos(RUMO_DA_LINGUETA) * ponta, cy + Math.sin(RUMO_DA_LINGUETA) * ponta]
  const [ox, oy] = [(bx + tx) / 2 + 1.6 * k, (by + ty) / 2 - 3.4 * k]
  const dedo = poligono([
    [bx - 4.6 * k, by - 3.6 * k],
    [ox - 2.6 * k, oy - 3.2 * k],
    [tx - 1.4 * k, ty - 2.2 * k],
    [tx - 0.4 * k, ty + 0.9 * k],
    [ox + 1.6 * k, oy + 2.8 * k],
    [bx + 4.4 * k, by + 4 * k],
  ])
  const sombraDoDedo = uniao(dedo, elipse(bx, by, 5.6 * k, 5.6 * k))
  cena.sombras.push({ forma: sombraDoDedo, z: z + 1.2 * k, solta: true, suave: 1.6 * k, forca: 0.28 })
  cena.partes.push(P(dedo, c.m.base, { tabua: 0, eixo: Math.atan2(ty - by, tx - bx), bisel: 1.6 * k, tom: 1.02, metal: 0.5, contorno: 0.32, projeta: { dist: 1.1 * k, forca: 0.32 }, semente: 41750 }))
  cena.partes.push(P(elipse(bx, by, 5.4 * k, 5.4 * k), c.m.base, { tabua: 0, bisel: 1.8 * k, tom: 1.08, metal: 0.52, contorno: 0.32, projeta: { dist: 0.9 * k, forca: 0.3 }, semente: 41751 }))
  rebite(c, cena, bx, by, 2 * k, c.m.base, 41752)
  // A mola de lâmina: do toco aparafusado no piso, em arco, até as costas da lingueta (sobe com ela na 3/4).
  const toco: Ponto = [bx + 4 * k, by - 21 * k]
  const mola: Ponto[] = [toco, [toco[0] - 1.2 * k, toco[1] + 6 * k], [ox + 5.4 * k, oy - 6.4 * k], [ox + 1.8 * k, oy - 3 * k]]
  const lamina = cadeia(mola, 0.9 * k)
  cena.sombras.push({ forma: elipse(toco[0], toco[1], 3 * k, 3 * k), z, forca: 0.3 })
  cena.sombras.push({ forma: lamina, z: z + 1.2 * k, solta: true, suave: 1.4 * k, forca: 0.22 })
  cena.partes.push(P(elipse(toco[0], toco[1], 3 * k, 3 * k), c.m.base, { tabua: 0, bisel: 1 * k, tom: 0.98, metal: 0.45, contorno: 0.3, semente: 41753 }))
  cena.partes.push(P(lamina, c.m.base, { tabua: 0, bisel: 0.6 * k, tom: 1.22, metal: 0.6, contorno: 0.28, projeta: { dist: 0.7 * k, forca: 0.26 }, semente: 41754 }))
}

/** As rodas dos outros tamanhos (29/12/2026), com o dente da média: a pequena, a grande e a gigante. O lado é o do desenho de cada uma. */
const semGiro = { cx: 0, cy: 0, modulo: MODULO_DAS_RODAS, fase: -Math.PI / 2, perfil: 'reto' } as const
export const RODA_DE_UMA_CASA: Roda = { ...semGiro, dentes: DENTES_DA_RODA.pequena, raios: 0, semente: 41800 }
export const RODA_DE_QUATRO: Roda = { ...semGiro, dentes: DENTES_DA_RODA.grande, raios: 8, semente: 41900, aro: 15 }
export const RODA_DE_SEIS: Roda = { ...semGiro, dentes: DENTES_DA_RODA.gigante, raios: 10, semente: 42000, aro: 22 }
export const RODA_QUEBRADA: Roda = { ...RODA_SIMPLES, semente: 42100, fase: -1.3, partida: [[-0.5, 0.3], [2.2, 0.16]] }
const LADO_DE_UMA_CASA = LADO_DO_DESENHO / 2
const LADO_DE_QUATRO = LADO_DO_DESENHO * 2
const LADO_DE_SEIS = LADO_DO_DESENHO * 3

/** O pé e as sombras da roda de outro tamanho; `grosso` engrossa os braços na proporção dela. */
const peDaRoda = (r: Roda, lado: number, alcance: number, grosso: number, [ox, oy, oleo]: readonly [number, number, number]): MontarMovel => (c, cena) => {
  const k = reguaDe(c, lado)
  cena.corDoPiso = ESCURO_DO_METAL
  manchaDeOleo(c, cena, ox * k, oy * k, oleo * k, r.semente + 500)
  sombrasDaRoda(cena, r, k)
  peEmCruz(c, cena, r, k * grosso, alcance / grosso, r.semente + 510)
}

/** Os dois pedaços da roda quebrada, caídos ao lado, com os dentes deles. */
const pedacosCaidos: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  for (const [i, [x, y, giro, meia]] of ([[43, -36, 0.9, 0.24], [-41, 42, 2.6, 0.13]] as const).entries()) {
    const longe = raioDaPonta(RODA_QUEBRADA)
    const solta: Roda = { ...RODA_QUEBRADA, cx: x - Math.cos(giro) * (longe - 6), cy: y - Math.sin(giro) * (longe - 6), fase: giro }
    const cunha = poligono([0, 1, 2, 3].map((q): Ponto => {
      const [a, raio] = [giro + (q === 0 || q === 3 ? -meia : meia), q < 2 ? longe + 5 : raioDaRaiz(RODA_QUEBRADA) - 3 - q]
      return [(solta.cx + Math.cos(a) * raio) * k, (solta.cy + Math.sin(a) * raio) * k]
    }))
    const pedaco = menos(formaDaRoda(solta, k), { b: formaDaRoda(solta, k).b, d: (px, py) => -cunha.d(px, py) })
    cena.sombras.push(contato(pedaco, 0.34))
    cena.partes.push(c.peca(pedaco, c.m.engrenagem, { tabua: 0, bisel: 1.4 * k, tom: 0.9, metal: 0.4, contorno: 0.34, projeta: { dist: 1.4 * k, forca: 0.32 }, semente: 42120 + i }))
  }
}

// ---------- as peças que giram ----------

export const montarEngrenagemQueMexe: MontarMovel = (c, cena) => roda(c, cena, RODA_SIMPLES, reguaDe(c))
const grandeQueMexe: MontarMovel = (c, cena) => roda(c, cena, RODA_GRANDE, reguaDe(c))
const pequenaQueMexe: MontarMovel = (c, cena) => roda(c, cena, RODA_PEQUENA, reguaDe(c))
const catracaQueMexe: MontarMovel = (c, cena) => roda(c, cena, RODA_DA_CATRACA, reguaDe(c))

/** O pivô de uma roda, em fração da pegada quadrada. */
const pivoDe = (r: Roda): { readonly x: number; readonly y: number } => ({ x: 0.5 + r.cx / LADO_DO_DESENHO, y: 0.5 + r.cy / LADO_DO_DESENHO })

/** SIMPLES: a roda gira no meio, uma volta em 18 s (a roda pesada não tem pressa). */
export const ANIMACAO_DO_ENGRENAGEM: AnimacaoDoMovel = { animador: 'girar', pivo: pivoDe(RODA_SIMPLES), periodoMs: PERIODO_DA_SIMPLES }

/** Uma peça que gira: o desenho em repouso, a animação e o sentido (1 = horário, o do `girar`; -1 = anti-horário). */
export interface PecaQueGira {
  readonly montar: MontarMovel
  readonly animacao: AnimacaoDoMovel
  readonly sentido: 1 | -1
}

/** A roda sozinha no meio da peça, na volta que os dentes dela pedem. */
export function rodaNoMeio(r: Roda, lado: number): PecaQueGira {
  return { montar: (c, cena) => roda(c, cena, r, reguaDe(c, lado)), animacao: { animador: 'girar', pivo: { x: 0.5, y: 0.5 }, periodoMs: periodoDaRoda(r.dentes) }, sentido: 1 }
}

/** As rodas que giram em cada versão. No PAR, a pequena gira ao contrário, no período da grande vezes 11/20. */
export const PECAS_QUE_GIRAM_DA_ENGRENAGEM: Readonly<Record<string, readonly PecaQueGira[]>> = {
  simples: [{ montar: montarEngrenagemQueMexe, animacao: ANIMACAO_DO_ENGRENAGEM, sentido: 1 }],
  par: [
    { montar: grandeQueMexe, animacao: { animador: 'girar', pivo: pivoDe(RODA_GRANDE), periodoMs: PERIODO_DA_GRANDE }, sentido: 1 },
    { montar: pequenaQueMexe, animacao: { animador: 'girar', pivo: pivoDe(RODA_PEQUENA), periodoMs: Math.round((PERIODO_DA_GRANDE * DENTES_DA_PEQUENA) / DENTES_DA_GRANDE) }, sentido: -1 },
  ],
  catraca: [{ montar: catracaQueMexe, animacao: { animador: 'girar', pivo: pivoDe(RODA_DA_CATRACA), periodoMs: PERIODO_DA_CATRACA }, sentido: 1 }],
  pequena: [rodaNoMeio(RODA_DE_UMA_CASA, LADO_DE_UMA_CASA)],
  grande: [rodaNoMeio(RODA_DE_QUATRO, LADO_DE_QUATRO)],
  gigante: [rodaNoMeio(RODA_DE_SEIS, LADO_DE_SEIS)],
}

/** A parte parada de cada versão (o que fica embaixo das rodas que giram). */
export const PARTES_PARADAS_DA_ENGRENAGEM: Readonly<Record<string, MontarMovel>> = {
  simples: montarEngrenagem,
  par: montarEngrenagemParParada,
  catraca: montarEngrenagemCatracaParada,
  pequena: peDaRoda(RODA_DE_UMA_CASA, LADO_DE_UMA_CASA, 32, 0.62, [18, 18, 8]),
  grande: peDaRoda(RODA_DE_QUATRO, LADO_DE_QUATRO, 134, 1.8, [66, 70, 26]),
  gigante: peDaRoda(RODA_DE_SEIS, LADO_DE_SEIS, 202, 2.6, [98, 104, 40]),
}

/** A imagem inteira (a parte parada e as rodas em repouso): a do catálogo e a de "menos movimento". */
function inteira(versao: string): MontarMovel {
  return (c, cena) => {
    PARTES_PARADAS_DA_ENGRENAGEM[versao]?.(c, cena)
    for (const peca of PECAS_QUE_GIRAM_DA_ENGRENAGEM[versao] ?? []) peca.montar(c, cena)
  }
}

/** A 1ª versão, a de `MONTADORES`. */
export const montarEngrenagemSimples: MontarMovel = inteira('simples')
export const montarEngrenagemPar: MontarMovel = inteira('par')
export const montarEngrenagemComCatraca: MontarMovel = inteira('catraca')
export const montarEngrenagemPequena: MontarMovel = inteira('pequena')
export const montarEngrenagemGrande: MontarMovel = inteira('grande')
export const montarEngrenagemGigante: MontarMovel = inteira('gigante')
/** QUEBRADA (29/12/2026): dois pedaços arrancados da beira, caídos ao lado. Não gira. */
export const montarEngrenagemQuebrada: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  manchaDeOleo(c, cena, 37 * k, 35 * k, 15 * k, 42140)
  sombrasDaRoda(cena, RODA_QUEBRADA, k)
  peEmCruz(c, cena, RODA_QUEBRADA, k, 66, 42150)
  roda(c, cena, RODA_QUEBRADA, k)
  pedacosCaidos(c, cena)
}
