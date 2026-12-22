/**
 * As versões da PALIÇADA DE TORAS (22/12/2026, item 16 do goal, família "Cerca, paliçada e guarda-corpo"). A 1ª, das
 * toras em pé, é `montarPalicadaDeToras`; aqui ficam as outras três:
 *
 * - ESTACAS INCLINADAS: a frente do acampamento. As estacas saem deitadas para fora por cima de um tronco, com a ponta
 *   talhada a machado em quatro faces e a sombra se afastando do pé até o bico;
 * - COM VÃO: por onde entraram. Uma tora partiu a um terço da altura, duas saíram do lugar (ficou o buraco) e uma delas
 *   está caída no vão;
 * - COM NEVE: um monte em cada topo, um ou outro já derretido, e a neve juntada no pé.
 *
 * Nas de tora em pé a face fica embaixo na tela, como na 1ª. A das estacas gira com o objeto: elas estão deitadas, e quem
 * diz para que lado é "fora" é o mestre.
 */
import type { VersoesDesenhadas } from '.'
import { hash, limitar01, misturar, passoSuave } from '../../../ruido'
import { montadaNaTela } from '../andaimeDaTresQuartos'
import { aoComprido, ESCURO_DA_CERCA, luzDoObjeto, monteDoPe, monteSolto, passoDaSombra, pauRolico, porAmarra, porBuraco, porCor, porCorteDeQuina, porRolico, tonsDaCerca, type TonsDaCerca } from '../apoioDasCercas'
import { porNeveNaPedra } from '../apoioDaRuinaDePedra'
import { ESCURO_DO_FRIO } from '../caixoteNevado'
import type { ContextoDoMovel } from '../contexto'
import { barra, elipse, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type Textura } from '../motor'
import { porFundoDaFila, porFuste, porToraEmPe, porTravessa, sombraDaPalicada, torasDaPalicada, type ToraEmPe } from '../palicadaDeToras'

// ---------- as estacas inclinadas ----------

/** Px de uma estaca à outra; o raio, o talho da ponta e quanto o bico varia: `[menor, a mais]` (px). */
const PASSO_DAS_ESTACAS = 13.4
const RAIO = [4.3, 2] as const
const TALHO = [11.5, 8] as const
const FALTA_NO_BICO = 9
/** A altura do bico (casas) e o tronco em que elas se apoiam: o raio e quanto fica longe da beira de dentro (px). */
const ALTURA_DO_BICO = 0.95
const TRONCO = { r: 6.4, longe: 12.5 } as const

interface Estaca {
  readonly pe: Ponto
  readonly bico: Ponto
  readonly r: number
  readonly talho: number
  readonly sem: number
}

/**
 * A ponta talhada a machado: quatro faces, das quais se veem duas ou três, cada uma entrando na casca até onde o golpe
 * pegou. Com o talho igual em todas e o bico no meio, a fila lia como caixa de lápis.
 */
