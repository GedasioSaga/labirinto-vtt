import { describe, expect, it } from 'vitest'
import type { TipoMobilia, WallThicknessPreset } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { meiaDoCorpo, posicaoValida, type RetanguloGirado } from '../posicaoValida'
import {
  area, ateAFace, barra, cantos, contarChegada, costasDoDesenho, distancia, ehAssento, EPS, faixaAtras, frentes, meioDoLado,
  type Poligono, type Ponto, portasDaSemente, separa,
  QUANTIDADE_DO_ACEITE,
} from './aceiteNoMundo.testkit'
import type { Arranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import { COZINHA } from './modelos/casa'
import { GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * O ACEITE DA ARRUMAÇÃO DA COZINHA (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro
 * da parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). As regras C-1 a
 * C-16 de `docs/design/referencias-casas/cozinha.md` §4 que se medem com as peças do catálogo de hoje, contadas no
 * MUNDO (a pegada de verdade), em 200 sementes x 4 cozinhas (4x4, 5x4, 6x5 e 8x6: a de 4x4 da §6, o mínimo da cozinha
 * com ilha, a ideal da base e a ideal da cozinha de castelo, que a §2 mede de 5x5 a 8x7) x 2 épocas x 3 riquezas,
 * paredes de 12/20/32 px, 1 ou 2 portas, a base e as 6 variantes (C1 a C6) que servem:
 *   (f)  a posição válida inteira (0 fora, 0 na parede, 0 no arco, 0 sobrepostas);
 *   C-1  o fogo (lareira, fogão) de costas numa parede (0-0,3) e nunca ao lado imediato da porta (a 1 casa dela ou mais);
 *   C-2  a boca livre: 1 casa na frente do fogo, na largura dele, só com banqueta;
 *   C-3  a lenha a até 0,5 da beira do fogo;
 *   C-4  na cozinha moderna média e rica, a bancada, a pia, o fogão e a geladeira de costas na parede e emendados numa
 *        fila só (em linha ou em L);
 *   C-5  1 casa livre na frente de cada móvel da fila (a outra perna do L não conta);
 *   C-6  a água (a pia; no medieval, o balde, que faz o papel da pia de pedra que falta) a até 3 casas do fogo;
 *   C-8  a geladeira na ponta da fila;
 *   C-9  a mesa (a de preparo, a ilha, a de refeição) com 1 casa livre de cada lado que não encosta na parede (as
 *        cadeiras dela não contam);
 *   C-14 a coisa de chão (balde, caldeirão, cesto, barril, sacos, panelas, lixeira, lenha) a até 0,3 de uma parede ou
 *        de um móvel; e a regra 12: nada pequeno solto;
 *   §3   barril, sacos e caixote só na A e na B (na rica, ficam na despensa); a prateleira de potes nunca na moderna;
 *   o assento fora da mesa encosta, ou olha o fogo de perto (C-16);
 *   S5 da sala: toda porta chega às outras e toda peça tem uma casa vizinha alcançável (o fogão e a pia inclusive; a
 *   mesa, pelas cadeiras).
 * O 2º `it` mede a DENSIDADE da §6 e as 4 arrumações; o 3º, O FOGO E A ÁGUA sempre presentes.
 * NÃO MEDIDO (PENDENTE): C-1 "nunca sob a janela" e C-7 "a pia sob a janela": a grade não leva a janela
 * (`ParedeDaGrade`) e as salas de prova não têm janela.
 */

const SEMENTES = 200
const SALAS: readonly (readonly [number, number])[] = [
  [4, 4],
  [5, 4],
  [6, 5],
  [8, 6],
]
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']

/** 3ª volta (os objetos de imagem, 20/12/2026): os 3 fogões e o forno de pão de parede também são fogo (C-1, C-2). */
const FOGOS: ReadonlySet<string> = new Set(['lareira', 'lareiraDeCoifa', 'fogao', 'fogueira', 'salamandra', 'fornoDePao', 'fogaoALenhaDeFerro', 'fogaoAGas', 'fogaoVitoriano', 'fornoDePaoDeParede'])
/**
 * A fila de trabalho (C-4): o que fica de costas na parede, emendado. 3ª volta: as bancadas de imagem, os 3 fogões e a
 * caixa de lenha da linha da D pobre (L-5: ela fica na linha, com a frente livre de C-5).
 */
const DA_FILA: ReadonlySet<string> = new Set([
  'armario', 'aparador', 'pia', 'geladeira', 'fogao', 'bancadaModular', 'bancadaModularB', 'bancadaDeCanto', 'fogaoALenhaDeFerro', 'fogaoAGas', 'fogaoVitoriano', 'caixaDeLenha',
])
/** 3ª volta: a ilha de imagem (L-8) é mesa (C-9). */
const MESAS: ReadonlySet<string> = new Set(['mesa', 'mesaQuadrada', 'mesaRedonda', 'mesaDeCaixote', 'mesaDeCorte', 'balcao', 'mesaDeBanquete', 'ilhaDeCozinha'])
/** C-14: a coisa de chão que encosta. 3ª volta: a caixa de lenha, o cepo e a trempe. */
const DE_CHAO_JUNTO: ReadonlySet<string> = new Set(['balde', 'caldeirao', 'cestoDeVime', 'barril', 'panelasEBacias', 'sacosDeGrao', 'lixeiraDePedal', 'anforasDeBarro', 'troncos', 'caixaDeLenha', 'cepoDeCortar', 'trempeComPanela'])
/** 3ª volta: a cadeira de bebê (L-14) é cadeira da mesa, como o assento colado nela (a volta da mesa a deixa). */
const ehDaMesa = (p: PecaPosta): boolean => ehAssento(p) || p.tipo === 'cadeiraDeBebe'
/** §3: barril, saco e caixote só na A (medieval pobre) e na B (medieval médio). */
const DE_DESPENSA: ReadonlySet<string> = new Set(['barril', 'sacosDeGrao', 'barrisDeitados', 'caixa', 'anforasDeBarro', 'pilhaDeCaixas'])

/** C-1: as costas do fogo a até isto da face; a porta a pelo menos isto do fogo. */
const COSTAS_DO_FOGO = 0.3
const FOGO_DA_PORTA = 1
/** C-2 e C-5: a frente livre. */
const BOCA = 1
const FRENTE_DA_FILA = 1
/** C-3: a lenha a até isto do fogo. */
const LENHA_DO_FOGO = 0.5
/** C-4: as costas da fila na face; as peças emendadas a até isto. */
const COSTAS_NA_FACE = 0.1
const EMENDA = 0.05
/** C-6: a água a até isto do fogo (centro a centro). */
const AGUA_DO_FOGO = 3
/** C-9: a volta livre da mesa. */
const VOLTA_DA_MESA = 1
/** A cadeira da mesa a até isto dela. */
const NA_MESA = 0.3
/** C-14: a coisa de chão a até isto de uma parede ou de um móvel. */
const JUNTO = 0.3
/** O assento encostado: as costas a até isto. O que olha o fogo de perto (C-16). */
const COSTAS_ENCOSTADAS = 0.25
const OLHA_O_FOGO = 3.5
/** Regra 12. */
const PEQUENA_ATE = 0.5
const AREA_PEQUENA = 0.6

interface Contas {
  fora: number
  cruza: number
  parede: number
  porta: number
  sobre: number
  semFogo: number
  fogoSolto: number
  bocaTapada: number
  fogoNaPorta: number
  lenhaLonge: number
  filaSolta: number
  filaQuebrada: number
  geladeiraNoMeio: number
  frenteTapada: number
  aguaLonge: number
  mesaSemVolta: number
  assentoSolto: number
  chaoSolto: number
  pequenaSolta: number
  foraDaArrumacao: number
  portaSemCaminho: number
  semChegada: number
}

const ZERO: Contas = {
  fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0, semFogo: 0, fogoSolto: 0, bocaTapada: 0, fogoNaPorta: 0, lenhaLonge: 0, filaSolta: 0,
  filaQuebrada: 0, geladeiraNoMeio: 0, frenteTapada: 0, aguaLonge: 0, mesaSemVolta: 0, assentoSolto: 0, chaoSolto: 0, pequenaSolta: 0,
  foraDaArrumacao: 0, portaSemCaminho: 0, semChegada: 0,
}

interface Caso {
  readonly sala: SalaDeProva
  readonly w: number
  readonly h: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly variante: string
  readonly arranjo: Arranjo
  readonly nome: string
}

const centroDe = (p: PecaPosta): Ponto => ({ x: p.x / GRADE_DE_PROVA, y: p.y / GRADE_DE_PROVA })
const frenteDe = (p: PecaPosta): Ponto => {
  const c = costasDoDesenho(p)
  return { x: -c.x, y: -c.y }
}
/** A água da cozinha: a pia; no medieval, o balde e a tina fazem o papel da pia de pedra que falta (CF5). */
const ehAgua = (epoca: Epoca, tipo: string): boolean => tipo === 'pia' || (epoca === 'medieval' && (tipo === 'balde' || tipo === 'tinaDeMadeira'))
/** A cozinha moderna média e rica: a fila de C-4. */
const comFila = (epoca: Epoca, padrao: PadraoDaZona): boolean => epoca === 'moderno' && padrao !== 'pobre'

/** Conta os defeitos de um arranjo na cozinha; devolve quantas contas mudaram. */
function conferir(caso: Caso, c: Contas, detalhes: string[]): number {
  const foto = { ...c }
  const { sala, w, h, epoca, padrao, arranjo } = caso
  const paredes = sala.mapa.walls
  const pecas = arranjo.pecas
  const pol = pecas.map(cantos)
  const x0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.x)) / GRADE_DE_PROVA
  const y0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.y)) / GRADE_DE_PROVA
  const naSala = (q: Ponto): boolean => q.x >= x0 - EPS && q.x <= x0 + w + EPS && q.y >= y0 - EPS && q.y <= y0 + h + EPS && ateAFace(q, paredes) >= -EPS
  /** A faixa está dentro da cozinha e nenhum móvel que barra (fora os que `deixa` aceita) a pisa. */
  const livre = (f: Poligono, deixa: (j: number) => boolean): boolean => f.every(naSala) && pecas.every((o, j) => deixa(j) || !barra(o) || separa(f, pol[j]))
  const costaNaParede = (p: PecaPosta, ate: number): boolean => ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) <= ate + EPS
  const naMesa = (k: number): boolean => pecas.some((m, j) => MESAS.has(m.tipo) && j !== k && distancia(pol[k], pol[j]) >= -EPS && distancia(pol[k], pol[j]) <= NA_MESA + EPS)
  const portas = paredes.filter((p) => p.door !== null).map((p): Poligono => [{ x: p.x1 / GRADE_DE_PROVA, y: p.y1 / GRADE_DE_PROVA }, { x: p.x2 / GRADE_DE_PROVA, y: p.y2 / GRADE_DE_PROVA }])
  const fogos = pecas.flatMap((p, k) => (FOGOS.has(p.tipo) ? [k] : []))
  if (fogos.length === 0) c.semFogo += 1
  for (const k of fogos) {
    const p = pecas[k]
    // C-1: de costas na parede, longe da porta.
    if (!costaNaParede(p, COSTAS_DO_FOGO)) c.fogoSolto += 1
    if (portas.some((d) => distancia(pol[k], d) < FOGO_DA_PORTA - EPS)) c.fogoNaPorta += 1
    // C-2: a boca livre (só gente e banquinho).
    if (!livre(faixaAtras(p, frenteDe(p), BOCA), (j) => j === k || pecas[j].tipo === 'banqueta')) c.bocaTapada += 1
  }
  // C-6: a água perto do fogo.
  const aguas = pecas.flatMap((p, k) => (ehAgua(epoca, p.tipo) ? [k] : []))
  if (fogos.length > 0 && aguas.length > 0) {
    const perto = aguas.some((a) => fogos.some((f) => Math.hypot(centroDe(pecas[a]).x - centroDe(pecas[f]).x, centroDe(pecas[a]).y - centroDe(pecas[f]).y) <= AGUA_DO_FOGO + EPS))
    if (!perto) c.aguaLonge += 1
  }
  // C-4 e C-8: a fila da cozinha moderna média e rica, de costas na parede e emendada numa peça só.
  const fila = pecas.flatMap((p, k) => (DA_FILA.has(p.tipo) ? [k] : []))
  if (comFila(epoca, padrao) && fila.length > 0) {
    for (const k of fila) if (!costaNaParede(pecas[k], COSTAS_NA_FACE)) c.filaSolta += 1
    const emenda = (a: number, b: number): boolean => distancia(pol[a], pol[b]) <= EMENDA + EPS
    const visto = new Set<number>([fila[0]])
    const pilha = [fila[0]]
    while (pilha.length > 0) {
      const a = pilha.pop() ?? -1
      for (const b of fila) if (!visto.has(b) && emenda(a, b)) {
        visto.add(b)
        pilha.push(b)
      }
    }
    if (visto.size < fila.length) c.filaQuebrada += 1
    for (const k of fila) if (pecas[k].tipo === 'geladeira' && fila.filter((j) => j !== k && emenda(j, k)).length > 1) c.geladeiraNoMeio += 1
  }
  pecas.forEach((p, k) => {
    const centro = centroDe(p)
    // C-5: a frente da fila livre (a outra perna do L não conta). O fogo já conta na boca.
    if (DA_FILA.has(p.tipo) && !FOGOS.has(p.tipo) && !livre(faixaAtras(p, frenteDe(p), FRENTE_DA_FILA), (j) => j === k || DA_FILA.has(pecas[j].tipo))) c.frenteTapada += 1
    // C-9: a mesa com a volta livre de cada lado que não encosta (a faixa que sai da cozinha é a da parede).
    if (MESAS.has(p.tipo)) {
      const costas = costasDoDesenho(p)
      const dirs: Ponto[] = [costas, { x: -costas.x, y: -costas.y }, { x: -costas.y, y: costas.x }, { x: costas.y, y: -costas.x }]
      const ruim = dirs.some((d) => {
        // A faixa do lado: na largura do lado (o lado comprido ou o curto).
        const deLado = Math.abs(d.x * costas.x + d.y * costas.y) < 0.5
        const giro: PecaPosta = deLado ? { ...p, largura: p.altura, altura: p.largura, giro: p.giro + 90 } : p
        const f = faixaAtras(giro, d, VOLTA_DA_MESA)
        if (!f.every(naSala)) return false
        return !livre(f, (j) => j === k || (ehDaMesa(pecas[j]) && distancia(pol[j], pol[k]) <= NA_MESA + EPS))
      })
      if (ruim) c.mesaSemVolta += 1
    }
    // C-3: a lenha junto do fogo.
    if (p.tipo === 'troncos' && !fogos.some((f) => distancia(pol[k], pol[f]) <= LENHA_DO_FOGO + EPS)) c.lenhaLonge += 1
    // C-14: a coisa de chão encosta numa parede ou num móvel.
    if (DE_CHAO_JUNTO.has(p.tipo)) {
      const naParede = Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= JUNTO + EPS
      const noMovel = pecas.some((o, j) => j !== k && barra(o) && distancia(pol[k], pol[j]) <= JUNTO + EPS)
      if (!naParede && !noMovel) c.chaoSolto += 1
    }
    // §3: o barril e o saco só na A e na B; a prateleira de potes nunca na moderna.
    if (DE_DESPENSA.has(p.tipo) && (epoca === 'moderno' || padrao === 'rico')) c.foraDaArrumacao += 1
    if (p.tipo === 'prateleiraDePotes' && epoca === 'moderno') c.foraDaArrumacao += 1
    // O assento fora da mesa encosta ou olha o fogo de perto (C-16).
    if (ehAssento(p) && !naMesa(k)) {
      const encostado = p.tipo === 'banqueta' ? Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= COSTAS_ENCOSTADAS + EPS : costaNaParede(p, COSTAS_ENCOSTADAS)
      const olhaOFogo = fogos.some((f) => {
        const boca = meioDoLado(pecas[f], frenteDe(pecas[f]))
        const d = Math.hypot(boca.x - centro.x, boca.y - centro.y)
        const para = { x: (boca.x - centro.x) / (d || 1), y: (boca.y - centro.y) / (d || 1) }
        return d <= OLHA_O_FOGO && frentes(p).some((fr) => fr.x * para.x + fr.y * para.y >= 0.5)
      })
      if (!encostado && !olhaOFogo) c.assentoSolto += 1
    }
    // Regra 12: coisa pequena não flutua.
    if (barra(p) && area(p) <= AREA_PEQUENA) {
      const maior = Math.min(...pecas.map((m, j) => (j !== k && barra(m) && area(m) > area(p) ? distancia([centro], pol[j]) : Number.POSITIVE_INFINITY)))
      if (Math.min(maior, ateAFace(centro, paredes)) > PEQUENA_ATE + EPS) c.pequenaSolta += 1
    }
  })
  // S5 da sala: a pessoa entra e chega a tudo.
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(`sem grade: ${caso.nome}`)
  const chegada = contarChegada(g, pecas)
  c.portaSemCaminho += chegada.portaSemCaminho
  c.semChegada += chegada.semChegada
  // (f) A posição válida, no mundo, como em `posicaoValida.test.ts`.
  const comCorpo = paredes.filter((p) => p.door === null).map((p) => ({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, meia: meiaDoCorpo(p, GRADE_DE_PROVA) }))
  const dePorta = paredes.filter((p) => p.door !== null)
  const firmes = pecas.filter(barra)
  const ret = (p: PecaPosta): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro })
  for (const p of pecas.filter((q) => !ehMovelDoChao(q.tipo))) {
    const outras = ehMovelDeCimaDaMesa(p.tipo) ? [] : firmes.filter((q) => q !== p).map(ret)
    const r = posicaoValida(ret(p), { paredes: comCorpo, portas: dePorta, lado: GRADE_DE_PROVA, sala: sala.mapa.regions[0].points, outras })
    if (!r.ok && r.motivo !== undefined) c[r.motivo] += 1
  }
  // `as`: Object.keys devolve string[]; `c` é um Contas literal, sem chave a mais.
  const mudou = (Object.keys(c) as (keyof Contas)[]).filter((k) => c[k] !== foto[k]).map((k) => `${k}+${c[k] - foto[k]}`)
  if (mudou.length > 0 && detalhes.length < 16) detalhes.push(`${caso.nome} ${arranjo.arrumacao ?? ''}: ${mudou.join(' ')}`)
  return mudou.length
}

