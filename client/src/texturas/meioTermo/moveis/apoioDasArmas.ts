/**
 * APOIO DAS ARMAS LARGADAS (22/12/2026, família "Armas largadas" do item 16 do goal): a espada reta, a curva, a adaga, o
 * machado, o facão e a besta, deitados e vistos de cima. A peça avulsa (`armaLargada`) põe uma de cada vez; a bancada de
 * armas põe todas, em fila ou jogadas, com os mesmos desenhos.
 *
 * A 64 px por casa uma lâmina tem 5 px de largo. Quem diz que arma é aquela é a SILHUETA: a cruz da guarda, a barriga do
 * alfanje, a meia-lua do machado, o T da besta. Por isso a lâmina e a guarda saem mais largas do que na vida, e por
 * dentro dela só há três coisas: a face que olha para a luz, a que não olha e o sulco no meio.
 *
 * Cada arma é desenhada deitada em volta da origem, com a ponta para +x, e levada para o posto dela: a luz vem sempre de
 * cima à esquerda da imagem, em qualquer giro.
 */
import { hash, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { claridade, distanciaAoTraco, liso, tingir, traco } from './apoioDosLivrosEPapeis'
import { ACO, coisaEm, cravo, FERRO, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'

// ---------- o arsenal ----------

/** Onde uma coisa é posta: no chão, em cima de outra desenhada na mesma peça ou num cavalete. */
export interface Onde {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  /** Está em cima de um tampo ou de uma travessa: a sombra dela cai neles, e não no chão. */
  readonly emCima?: boolean
  /** A altura (px) do apoio, quando por baixo dele ainda se vê o chão (o cavalete). */
  readonly doChao?: number
}

/** Onde as armas ficam e de que elas são feitas. A lâmina é sempre aço. */
export interface Arsenal extends Onde {
  /** O metal das guardas, dos pomos e dos rebites, e a madeira dos cabos. */
  readonly metal: MaterialDaPeca
  readonly cabo: MaterialDaPeca
}

/** Px de sombra no tampo por px de altura da coisa: o mesmo passo da sombra no chão, um nada esticado. */
const PASSO_NO_TAMPO = 0.46
const FORCA_NO_TAMPO = 0.42
/** Quanto uma arma deitada sobe do que está embaixo (px). */
const ALTURA_DA_ARMA = 2.8
const SEM_COR = liso([0, 0, 0])

/**
 * A coisa no posto dela. Em cima de outra, a sombra é uma peça sem cor com a silhueta inteira: cada parte com a sombra
 * dela escurecia duas vezes a emenda da lâmina com a guarda.
 */
export function postaEm(q: Onde, posto: Posto): Coisa {
  const coisa = coisaEm(q.c, q.cena, posto)
  if (q.emCima !== true) return coisa
  return {
    ...coisa,
    sombra(forma, altura, forca = FORCA_NO_TAMPO) {
      coisa.por(forma, SEM_COR, { alfa: 0, bisel: 0, contorno: 0, projeta: { dist: altura * PASSO_NO_TAMPO, forca, suave: 0.8 } })
      if (q.doChao === undefined) return
      const { forma: noLugarDela } = q.cena.partes[q.cena.partes.length - 1]
      q.cena.sombras.push({ forma: noLugarDela, z: q.doChao + altura, solta: true, forca: 0.24, suave: 1.3 })
    },
  }
}

export function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/** O quanto o claro ainda sobe depois de `CLARO_CHEIO`: a face, o reflexo e o fio somados não estouram em branco. */
const CLARO_CHEIO = 0.14
const SOBRA_DO_CLARO = 0.4

export function contida(luz: number): number {
  return luz <= CLARO_CHEIO ? luz : CLARO_CHEIO + (luz - CLARO_CHEIO) * SOBRA_DO_CLARO
}

/** Os pontos de um arco de elipse, de um ângulo ao outro: a argola, o estribo e o aro, sem quina. */
function voltaDe(cx: number, cy: number, rx: number, ry: number, de: number, ate: number, passos = 16): Ponto[] {
  return Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const a = de + ((ate - de) * i) / passos
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  })
}

/** O perfil de uma coisa comprida em x: a meia largura em cada ponto, igual dos dois lados. */
function deEixo(medidas: readonly Ponto[]): Ponto[] {
  return [...medidas.map(([x, m]): Ponto => [x, -m]), ...[...medidas].reverse().map(([x, m]): Ponto => [x, m])]
}

