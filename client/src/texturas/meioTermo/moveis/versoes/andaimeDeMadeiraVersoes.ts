/**
 * As versões do ANDAIME DE MADEIRA (22/12/2026, item 16 do goal, família "Madeira de obra"). A 1ª, o lance reto, é
 * `montarAndaimeDeMadeira`; aqui ficam as outras quatro. Todas têm a largura, os tacos e o corrimão dela, para emendar:
 *
 * - CANTO: no último quadrado as tábuas viram um quarto de volta, o corrimão fecha por fora e o lado de baixo fica aberto
 *   para o lance seguinte. Numa pegada mais funda o braço de baixo aparece inteiro, e a peça vira um L;
 * - PONTA: onde o andaime acaba. O corrimão atravessa e fecha, e as duas longarinas sobram para fora, com o corte claro;
 * - QUEBRADO: falta uma casa de piso. Uma longarina ficou inteira, com as tábuas penduradas nela em leque, a outra partiu, e
 *   levou o corrimão daquele lado. A sombra no chão tem o mesmo rombo;
 * - SUBIDA: um patamar e os degraus que descem até o chão, cada um fazendo sombra no de baixo, entre dois banzos que fecham
 *   um pouco. No lugar da ripa, uma corda frouxa de taco em taco. A sombra encosta na peça no pé.
 */
import type { VersoesDesenhadas } from '.'
import { hash, misturar, passoSuave } from '../../../ruido'
import { barra, caixa, type Ponto } from '../formas'
import { ruido } from '../motor'
import { QUARTO, type MontarMovel } from '../contexto'
import { liso } from '../apoioDosLivrosEPapeis'
import { CORTE, porPrancha, vezes, type Ponte } from '../apoioDasPontes'
import { comTeto, formaDoCordao, porCordao, porFarpas, porTaco, sombraNoPiso, trechoVirado } from '../apoioDaMadeiraDeObra'
import {
  abrirObra,
  corDaRipa,
  corDaTabua,
  FIM_DA_RIPA,
  LONGARINA,
  medidasDo,
  MEIA_DE_FABRICA,
  porCorrimao,
  porTabuado,
  porTravessa,
  repartidos,
  sombraDoPiso,
  sombraLaEmbaixo,
  tacosDoLance,
  TETO_DA_TABUA,
  type Obra,
} from '../andaimeDeMadeira'

const MEIA_CASA = 28
/** Quanto a ripa passa do taco da quina (px). */
const PASSA_DA_QUINA = 7
/** Meia largura da longarina (px). */
const MEIA_LONGARINA = 4.6

// ---------- o canto ----------

/** Quanto o braço de baixo tem de passar da quina de dentro para ter corrimão dos dois lados (px). */
const BRACO_COM_CORRIMAO = 44

const canto: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 171)
  const outra: Obra = { ...o, sem: o.sem + 40 }
  const raiz = o.P
  const meia = Math.min(raiz.meia, MEIA_DE_FABRICA)
  const deitado = trechoVirado(raiz, [0, -raiz.meia + meia], 0, raiz.ida, meia)
  // O braço que desce: `a` corre para baixo, e o lado de fora é o de `b` negativo.
  const emPe = trechoVirado(raiz, [raiz.ida - meia, 0], 1, raiz.meia, meia)
  const { k, tabua, corrimao } = medidasDo(deitado)
  const eixo = -raiz.meia + meia
  const [fora, dentro] = [raiz.ida - meia + corrimao, raiz.ida - meia - corrimao]
  const passa = PASSA_DA_QUINA * k
  const emenda = -raiz.ida + MEIA_CASA

  sombraDoPiso(o, deitado, -raiz.ida, raiz.ida - meia - tabua)
  sombraDoPiso(o, emPe, eixo - tabua, raiz.meia)
  const deCima = repartidos(emenda, fora)
  const deBaixo = repartidos(emenda, dentro)
  const quina = eixo - corrimao
  const daDireita = repartidos(quina, Math.max(quina + 30, raiz.meia - MEIA_CASA))
  deCima.forEach((a, i) => porTravessa(o, deitado, a, 300 + i))
  daDireita.forEach((a, i) => porTravessa(outra, emPe, a, 320 + i))
  porTabuado(o, deitado, -raiz.ida, raiz.ida - meia - tabua)
  porTabuado(outra, emPe, eixo - tabua, raiz.meia)

  porCorrimao(o, deitado, { de: -raiz.ida + FIM_DA_RIPA, ate: fora + passa, b: -corrimao, tacos: deCima, sem: 400 })
  porCorrimao(outra, emPe, { de: quina - passa, ate: raiz.meia - FIM_DA_RIPA, b: -corrimao, tacos: daDireita, semTaco: [quina], sem: 430 })
  porCorrimao(o, deitado, { de: -raiz.ida + FIM_DA_RIPA, ate: dentro + passa, b: corrimao, tacos: deBaixo, sem: 460 })
  const desce = eixo + corrimao
  if (raiz.meia - desce <= BRACO_COM_CORRIMAO) return
  const tacos = repartidos(desce, Math.max(desce + 30, raiz.meia - MEIA_CASA))
  porCorrimao(outra, emPe, { de: desce - passa, ate: raiz.meia - FIM_DA_RIPA, b: corrimao, tacos, semTaco: [desce], sem: 490 })
}