function porTalho(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, { pe, bico, r, talho, sem }: Estaca): void {
  const comprimento = Math.hypot(bico[0] - pe[0], bico[1] - pe[1])
  const [ex, ey] = [(bico[0] - pe[0]) / comprimento, (bico[1] - pe[1]) / comprimento]
  const luz = luzDoObjeto(c)
  const lado = ex * luz[1] - ey * luz[0] < 0 ? -1 : 1
  const de = comprimento - talho
  const h = (k: number): number => hash(sem, k, 711)
  // Onde o bico fica na largura, e as duas arestas que separam as faces.
  const torto = (h(1) - 0.5) * r * 0.7
  const arestas = [(h(2) - 0.62) * 0.9, 0.5 + 0.3 * h(3)] as const
  const funda = [1 + 5 * h(4), 1 + 5 * h(5), 2 + 4 * h(6)] as const
  const ate = (u: number): number => limitar01((u - de) / talho)
  const meia = (u: number): number => 0.55 + (r + 0.1 - 0.55) * (1 - ate(u)) ** 0.8
  const emU = (x: number, y: number): number => (x - pe[0]) * ex + (y - pe[1]) * ey
  const emV = (x: number, y: number): number => -(x - pe[0]) * ey + (y - pe[1]) * ex
  /** De través, contado da linha do bico: -1 e 1 são as beiras, 1 a da luz. */
  const emL = (u: number, v: number): number => ((v - torto * ate(u) ** 1.4) / meia(u)) * lado
  const faceDe = (l: number): number => (l > arestas[1] ? 2 : l > arestas[0] ? 1 : 0)
  const forma: Forma = {
    b: [Math.min(pe[0], bico[0]) - r - 2, Math.min(pe[1], bico[1]) - r, Math.max(pe[0], bico[0]) + r + 2, Math.max(pe[1], bico[1]) + r],
    d: (x, y) => {
      const u = emU(x, y)
      const v = emV(x, y)
      const l = emL(u, v)
      const entra = de - funda[faceDe(l)] + 2.2 * Math.abs(ruido(v * 0.5, sem)) + 1.6 * ruido(v * 1.1, sem + 3)
      return Math.max((Math.abs(l) - 1) * meia(u) * 0.92, u - comprimento, entra - u)
    },
  }
  const tonsDasFaces = [misturar(tons.escada[2], tons.escada[1], 0.45), misturar(tons.topo, tons.escada[3], 0.62), misturar(tons.topo, tons.escada[3], 0.22)]
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const u = emU(x, y)
    const l = emL(u, emV(x, y))
    const f = faceDe(l)
    // Os golpes: degraus de través em cada face, no passo dela.
    const golpe = (u + l * (f === 0 ? -2 : 1.6)) / (3.4 + 1.6 * h(7 + f)) + h(10 + f)
    const degrau = golpe - Math.floor(golpe)
    const k = 0.95 + 0.16 * (hash(Math.floor(golpe), sem + f, 713) - 0.5) - 0.12 * passoSuave(0.7, 1, degrau) - 0.1 * passoSuave(0.1, 0, Math.min(Math.abs(l - arestas[0]), Math.abs(l - arestas[1])))
    for (let q = 0; q < 3; q += 1) s[q] = tonsDasFaces[f][q] * k
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tons.topo }, { textura, bisel: 0.45, contorno: 0.24, semente: sem % 97 }))
}

/** As estacas da pegada deitada: em pé na folha, cada uma com a grossura, o prumo e a altura dela. */
function estacasDe({ hw, hh }: ContextoDoMovel): Estaca[] {
  const n = Math.max(1, Math.round((2 * hw - 4) / PASSO_DAS_ESTACAS))
  const passo = (2 * hw - 4) / n
  return Array.from({ length: n }, (_, i) => {
    const h = (k: number): number => hash(i, k, 714)
    const r = RAIO[0] + RAIO[1] * h(5)
    const x = -hw + 2 + (i + 0.5) * passo
    const dentro = (v: number, folga: number): number => Math.max(-hw + folga, Math.min(hw - folga, v))
    const pe: Ponto = [dentro(x + (h(1) - 0.5) * 4, r + 1.4), hh - 0.8 - 3.4 * h(2)]
    const bico: Ponto = [dentro(x + (h(3) - 0.5) * 13, 2.4), -hh + 0.8 + FALTA_NO_BICO * h(4) ** 1.5]
    return { pe, bico, r, talho: TALHO[0] + TALHO[1] * h(6), sem: 211 + i * 19 }
  })
}

const estacasInclinadas = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const { hw, hh } = c
  const yDoTronco = hh - TRONCO.longe
  const tronco = { de: [-hw + 1.1, yDoTronco - 0.4] as const, ate: [hw - 1.1, yDoTronco + 0.6] as const, r: TRONCO.r, rDaPonta: TRONCO.r - 0.8, sem: 5 }
  const doTronco = pauRolico(tronco)
  cena.sombras.push(contato(doTronco, 0.34), { forma: doTronco, z: TRONCO.r * 2, solta: true })
  porRolico(c, cena, tons, tronco)
  const [ox, oy] = passoDaSombra(c, ALTURA_DO_BICO * c.g)
  estacasDe(c).forEach((e, i) => {
    const { pe, bico, r, talho, sem } = e
    // Ela sobe do pé ao bico: a sombra é o mesmo pau, com a ponta já afastada.
    cena.sombras.push({ forma: barra(pe[0], pe[1], bico[0] + ox, bico[1] + oy, r * 1.7), z: 0, suave: 1.8, forca: 0.3 })
    // A casca acaba onde o talho começa a afinar: mais comprida, o canto dela aparecia do lado da ponta.
    const t = 1 - (talho - 2) / Math.hypot(bico[0] - pe[0], bico[1] - pe[1])
    porRolico(c, cena, tons, { de: pe, ate: [pe[0] + (bico[0] - pe[0]) * t, pe[1] + (bico[1] - pe[1]) * t], r: r + 0.4, rDaPonta: r, sem, projeta: { dist: 2.8, forca: 0.44, suave: 1.3 } })
    porTalho(c, cena, tons, e)
    const naAltura = (yDoTronco - pe[1]) / (bico[1] - pe[1])
    // Uma sim, outra não: amarrada em cruz ou com duas voltas.
    porAmarra(c, cena, pe[0] + (bico[0] - pe[0]) * naAltura, yDoTronco, Math.atan2(bico[1] - pe[1], bico[0] - pe[0]), r + 0.6, 2, i % 3 !== 1)
  })
})