// ---------- o cabo ----------

const COURO: Rgb = [0x5a, 0x40, 0x32]
/** A ferrugem velha: a do facão, a do escudo de costas e a da armadura. */
export const FERRUGEM: Rgb = [0x8c, 0x64, 0x4a]
/** O quanto a tira de couro puxa a madeira do cabo para o tom dela. */
const TINTA_DO_COURO = 0.5
/** A largura de cada volta da tira (px). */
const VOLTA_DO_COURO = 2

/** O couro enrolado do punho: escuro e quente, com um resto do tom da madeira que o mestre escolheu. */
export function couroDoPunho(cabo: MaterialDaPeca): MaterialDaPeca {
  const [r, g, b] = cabo.rgb
  const k = TINTA_DO_COURO
  return liso([r + (COURO[0] - r) * k, g + (COURO[1] - g) * k, b + (COURO[2] - b) * k])
}

/** As voltas da tira, em diagonal: cada uma com o lombo claro e a emenda funda. */
function enrolado(coisa: Coisa, passo = VOLTA_DO_COURO): Textura {
  return coisa.pintada((px, py, s, escala) => {
    const t = (px + py * 0.55) / passo
    const f = t - Math.floor(t)
    const ate = (f < 0.5 ? f : 1 - f) * passo
    s[3] += 0.13 * Math.sin(f * Math.PI) - 0.05 - 0.24 * traco(ate, 0.2, escala)
  })
}

/** Um punho enrolado em couro, de `x0` a `x1`, um pouco mais gordo no meio. */
function punho(coisa: Coisa, x0: number, x1: number, meia: number, cabo: MaterialDaPeca, sem: number): Forma {
  const forma = poligono(deEixo([[x0, meia * 0.86], [(x0 + x1) / 2, meia], [x1, meia * 0.9]]))
  coisa.por(forma, couroDoPunho(cabo), { tabua: 0, bisel: meia * 0.85, contorno: 0.24, semente: sem, textura: enrolado(coisa) })
  return forma
}

// ---------- a lâmina de dois fios ----------

/** Quanto cada face desce da quina do meio para o fio (px por px). */
const DESCE = 0.66
/** O aço da lâmina entra um degrau acima do aço das ferramentas: é a parte mais clara da arma. */
const TOM_DA_LAMINA = 1.04
/** O latão já nasce claro: no tom cheio, a quina da guarda estourava em amarelo. */
const TOM_DA_GUARDA = 0.94
const SOMBRA_DA_LAMINA: Projecao = { dist: 1.2, forca: 0.38, suave: 0.7 }

/**
 * O aço polido de uma lâmina reta: a face da luz clara, a outra funda, o sulco no meio (a parede de cima na sombra) e um
 * reflexo atravessado, que é o que separa aço polido de tábua pintada de cinza. `meia` é a meia largura em cada x.
 */
function acoDeDoisFios(coisa: Coisa, meia: (px: number) => number, de: number, fimDoSulco: number, reflexo: number, sem: number): Textura {
  const [daLuz, daSombra] = [claridade(coisa.luz, 0, DESCE), claridade(coisa.luz, 0, -DESCE)]
  return coisa.pintada((px, py, s, escala) => {
    const lado = limitar(py * 2.6, -1, 1)
    let l = (daLuz * (1 - lado) + daSombra * (1 + lado)) / 2
    const doReflexo = (px - reflexo - py * 0.9) / 2.4
    l += 0.12 * Math.exp(-doReflexo * doReflexo) + ruido(px * 0.17 + sem, py * 0.4) * 0.11
    if (px < fimDoSulco) {
      const no = traco(py, 0.6, escala) * Math.min(1, (fimDoSulco - px) / 3, Math.max(0, px - de) + 0.3)
      l += no * (py < 0 ? -0.3 : 0.04)
    }
    // O fio de luz, logo para dentro da beira, do lado de cada face que o pega.
    const ate = meia(px) - Math.abs(py)
    l += (py < 0 ? 0.1 : 0.12) * traco(ate - 0.95, 0.34, escala)
    s[3] += contida(l)
  })
}

// ---------- a espada e a adaga ----------