// ---------- a ponta ----------

/** Quanto as longarinas passam da última tábua, e de um prego delas ao outro (px). */
const LONGARINA_PARA_FORA = 17
const ENTRE_PREGOS = 13

/** Uma longarina de `a0` a `a1`: a viga que corre debaixo das tábuas. */
function porLongarina(o: Obra, P: Ponte, a0: number, a1: number, b: number, sem: number, jeito: { readonly ang?: number; readonly partida?: readonly [boolean, boolean] } = {}): void {
  const { k } = medidasDo(P)
  const [ca, la] = jeito.partida ?? [false, false]
  const doPrego = (i: number): Ponto => [(i + 0.3 + 0.4 * hash(i, sem, 5601)) * ENTRE_PREGOS - (a1 - a0) / 2, (hash(i, sem, 5602) - 0.5) * 2]
  const pregos = Array.from({ length: Math.max(1, Math.round((a1 - a0) / ENTRE_PREGOS)) }, (_, i) => doPrego(i))
  porPrancha(P, {
    a: (a0 + a1) / 2,
    b,
    ang: jeito.ang ?? 0,
    meio: (a1 - a0) / 2,
    meia: MEIA_LONGARINA * k,
    cor: vezes(misturar(o.mad.gasta, o.mad.velha, 0.55), 1.1),
    sem: o.sem + sem,
    pontas: [ca ? 'lascada' : 'serrada', la ? 'lascada' : 'serrada'],
    pregos,
    bisel: 1.6,
    roida: 0.9,
  })
}

/** O corte claro na cabeça de uma longarina que sobra para fora: a face quadrada, vista de quina, com os anéis em arco. */
function porCabeca(o: Obra, P: Ponte, a: number, b: number, sem: number): void {
  const { k } = medidasDo(P)
  const meia = (MEIA_LONGARINA - 0.3) * k
  P.por(caixa(a - 3.4 * k, b - meia, a, b + meia, 0.6), liso(misturar(CORTE, o.mad.velha, 0.3)), { bisel: 0.7, contorno: 0.2 }, (x, y, s) => {
    const longe = Math.hypot((x - a - 1) * 2.2, y - b - 1.4) + ruido(x * 0.3 + sem, y * 0.3)
    s[3] -= 0.24 * passoSuave(0.9, 0.3, Math.abs(longe / 2.5 - Math.round(longe / 2.5)) * 2.5)
  })
}