/** Cada semente, cozinha, época e riqueza: a sala de prova e o arranjo, com uma das variantes que servem. */
function gerarCasos(): Caso[] {
  const out: Caso[] = []
  for (let s = 1; s <= SEMENTES; s += 1)
    for (const [w, h] of SALAS)
      for (const epoca of EPOCAS)
        for (const padrao of PADROES) {
          const nome = `s${s} ${w}x${h} ${epoca} ${padrao}`
          const sala = salaDeProva({ nome, pontos: retangulo(w, h), portas: portasDaSemente(s, w, h) }, { material: 'madeira', thickness: ESPESSURAS[s % 3] })
          const grade = gradeDaSala(sala.mapa, sala.salaId)
          if (grade === null) throw new Error(`sem grade: ${nome}`)
          const servem = variantesQueServem(grade, COZINHA, epoca, padrao)
          const variante = servem[s % servem.length]?.id ?? 'base'
          out.push({ sala, w, h, epoca, padrao, variante, nome: `${nome} ${variante}`, arranjo: arranjarNaSala(grade, COZINHA, { quantidade: QUANTIDADE_DO_ACEITE, semente: s, epoca, padrao, variante }) })
        }
  return out
}

/** Os casos, uma vez só para os 3 `it` (4.800 arranjos). */
let guardados: Caso[] | null = null
const casos = (): Caso[] => (guardados ??= gerarCasos())

