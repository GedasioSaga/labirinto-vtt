/**
 * LAMPIÃO DE MESA visto de cima (22/12/2026, família "Miudezas de mesa" do item 16 do goal): o lampião a óleo que se leva
 * pela casa. A base redonda de latão (0,28 casa) é o tanque, com a tampinha de encher e a roda do pavio de um lado; em
 * cima dela a gola, o VIDRO com a chama no meio, as quatro hastes que o seguram e a ALÇA de arame caída para um lado.
 * Vai em cima da mesa, do criado-mudo, do balcão e do barril, ou no chão da cela.
 *
 * O perigo desta peça é virar moeda ou botão: um disco de latão com um miolo claro. O que a tira daí é o que quebra o
 * círculo (a alça em U com a pega de madeira, a roda do pavio) e o que só luz faz: o âmbar que escurece do pavio para a
 * beira do vidro, a chama em gota e o clarão que doura a mesa em volta.
 *
 * A chama aponta para cima NA TELA em qualquer giro. A 25% de zoom sobram o ponto de luz quente e o halo, com a meia-lua
 * escura da base de um lado: "tem uma luz aqui".
 *
 * Material: `metal` (o latão de partida; cobre, inox e ferro também servem). O vidro, o pavio e a pega são fixos. As
 * outras versões estão em `versoes/lampiaoDeMesaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { liso, luzNaCoisa, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { levada, type Lugar } from './apoioDosCaixotes'

/** A medida de partida (px do protótipo): 0,35 x 0,35 casa. */
export const PEGADA_DO_LAMPIAO: Ponto = [19.6, 19.6]
/** O escuro levantado: o marrom apagado do latão na sombra. */
export const ESCURO_DO_LATAO: Rgb = [0x4e, 0x42, 0x34]

/** O meio da base: puxado para um canto, porque a alça cai para o outro. */
export const MEIO: Ponto = [1.9, -1.9]
/** Para onde a alça cai (rad): embaixo à esquerda. */
export const QUEDA_DA_ALCA = (3 * Math.PI) / 4
const RAIO_DA_BASE = 7.8
/** As alturas (px): o tanque e o alto do vidro (0,2 casa). */
export const ALTURA_DO_TANQUE = 4
export const ALTURA_DO_LAMPIAO = 11.2

// ---------- a chama e o halo ----------

/** A chama: quase branca no pé, amarela no meio, laranja na ponta (a da vela no pires). */
const PE_DA_CHAMA: Rgb = [0xf5, 0xe8, 0xb8]
const MEIO_DA_CHAMA: Rgb = [0xf3, 0xc6, 0x6a]
const PONTA_DA_CHAMA: Rgb = [0xe2, 0x86, 0x40]
/** A gota: ao longo dela (de -1, o pé, a 1, a ponta), a meia largura em fração da maior. */
const GOTA: readonly Ponto[] = [[-1, 0.3], [-0.75, 0.75], [-0.35, 1], [0.1, 0.82], [0.55, 0.42], [1, 0]]
const COR_DO_HALO: Rgb = [230, 176, 100]
/** O clarão que cai na mesa em volta (raio e alfa no meio) e o que fica no ar, em cima do vidro. */
export const RAIO_DO_HALO = 14.5
export const ALFA_NA_MESA = 0.62
export const ALFA_NO_VIDRO = 0.3

/** A direção que sobe na tela, no referencial do móvel, com o quarto de volta desfeito. */
export function paraCimaNaTela(giro: number): Ponto {
  const quartos = ((Math.round(giro / 90) % 4) + 4) % 4
  return ([[0, -1], [-1, 0], [0, 1], [1, 0]] as const)[quartos]
}

/** A chama em gota, com o pé em (x, y): só emissão, sem luz nem sombra por cima. */
export function chama(c: ContextoDoMovel, cena: Cena, x: number, y: number, comprida: number, larga: number, sem: number): void {
  const [ux, uy] = paraCimaNaTela(c.giro)
  const meio = comprida / 2
  const em = (ao: number, de: number): Ponto => [x + (ao + 0.8) * meio * ux - de * larga * uy, y + (ao + 0.8) * meio * uy + de * larga * ux]
  const gota = poligono([...GOTA.map(([ao, de]) => em(ao, de)), ...GOTA.slice(0, -1).reverse().map(([ao, de]) => em(ao, -de))])
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.max(0, Math.min(1, ((px - x) * ux + (py - y) * uy) / comprida + 0.1)) * 2
    const [de, para, k] = t >= 1 ? [MEIO_DA_CHAMA, PONTA_DA_CHAMA, t - 1] : [PE_DA_CHAMA, MEIO_DA_CHAMA, t]
    for (let q = 0; q < 3; q += 1) s[q] = de[q] + (para[q] - de[q]) * k
    s[4] = 1
  }
  cena.partes.push(c.peca(gota, liso(PE_DA_CHAMA), { bisel: 0, contorno: 0, suave: 0.45, textura, semente: sem }))
}