const ponta: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 271)
  const { P } = o
  const { k, corrimao } = medidasDo(P)
  const fim = P.ida - LONGARINA_PARA_FORA * k
  const quina = fim - 7.4 * k
  const passa = PASSA_DA_QUINA * k
  const tacos = repartidos(-P.ida + MEIA_CASA, quina)
  sombraDoPiso(o, P, -P.ida, fim)
  tacos.forEach((a, i) => porTravessa(o, P, a, 300 + i))
  for (const lado of [-1, 1] as const) {
    const b = lado * corrimao * LONGARINA
    sombraLaEmbaixo(o, P, caixa(fim - 4, b - 4 * k, P.ida - 2, b + 4 * k))
    porLongarina(o, P, fim - 26, P.ida - 1.4, b, 330 + lado)
    porCabeca(o, P, P.ida - 1.2, b, 336 + lado)
  }
  porTabuado(o, P, -P.ida, fim)
  for (const lado of [-1, 1] as const) porCorrimao(o, P, { de: -P.ida + FIM_DA_RIPA, ate: quina + passa, b: lado * corrimao, tacos, sem: 400 + lado * 50 })
  const atravessado = trechoVirado(P, [quina, 0], 1, P.meia, P.meia)
  porCorrimao(o, atravessado, { de: -corrimao - passa, ate: corrimao + passa, b: 0, tacos: [-corrimao, corrimao], semTaco: [-corrimao, corrimao], sem: 480 })
}

// ---------- o quebrado ----------

/** Quanto falta de piso (px) e para que lado do meio fica o rombo, em fração da meia ida. */
const ROMBO = 56
const ROMBO_FORA_DO_MEIO = 0.16

/** As tábuas penduradas: de onde cada uma pende (px, do começo do rombo), quanto abre (rad), o comprimento e a meia largura. */
const LEQUE = [
  { em: 8, abre: 0.2, comprida: 45, meia: 5.4 },
  { em: 18.5, abre: -0.13, comprida: 38, meia: 6 },
  { em: 29, abre: -0.5, comprida: 42, meia: 4.8 },
] as const

/** Uma tábua que se soltou de um lado e pende: escurece para a ponta, que está mais longe do olho e da luz. */
function porTabuaPendurada(o: Obra, P: Ponte, a: number, b: number, abre: number, comprida: number, meia: number, i: number): void {
  const ang = QUARTO + abre
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  porPrancha(P, {
    a: a + (co * comprida) / 2,
    b: b + (si * comprida) / 2,
    ang,
    meio: comprida / 2,
    meia,
    cor: corDaTabua(o.mad, i * 3 + 1, o.sem),
    sem: o.sem + 520 + i * 5,
    pontas: ['gasta', i === 1 ? 'lascada' : 'gasta'],
    pregos: [[-comprida / 2 + 5, 1.6], [-comprida / 2 + 6, -1.8]],
    noLugar: (x, y) => 0.1 - 0.5 * Math.max(0, ((x - a) * co + (y - b) * si) / comprida),
    projeta: { dist: 3.4, forca: 0.4, suave: 1.6 },
  })
  sombraLaEmbaixo(o, P, barra(a, b, a + co * comprida, b + si * comprida, meia * 1.8), 0.8)
}

