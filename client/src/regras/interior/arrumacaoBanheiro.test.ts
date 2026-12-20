import { describe, expect, it } from 'vitest'
import type { WallThicknessPreset } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { meiaDoCorpo, posicaoValida, type RetanguloGirado } from '../posicaoValida'
import {
  area, ateAFace, barra, cantos, contarChegada, costasDoDesenho, distancia, EPS, faixa, faixaAtras, meioDoLado, type Poligono, type Ponto,
  portasDaSemente, separa,
  QUANTIDADE_DO_ACEITE,
} from './aceiteNoMundo.testkit'
import type { Arranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import { BANHEIRO } from './modelos/casa'
import { GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * O ACEITE DA ARRUMAÇÃO DO BANHEIRO (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro
 * da parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). As regras B-1 a B-16
 * de `docs/design/referencias-casas/banheiro.md` §4 que se medem com as peças do catálogo de hoje, contadas no MUNDO (a
 * pegada de verdade), em 200 sementes x 4 banheiros (3x2, 3x3, 4x3 e 5x4: o 2x3 da §6, o 3x3 do mínimo da tina, o 4x3
 * do mínimo da suíte e o 5x4 da suíte ideal e do coletivo) x 2 épocas x 3 riquezas, paredes de 12/20/32 px, 1 ou 2
 * portas, a base e as 5 variantes (B1 a B5) que servem:
 *   (f)  a posição válida inteira (0 fora, 0 na parede, 0 no arco da porta, 0 sobrepostas);
 *   B-1  o vaso de costas na parede (0-0,1), com 0,25 livre de cada lado (até a parede ou o móvel), 0,6 livre na frente
 *        (a B5 da USDA: 2 pés até a parede em frente; a B-1 pede 1 casa, que a parede de 32 px do 3x2 não deixa), e
 *        NUNCA de frente para a porta (a faixa da largura dele, para a frente, não cruza o vão);
 *   B-2  a pia (o gabinete; no medieval, o lavatório com jarro) de costas na parede (0-0,1), a 0,15 ou mais da parede do
 *        lado, com 1 casa livre na frente;
 *   B-3  a banheira com o lado maior de costas numa parede (0-0,2) e a faixa de 0,8 x 0,5 livre num ponto do lado aberto
 *        (a tina medieval, B-11: a mesma faixa num dos lados);
 *   B-4  o box num canto (2 lados a 0-0,1 da parede) com 0,8 livre na frente;
 *   B-7  a toalha (toalheiro, prateleira de toalhas) a até 1 casa do banho, do box ou da pia;
 *   B-8  o tapete a até 0,1 da beira do banho, do box, da pia ou do vaso;
 *   B-11 o fogo (braseiro) a até 1 casa da tina, e o balde a até 0,1 dela (colado), quando há tina;
 *   C-14 e a regra 12: a coisa de chão (balde, cesto, lixeira, papel) a até 0,3 de uma parede ou de um móvel; nada
 *        pequeno solto;
 *   o assento (banqueta, cadeira, banco) encostado (0,25) ou junto do banho (0,5);
 *   nada de peça de sala (só as do banho, da lista `DO_BANHEIRO`);
 *   S5 da sala: toda porta chega às outras e toda peça tem uma casa vizinha alcançável (o vaso, a pia e o banho
 *   inclusive).
 * O 2º `it` mede a DENSIDADE da §6 e as 4 arrumações; o 3º, O FOCO SEM GRUPO: o vaso e a pia sempre presentes.
 * NÃO MEDIDO (PENDENTE): B-2 "o espelho acima da pia" (falta no catálogo: gancho), B-6 "a porta abre para fora" (a
 * folha não tem sentido na grade), B-9 e B-15 (a latrina de parede e as termas: ganchos), B-12 (o aquecedor: gancho) e
 * B-13 (as 2 cubas: a pia dupla é gancho).
 */

const SEMENTES = 200
const SALAS: readonly (readonly [number, number])[] = [
  [3, 2],
  [3, 3],
  [4, 3],
  [5, 4],
]
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']

const VASOS: ReadonlySet<string> = new Set(['vasoSanitarioModerno', 'privada', 'latrinaDeCela'])
const PIAS: ReadonlySet<string> = new Set(['gabineteDeBanheiro', 'lavatorioComJarro'])
const BANHEIRAS: ReadonlySet<string> = new Set(['banheira', 'banheiraModerna'])
const TOALHAS: ReadonlySet<string> = new Set(['toalheiro', 'prateleiraDeToalhas'])
const ASSENTOS: ReadonlySet<string> = new Set(['banqueta', 'cadeira', 'bancoCorrido'])
/** C-14: a coisa de chão que encosta. */
const DE_CHAO_JUNTO: ReadonlySet<string> = new Set(['balde', 'cestoDeRoupa', 'cestoDeVime', 'lixeiraDePedal', 'portaPapel'])
/** O que é do banho (banheiro.md §3 e §5, o que já existe); o resto é peça de sala, de quarto ou de cozinha. */
const DO_BANHEIRO: ReadonlySet<string> = new Set([
  ...VASOS, ...PIAS, ...BANHEIRAS, ...TOALHAS, ...ASSENTOS, ...DE_CHAO_JUNTO, 'tinaDeMadeira', 'boxDeChuveiro', 'chuveiroColetivo', 'bide',
  'armarioDeBanheiro', 'prateleiraDeFrascos', 'tapeteDeBanheiro', 'biombo', 'braseiro', 'caldeirao', 'armarioDeVestiario', 'raloDeMasmorra',
])

/** B-1: as costas, o lado e a frente do vaso. */
const COSTAS_DO_VASO = 0.1
const LADO_DO_VASO = 0.25
const FRENTE_DO_VASO = 0.6
/** B-2: as costas, a parede do lado e a frente da pia. */
const COSTAS_DA_PIA = 0.1
const LADO_DA_PIA = 0.15
const FRENTE_DA_PIA = 1
/** B-3: as costas da banheira e a faixa do lado aberto. */
const COSTAS_DO_BANHO = 0.2
const FAIXA_DO_BANHO: readonly [number, number] = [0.8, 0.5]
/** B-4. */
const BOX_NA_PAREDE = 0.1
const ENTRADA_DO_BOX = 0.8
/** B-7, B-8, B-11. */
const TOALHA_ATE = 1
const TAPETE_ATE = 0.1
const FOGO_DA_TINA = 1
const BALDE_DA_TINA = 0.1
/** C-14, o assento encostado, o banquinho junto do banho e a regra 12. */
const JUNTO = 0.3
const COSTAS_ENCOSTADAS = 0.25
const JUNTO_DO_BANHO = 0.5
const PEQUENA_ATE = 0.5
const AREA_PEQUENA = 0.6

interface Contas {
  fora: number
  cruza: number
  parede: number
  porta: number
  sobre: number
  vasoSolto: number
  vasoApertado: number
  vasoSemFrente: number
  vasoNaPorta: number
  piaSolta: number
  piaApertada: number
  piaSemFrente: number
  banhoSolto: number
  banhoSemAcesso: number
  boxForaDoCanto: number
  boxSemEntrada: number
  toalhaLonge: number
  tapeteSolto: number
  fogoLonge: number
  baldeLonge: number
  chaoSolto: number
  pequenaSolta: number
  assentoSolto: number
  deSala: number
  portaSemCaminho: number
  semChegada: number
}

const ZERO: Contas = {
  fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0, vasoSolto: 0, vasoApertado: 0, vasoSemFrente: 0, vasoNaPorta: 0, piaSolta: 0, piaApertada: 0,
  piaSemFrente: 0, banhoSolto: 0, banhoSemAcesso: 0, boxForaDoCanto: 0, boxSemEntrada: 0, toalhaLonge: 0, tapeteSolto: 0, fogoLonge: 0,
  baldeLonge: 0, chaoSolto: 0, pequenaSolta: 0, assentoSolto: 0, deSala: 0, portaSemCaminho: 0, semChegada: 0,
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
/** O eixo da largura da peça (o leste do desenho), no mundo. */
const larguraDe = (p: PecaPosta): Ponto => {
  const c = costasDoDesenho(p)
  return { x: -c.y, y: c.x }
}

/**
 * B-1: a faixa da largura do vaso, da frente dele para a frente sem fim, cruza o vão da porta (o segmento da parede com
 * porta). A conta vai no quadro do vaso: u ao longo da largura, t para a frente.
 */
function deFrenteParaAPorta(p: PecaPosta, porta: Poligono): boolean {
  const c = centroDe(p)
  const f = frenteDe(p)
  const l = larguraDe(p)
  const meia = p.largura / GRADE_DE_PROVA / 2 - EPS
  const fundo = p.altura / GRADE_DE_PROVA / 2
  const loc = porta.map((q) => ({ u: (q.x - c.x) * l.x + (q.y - c.y) * l.y, t: (q.x - c.x) * f.x + (q.y - c.y) * f.y }))
  const [a, b] = [loc[0], loc[1]]
  // O trecho do vão dentro da faixa |u| <= meia, pelo parâmetro s do segmento.
  const du = b.u - a.u
  let s0 = 0
  let s1 = 1
  if (Math.abs(du) < 1e-9) {
    if (Math.abs(a.u) > meia) return false
  } else {
    const sa = (-meia - a.u) / du
    const sb = (meia - a.u) / du
    s0 = Math.max(0, Math.min(sa, sb))
    s1 = Math.min(1, Math.max(sa, sb))
    if (s0 > s1) return false
  }
  return [s0, s1].some((s) => a.t + s * (b.t - a.t) > fundo)
}

/** Conta os defeitos de um arranjo no banheiro; devolve quantas contas mudaram. */
function conferir(caso: Caso, c: Contas, detalhes: string[]): number {
  const foto = { ...c }
  const { sala, w, h, arranjo } = caso
  const paredes = sala.mapa.walls
  const pecas = arranjo.pecas
  const pol = pecas.map(cantos)
  const x0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.x)) / GRADE_DE_PROVA
  const y0 = Math.min(...sala.mapa.regions[0].points.map((q) => q.y)) / GRADE_DE_PROVA
  const naSala = (q: Ponto): boolean => q.x >= x0 - EPS && q.x <= x0 + w + EPS && q.y >= y0 - EPS && q.y <= y0 + h + EPS && ateAFace(q, paredes) >= -EPS
  /** A faixa está dentro do banheiro e nenhum móvel que barra (fora os que `deixa` aceita) a pisa. */
  const livre = (f: Poligono, deixa: (j: number) => boolean): boolean => f.every(naSala) && pecas.every((o, j) => deixa(j) || !barra(o) || separa(f, pol[j]))
  const costaNaParede = (p: PecaPosta, ate: number): boolean => ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) <= ate + EPS
  const portas = paredes.filter((p) => p.door !== null).map((p): Poligono => [{ x: p.x1 / GRADE_DE_PROVA, y: p.y1 / GRADE_DE_PROVA }, { x: p.x2 / GRADE_DE_PROVA, y: p.y2 / GRADE_DE_PROVA }])
  const banhos = pecas.flatMap((p, k) => (BANHEIRAS.has(p.tipo) || p.tipo === 'tinaDeMadeira' || p.tipo === 'boxDeChuveiro' ? [k] : []))
  const tinas = pecas.flatMap((p, k) => (p.tipo === 'tinaDeMadeira' ? [k] : []))
  /** A faixa de `fundo` casas colada no lado `dir` da peça, com o comprimento `comprido` (centrada em `ao` daquele lado). */
  const faixaDoLado = (p: PecaPosta, dir: Ponto, comprido: number, ao: number, fundo: number): Poligono => {
    const meio = meioDoLado({ ...p, altura: Math.abs(dir.x * costasDoDesenho(p).x + dir.y * costasDoDesenho(p).y) > 0.5 ? p.altura : p.largura }, dir)
    const eixo = { x: -dir.y, y: dir.x }
    return faixa(meio, eixo, ao - comprido / 2 + EPS, ao + comprido / 2 - EPS, dir, EPS, fundo - EPS)
  }
  pecas.forEach((p, k) => {
    const centro = centroDe(p)
    const f = frenteDe(p)
    const l = larguraDe(p)
    const meiaLargura = p.largura / GRADE_DE_PROVA / 2
    if (!DO_BANHEIRO.has(p.tipo)) c.deSala += 1
    // B-1: o vaso.
    if (VASOS.has(p.tipo) && barra(p)) {
      if (!costaNaParede(p, COSTAS_DO_VASO)) c.vasoSolto += 1
      const lados = [l, { x: -l.x, y: -l.y }].map((d) => faixaDoLado(p, d, p.altura / GRADE_DE_PROVA, 0, LADO_DO_VASO))
      if (!lados.every((fx) => livre(fx, (j) => j === k))) c.vasoApertado += 1
      if (!livre(faixaAtras(p, f, FRENTE_DO_VASO), (j) => j === k)) c.vasoSemFrente += 1
      if (portas.some((d) => deFrenteParaAPorta(p, d))) c.vasoNaPorta += 1
    }
    // B-2: a pia.
    if (PIAS.has(p.tipo)) {
      if (!costaNaParede(p, COSTAS_DA_PIA)) c.piaSolta += 1
      // A beira de cada lado mais 0,15 ainda fica dentro do banheiro (longe da face da parede do lado).
      const ladoNaSala = [l, { x: -l.x, y: -l.y }].every((d) => naSala({ x: centro.x + d.x * (meiaLargura + LADO_DA_PIA - EPS), y: centro.y + d.y * (meiaLargura + LADO_DA_PIA - EPS) }))
      if (!ladoNaSala) c.piaApertada += 1
      if (!livre(faixaAtras(p, f, FRENTE_DA_PIA), (j) => j === k)) c.piaSemFrente += 1
    }
    // B-3 e B-11: o banho; B-4: o box.
    if (BANHEIRAS.has(p.tipo) && !costaNaParede(p, COSTAS_DO_BANHO)) c.banhoSolto += 1
    if (BANHEIRAS.has(p.tipo) || p.tipo === 'tinaDeMadeira') {
      const [comprido, fundo] = FAIXA_DO_BANHO
      const dirs: Ponto[] = [f, l, { x: -l.x, y: -l.y }, { x: -f.x, y: -f.y }]
      const temAcesso = dirs.some((d) => {
        const lado = Math.abs(d.x * f.x + d.y * f.y) > 0.5 ? p.largura / GRADE_DE_PROVA : p.altura / GRADE_DE_PROVA
        return [-1, 0, 1].some((s) => livre(faixaDoLado(p, d, comprido, (s * (lado - comprido)) / 2, fundo), (j) => j === k || ehMovelDoChao(pecas[j].tipo)))
      })
      if (!temAcesso) c.banhoSemAcesso += 1
    }
    if (p.tipo === 'boxDeChuveiro') {
      const naParede = [f, l, { x: -l.x, y: -l.y }, { x: -f.x, y: -f.y }].filter((d) => ateAFace(meioDoLado({ ...p, altura: Math.abs(d.x * f.x + d.y * f.y) > 0.5 ? p.altura : p.largura }, d), paredes) <= BOX_NA_PAREDE + EPS)
      if (naParede.length < 2 || naParede.every((a) => naParede.every((b) => Math.abs(a.x * b.x + a.y * b.y) > 0.5))) c.boxForaDoCanto += 1
      const entrada = [f, l, { x: -l.x, y: -l.y }, { x: -f.x, y: -f.y }].some((d) => livre(faixaDoLado(p, d, ENTRADA_DO_BOX, 0, ENTRADA_DO_BOX), (j) => j === k))
      if (!entrada) c.boxSemEntrada += 1
    }
    // B-7: a toalha perto do banho, do box ou da pia.
    if (TOALHAS.has(p.tipo) && !pecas.some((o, j) => (banhos.includes(j) || PIAS.has(o.tipo)) && distancia(pol[k], pol[j]) <= TOALHA_ATE + EPS)) c.toalhaLonge += 1
    // B-8: o tapete na beira de um aparelho.
    if (p.tipo === 'tapeteDeBanheiro' && !pecas.some((o, j) => (banhos.includes(j) || PIAS.has(o.tipo) || VASOS.has(o.tipo)) && distancia(pol[k], pol[j]) <= TAPETE_ATE + EPS)) c.tapeteSolto += 1
    // B-11: o fogo e o balde da tina.
    if (tinas.length > 0 && p.tipo === 'braseiro' && !tinas.some((t) => distancia(pol[k], pol[t]) <= FOGO_DA_TINA + EPS)) c.fogoLonge += 1
    if (tinas.length > 0 && p.tipo === 'balde' && !tinas.some((t) => distancia(pol[k], pol[t]) <= BALDE_DA_TINA + EPS)) c.baldeLonge += 1
    // C-14: a coisa de chão encosta numa parede ou num móvel.
    if (DE_CHAO_JUNTO.has(p.tipo)) {
      const naParede = Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= JUNTO + EPS
      const noMovel = pecas.some((o, j) => j !== k && barra(o) && distancia(pol[k], pol[j]) <= JUNTO + EPS)
      if (!naParede && !noMovel) c.chaoSolto += 1
    }
    // O assento encosta, ou fica junto do banho.
    if (ASSENTOS.has(p.tipo)) {
      const encostado = p.tipo === 'banqueta' ? Math.min(...pol[k].map((q) => ateAFace(q, paredes))) <= COSTAS_ENCOSTADAS + EPS : costaNaParede(p, COSTAS_ENCOSTADAS)
      const doBanho = banhos.some((b) => distancia(pol[k], pol[b]) <= JUNTO_DO_BANHO + EPS)
      if (!encostado && !doBanho) c.assentoSolto += 1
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

/** Cada semente, banheiro, época e riqueza: a sala de prova e o arranjo, com uma das variantes que servem. */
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
          const servem = variantesQueServem(grade, BANHEIRO, epoca, padrao)
          const variante = servem[s % servem.length]?.id ?? 'base'
          out.push({ sala, w, h, epoca, padrao, variante, nome: `${nome} ${variante}`, arranjo: arranjarNaSala(grade, BANHEIRO, { quantidade: QUANTIDADE_DO_ACEITE, semente: s, epoca, padrao, variante }) })
        }
  return out
}

/** Os casos, uma vez só para os 3 `it` (4.800 arranjos). */
let guardados: Caso[] | null = null
const casos = (): Caso[] => (guardados ??= gerarCasos())

/*
 * A DENSIDADE (banheiro.md §6, no catálogo; contam os móveis e aparelhos que barram o passo, não o tapete): de B12 (o
 * coletivo do Fort Apache, 31 por 100, o mais vazio) a B2 (o mínimo da USDA, 114, o mais cheio). No 3x2: de 2 a 6
 * peças (a §6 diz "3 a 5").
 */
const PECAS_POR_100: readonly [number, number] = [30, 115]

const sementeDo = (caso: Caso): number => Number(caso.nome.slice(1, caso.nome.indexOf(' ')))
const comBanho = (caso: Caso): boolean => caso.arranjo.pecas.some((p) => BANHEIRAS.has(p.tipo) || p.tipo === 'tinaDeMadeira' || p.tipo === 'boxDeChuveiro')

/*
 * LIMITE CONHECIDO 1 (medido em 20/12/2026, com o código da arrumação): o 3x2 de parede de 32 px (por dentro, cerca de
 * 2,46 x 1,46 casas) com a porta numa ponta da parede comprida ou na parede curta. A pia de 1 casa com 1 casa livre na
 * frente (0,55 + 1) só cabe nas paredes curtas, e a do lado da porta tem o arco; na outra, a frente dela toma o meio do
 * banheiro, e o vaso (0,5 + 0,25 de cada lado) não acha parede fora dela e do arco. A arrumação põe a pia com 0,62 de
 * frente (a 3ª rodada, só no banheiro de 6 casas): só `piaSemFrente` sobe. 162 de 4.800 (27 sementes x 6).
 */
function apertoDaPia(caso: Caso): boolean {
  const s = sementeDo(caso)
  const portas = portasDaSemente(s, caso.w, caso.h)
  const noMeio = portas.length === 1 && (portas[0].aresta === 0 || portas[0].aresta === 2) && portas[0].casa === 1
  return caso.w === 3 && caso.h === 2 && ESPESSURAS[s % 3] === 'thick' && portas.length === 1 && !noMeio
}

/*
 * LIMITE CONHECIDO 2 (medido em 20/12/2026): o 3x2 de 2 portas (parede de 12 px) em que o vaso, a pia de 1 casa e o
 * caminho de uma porta à outra não cabem juntos (as portas em paredes diferentes, nas pontas: sobram 2 casas fora do
 * caminho, e a pia não cabe em nenhuma com a folga do lado). A arrumação não vale e fica o arranjo peça a peça de
 * sempre, com o vaso e a pia sem a folga do lado: só `vasoApertado` e `piaApertada` sobem. 78 de 4.800 (13 sementes x 6).
 */
const duasPortasNo3x2 = (caso: Caso): boolean =>
  caso.w === 3 && caso.h === 2 && portasDaSemente(sementeDo(caso), caso.w, caso.h).length === 2 && caso.arranjo.arrumacao === undefined
const LIMITES_DO_3X2 = 162 + 78

/*
 * LIMITE CONHECIDO 3 (medido em 20/12/2026): com o banho posto, o 4x3 de 2 portas ou de parede de 20 e 32 px fica com 3
 * peças (25 por 100), e o 5x4 de 2 portas com 4 ou 5 (20 ou 25 por 100), abaixo do piso de 30: o banho, o vaso, a pia,
 * as faixas livres deles e o caminho de porta a porta (no 5x4 de 2 portas, uma fileira inteira) tomam as casas, e a
 * peça seguinte tapa a chegada no mundo (a conta de `salaNoMundo.ts`); sem o banho, o mesmo 4x3 também fica com 3.
 * 102 de 4.800 (o piso de cada um em `reguaApertada`).
 */
const LIMITE_DA_REGUA = 102
/** O piso apertado do caso (peças por 100), ou `null` se o caso não é do limite. */
function reguaApertada(caso: Caso): number | null {
  const s = sementeDo(caso)
  const duas = portasDaSemente(s, caso.w, caso.h).length === 2
  if (!comBanho(caso) || caso.arranjo.arrumacao === undefined) return null
  if (caso.w === 4 && caso.h === 3 && (duas || ESPESSURAS[s % 3] !== 'thin')) return 25
  return caso.w === 5 && caso.h === 4 && duas ? 20 : null
}

describe('a arrumação do banheiro (aceite de 20/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 banheiros x 2 épocas x 3 riquezas: posição válida e as regras B da referência`, () => {
    const c: Contas = { ...ZERO }
    const detalhes: string[] = []
    const comDefeito = new Set<number>()
    let conhecidos = 0
    for (const caso of casos()) {
      const deste: Contas = { ...ZERO }
      const seus: string[] = []
      if (conferir(caso, deste, seus) === 0) continue
      const pode: readonly (keyof Contas)[] = apertoDaPia(caso) ? ['piaSemFrente'] : duasPortasNo3x2(caso) ? ['vasoApertado', 'piaApertada'] : []
      // `as`: o mesmo Contas literal.
      if (pode.length > 0 && (Object.keys(deste) as (keyof Contas)[]).every((k) => deste[k] === 0 || pode.includes(k))) {
        conhecidos += 1
        continue
      }
      comDefeito.add(Number(caso.nome.slice(1, caso.nome.indexOf(' '))))
      for (const k of Object.keys(c) as (keyof Contas)[]) c[k] += deste[k] // `as`: o mesmo Contas literal.
      if (detalhes.length < 16) detalhes.push(...seus)
    }
    const mensagem = `${casos().length} banheiros, sementes com defeito: ${comDefeito.size}, limite conhecido do 3x2: ${conhecidos} | ${JSON.stringify(c)} | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual(ZERO)
    expect(conhecidos, mensagem).toBeLessThanOrEqual(LIMITES_DO_3X2)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 banheiros x 2 épocas x 3 riquezas: a densidade da referência e as 4 arrumações`, () => {
    let fora = 0
    let apertados = 0
    const detalhes: string[] = []
    const arrumacoes = new Set<string>()
    for (const caso of casos()) {
      if (caso.arranjo.arrumacao !== undefined) arrumacoes.add(caso.arranjo.arrumacao)
      const casas = caso.w * caso.h
      const pecas = caso.arranjo.pecas.filter(barra)
      const porCem = (pecas.length / casas) * 100
      if (porCem >= PECAS_POR_100[0] - 1e-9 && porCem <= PECAS_POR_100[1] + 1e-9) continue
      const apertada = reguaApertada(caso)
      if (apertada !== null && porCem >= apertada - 1e-9 && porCem < PECAS_POR_100[0]) {
        apertados += 1
        continue
      }
      fora += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${caso.arranjo.arrumacao ?? ''}: ${pecas.length} peças (${porCem.toFixed(0)}/100)`)
    }
    const mensagem = `fora da régua ${fora}, limite conhecido: ${apertados} | arrumações: ${[...arrumacoes].join(', ')} | ${detalhes.join(' | ')}`
    expect(fora, mensagem).toBe(0)
    expect(apertados, mensagem).toBeLessThanOrEqual(LIMITE_DA_REGUA)
    expect(arrumacoes.size, mensagem).toBe(4)
  }, 900_000)

  it(`${SEMENTES} sementes x 4 banheiros x 2 épocas x 3 riquezas: o foco sem grupo (o vaso e a pia sempre)`, () => {
    const sem: string[] = []
    const porTipo = new Map<string, number>()
    for (const caso of casos()) {
      const tipos = caso.arranjo.pecas.map((p) => p.tipo)
      const falta = [...(tipos.some((t) => VASOS.has(t)) ? [] : ['vaso']), ...(tipos.some((t) => PIAS.has(t)) ? [] : ['pia'])]
      if (falta.length === 0) continue
      sem.push(`${caso.nome} sem ${falta.join(' e ')}`)
      const chave = `${caso.w}x${caso.h} ${caso.arranjo.arrumacao ?? 'velho'} ${falta.join('+')}`
      porTipo.set(chave, (porTipo.get(chave) ?? 0) + 1)
    }
    const mensagem = `sem vaso ou pia ${sem.length} | ${JSON.stringify(Object.fromEntries(porTipo))} | ${sem.slice(0, 24).join(' | ')}`
    expect(sem, mensagem).toEqual([])
  }, 900_000)
})