/** O halo: o ar dourado em volta da chama, que passa da base e cai na mesa. */
export function halo(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, r: number, alfa: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.min(1, ((px - x) * (px - x) + (py - y) * (py - y)) / (r * r))
    s[4] = 1
    s[5] = alfa * (1 - t) * (1 - t)
  }
  cena.partes.push(c.peca(elipse(x, y, r, r), liso(COR_DO_HALO), { bisel: 0, contorno: 0, textura, semente: sem }))
}

// ---------- o vidro ----------

/** O que se vê por dentro do vidro aceso, da chama para a beira: o clarão curto e o fundo escuro, que é o que o faz clarão. */
const CLARAO: Rgb = [0xec, 0xbc, 0x6c]
const AMBAR: Rgb = [0xb4, 0x72, 0x36]
const FUNDO_ACESO: Rgb = [0x74, 0x48, 0x2c]
/** O vidro frio, com o queimador escuro por baixo. */
const VIDRO_FRIO: Rgb = [0x8c, 0x98, 0x92]
const FUNDO_FRIO: Rgb = [0x5a, 0x60, 0x5a]
/** A barriga do vidro, o verde quase branco que a separa do latão, e o reflexo da janela. */
const BARRIGA_ACESA: Rgb = [0xd6, 0xd2, 0xae]
const BARRIGA_FRIA: Rgb = [0xce, 0xd8, 0xd0]
const REFLEXO: Rgb = [0xf2, 0xf2, 0xe6]

/** O vidro redondo visto de cima: a beira grossa, a boca de cima (o anel fino) e o reflexo do lado da luz. */
export function vidroRedondo(c: ContextoDoMovel, cena: Cena, [cx, cy]: Ponto, r: number, aceso: boolean, sem: number): void {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const paraALuz = Math.atan2(ly, lx)
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const dx = x - cx
    const dy = y - cy
    const longe = Math.sqrt(dx * dx + dy * dy)
    const rho = longe / r
    const volta = Math.atan2(dy, dx) - paraALuz
    const doLado = Math.abs(volta - Math.round(volta / (2 * Math.PI)) * 2 * Math.PI)
    if (aceso) {
      const [de, para, k] = rho < 0.42 ? [CLARAO, AMBAR, rho / 0.42] : [AMBAR, FUNDO_ACESO, Math.min(1, (rho - 0.42) / 0.34)]
      for (let q = 0; q < 3; q += 1) s[q] = de[q] + (para[q] - de[q]) * k
      s[4] = 0.85
    } else {
      const k = Math.min(1, Math.max(0, (rho - 0.35) / 0.5))
      for (let q = 0; q < 3; q += 1) s[q] = FUNDO_FRIO[q] + (VIDRO_FRIO[q] - FUNDO_FRIO[q]) * k
    }
    // A barriga do vidro é grossa e junta a luz: clara em volta toda, mais firme do lado da janela.
    const barriga = Math.min(1, Math.max(0, (rho - 0.74) / 0.12))
    tingir(s, aceso ? BARRIGA_ACESA : BARRIGA_FRIA, barriga * (0.5 + 0.3 * Math.max(0, 1 - doLado / 1.6)))
    // O reflexo da janela na barriga: uma vírgula do lado da luz e um resto do outro.
    if (doLado < 0.7) tingir(s, REFLEXO, 0.85 * traco(longe - r * 0.86, 0.46 * (1 - (doLado / 0.7) ** 2) + 0.05, escala))
    if (doLado > 2.7) tingir(s, REFLEXO, 0.4 * traco(longe - r * 0.86, 0.3, escala))
  }
  cena.partes.push(c.peca(elipse(cx, cy, r, r), liso(aceso ? AMBAR : VIDRO_FRIO), { bisel: 0, contorno: 0.16, textura, semente: sem }))
}

// ---------- a alça ----------

export interface Alca {
  /** O meio da base e para onde a alça caiu. */
  readonly lugar: Lugar
  /** A meia largura (de uma orelha à outra) e até onde o U vai (px). */
  readonly larga: number
  readonly comprida: number
  /** A meia grossura do arame. */
  readonly fio: number
}