const quebrado: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 371)
  const { P } = o
  const { k, tabua, corrimao } = medidasDo(P)
  const vao = Math.min(ROMBO, P.ida * 0.8)
  const [v0, v1] = [P.ida * ROMBO_FORA_DO_MEIO - vao / 2, P.ida * ROMBO_FORA_DO_MEIO + vao / 2]
  const tacos = tacosDoLance(P)
  const noRombo = (a: number): boolean => a > v0 - 4 && a < v1 + 4
  const viga = corrimao * LONGARINA

  sombraDoPiso(o, P, -P.ida, v0)
  sombraDoPiso(o, P, v1, P.ida)
  sombraLaEmbaixo(o, P, caixa(v0 - 2, -viga - 4 * k, v1 + 2, -viga + 4 * k))
  // A travessa do rombo partiu: ficou só o pedaço que segura o taco de cima.
  tacos.forEach((a, i) => (noRombo(a) ? porTravessa(o, P, a, 300 + i, -0.22, ['serrada', 'lascada']) : porTravessa(o, P, a, 300 + i)))
  porLongarina(o, P, v0 - 18, v1 + 18, -viga, 330, { ang: 0.008 })
  porFarpas(P, { a: v0 + 14, b: viga + 0.8, rumo: 0.05, meia: 3.8 * k, comprida: 13, cor: o.mad.velha, sem: o.sem + 340 })
  sombraLaEmbaixo(o, P, caixa(v0 - 2, viga - 3.6 * k, v0 + 14, viga + 3.6 * k))
  porLongarina(o, P, v0 - 18, v0 + 17, viga + 0.4, 331, { ang: 0.035, partida: [false, true] })
  porFarpas(P, { a: v1 - 8, b: viga + 0.5, rumo: Math.PI - 0.05, meia: 3.8 * k, comprida: 11, cor: o.mad.velha, sem: o.sem + 341 })
  sombraLaEmbaixo(o, P, caixa(v1 - 8, viga - 3.6 * k, v1 + 2, viga + 3.6 * k))
  porLongarina(o, P, v1 - 11, v1 + 18, viga + 0.2, 332, { ang: -0.03, partida: [true, false] })
  LEQUE.forEach((t, i) => porTabuaPendurada(o, P, v0 + (t.em * vao) / ROMBO, -viga - 7 * k, t.abre, t.comprida * k, t.meia, i))

  porTabuado(o, P, -P.ida, v0)
  porTabuado({ ...o, sem: o.sem + 17 }, P, v1, P.ida)
  // As duas tábuas da beira partiram no meio: uma ficou presa embaixo, a outra em cima.
  const naBeira = [
    { a: v0 + 5.6, b: tabua - 13 * k, ang: QUARTO + 0.05, meio: 13 * k, meia: 5.2, pontas: ['lascada', 'gasta'] as const, daQuebra: -1 },
    { a: v1 - 5.4, b: -tabua + 17 * k, ang: QUARTO - 0.04, meio: 17 * k, meia: 5, pontas: ['serrada', 'lascada'] as const, daQuebra: 1 },
  ]
  naBeira.forEach((t, i) => {
    const [co, si] = [Math.cos(t.ang) * t.daQuebra, Math.sin(t.ang) * t.daQuebra]
    porFarpas(P, { a: t.a + co * (t.meio - 4), b: t.b + si * (t.meio - 4), rumo: Math.atan2(si, co), meia: t.meia * 0.8, comprida: 9, cor: o.mad.velha, sem: o.sem + 350 + i })
    sombraLaEmbaixo(o, P, caixa(t.a - t.meia, t.b - t.meio + 2, t.a + t.meia, t.b + t.meio - 2))
    porPrancha(P, {
      a: t.a,
      b: t.b,
      ang: t.ang,
      meio: t.meio,
      meia: t.meia,
      cor: corDaTabua(o.mad, 40 + i, o.sem),
      sem: o.sem + 360 + i,
      pontas: t.pontas,
      projeta: { dist: 2, forca: 0.4, suave: 1.2 },
    })
  })

  porCorrimao(o, P, { de: -P.ida + FIM_DA_RIPA, ate: P.ida - FIM_DA_RIPA, b: -corrimao, tacos, sem: 400 })
  const [ateAqui, daqui] = [v0 + 11, v1 - 4]
  porFarpas(P, { a: ateAqui - 2.6, b: corrimao, rumo: 0.1, meia: 2.3 * k, comprida: 8, cor: corDaRipa(o.mad), sem: o.sem + 355 })
  porCorrimao(o, P, { de: -P.ida + FIM_DA_RIPA, ate: ateAqui, b: corrimao, tacos: tacos.filter((a) => a < v0), sem: 440, pontas: ['serrada', 'lascada'] })
  porFarpas(P, { a: daqui + 2.6, b: corrimao, rumo: Math.PI - 0.1, meia: 2.3 * k, comprida: 7, cor: corDaRipa(o.mad), sem: o.sem + 356 })
  porCorrimao(o, P, { de: daqui, ate: P.ida - FIM_DA_RIPA, b: corrimao, tacos: tacos.filter((a) => a > v1), sem: 470, pontas: ['lascada', 'serrada'] })
}

// ---------- a subida ----------