// ---------- com vão ----------

/** Quanto da altura sobrou da tora partida. */
const SOBROU = 0.36

const comVao = montadaNaTela((objeto, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const c = { ...objeto, giro: 0 }
  const tons = tonsDaCerca(c.m.madeira)
  const toras = torasDaPalicada(c)
  const deitada = c.w >= c.h
  // O vão fica um nada antes do meio; numa fila curta demais sobra ao menos uma tora de cada lado.
  const k = Math.max(0, Math.min(toras.length - 2, Math.floor(toras.length * 0.42)))
  const some = Math.min(2, Math.max(1, toras.length - k - 2))
  const [antes, partida, foram, depois] = [toras.slice(0, k), toras[k], toras.slice(k + 1, k + 1 + some), toras.slice(k + 1 + some)]
  sombraDaPalicada(c, cena, antes)
  sombraDaPalicada(c, cena, depois)
  for (const t of foram) porBuraco(c, cena, t.x, t.y + t.face, t.r * 0.98, t.r * 0.74, t.sem)

  // A que caiu: atravessada no vão, atrás das que ficaram, com o corte do topo para cá.
  const [a, b] = [foram[0], foram[foram.length - 1]]
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2 + a.face * 0.4]
  const r = a.r * 0.86
  const [dx, dy] = deitada ? [11, -10] : [8, -16]
  const caida = { de: [mx - dx, my - dy] as const, ate: [mx + dx * 1.6, my + dy * 1.4] as const, r, rDaPonta: r * 0.92, sem: 77 }
  const noChao = pauRolico(caida)
  cena.sombras.push(contato(noChao, 0.34), { forma: noChao, z: r * 1.7 })
  porRolico(c, cena, tons, caida)
  const paraCa = Math.atan2(caida.de[1] - caida.ate[1], caida.de[0] - caida.ate[0])
  porCorteDeQuina(c, cena, tons, caida.de[0] + Math.cos(paraCa) * 3.4, caida.de[1] + Math.sin(paraCa) * 3.4, paraCa, r - 0.2, 8.4, 78, true)

  porFundoDaFila(c, cena, tons, antes)
  porFundoDaFila(c, cena, tons, depois)
  // Na fila em pé a de trás vem antes: a ordem da tela é a da lista.
  for (const t of antes) porToraEmPe(c, cena, tons, t)
  porToco(c, cena, tons, partida)
  for (const t of depois) porToraEmPe(c, cena, tons, t)
  if (antes.length > 1) porTravessa(c, cena, tons, antes)
  if (depois.length > 1) porTravessa(c, cena, tons, depois)
})

/**
 * A boca do toco partido, em raios da tora, da beira esquerda à direita: a madeira rachou de viés, com a farpa comprida de um
 * lado só. De dentes iguais em volta, lia como coroa.
 */
const FARPAS_DO_TOCO: readonly Ponto[] = [[-1, 0.06], [-0.95, -0.7], [-0.74, -1.62], [-0.6, -0.84], [-0.42, -1.16], [-0.28, -0.52], [-0.06, -0.86], [0.12, -0.3], [0.36, -0.58], [0.52, -0.12], [0.8, -0.34], [1, 0.1]]
/** As rachas que descem dos vãos entre as farpas: onde começam e quanto correm (raios da tora). */
const RACHAS_DO_TOCO = [[-0.6, -0.84, 1.15], [-0.28, -0.52, 0.55], [0.12, -0.3, 0.85], [0.52, -0.12, 0.42]] as const
/** A beira da frente, da direita à esquerda: baixa, com dois degraus. */
const BEIRA_DO_TOCO: readonly Ponto[] = [[0.9, 0.44], [0.62, 0.62], [0.5, 0.82], [0.06, 0.9], [-0.1, 0.76], [-0.52, 0.78], [-0.86, 0.48]]