/** O ponto do arame em `t` (rad): 0 = o meio do U, um quarto de volta para cada lado = as orelhas. */
export function noArame({ larga, comprida }: Alca, t: number): Ponto {
  return [Math.cos(t) * comprida, Math.sin(t) * larga]
}

/** A alça de arame, caída: um U largo preso em duas orelhas. Vai antes da base, que cobre a metade de dentro delas. */
export function arame(c: ContextoDoMovel, cena: Cena, alca: Alca, metal: MaterialDaPeca, tom: number, sem: number): void {
  const volta = cadeia(Array.from({ length: 17 }, (_, i) => noArame(alca, (i / 16 - 0.5) * Math.PI)), alca.fio)
  const orelhas = uniao(elipse(0, -alca.larga, 1.35, 1.35), elipse(0, alca.larga, 1.35, 1.35))
  const forma = levada(uniao(volta, orelhas), alca.lugar)
  cena.sombras.push(contato(forma, 0.3), { forma, z: 2.2, forca: 0.3, suave: 0.8 })
  cena.partes.push(c.peca(levada(volta, alca.lugar), metal, { tabua: 0, bisel: alca.fio, contorno: 0.24, metal: 0.16, tom, semente: sem }))
  cena.partes.push(c.peca(levada(orelhas, alca.lugar), metal, { tabua: 0, bisel: 0.7, contorno: 0.3, metal: 0.14, tom: tom * 0.94, semente: sem + 1 }))
}

/** A madeira torneada da pega, no meio do U. */
const PEGA: MaterialDaPeca = { classe: 'liso', rgb: [0x7c, 0x52, 0x38] }

function pegaDeMadeira(c: ContextoDoMovel, cena: Cena, alca: Alca, sem: number): void {
  const [de, ate] = [noArame(alca, -0.24), noArame(alca, 0.24)]
  const punho = levada(capsula(de[0], de[1], ate[0], ate[1], alca.fio * 2.1), alca.lugar)
  cena.sombras.push({ forma: punho, z: 2.8, forca: 0.3, suave: 0.8 })
  cena.partes.push(c.peca(punho, PEGA, { tabua: 0, bisel: alca.fio * 1.9, contorno: 0.24, semente: sem }))
}

/** Um disco no meio da base: o tanque, a gola, o vão. */
export function disco(r: number): Forma {
  return elipse(MEIO[0], MEIO[1], r, r)
}

// ---------- o lampião a óleo ----------

/** Os raios, da base para dentro: a gola, o vão escuro e o vidro. */
const GOLA = 6
const VAO = 5.35
const VIDRO = 5
/** As hastes: de onde a onde vai cada uma (raios) e a meia grossura. */
const HASTE = { de: 7.1, ate: 3.7, m: 0.5 } as const
/** Onde fica a tampinha de encher (rad): entre a orelha da alça e a haste de baixo. */
const TAMPINHA = 1.98
/** O queimador que se vê com o lampião apagado: a cúpula de latão furada, a fita do pavio e a ponta queimada dela. */
const PAVIO: Rgb = [0xc2, 0xb4, 0x96]
const QUEIMADO: Rgb = [0x34, 0x2e, 0x2a]
const FUROS_DO_QUEIMADOR = 8

function queimador(c: ContextoDoMovel, cena: Cena, metal: MaterialDaPeca): void {
  const P = c.peca
  const L = cena.partes
  const [x, y] = MEIO
  L.push(P(disco(2.6), metal, { tabua: 0, bisel: 0.9, contorno: 0.28, metal: 0.12, tom: 0.66, semente: 8034, projeta: { dist: 0.6, forca: 0.3, suave: 0.6 } }))
  for (let i = 0; i < FUROS_DO_QUEIMADOR; i += 1) {
    const a = ((i + 0.5) / FUROS_DO_QUEIMADOR) * 2 * Math.PI
    L.push(P(elipse(x + Math.cos(a) * 1.95, y + Math.sin(a) * 1.95, 0.26, 0.26), liso(QUEIMADO), { bisel: 0, contorno: 0, alfa: 0.8, semente: 8035 }))
  }
  L.push(P(caixa(x - 1.25, y - 0.62, x + 1.25, y + 0.62, 0.25), liso(PAVIO), { bisel: 0.2, contorno: 0.24, semente: 8036, projeta: { dist: 0.5, forca: 0.36, suave: 0.4 } }))
  L.push(P(caixa(x - 1.15, y - 0.34, x + 1.15, y + 0.3, 0.2), liso(QUEIMADO), { bisel: 0, contorno: 0, suave: 0.3, semente: 8037 }))
}