/** O fundo do primeiro degrau (px), e quanto o último é mais raso e mais estreito: quem está embaixo está mais longe. */
const DEGRAU = 21
const MAIS_RASO = 0.26
const MAIS_ESTREITO = 8.5
/** O banzo (a viga de cada lado), a corda e a volta dela em cada taco (px). */
const MEIO_BANZO = 3.5
const CORDA = 1.6
const VOLTA_NO_TACO = 6.9
/** A luz do fundo do degrau, no pé do de cima, e a da frente dele; e a quina gasta da frente, mais clara ainda (px). */
const LUZ_DO_DEGRAU: Ponto = [-0.46, 0.08]
const QUINA_CLARA = 2.3

const preso = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t)

/** Uma volta de corda por fora de um taco: quadrada de quina mole, com o corte dele inteiro dentro. Redonda, lia como argola. */
function voltaNoTaco(a: number, b: number, meio: number, ang: number): Ponto[] {
  const n = 20
  return Array.from({ length: n + 1 }, (_, q): Ponto => {
    const giro = (q / n) * Math.PI * 2 + 0.4
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const longe = meio / (co ** 4 + si ** 4) ** 0.25
    return [a + Math.cos(giro + ang) * longe, b + Math.sin(giro + ang) * longe]
  })
}