/** O que sobrou da tora partida: um toco baixo de boca rasgada, com a madeira nova por dentro, em fibra, e o fundo escuro. */
function porToco(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, t: ToraEmPe): void {
  const y0 = t.y + t.face * (1 - SOBROU)
  const { x: x0, r, sem } = t
  const pe = elipse(x0, t.y + t.face, r * 0.95, r * 0.95)
  cena.sombras.push(contato(pe, 0.34), { forma: pe, z: 24 })
  porFuste(c, cena, tons, { ...t, y: y0, face: t.face * SOBROU })
  const boca = (k: number): Ponto[] => [...FARPAS_DO_TOCO, ...BEIRA_DO_TOCO].map(([u, v]): Ponto => [x0 + u * r * k, y0 + (v < 0 ? v * (0.4 + 0.6 * k) : v * k) * r])
  const fibra: Textura = (_u, _v, x, y, _p, s) => {
    const [l, a] = [(x - x0) / r, (y - y0) / r]
    // Cada farpa é um feixe de fibra num tom, mais escuro para longe da luz; as rachas descem do vão entre elas e somem.
    // De fundo escuro, o toco lia como tora oca; de risco igual de ponta a ponta, como molho de vara.
    let feixe = 0
    let racha = 0
    for (const [u, v, corre] of RACHAS_DO_TOCO) {
      const longe = l - u * 0.86 - 0.1 * ruido(y * 0.16, sem + u * 9)
      if (longe > 0) feixe += 1
      const ao = limitar01((a - v) / corre)
      racha = Math.max(racha, passoSuave(0.13 * (1 - ao), 0.02, Math.abs(longe)) * (1 - ao))
    }
    const cor = misturar(tons.topo, tons.escada[2], limitar01(0.1 + 0.42 * hash(feixe, sem, 723) + 0.45 * passoSuave(-0.5, 0.8, a * 0.5 + 0.7 * l) - 0.9 * ruido(x * 0.8 + sem, y * 0.07)))
    porCor(s, misturar(cor, tons.racha, 0.8 * racha), 0.94)
  }
  cena.partes.push(c.peca(poligono(boca(1)), { classe: 'liso', rgb: tons.casca[1] }, { bisel: 0.7, contorno: 0.24, semente: 9, projeta: { dist: 1.4, forca: 0.36, suave: 0.9 } }))
  cena.partes.push(c.peca(poligono(boca(0.86)), { classe: 'liso', rgb: tons.topo }, { textura: fibra, bisel: 0.4, contorno: 0.16, semente: 10 }))
}

// ---------- com neve ----------

/** Uma tora em cada tantas já perdeu a neve do topo. */
const SEM_NEVE = 5
/** A neve do pé: onde cada monte começa e acaba (fração da fila), quanto sobe na face (px) e a semente dele. */
const MONTES_DO_PE = [[0, 0.46, 8.5, 57], [0.52, 0.68, 4.5, 63], [0.72, 1, 7, 71]] as const

const comNeve = montadaNaTela((objeto, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const c = { ...objeto, giro: 0 }
  const tons = tonsDaCerca(c.m.madeira)
  const toras = torasDaPalicada(c)
  sombraDaPalicada(c, cena, toras)
  porFundoDaFila(c, cena, tons, toras)
  toras.forEach((t, i) => {
    porToraEmPe(c, cena, tons, { ...t, velho: Math.min(1, t.velho + 0.35) })
    if (i % SEM_NEVE === 2) return
    const cheia = i % 3 === 1 ? 0.74 : 0.9
    porNeveNaPedra(c, cena, monteSolto(t.x - (1 - cheia) * 6, t.y - 0.6 - (1 - cheia) * 6, t.r * cheia, t.r * cheia * 0.96, t.sem, 0.4), 3, 500 + i)
  })
  porTravessa(c, cena, tons, toras)
  if (c.w < c.h) return
  const [a, b] = [toras[0], toras[toras.length - 1]]
  const pe = toras.reduce((soma, t) => soma + t.y + t.face + t.r, 0) / toras.length
  // O que o vento juntou no pé: três montes compridos, com o chão aparecendo entre eles.
  const [de, ate] = [a.x - a.r + 1, b.x + b.r - 1]
  for (const [t0, t1, sobe, sem] of MONTES_DO_PE) porNeveNaPedra(c, cena, monteDoPe(de + (ate - de) * t0, de + (ate - de) * t1, pe - 3.4, sobe, 4.2, sem), 2.4, 540 + sem)
})

export const versoesDoPalicadaDeToras: VersoesDesenhadas = { estacasInclinadas, comVao, comNeve }