export function lampiaoAOleo(c: ContextoDoMovel, cena: Cena, aceso: boolean): void {
  const metal = c.m.metal
  const P = c.peca
  const L = cena.partes
  const [x, y] = MEIO
  const base = disco(RAIO_DA_BASE)
  cena.sombras.push(contato(base, 0.34), { forma: base, z: ALTURA_DO_TANQUE, forca: 0.32, suave: 0.9 }, { forma: disco(VIDRO), z: ALTURA_DO_LAMPIAO, forca: 0.24 })
  // O clarão na mesa vai por baixo de tudo: por cima da base ele a dourava inteira, e o lampião virava um gongo.
  if (aceso) halo(c, cena, MEIO, RAIO_DO_HALO, ALFA_NA_MESA, 8009)
  const alca: Alca = { lugar: { x, y, ang: QUEDA_DA_ALCA }, larga: 7.9, comprida: 12.8, fio: 0.62 }
  arame(c, cena, alca, metal, 0.9, 8010)
  pegaDeMadeira(c, cena, alca, 8012)

  // A roda do pavio, na ponta da haste dela, sai de baixo da base, do lado de lá da pega.
  const rumo = QUEDA_DA_ALCA - Math.PI
  const [rx, ry] = [Math.cos(rumo), Math.sin(rumo)]
  const haste = capsula(x + rx * 7, y + ry * 7, x + rx * 9, y + ry * 9, 0.5)
  const roda = levada(caixa(-0.65, -1.5, 0.65, 1.5, 0.4), { x: x + rx * 9, y: y + ry * 9, ang: rumo })
  cena.sombras.push({ forma: uniao(haste, roda), z: 2.4, forca: 0.3, suave: 0.8 })
  L.push(P(haste, metal, { tabua: 0, bisel: 0.4, contorno: 0.2, metal: 0.1, tom: 0.76, semente: 8014 }))
  L.push(P(roda, metal, { tabua: 0, bisel: 0.5, contorno: 0.3, metal: 0.14, tom: 0.88, semente: 8015 }))

  // O tanque de ombro redondo, a tampinha de encher e a gola.
  L.push(P(base, metal, { tabua: 0, bisel: 2.2, contorno: 0.28, metal: 0.16, tom: 0.76, semente: 8020 }))
  L.push(P(disco(GOLA), metal, { tabua: 0, bisel: 0.6, contorno: 0.26, metal: 0.14, tom: 0.86, semente: 8021, projeta: { dist: 0.9, forca: 0.38, suave: 0.6 } }))
  L.push(P(disco(VAO), metal, { tabua: 0, bisel: 0, contorno: 0, tom: 0.42, semente: 8022 }))
  const [tx, ty] = [x + Math.cos(TAMPINHA) * 6.8, y + Math.sin(TAMPINHA) * 6.8]
  L.push(P(elipse(tx, ty, 1.1, 1.1), metal, { tabua: 0, bisel: 0.8, contorno: 0.32, metal: 0.16, tom: 0.94, semente: 8023, projeta: { dist: 0.7, forca: 0.36, suave: 0.5 } }))

  vidroRedondo(c, cena, MEIO, VIDRO, aceso, 8030)
  if (!aceso) queimador(c, cena, metal)
  // As quatro hastes que seguram o vidro, de través na beira dele.
  for (let i = 0; i < 4; i += 1) {
    const a = QUEDA_DA_ALCA + Math.PI / 4 + (i * Math.PI) / 2
    const [co, si] = [Math.cos(a), Math.sin(a)]
    L.push(P(capsula(x + co * HASTE.ate, y + si * HASTE.ate, x + co * HASTE.de, y + si * HASTE.de, HASTE.m), metal, { tabua: 0, bisel: 0.45, contorno: 0.26, metal: 0.14, tom: 0.92, semente: 8040 + i, projeta: { dist: 0.6, forca: 0.34, suave: 0.4 } }))
  }
  if (!aceso) return
  halo(c, cena, MEIO, 7.4, ALFA_NO_VIDRO, 8050)
  const [ux, uy] = paraCimaNaTela(c.giro)
  chama(c, cena, x - ux * 2.1, y - uy * 2.1, 5.8, 1.7, 8051)
}

export const montarLampiaoDeMesa: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_LATAO
  noTamanho(c, cena, PEGADA_DO_LAMPIAO, (alvo) => lampiaoAOleo(c, alvo, true))
}