const subida: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 471)
  const { P } = o
  const { k, tabua, corrimao } = medidasDo(P)
  const topo = -P.ida + Math.min(56, P.ida * 0.5)
  const pe = P.ida - 6
  const corrida = pe - topo
  const n = Math.max(3, Math.round(corrida / (DEGRAU * (1 - MAIS_RASO / 2))))
  /** Quanto já desceu em `a` (0 = o patamar, 1 = o chão), e a meia largura entre os banzos ali. */
  const desceu = (a: number): number => Math.max(0, Math.min(1, (a - topo) / corrida))
  const meiaEm = (a: number): number => tabua - (2.4 + MAIS_ESTREITO * desceu(a)) * k

  // Os degraus, de cima para baixo: todos da mesma madeira e no esquadro, cada um mais raso, mais estreito e mais escuro que
  // o de antes. Com a cor e o torto das tábuas do piso, a descida lia como mais piso.
  const fundos = Array.from({ length: n }, (_, i) => 1 - (MAIS_RASO * i) / Math.max(1, n - 1))
  const cabe = corrida / fundos.reduce((s, x) => s + x, 0)
  let de = topo
  const degraus = fundos.map((f, i) => {
    const fundo = f * cabe
    de += fundo
    return { i, a: de - fundo / 2, fundo, parte: 1 - (i + 1) / (n + 0.4) }
  })
  sombraDoPiso(o, P, -P.ida, topo)
  for (const d of degraus) sombraLaEmbaixo(o, P, caixa(d.a - d.fundo / 2 - 0.5, -meiaEm(d.a) - 3, d.a + d.fundo / 2 + 0.5, meiaEm(d.a) + 3), d.parte)

  porTravessa(o, P, topo - 7.6 * k, 300)
  const doDegrau = comTeto(vezes(misturar(o.mad.velha, o.mad.nova, 0.24), 1.16), TETO_DA_TABUA)
  for (const d of [...degraus].reverse()) {
    const [tras, meia] = [d.a - d.fundo / 2, meiaEm(d.a)]
    // O primeiro começa debaixo do patamar: encostado, um fio de chão aparecia entre os dois.
    const debaixo = d.i === 0 ? 5 : 0
    porPrancha(P, {
      a: d.a + 0.6 - debaixo / 2,
      b: 0,
      ang: QUARTO + (hash(d.i, o.sem, 5611) - 0.5) * 0.01,
      meio: meia + 0.5,
      meia: d.fundo / 2 + 0.6 + debaixo / 2,
      cor: vezes(doDegrau, (0.98 + 0.04 * hash(d.i, o.sem, 5612)) * (1 - 0.36 * desceu(d.a))),
      sem: o.sem + 540 + d.i * 3,
      pregos: [-1, 1].flatMap((lado): Ponto[] => [[lado * (meia - 7 * k), -d.fundo * 0.12], [lado * (meia - 7 * k), d.fundo * 0.24]]),
      bisel: 1.1,
      roida: 0.3,
      veio: 0.7,
      noLugar: (a, b) => {
        // Do escuro para o claro, degrau por degrau: é este dente de serra que lê como descida. Com a fresta preta das
        // tábuas do piso entre um e outro, a escada lia como mais piso.
        const t = preso((a - tras) / d.fundo)
        const naQuina = a - tras - (d.fundo + 1.2 - QUINA_CLARA)
        return LUZ_DO_DEGRAU[0] + (LUZ_DO_DEGRAU[1] - LUZ_DO_DEGRAU[0]) * Math.sqrt(t) + 0.05 * Math.max(0, 1 - Math.abs(b) / 20) + 0.2 * preso(naQuina + 0.5)
      },
      projeta: { dist: 3.6, forca: 0.4, suave: 1 },
    })
  }
  // Os banzos, por cima das pontas dos degraus, fecham até o pé.
  for (const lado of [-1, 1] as const) {
    const [b0, b1] = [lado * (tabua - 0.6 * k), lado * (tabua - (0.6 + MAIS_ESTREITO) * k)]
    const [a0, a1] = [topo - 3, P.ida - 1.4]
    porPrancha(P, {
      a: (a0 + a1) / 2,
      b: (b0 + b1) / 2,
      ang: Math.atan2(b1 - b0, a1 - a0),
      meio: (a1 - a0) / 2,
      meia: MEIO_BANZO * k,
      cor: vezes(misturar(o.mad.velha, o.mad.gasta, 0.4), 1.06),
      sem: o.sem + 580 + lado,
      bisel: 1.4,
      roida: 0.6,
      noLugar: (a) => 0.1 - 0.3 * desceu(a),
      projeta: { dist: 3, forca: 0.4, suave: 1.5 },
    })
  }
  porTabuado(o, P, -P.ida, topo)
  const tacoDoTopo = topo - 7.6 * k
  for (const lado of [-1, 1] as const) {
    porCorrimao(o, P, { de: -P.ida + FIM_DA_RIPA, ate: tacoDoTopo + PASSA_DA_QUINA * k, b: lado * corrimao, tacos: [tacoDoTopo], sem: 400 + lado * 50 })
  }

  // A corda: do taco do patamar ao do meio e ao do pé, com barriga.
  const [meio, fim] = [topo + corrida * 0.5, pe - 8]
  for (const lado of [-1, 1] as const) {
    const naCorda = (a: number): number => lado * (corrimao - 0.4 * k - MAIS_ESTREITO * desceu(a) * k)
    const embaixo = [meio, fim]
    const torto = (i: number): number => (hash(i, o.sem + lado, 5621) - 0.5) * 0.24
    embaixo.forEach((a, i) => {
      sombraNoPiso(P, a, naCorda(a), 4 * k, 32 - 8 * i, 0.3)
      const cor = vezes(o.mad.gasta, 1.06 - 0.14 * i)
      porTaco(P, { a, b: naCorda(a), meio: 6.2 * k, ang: torto(i), cor, sem: o.sem + 600 + lado * 9 + i })
    })
    const lances: readonly (readonly [number, number])[] = [[tacoDoTopo + 3 * k, meio - 3 * k], [meio + 3 * k, fim - 3 * k]]
    lances.forEach(([a0, a1], j) => {
      const pontos = Array.from({ length: 9 }, (_, i): Ponto => {
        const t = i / 8
        const a = a0 + (a1 - a0) * t
        return [a, naCorda(a) - lado * 3.6 * k + lado * 5 * k * 4 * t * (1 - t)]
      })
      sombraLaEmbaixo(o, P, formaDoCordao(pontos, CORDA * k), j === 0 ? 1.05 : 0.5)
      porCordao(P, { pontos, r: CORDA * k, sem: o.sem + 620 + j, projeta: { dist: 8.5 - 2 * j, forca: 0.3, suave: 1.4 } })
    })
    embaixo.forEach((a, i) => porCordao(P, { pontos: voltaNoTaco(a, naCorda(a), VOLTA_NO_TACO * k, torto(i)), r: 1.25 * k, sem: o.sem + 640 + i * 4 }))
  }
}

export const versoesDoAndaimeDeMadeira: VersoesDesenhadas = { canto, ponta, quebrado, subida }