/** As medidas de uma arma de lâmina reta (px). */
export interface Feitio {
  /** Da guarda à ponta, e a meia largura junto da guarda. */
  readonly lamina: number
  readonly meia: number
  readonly cabo: number
  /** Meio comprimento da guarda e quanto as pontas dela andam para o lado da lâmina. */
  readonly guarda: number
  readonly cai: number
  readonly pomo: number
  /** Até onde vai o sulco, em fração da lâmina; 0 = só a quina. */
  readonly sulco: number
}

/** A espada de uma mão e meia: 0,85 casa. */
export const ESPADA: Feitio = { lamina: 33.6, meia: 2.4, cabo: 7.4, guarda: 6.6, cai: 1.2, pomo: 2.2, sulco: 0.62 }
/** A espada larga e curta, de guarda reta: a segunda cara do arsenal. */
export const ESPADA_LARGA: Feitio = { lamina: 29.6, meia: 2.9, cabo: 6, guarda: 5.4, cai: 0, pomo: 2.5, sulco: 0.74 }
/** A espada fina, de guarda comprida e caída. */
export const ESPADA_FINA: Feitio = { lamina: 34.6, meia: 1.95, cabo: 7, guarda: 6, cai: 2.6, pomo: 1.9, sulco: 0.4 }
/** A adaga: a lâmina curta e larga, em cunha, com a quina viva, e a guarda curta caída para o punho. */
export const ADAGA: Feitio = { lamina: 15, meia: 2.9, cabo: 5.4, guarda: 4.5, cai: -1.3, pomo: 1.8, sulco: 0 }

/** O comprimento da arma, do pomo à ponta. */
export function comprimento(f: Feitio): number {
  return f.pomo * 1.7 + f.cabo + 1.6 + f.lamina
}

/** Uma arma de lâmina reta, com o meio do comprimento na origem e a ponta para +x. */
export function espada(q: Arsenal, posto: Posto, f: Feitio, sem: number): void {
  const coisa = postaEm(q, posto)
  const { por, sombra } = coisa
  const ponta = comprimento(f) / 2
  const xg = ponta - f.lamina - 0.8
  const x0 = xg - 0.8 - f.cabo
  const xp = x0 - f.pomo * 0.7
  // A lâmina: quase reta até o último quarto, e o bico.
  const bico = Math.min(8, f.lamina * 0.34)
  const perfil: readonly Ponto[] = [[xg, f.meia], [ponta - bico, f.meia * 0.8], [ponta - bico * 0.36, f.meia * 0.44], [ponta, 0.12]]
  const meia = (px: number): number => {
    const i = px < perfil[1][0] ? 0 : px < perfil[2][0] ? 1 : 2
    const [[xa, ma], [xb, mb]] = [perfil[i], perfil[i + 1]]
    return ma + ((mb - ma) * (px - xa)) / (xb - xa)
  }
  const lamina = poligono(deEixo(perfil))
  const g = f.guarda
  const barra = cadeia([[xg + f.cai, -g], [xg + f.cai * 0.24, -g * 0.5], [xg, 0], [xg + f.cai * 0.24, g * 0.5], [xg + f.cai, g]], 0.95)
  const botoes = uniao(elipse(xg + f.cai, -g, 1.35, 1.35), elipse(xg + f.cai, g, 1.35, 1.35))
  const cruz = uniao(uniao(barra, botoes), caixa(xg - 1.3, -f.meia * 0.8, xg + 1.7, f.meia * 0.8, 0.6))
  const pomo = elipse(xp, 0, f.pomo, f.pomo)
  // A sombra é macia: três cápsulas dão a mesma cruz por uma fração da conta.
  sombra([capsula(xg + f.cai * 0.5, -g, xg + f.cai * 0.5, g, 1.2), pomo].reduce(uniao, capsula(x0, 0, ponta - 2.6, 0, f.meia * 0.78)), ALTURA_DA_ARMA)
  por(lamina, ACO, {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.3,
    metal: 0,
    tom: TOM_DA_LAMINA,
    semente: sem,
    projeta: SOMBRA_DA_LAMINA,
    textura: acoDeDoisFios(coisa, meia, xg + 1.8, xg + f.lamina * f.sulco, xg + f.lamina * (0.3 + 0.35 * hash(sem, 1, 950)), sem),
  })
  punho(coisa, x0 - 0.6, xg, f.pomo > 1.8 ? 1.5 : 1.3, q.cabo, sem + 1)
  por(cruz, q.metal, { tabua: 0, bisel: 0.95, contorno: 0.28, metal: 0.08, tom: TOM_DA_GUARDA, semente: sem + 2, projeta: { dist: 1.2, forca: 0.4, suave: 0.6 } })
  por(pomo, q.metal, { tabua: 0, bisel: f.pomo * 0.5, contorno: 0.28, metal: 0.08, tom: TOM_DA_GUARDA, semente: sem + 3, projeta: { dist: 1, forca: 0.36, suave: 0.6 } })
  por(elipse(xp, 0, f.pomo * 0.42, f.pomo * 0.42), q.metal, { tabua: 0, bisel: 0.3, contorno: 0.2, metal: 0.1, tom: 0.76, semente: sem + 4 })
}