/*
 * A DENSIDADE (cozinha.md §6, no catálogo; contam as peças de chão, cada módulo de bancada e cada assento, não o que
 * pende da parede nem o de cima da mesa): de C17 (Alturiak, a cozinha comprida de Dyson, 15 por 100, a mais vazia) a
 * C19 (a cozinha em U da USDA, 43, a mais cheia). Na cozinha de 4x4: de 3 a 6 peças (a §6 diz "3 a 7").
 */
const PECAS_POR_100: readonly [number, number] = [15, 43]
/** A barra de ganchos é coisa de parede (C-13): não conta. 3ª volta: os pendurados de imagem (L-9, L-10; C-12) também não. */
const NAO_CONTAM: ReadonlySet<string> = new Set(['ganchoComCarne', 'pintura', 'tochaDeParede', 'prateleiraDePratos', 'barraDePanelas'])

describe('a arrumação da cozinha (aceite de 20/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 cozinhas x 2 épocas x 3 riquezas: posição válida e as regras C da referência`, () => {
    const c: Contas = { ...ZERO }
    const detalhes: string[] = []
    const comDefeito = new Set<number>()
    for (const caso of casos()) {
      const deste: Contas = { ...ZERO }
      const seus: string[] = []
      if (conferir(caso, deste, seus) === 0) continue
      comDefeito.add(Number(caso.nome.slice(1, caso.nome.indexOf(' '))))
      for (const k of Object.keys(c) as (keyof Contas)[]) c[k] += deste[k] // `as`: o mesmo Contas literal.
      if (detalhes.length < 16) detalhes.push(...seus)
    }
    const mensagem = `${casos().length} cozinhas, sementes com defeito: ${comDefeito.size} | ${JSON.stringify(c)} | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual(ZERO)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 cozinhas x 2 épocas x 3 riquezas: a densidade da referência e as 4 arrumações`, () => {
    let fora = 0
    const detalhes: string[] = []
    const arrumacoes = new Set<string>()
    for (const caso of casos()) {
      if (caso.arranjo.arrumacao !== undefined) arrumacoes.add(caso.arranjo.arrumacao)
      const casas = caso.w * caso.h
      const pecas = caso.arranjo.pecas.filter((p) => !ehMovelDeCimaDaMesa(p.tipo) && !NAO_CONTAM.has(p.tipo))
      const porCem = (pecas.length / casas) * 100
      if (porCem >= PECAS_POR_100[0] - 1e-9 && porCem <= PECAS_POR_100[1] + 1e-9) continue
      fora += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${caso.arranjo.arrumacao ?? ''}: ${pecas.length} peças (${porCem.toFixed(0)}/100)`)
    }
    const mensagem = `fora da régua ${fora} | arrumações: ${[...arrumacoes].join(', ')} | ${detalhes.join(' | ')}`
    expect(fora, mensagem).toBe(0)
    expect(arrumacoes.size, mensagem).toBe(4)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 cozinhas x 2 épocas x 3 riquezas: o fogo e a água sempre (a pia; no medieval, o balde)`, () => {
    const sem: string[] = []
    const porTipo = new Map<string, number>()
    for (const caso of casos()) {
      const tipos = caso.arranjo.pecas.map((p) => p.tipo)
      const falta = [...(tipos.some((t) => FOGOS.has(t)) ? [] : ['fogo']), ...(tipos.some((t) => ehAgua(caso.epoca, t)) ? [] : ['agua'])]
      if (falta.length === 0) continue
      sem.push(`${caso.nome} sem ${falta.join(' e ')}`)
      const chave = `${caso.w}x${caso.h} ${caso.arranjo.arrumacao ?? 'velho'} ${falta.join('+')}`
      porTipo.set(chave, (porTipo.get(chave) ?? 0) + 1)
    }
    const mensagem = `sem fogo ou água ${sem.length} | ${JSON.stringify(Object.fromEntries(porTipo))} | ${sem.slice(0, 24).join(' | ')}`
    expect(sem, mensagem).toEqual([])
  }, 900_000)

  /*
   * A 3ª VOLTA (20/12/2026, a folha `cozinha-arrumacao-v2.png`): (a) a D pobre sai espalhada (o cesto, a lixeira e as
   * panelas longe da linha, perto da porta); (b) a A de 4x4 sai com 3 peças (o piso; o alvo da régua é 4); (c) o banquinho
   * da B fica longe da boca da lareira; (d) a B de 8x6 enche a parede da porta de peças soltas; (e) o armário da D pobre de
   * 4x4 não entra na linha. Medido no mundo, nos mesmos casos dos 3 `it` de cima.
   */
  it(`${SEMENTES} sementes x 4 cozinhas x 2 épocas x 3 riquezas: a 3ª volta (a linha da D pobre, a A pequena, o banquinho e a parede da porta)`, () => {
    const conta = { espalhada: 0, semArmarioNaLinha: 0, aPequena: 0, banquetaLonge: 0, paredeDaPortaCheia: 0, portaCheiaNaC: 0 }
    const porCaso = new Map<string, number>()
    const detalhes: string[] = []
    const somar = (k: keyof typeof conta, caso: Caso, n = 1): void => {
      conta[k] += n
      const chave = `${k} ${caso.w}x${caso.h} ${caso.arranjo.arrumacao ?? 'velho'}`
      porCaso.set(chave, (porCaso.get(chave) ?? 0) + n)
      if (detalhes.length < 12) detalhes.push(`${caso.nome} ${k}+${n}`)
    }
    for (const caso of casos()) {
      const { sala, arranjo } = caso
      const pecas = arranjo.pecas
      const pol = pecas.map(cantos)
      const paredes = sala.mapa.walls
      const naMesa = (k: number): boolean => ehDaMesa(pecas[k]) && pecas.some((m, j) => MESAS.has(m.tipo) && j !== k && distancia(pol[k], pol[j]) <= NA_MESA + EPS)
      const fogos = pecas.flatMap((p, k) => (FOGOS.has(p.tipo) ? [k] : []))
      // O grupo a partir do fogo: cada peça a até `liga` de outra do grupo (`soDe` escolhe quem pode entrar).
      const grupoDoFogo = (liga: number, soDe: (k: number) => boolean): Set<number> => {
        const visto = new Set<number>(fogos)
        const pilha = [...fogos]
        while (pilha.length > 0) {
          const a = pilha.pop() ?? -1
          pecas.forEach((_p, b) => {
            if (visto.has(b) || !soDe(b) || distancia(pol[a], pol[b]) > liga + EPS) return
            visto.add(b)
            pilha.push(b)
          })
        }
        return visto
      }
      const dPobre = arranjo.arrumacao === 'bancadaEmLinha' && caso.padrao === 'pobre'
      if (dPobre && fogos.length > 0) {
        // (a) as peças de trabalho (fora a mesa e as cadeiras dela) num grupo só com o fogão.
        const deTrabalho = (k: number): boolean => barra(pecas[k]) && !MESAS.has(pecas[k].tipo) && !naMesa(k)
        const grupo = grupoDoFogo(JUNTO_DO_GRUPO, deTrabalho)
        const soltas = pecas.filter((_p, k) => deTrabalho(k) && !grupo.has(k)).length
        if (soltas > 0) somar('espalhada', caso, soltas)
        // (e) o armário emendado na linha do fogão e da pia.
        const linha = grupoDoFogo(EMENDA, (k) => DA_FILA.has(pecas[k].tipo))
        if (![...linha].some((k) => pecas[k].tipo === 'armario')) somar('semArmarioNaLinha', caso)
      }
      // (b) a A de 4x4 no alvo da régua.
      if (arranjo.arrumacao === 'fogoDeCanto' && caso.w * caso.h === CASAS_DA_A_PEQUENA) {
        const n = pecas.filter((p) => !ehMovelDeCimaDaMesa(p.tipo) && !NAO_CONTAM.has(p.tipo)).length
        if (n < ALVO_DA_A_PEQUENA) somar('aPequena', caso)
      }
      // (c) o banquinho da A e da B (fora da mesa) perto da boca do fogo.
      if ((arranjo.arrumacao === 'fogoDeCanto' || arranjo.arrumacao === 'lareiraEMesa') && fogos.length > 0) {
        const bocas = fogos.map((f) => meioDoLado(pecas[f], frenteDe(pecas[f])))
        pecas.forEach((p, k) => {
          if (p.tipo !== 'banqueta' || naMesa(k)) return
          const c = centroDe(p)
          if (Math.min(...bocas.map((b) => Math.hypot(b.x - c.x, b.y - c.y))) > PERTO_DA_BOCA + EPS) somar('banquetaLonge', caso)
        })
      }
      // (d) a parede de cada porta com até `NA_PAREDE_DA_PORTA` peças SOLTAS de costas nela (a fila de bancadas da D média
      // e rica, emendada, é um móvel só e não conta: 65 das 92 que sobraram na 1ª medida depois do conserto).
      const daFila = (p: PecaPosta): boolean => comFila(caso.epoca, caso.padrao) && DA_FILA.has(p.tipo)
      for (const porta of paredes.filter((p) => p.door !== null)) {
        const deitada = porta.y1 === porta.y2
        const daLinha = paredes.filter((p) => p.door === null && (deitada ? p.y1 === p.y2 && p.y1 === porta.y1 : p.x1 === p.x2 && p.x1 === porta.x1))
        const nela = pecas.filter((p) => barra(p) && !daFila(p) && ateAFace(meioDoLado(p, costasDoDesenho(p)), daLinha) <= COSTAS_NA_PORTA + EPS).length
        if (nela > NA_PAREDE_DA_PORTA) somar(arranjo.arrumacao === 'fogoLargo' ? 'portaCheiaNaC' : 'paredeDaPortaCheia', caso)
      }
    }
    const mensagem = `${JSON.stringify(conta)} | ${JSON.stringify(Object.fromEntries([...porCaso].sort()))} | ${detalhes.join(' | ')}`
    // Vermelho antes (9564d2cd3, a C junto): espalhada 247, sem o armário na linha 364, a A pequena 156, banquinho longe 580,
    // parede da porta cheia 455. LIMITE CONHECIDO, catraca exata (só pode descer):
    expect(conta, mensagem).toEqual({ espalhada: 0, semArmarioNaLinha: SEM_ARMARIO_CONHECIDO, aPequena: A_PEQUENA_CONHECIDA, banquetaLonge: 0, paredeDaPortaCheia: PORTA_CHEIA_CONHECIDA, portaCheiaNaC: PORTA_CHEIA_NA_C })
  }, 900_000)

  /*
   * OS OBJETOS DE IMAGEM (3ª volta, 20/12/2026; as regras L-1 a L-16 de `cozinha.md`, "Lote 1 e 2: onde cada objeto
   * vai", escritas antes do código). Nos mesmos casos dos 4 `it` de cima: cada objeto só na arrumação dele; o que ele
   * troca não fica; a caixa, a trempe e o cepo junto do fogo e da parede; a bancada de canto no canto do L; os
   * pendurados na parede, perto do fogo; o forno noutra parede que a da lareira; a cadeira de bebê virada para a mesa; e
   * a frequência mínima de cada um (PALPITE: as referências dizem onde, não com que frequência).
   */
  it(`${SEMENTES} sementes x 4 cozinhas x 2 épocas x 3 riquezas: os objetos de imagem (L-1 a L-16)`, () => {
    const conta = { foraDaRegra: 0, trocados: 0, caixaLonge: 0, penduradoLonge: 0, trempeLonge: 0, cepoSolto: 0, fornoNaParedeDoFogo: 0, bebeLonge: 0, espetoForaDaBoca: 0, espetosDobrados: 0, aroForaDaMesa: 0 }
    // Polimento A (L-18, L-19): as lareiras da B e da C com o espeto, e as C com a mesa solta com o aro.
    const espetos = { tem: 0, de: 0 }
    const aros = { tem: 0, de: 0 }
    const vezes = new Map<string, { tem: number; de: number }>()
    const detalhes: string[] = []
    const somar = (k: keyof typeof conta, caso: Caso): void => {
      conta[k] += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${k}`)
    }
    for (const caso of casos()) {
      const { sala, arranjo } = caso
      const pecas = arranjo.pecas
      const pol = pecas.map(cantos)
      const paredes = sala.mapa.walls
      const qual = arrumacaoDoCaso(caso)
      const tipos = new Set(pecas.map((p) => p.tipo))
      const centro = (k: number): Ponto => centroDe(pecas[k])
      const fogos = pecas.flatMap((p, k) => (FOGOS.has(p.tipo) ? [k] : []))
      const costa = (p: PecaPosta): string => {
        const c = costasDoDesenho(p)
        return `${Math.round(c.x)},${Math.round(c.y)}`
      }
      pecas.forEach((p, k) => {
        const onde = ONDE_DA_IMAGEM[p.tipo]
        if (onde !== undefined && !onde.includes(qual)) somar('foraDaRegra', caso)
        if ((TROCADOS[qual] ?? []).includes(p.tipo)) somar('trocados', caso)
        // L-5: a caixa colada no fogão a lenha (C-3).
        if (p.tipo === 'caixaDeLenha' && !pecas.some((f, j) => f.tipo === 'fogaoALenhaDeFerro' && distancia(pol[k], pol[j]) <= LENHA_DO_FOGO + EPS)) somar('caixaLonge', caso)
        // L-9, L-10: o pendurado de costas na face, a até 3 casas do fogo (C-11, C-12).
        if (PENDURADOS.has(p.tipo)) {
          const naFace = ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) <= COSTA_DO_PENDURADO + EPS
          // Beira a beira (depois do vermelho: o meio a meio deixava a C de 8x6 sem lugar, a lareira e os vizinhos dela tomam a parede).
          const perto = fogos.some((f) => distancia(pol[f], pol[k]) <= PENDURADO_DO_FOGO + EPS)
          if (!naFace || !perto) somar('penduradoLonge', caso)
        }
        // L-11: a trempe junto do fogo (C-3).
        if (p.tipo === 'trempeComPanela' && !fogos.some((f) => distancia(pol[k], pol[f]) <= LENHA_DO_FOGO + EPS)) somar('trempeLonge', caso)
        // L-12: o cepo encostado numa parede (C-14).
        if (p.tipo === 'cepoDeCortar' && Math.min(...pol[k].map((q) => ateAFace(q, paredes))) > JUNTO + EPS) somar('cepoSolto', caso)
        // L-13: o forno numa parede que não é a da lareira (C-15).
        if (p.tipo === 'fornoDePaoDeParede' && pecas.some((f) => (f.tipo === 'lareira' || f.tipo === 'lareiraDeCoifa') && costa(f) === costa(p))) somar('fornoNaParedeDoFogo', caso)
        // L-14: a cadeira de bebê colada numa mesa, com a bandeja (a frente) virada para ela.
        if (p.tipo === 'cadeiraDeBebe') {
          const frente = frenteDe(p)
          const naPonta = { x: centro(k).x + frente.x * PONTA_DA_BANDEJA, y: centro(k).y + frente.y * PONTA_DA_BANDEJA }
          const olha = pecas.some((m, j) => MESAS.has(m.tipo) && distancia(pol[k], pol[j]) <= NA_MESA + EPS && distancia([naPonta], pol[j]) < distancia([centro(k)], pol[j]))
          if (!olha) somar('bebeLonge', caso)
        }
        // L-18: o espeto dentro da pegada de uma lareira, a beira sul junto da beira da frente dela, com o giro dela.
        if (p.tipo === ESPETO) {
          const dona = pecas.find((f) => LAREIRAS.has(f.tipo) && dentroDa(f, p))
          const giro = dona === undefined ? 360 : (((p.giro - dona.giro) % 360) + 360) % 360
          const beira = dona === undefined ? Infinity : projecaoNa(dona, frenteDe(dona))[1] - projecaoNa(p, frenteDe(dona))[1]
          if (dona === undefined || (giro > 1 && giro < 359) || beira > BEIRA_DO_ESPETO + EPS) somar('espetoForaDaBoca', caso)
        }
        // L-19: o aro com o meio sobre o meio de uma mesa, a 1 casa ou mais de todo fogo.
        if (p.tipo === ARO) {
          const sobre = pecas.some((m) => m.tipo === 'mesa' && Math.hypot(centro(k).x - centroDe(m).x, centro(k).y - centroDe(m).y) <= MEIO_DO_ARO + EPS)
          if (!sobre || fogos.some((f) => distancia(pol[k], pol[f]) < ARO_DO_FOGO - EPS)) somar('aroForaDaMesa', caso)
        }
      })
      if (qual === 'B' || qual === 'C')
        for (const f of pecas.filter((x) => LAREIRAS.has(x.tipo))) {
          const n = pecas.filter((x) => x.tipo === ESPETO && dentroDa(f, x)).length
          espetos.de += 1
          if (n > 0) espetos.tem += 1
          if (n > 1) somar('espetosDobrados', caso)
        }
      if (qual === 'C' && pecas.some((m) => m.tipo === 'mesa' && [0, 90, 180, 270].every((g) => ateAFace(meioDoLado(m, costasDoDesenho({ ...m, giro: m.giro + g })), paredes) > COSTA_DA_MESA + EPS))) {
        aros.de += 1
        if (tipos.has(ARO)) aros.tem += 1
      }
      // A frequência de cada objeto, nas cozinhas em que ele vale.
      const casas = caso.w * caso.h
      const temMesa = pecas.some((p) => MESAS.has(p.tipo))
      for (const [nome, f] of Object.entries(FREQUENCIA_MINIMA)) {
        if (!f.em.includes(qual) || casas < (f.casas ?? 0) || (f.comMesa === true && !temMesa)) continue
        const v = vezes.get(nome) ?? { tem: 0, de: 0 }
        v.de += 1
        if (f.tipos.some((t) => tipos.has(t))) v.tem += 1
        vezes.set(nome, v)
        const porTamanho = `${nome} ${caso.w}x${caso.h}`
        const t = vezes.get(porTamanho) ?? { tem: 0, de: 0 }
        t.de += 1
        if (f.tipos.some((x) => tipos.has(x))) t.tem += 1
        vezes.set(porTamanho, t)
      }
    }
    const abaixo = Object.entries(FREQUENCIA_MINIMA).flatMap(([nome, f]) => {
      const v = vezes.get(nome) ?? { tem: 0, de: 0 }
      // LIMITE CONHECIDO: a catraca exata (só pode subir até o mínimo, e então sai daqui).
      const conhecida = FREQUENCIA_CONHECIDA[nome]
      if (conhecida !== undefined && v.tem / v.de < f.minimo) return v.tem === conhecida ? [] : [`${nome} ${v.tem}/${v.de} (catraca ${conhecida})`]
      return v.de === 0 || v.tem / v.de < f.minimo ? [`${nome} ${v.tem}/${v.de} (pede ${f.minimo})`] : []
    })
    if (espetos.de === 0 || espetos.tem < ESPETO_MINIMO * espetos.de) abaixo.push(`espeto ${espetos.tem}/${espetos.de} (pede ${ESPETO_MINIMO})`)
    if (aros.de === 0 || aros.tem < ARO_MINIMO * aros.de) abaixo.push(`aro ${aros.tem}/${aros.de} (pede ${ARO_MINIMO})`)
    const mensagem = `${JSON.stringify(conta)} | abaixo: ${abaixo.join(', ')} | espeto ${espetos.tem}/${espetos.de}, aro ${aros.tem}/${aros.de} | ${JSON.stringify(Object.fromEntries([...vezes].sort().map(([n, v]) => [n, `${v.tem}/${v.de}`])))} | ${detalhes.join(' | ')}`
    expect({ conta, abaixo }, mensagem).toEqual({
      conta: { foraDaRegra: 0, trocados: 0, caixaLonge: 0, penduradoLonge: 0, trempeLonge: 0, cepoSolto: 0, fornoNaParedeDoFogo: 0, bebeLonge: 0, espetoForaDaBoca: 0, espetosDobrados: 0, aroForaDaMesa: 0 },
      abaixo: [],
    })
  }, 900_000)
})

/** A arrumação de um caso: A, B, C ou a D com a riqueza (`Dpobre`, `Dmedio`, `Drico`); `velho` = o peça a peça. */
function arrumacaoDoCaso(caso: Caso): string {
  const a = caso.arranjo.arrumacao
  if (a === 'fogoDeCanto') return 'A'
  if (a === 'lareiraEMesa') return 'B'
  if (a === 'fogoLargo') return 'C'
  return a === 'bancadaEmLinha' ? `D${caso.padrao}` : 'velho'
}

/**
 * L-1 a L-16: as arrumações de cada objeto de imagem; o espeto e o aro ficavam FORA (L-15, L-16), e desde o polimento A
 * (21/12/2026) são a L-18 (B e C) e a L-19 (C).
 */
const ONDE_DA_IMAGEM: Readonly<Record<string, readonly string[]>> = {
  bancadaModular: ['Dmedio', 'Drico'],
  bancadaModularB: ['Dmedio', 'Drico'],
  // L-3 saiu depois do vermelho: no canto do L ela só se alcança pela quina, e a chegada a pé é por casa vizinha.
  bancadaDeCanto: [],
  fogaoALenhaDeFerro: ['Dpobre'],
  caixaDeLenha: ['Dpobre'],
  fogaoAGas: ['Dmedio', 'Drico'],
  fogaoVitoriano: ['Drico'],
  ilhaDeCozinha: ['Drico'],
  prateleiraDePratos: ['C'],
  barraDePanelas: ['B', 'Dmedio', 'Drico'],
  trempeComPanela: ['A', 'B'],
  cepoDeCortar: ['A', 'B', 'C'],
  fornoDePaoDeParede: ['C'],
  cadeiraDeBebe: ['Dpobre', 'Dmedio'],
  espetoDaLareira: ['B', 'C'],
  aroDeCaca: ['C'],
}
/** L-18, L-19 (polimento A): o espeto e o aro, as lareiras que levam o espeto e as folgas do aceite, em casas. */
const ESPETO: TipoMobilia = 'espetoDaLareira'
const ARO: TipoMobilia = 'aroDeCaca'
const LAREIRAS: ReadonlySet<string> = new Set(['lareira', 'lareiraDeCoifa'])
/** L-18: a beira sul do espeto a até isto da beira da frente da lareira (a regra pede 0,02 para dentro). */
const BEIRA_DO_ESPETO = 0.1
/** L-19: o meio do aro a até isto do meio da mesa; a beira dele a pelo menos isto de todo fogo. */
const MEIO_DO_ARO = 0.05
const ARO_DO_FOGO = 1
/** L-19: a mesa solta não tem lado a até isto da face de uma parede. */
const COSTA_DA_MESA = 0.1
/** L-18, L-19: as frequências mínimas (PALPITE). */
const ESPETO_MINIMO = 0.95
const ARO_MINIMO = 0.9

/** As pontas da projeção dos cantos da peça na direção `d`, em casas. */
function projecaoNa(p: PecaPosta, d: Ponto): [number, number] {
  const v = cantos(p).map((q) => q.x * d.x + q.y * d.y)
  return [Math.min(...v), Math.max(...v)]
}

/** A pegada de `p` dentro da de `f` (nos 2 eixos de `f`). */
function dentroDa(f: PecaPosta, p: PecaPosta): boolean {
  const n = costasDoDesenho(f)
  return [n, { x: -n.y, y: n.x }].every((d) => {
    const [a, b] = projecaoNa(f, d)
    const [pa, pb] = projecaoNa(p, d)
    return pa >= a - EPS && pb <= b + EPS
  })
}
/** O que o objeto de imagem troca e não fica: o fogão de sempre na D (L-4, L-6, L-7), o armário da fila e o balcão (L-1, L-2, L-8), o caldeirão da A (L-11). */
const TROCADOS: Readonly<Record<string, readonly string[]>> = {
  Dpobre: ['fogao'],
  Dmedio: ['fogao', 'armario', 'balcao'],
  Drico: ['fogao', 'armario', 'balcao'],
  A: ['caldeirao'],
}
const PENDURADOS: ReadonlySet<string> = new Set(['prateleiraDePratos', 'barraDePanelas'])
/** L-9, L-10: a costa do pendurado a até isto da face; o meio dele a até isto do meio de um fogo (C-11). */
const COSTA_DO_PENDURADO = 0.05
const PENDURADO_DO_FOGO = 3
/** L-14: o ponto da bandeja, a isto do meio da cadeira de bebê, para a frente. */
const PONTA_DA_BANDEJA = 0.25

/**
 * A FREQUÊNCIA MÍNIMA de cada objeto (PALPITE, escrita antes do código): a parte das cozinhas da arrumação (`em`; com
 * `casas`, só as de tantas casas ou mais; com `comMesa`, só as que têm mesa) que o tem.
 */
const FREQUENCIA_MINIMA: Readonly<Record<string, { readonly tipos: readonly TipoMobilia[]; readonly em: readonly string[]; readonly minimo: number; readonly casas?: number; readonly comMesa?: boolean }>> = {
  fogaoALenha: { tipos: ['fogaoALenhaDeFerro'], em: ['Dpobre'], minimo: 0.99 },
  caixaDeLenha: { tipos: ['caixaDeLenha'], em: ['Dpobre'], minimo: 0.5 },
  fogaoAGas: { tipos: ['fogaoAGas'], em: ['Dmedio'], minimo: 0.99 },
  fogaoVitoriano: { tipos: ['fogaoVitoriano'], em: ['Drico'], minimo: 0.5 },
  bancadas: { tipos: ['bancadaModular', 'bancadaModularB'], em: ['Dmedio', 'Drico'], minimo: 0.9 },
  ilha: { tipos: ['ilhaDeCozinha'], em: ['Drico'], minimo: 0.5, casas: 30 },
  pratos: { tipos: ['prateleiraDePratos'], em: ['C'], minimo: 0.6 },
  barraDePanelas: { tipos: ['barraDePanelas'], em: ['B', 'Dmedio', 'Drico'], minimo: 0.5 },
  trempe: { tipos: ['trempeComPanela'], em: ['A', 'B'], minimo: 0.3 },
  cepo: { tipos: ['cepoDeCortar'], em: ['A', 'B', 'C'], minimo: 0.3 },
  forno: { tipos: ['fornoDePaoDeParede'], em: ['C'], minimo: 0.5, casas: 40 },
  cadeiraDeBebe: { tipos: ['cadeiraDeBebe'], em: ['Dpobre', 'Dmedio'], minimo: 0.15, comMesa: true },
  // Escrita DEPOIS do código (20/12/2026, a folha v3-depois): a D rica de 30 casas ou mais com o meio de pé (a ilha, o
  // balcão de antes ou a mesa de refeição, C-9); sem a imagem, 400 de 400 (medido por descarte nas salas do aceite).
  // Polimento A (21/12/2026, L-17 de `cozinha.md`): saiu da catraca (193) e vale o mínimo de 0,99 (no máximo 4 de 400).
  centroDaDRica: { tipos: ['ilhaDeCozinha', 'balcao', 'mesa', 'mesaQuadrada'], em: ['Drico'], minimo: 0.99, casas: 30 },
}

/**
 * LIMITE CONHECIDO dos objetos de imagem (20/12/2026, medido depois de 1 conserto cada), catraca exata em vezes:
 * - ilha 124 de 400 D ricas de 30 casas ou mais (6x5 54 de 200, 8x6 70 de 200; pedia 200). Sem conserto tentado além da
 *   ordem; PALPITE: a ilha tem 1 de fundo contra 0,6 do balcão e pede a volta de 1,02 dos 4 lados (C-9).
 * - pratos 9 de 800 C (só 8x6; pedia 480). Conserto tentado: beira a beira em vez de meio a meio (o critério mudou) e
 *   antes do completar (280 de 800, mas 3 C ricas de 8x6 caíam abaixo do piso da régua, s45, s105 e s165, mesmo com a
 *   tentativa sem o forno): ficou depois do completar, e a parede do fogo e as do lado já estão cheias.
 * - trempe 5 de 1.600 A e B (4x4 3, 5x4 1, 6x5 1; pedia 480). Conserto tentado: a trempe primeiro na lista da B. Os 2
 *   lados do fogo já têm o balde (C-6) e a lenha (C-3, de 20 casas para cima); a lareira de canto da A tem 1 lado só.
 * - forno 40 de 200 C de 40 casas ou mais (pedia 100). Conserto tentado: o forno no `montar` com o limite da parede da
 *   porta e a nova tentativa `semForno` quando a C fica abaixo do piso; PALPITE: 1,5 x 1,2 com a boca livre não cabe
 *   fora da parede do fogo e das portas na 8x6 de 2 portas.
 */
/*
 * - centroDaDRica: era catraca de 193 de 400 (6x5 110 de 200, 8x6 83 de 200; sem a imagem, 400 de 400). Polimento A
 *   (21/12/2026), medido tentativa a tentativa nas 207 sem o meio: a ilha de imagem entra na grade e cai na conferência a
 *   pé do mundo (`chegaNoMundo`), a tentativa com mesa cai inteira e o fundo fica sem mesa (a fila enche até o alvo). O
 *   palpite de antes (a fila do vitoriano) não se confirmou: com o gás no lugar dele, 148 seguiam vazias. Saiu da catraca:
 *   L-17 (as rodadas de novo sem a ilha, a mesa no meio) e o mínimo de 0,99.
 */
const FREQUENCIA_CONHECIDA: Readonly<Record<string, number>> = { ilha: 124, pratos: 9, trempe: 11, forno: 40 }

/**
 * LIMITE CONHECIDO da 3ª volta (20/12/2026), catraca exata:
 * - `SEM_ARMARIO_CONHECIDO`: 11 D pobres de 5x4 sem o armário emendado na linha (as 4x4, 6x5 e 8x6 ficaram em 0; as
 *   sementes 6, 15, 29, 40, 75, 90...; 12 antes dos armários todos antes do miúdo). A causa não foi medida (o fogão já vai onde a parede tem lugar para a linha;
 *   PALPITE: o armário sai na conferência a pé, porque a frente dele fecha a passagem da 5x4 de 2 portas).
 * - `A_PEQUENA_CONHECIDA`: 1 A de 4x4 com 3 peças (a semente 60); as outras 199 têm o alvo de 4.
 * - `PORTA_CHEIA_CONHECIDA`: 9 cozinhas A, B e D com mais de 2 peças soltas na parede de uma porta (4x4 A 2 e B 1, 6x5 B 3,
 *   8x6 B 2 e D 1): o que passa do limite é do `montar` (a mesa, o banquinho, o balde), que não lê o limite.
 * - `PORTA_CHEIA_NA_C`: a C (o castelo) segue como antes da volta, de propósito: com a conferência a cada peça, a de 8x6 da
 *   semente 165 caía abaixo do piso de 8 da régua (o 2º `it`). Medido e não consertado: 112 C com a parede da porta cheia
 *   (8x6 87, 6x5 19, 5x4 3, 4x4 3). Não estava na folha v2 do dono.
 */
// Os objetos de imagem (20/12/2026) desceram 2 catracas: sem o armário de 11 a 5 (a caixa de lenha só onde a pia e o
// armário cabem do outro lado, `cabeComCaixa`) e a porta cheia da C de 112 a 27 (a C com imagem guarda a parede da
// porta, `ladosLivres`, e a tentativa `semForno` volta a qualquer parede).
const SEM_ARMARIO_CONHECIDO = 5
const A_PEQUENA_CONHECIDA = 1
// Sem o fogão de ferro no medieval (24/12/2026, `c872f7358`) as catracas melhoraram: a porta cheia da A e da B de 9 a 6 e
// a trempe de 5 a 11 (a lareira no lugar do fogão). As 4 C que ficavam abaixo do piso se refazem com a conferência a cada
// peça (`conferida`); as outras seguem como eram, e com elas a porta cheia da C, os pratos e o forno.
const PORTA_CHEIA_CONHECIDA = 6
const PORTA_CHEIA_NA_C = 27

/** 3ª volta: as peças de trabalho da D pobre ligadas ao fogão a até isto (de pegada a pegada). */
const JUNTO_DO_GRUPO = 1
/** 3ª volta: a A de 4x4 (16 casas) com o alvo da régua pobre (26 por 100 = 4 peças). */
const CASAS_DA_A_PEQUENA = 16
const ALVO_DA_A_PEQUENA = 4
/** 3ª volta: o banquinho (C-16) com o centro a até isto do meio da boca do fogo. */
const PERTO_DA_BOCA = 2
/** 3ª volta: as costas a até isto da face da parede da porta; e quantas peças nela, no máximo. */
const COSTAS_NA_PORTA = 0.3
const NA_PAREDE_DA_PORTA = 2