// ---------- a espada curva ----------

/** O arco da lâmina: o raio e os ângulos (do alto do arco) em que ficam a guarda e a ponta. */
const RAIO_DO_ALFANJE = 39
const NA_GUARDA = -0.32
const NA_PONTA = 0.66
/** Quanto a lâmina passa do arco para fora (o fio, na barriga) e para dentro (o dorso), do começo ao fim dela. */
const FIO_DO_ALFANJE: readonly Ponto[] = [[0, 1.8], [0.2, 1.9], [0.4, 2.5], [0.56, 3.3], [0.66, 3.5], [0.75, 3], [0.84, 1.9], [0.93, 0.2], [1, -1.7]]
const DORSO_DO_ALFANJE: readonly Ponto[] = [[0, -1.8], [0.3, -1.7], [0.6, -2], [0.82, -2.2], [1, -1.9]]

function naTabela(tabela: readonly Ponto[], t: number): number {
  let i = 1
  while (i < tabela.length - 1 && t > tabela[i][0]) i += 1
  const [[ta, a], [tb, b]] = [tabela[i - 1], tabela[i]]
  return a + (b - a) * limitar((t - ta) / (tb - ta), 0, 1)
}

/** A espada curva: a lâmina de um fio só, que alarga antes da ponta, a guarda em S e o punho de pé dobrado. */
export function espadaCurva(q: Arsenal, posto: Posto, sem: number): void {
  const coisa = postaEm(q, posto)
  const { por, sombra, luz, pintada } = coisa
  const R = RAIO_DO_ALFANJE
  const [mx, my] = [-3.4, R - 2.6]
  const em = (a: number, fora: number): Ponto => [mx + Math.sin(a) * (R + fora), my - Math.cos(a) * (R + fora)]
  const noArco = (t: number): number => NA_GUARDA + (NA_PONTA - NA_GUARDA) * t
  const PASSOS = 18
  const beira = (tabela: readonly Ponto[]): Ponto[] => Array.from({ length: PASSOS + 1 }, (_, i) => em(noArco(i / PASSOS), naTabela(tabela, i / PASSOS)))
  const lamina = poligono([...beira(FIO_DO_ALFANJE), ...beira(DORSO_DO_ALFANJE).reverse()])
  // Da guarda para trás, o punho segue reto e vira o pé para o lado do fio.
  const atras = (d: number, fora: number): Ponto => {
    const [gx, gy] = em(NA_GUARDA, fora)
    return [gx - Math.cos(NA_GUARDA) * d, gy - Math.sin(NA_GUARDA) * d]
  }
  const cabo = cadeia([atras(0.2, 0), atras(4, 0), atras(7.4, 0.4), atras(9.6, 1.8)], 1.5)
  const pe = atras(10.4, 2.7)
  const guarda = cadeia([atras(-2.6, 5.4), atras(-0.6, 4.4), atras(0, 0), atras(0.6, -4.4), atras(2.6, -5.4)], 1)
  sombra([cabo, guarda, elipse(pe[0], pe[1], 2, 2)].reduce(uniao, cadeia([0, 0.24, 0.48, 0.72, 0.94].map((t) => em(noArco(t), 0.3)), 2)), ALTURA_DA_ARMA)
  por(lamina, ACO, {
    tabua: 0,
    bisel: 0.45,
    contorno: 0.3,
    metal: 0,
    tom: TOM_DA_LAMINA,
    semente: sem,
    projeta: SOMBRA_DA_LAMINA,
    textura: pintada((px, py, s, escala) => {
      const [dx, dy] = [px - mx, py - my]
      const r = Math.hypot(dx, dy)
      const t = (Math.atan2(dx, -dy) - NA_GUARDA) / (NA_PONTA - NA_GUARDA)
      const fora = r - R
      const [ex, ey] = [dx / r, dy / r]
      const ateOFio = naTabela(FIO_DO_ALFANJE, t) - fora
      const desce = (g: number): number => claridade(luz, -g * ex, -g * ey)
      // O fio afiado, a face quase chata e o dorso grosso, que cai para o outro lado.
      const noFio = limitar((1.7 - ateOFio) * escala * 0.6 + 0.5, 0, 1)
      const noDorso = limitar((-0.85 - fora) * escala * 0.6 + 0.5, 0, 1) * (t < 0.86 ? 1 : 0)
      let l = desce(0.16) * (1 - noFio) * (1 - noDorso) + (desce(0.85) + 0.05) * noFio + desce(-0.75) * noDorso
      l -= 0.17 * traco(ateOFio - 1.75, 0.28, escala)
      const doReflexo = (t - 0.42 - fora * 0.02) / 0.06
      l += 0.1 * Math.exp(-doReflexo * doReflexo) + ruido(t * 7 + sem, fora * 0.4) * 0.1
      s[3] += contida(l)
    }),
  })
  por(cabo, couroDoPunho(q.cabo), { tabua: 0, bisel: 1.3, contorno: 0.24, semente: sem + 1, textura: enrolado(coisa) })
  por(elipse(pe[0], pe[1], 2, 1.8), q.metal, { tabua: 0, bisel: 1, contorno: 0.28, metal: 0.08, tom: TOM_DA_GUARDA, semente: sem + 2, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
  const [p0, p1] = [atras(-2.6, 5.4), atras(2.6, -5.4)]
  const cruz = uniao(guarda, uniao(elipse(p0[0], p0[1], 1.4, 1.4), elipse(p1[0], p1[1], 1.4, 1.4)))
  por(cruz, q.metal, { tabua: 0, bisel: 0.95, contorno: 0.28, metal: 0.08, tom: TOM_DA_GUARDA, semente: sem + 3, projeta: { dist: 1.2, forca: 0.4, suave: 0.6 } })
}

// ---------- o machado ----------

const VEIO = texturaDaClasse('madeira')

/** O cabo de madeira, redondo, com o veio comprido e a beira encardida de mão. */
function haste(coisa: Coisa, forma: Forma, madeira: MaterialDaPeca, sem: number, tom = 1): void {
  const uso = coisa.pintada((px, py, s) => {
    s[3] += ruido(px * 0.07 + sem, py * 1.4) * 0.2
  })
  coisa.por(forma, madeira, {
    tabua: 0,
    bisel: 1.3,
    contorno: 0.24,
    tom,
    semente: sem,
    projeta: { dist: 1.1, forca: 0.36, suave: 0.6 },
    textura: (u, v, x, y, p, s, escala) => {
      VEIO?.(u, v, x, y, p, s, escala)
      uso(u, v, x, y, p, s, escala)
    },
  })
}

/** O fio do machado, da barba (perto do cabo) à ponta de cima, e o resto da folha até o olho. */
const FIO_DO_MACHADO: readonly Ponto[] = [[3.4, -8.6], [4.6, -11], [7.2, -13.2], [10.8, -14.4], [14.6, -14.4], [18.2, -13.2], [20.8, -11], [22, -8.4]]
const FOLHA_DO_MACHADO: readonly Ponto[] = [...FIO_DO_MACHADO, [18.8, -7.2], [16.9, -4.6], [16.7, -1], [11.3, -1], [11.1, -4.4], [9, -6.8], [6.4, -7.8]]
/** A largura do gume amolado, claro, na beira da folha (px). */
const GUME = 2.5

/** O machado de guerra, do pé do cabo (-23) ao topo (19): a folha em meia-lua para -y e o bico para +y. */
export function machado(q: Arsenal, posto: Posto, sem: number): void {
  const coisa = postaEm(q, posto)
  const { por, sombra, luz, pintada } = coisa
  const pau = poligono(deEixo([[-23, 1.4], [-22, 2], [-20.4, 1.7], [-8, 1.4], [8, 1.35], [18.6, 1.6], [19, 1.2]]))
  const folha = poligono(FOLHA_DO_MACHADO)
  const bico = poligono([[11.8, 1], [12.9, 3.6], [14.2, 6.6], [15.5, 3.6], [16.4, 1]])
  sombra(uniao(capsula(-22, 0, 18, 0, 1.3), uniao(folha, bico)), ALTURA_DA_ARMA)
  haste(coisa, pau, q.cabo, sem, 1.04)
  punho(coisa, -19.6, -8.4, 1.85, q.cabo, sem + 1)
  por(caixa(-23.4, -2.1, -21.2, 2.1, 0.7), q.metal, { tabua: 0, bisel: 0.9, contorno: 0.28, metal: 0.08, tom: TOM_DA_GUARDA, semente: sem + 2 })
  por(bico, FERRO, {
    tabua: 0,
    bisel: 0.3,
    contorno: 0.2,
    metal: 0,
    tom: 1.2,
    semente: sem + 3,
    textura: pintada((px, _py, s) => {
      s[3] += claridade(luz, px < 14.2 ? 0.8 : -0.8, 0)
    }),
  })
  por(folha, FERRO, {
    tabua: 0,
    bisel: 0.4,
    contorno: 0.26,
    metal: 0,
    tom: 1.08,
    semente: sem + 4,
    projeta: { dist: 1.5, forca: 0.4, suave: 0.8 },
    textura: pintada((px, py, s, escala) => {
      const ate = distanciaAoTraco(px, py, FIO_DO_MACHADO)
      // A folha engrossa do gume para o olho: olha para a luz.
      let l = ruido(px * 0.4 + sem, py * 0.4) * 0.14 + ruido(px * 1.2, py * 1.2 + sem) * 0.05 + claridade(luz, 0, 0.22)
      const noGume = limitar((GUME - ate) * escala * 0.7 + 0.5, 0, 1)
      if (noGume > 0) {
        tingir(s, ACO.rgb, 0.94 * noGume)
        // O gume é curvo: cada trecho dele desce para o lado em que a meia-lua abre.
        const [gx, gy] = [px - 12.7, py + 3.4]
        const g = Math.hypot(gx, gy) || 1
        l += noGume * (claridade(luz, (-0.55 * gx) / g, (-0.55 * gy) / g) + 0.08)
      }
      // O risco gravado que acompanha o gume.
      l += 0.12 * traco(ate - 4.6, 0.26, escala) - 0.14 * traco(ate - 5.1, 0.26, escala) - 0.16 * traco(ate - GUME - 0.15, 0.3, escala)
      s[3] += contida(l)
    }),
  })
  por(caixa(10.4, -2.5, 17.6, 2.5, 0.8), FERRO, { tabua: 0, bisel: 1.1, contorno: 0.24, metal: 0.1, tom: 1.16, semente: sem + 5, projeta: { dist: 1.1, forca: 0.38, suave: 0.6 } })
  por(poligono(deEixo([[4.4, 0.4], [5.4, 0.95], [10.8, 1.05]])), FERRO, { tabua: 0, bisel: 0.5, contorno: 0.2, metal: 0.08, tom: 1.1, semente: sem + 6 })
  cravo(por, 7.4, 0, 0.6, q.metal, sem + 7, TOM_DA_GUARDA)
  cravo(por, 14, 0, 0.95, q.metal, sem + 8, TOM_DA_GUARDA)
}

// ---------- o facão ----------

/** O contorno do facão: o fio em cima (a barriga antes da ponta) e o dorso reto embaixo. */
const FIO_DO_FACAO: readonly Ponto[] = [[-3.4, -2], [2, -2.1], [7.4, -2.8], [12.2, -3.8], [15.6, -4], [18.4, -3.1], [20.4, -1.2], [21.8, 1.9]]
const DORSO_DO_FACAO: readonly Ponto[] = [[17, 2.7], [6, 2.5], [-3.4, 2.4]]
const CORDA_DO_PULSO: MaterialDaPeca = { classe: 'corda', rgb: [0xc6, 0xae, 0x7c] }

/** O facão, da laçada de corda (-21) à ponta (21): a lâmina larga de um fio só, sem guarda, e o cabo de duas talas. */
export function facao(q: Arsenal, posto: Posto, sem: number): void {
  const coisa = postaEm(q, posto)
  const { por, sombra, luz, pintada } = coisa
  const lamina = poligono([...FIO_DO_FACAO, ...DORSO_DO_FACAO])
  const talas = poligono([[-2.6, -2.1], [-6, -1.8], [-10.4, -1.8], [-13.6, -2.2], [-15.6, -1.5], [-16, 1], [-15.2, 3.1], [-13.2, 3.4], [-11.4, 2.2], [-6, 2], [-2.6, 2.4]])
  const laco = cadeia(voltaDe(-17.4, 1.9, 3.5, 2.7, 0, Math.PI * 2), 0.62)
  sombra(uniao(laco, uniao(lamina, talas)), ALTURA_DA_ARMA)
  por(lamina, ACO, {
    tabua: 0,
    bisel: 0.45,
    contorno: 0.3,
    metal: 0,
    tom: 0.98,
    semente: sem,
    projeta: SOMBRA_DA_LAMINA,
    textura: pintada((px, py, s, escala) => {
      const ate = distanciaAoTraco(px, py, FIO_DO_FACAO)
      const noFio = limitar((1.9 - ate) * escala * 0.6 + 0.5, 0, 1)
      const doReflexo = (px - 8.6 - py) / 2
      const l = (1 - noFio) * (claridade(luz, 0, 0.1) - 0.06) + noFio * (claridade(luz, 0, 0.8) + 0.12) + 0.1 * Math.exp(-doReflexo * doReflexo) + ruido(px * 0.2 + sem, py * 0.5) * 0.12
      s[3] += contida(l) - 0.15 * traco(ate - 2, 0.28, escala) - 0.16 * traco(py - 2.1, 0.5, escala)
      // Ferramenta de mato: a ferrugem velha junto do cabo, onde a seiva seca.
      tingir(s, FERRUGEM, 0.5 * limitar((3 - px) / 5 + ruido(px * 0.6 + sem, py * 0.6) * 1.6 - 0.3, 0, 1))
    }),
  })
  por(laco, CORDA_DO_PULSO, { bisel: 0.6, contorno: 0.28, tom: 0.94, semente: sem + 1, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
  haste(coisa, talas, q.cabo, sem + 2, 1.06)
  for (const x of [-5, -8.8, -12.6]) cravo(por, x, x < -12 ? 0.5 : 0.15, 0.78, q.metal, sem + 3, TOM_DA_GUARDA)
}

// ---------- a besta ----------

/** Meio arco da besta armada, do meio à ponta: o eixo dele e a meia grossura (px). */
const ARCO_DA_BESTA: readonly (readonly [number, number, number])[] = [[12, 0, 1.9], [11.8, 2.4, 1.85], [10.9, 5, 1.6], [9.2, 7.6, 1.3], [6.9, 9.6, 1], [5.6, 10.3, 0.8]]
/** Onde a corda fica presa quando a besta está armada. */
const NOZ = -3.6
const PONTA_DO_ARCO: Ponto = [6.3, 9.9]
const FIO_DA_CORDA: MaterialDaPeca = liso([0xd9, 0xcb, 0xa4])
const PENA_DO_VIROTE: MaterialDaPeca = liso([0xcc, 0xc2, 0xaa])

/** A besta armada, da soleira (-19) ao estribo (19): a coronha, o arco curvado para trás, a corda em V e o virote. */
export function besta(q: Arsenal, posto: Posto, sem: number): void {
  const coisa = postaEm(q, posto)
  const { por, sombra, luz, pintada } = coisa
  const coronha = poligono(deEixo([[-19.2, 2.2], [-18.4, 3.1], [-14.4, 3], [-10.6, 1.9], [-7, 2.1], [-4.4, 2.6], [0, 2.5], [4, 2], [12.8, 1.9], [13.6, 1.4]]))
  const beira = (lado: 1 | -1, fora: 1 | -1): Ponto[] => ARCO_DA_BESTA.map(([x, y, m]): Ponto => [x + fora * m, lado * y])
  const arco = poligono([...beira(-1, 1).reverse(), ...beira(1, 1).slice(1), ...beira(1, -1).reverse(), ...beira(-1, -1).slice(1)])
  const estribo = cadeia(voltaDe(15.2, 0, 3.4, 3.2, -2.5, 2.5), 0.75)
  sombra([cadeia(voltaDe(4.6, 0, 7.2, 10.6, -1.4, 1.4, 8), 1.5), capsula(12, 0, 17.6, 0, 2.8)].reduce(uniao, capsula(-16.6, 0, 12, 0, 2.4)), ALTURA_DA_ARMA * 1.3)
  por(estribo, FERRO, { tabua: 0, bisel: 0.7, contorno: 0.26, metal: 0.16, tom: 1.05, semente: sem, projeta: { dist: 0.8, forca: 0.3, suave: 0.5 } })
  por(arco, ACO, {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.3,
    metal: 0,
    tom: 0.9,
    semente: sem + 1,
    projeta: { dist: 1.3, forca: 0.4, suave: 0.7 },
    textura: pintada((px, py, s, escala) => {
      // As duas faces do arco: a da frente e a de trás, com a quina no meio da grossura.
      let i = 1
      const longe = Math.abs(py)
      while (i < ARCO_DA_BESTA.length - 1 && longe > ARCO_DA_BESTA[i][1]) i += 1
      const [[xa, ya], [xb, yb]] = [ARCO_DA_BESTA[i - 1], ARCO_DA_BESTA[i]]
      const d = px - (xa + ((xb - xa) * (longe - ya)) / (yb - ya))
      const t = limitar(d * 2.4, -1, 1)
      s[3] += (claridade(luz, 0.6, 0) * (1 - t) + claridade(luz, -0.6, 0) * (1 + t)) / 2 + ruido(px * 0.3, py * 0.24 + sem) * 0.12 + 0.05 * traco(d, 0.3, escala)
    }),
  })
  haste(coisa, coronha, q.cabo, sem + 2, 1.02)
  // A canaleta do virote e a chapa da noz.
  por(caixa(-2, -0.75, 13.2, 0.75, 0.4), q.cabo, { tabua: 0, bisel: 0, contorno: 0, tom: 0.62, semente: sem + 3 })
  por(poligono(deEixo([[-8.4, 0.5], [-7.2, 1.35], [-1.6, 1.35], [-0.8, 0.7]])), q.metal, { tabua: 0, bisel: 0.5, contorno: 0.24, metal: 0.12, semente: sem + 4, projeta: { dist: 0.5, forca: 0.28, suave: 0.4 } })
  cravo(por, -7, 0, 0.42, FERRO, sem + 5, 1.1)
  // A amarra que prende o arco na coronha.
  por(caixa(9.8, -2.5, 13, 2.5, 0.9), CORDA_DO_PULSO, { tabua: 0, bisel: 0.9, contorno: 0.26, eixo: Math.PI / 2, tom: 0.92, semente: sem + 6, projeta: { dist: 0.9, forca: 0.36, suave: 0.5 } })
  // O virote, a corda em V e a noz de aço que a segura.
  por(cadeia([[NOZ + 0.6, 0], [15.4, 0]], 0.55), liso([0xc0, 0x9c, 0x6c]), { bisel: 0.5, contorno: 0.26, semente: sem + 7, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } })
  for (const lado of [-1, 1]) por(poligono([[-1.2, lado * 0.4], [-1.6, lado * 1.5], [1.2, lado * 1.35], [2.8, lado * 0.4]]), PENA_DO_VIROTE, { bisel: 0.3, contorno: 0.24, tom: lado < 0 ? 1.06 : 0.84, semente: sem + 8 })
  por(poligono([[14.2, 0], [15.2, -1.15], [18.9, 0], [15.2, 1.15]]), ACO, { tabua: 0, bisel: 0.5, contorno: 0.28, metal: 0.04, tom: 1.1, semente: sem + 9, projeta: { dist: 0.6, forca: 0.34, suave: 0.4 } })
  const [px, py] = PONTA_DO_ARCO
  por(cadeia([[px, -py], [NOZ, 0], [px, py]], 0.42), FIO_DA_CORDA, { bisel: 0.35, contorno: 0.2, semente: sem + 10, projeta: { dist: 1.1, forca: 0.34, suave: 0.5 } })
  por(elipse(NOZ - 0.3, 0, 1.05, 1.05), ACO, { tabua: 0, bisel: 0.6, contorno: 0.28, metal: 0.08, semente: sem + 11 })
}
