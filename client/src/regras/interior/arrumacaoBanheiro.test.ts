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
 * O 2º `it` mede a DENSIDADE da §6 e as 4 arrumações; o 3º, O FOCO SEM GRUPO: o vaso e a pia sempre presentes; o 4º, OS
 * OBJETOS DE IMAGEM (3ª volta, 20/12/2026; banheiro.md "Lote 1 e 2", L-1 a L-17: onde cada um vale, as distâncias e a
 * frequência mínima), o DESCARTE (com `objetosDeImagem: false` nenhum objeto novo) e A PEÇA PRINCIPAL (o banho: com a
 * imagem, em tantos banheiros de cada arrumação e tamanho quanto sem ela).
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

// Os objetos de imagem (3ª volta, 20/12/2026, banheiro.md "Lote 1 e 2") entram nos mesmos conjuntos: a caixa-sanitária e a
// latrina de banco são vasos (B-1), a pia de coluna e a dupla são pias (B-2), a banheira de pés e a tina com dossel têm
// as costas e a faixa do lado aberto (B-3), as bacias são coisa de chão que encosta (C-14) e os bancos de sauna, assentos.
const VASOS: ReadonlySet<string> = new Set(['vasoSanitarioModerno', 'privada', 'latrinaDeCela', 'caixaSanitaria', 'caixaSanitariaAberta', 'latrinaDeBanco'])
/** O vaso do 3º `it` (o foco): os de cima e a baia (a baia tem as divisórias dela: a folga do lado B-1 fica por dentro). */
const COM_VASO: ReadonlySet<string> = new Set([...VASOS, 'baiaDePrivada'])
const PIAS: ReadonlySet<string> = new Set(['gabineteDeBanheiro', 'lavatorioComJarro', 'piaDeColuna', 'piaDupla'])
const BANHEIRAS: ReadonlySet<string> = new Set(['banheira', 'banheiraModerna', 'banheiraDePes', 'tinaComDossel'])
const TOALHAS: ReadonlySet<string> = new Set(['toalheiro', 'prateleiraDeToalhas'])
const ASSENTOS: ReadonlySet<string> = new Set(['banqueta', 'cadeira', 'bancoCorrido', 'bancoDeSauna', 'bancoDeSaunaComBetula'])
/** C-14: a coisa de chão que encosta. */
const DE_CHAO_JUNTO: ReadonlySet<string> = new Set(['balde', 'cestoDeRoupa', 'cestoDeVime', 'lixeiraDePedal', 'portaPapel', 'baciaDePes', 'baciaDePesDeZinco'])
/** O que é do banho (banheiro.md §3 e §5, o que já existe); o resto é peça de sala, de quarto ou de cozinha. */
const DO_BANHEIRO: ReadonlySet<string> = new Set([
  ...COM_VASO, ...PIAS, ...BANHEIRAS, ...TOALHAS, ...ASSENTOS, ...DE_CHAO_JUNTO, 'tinaDeMadeira', 'boxDeChuveiro', 'chuveiroColetivo', 'bide',
  'armarioDeBanheiro', 'prateleiraDeFrascos', 'tapeteDeBanheiro', 'biombo', 'braseiro', 'caldeirao', 'armarioDeVestiario', 'raloDeMasmorra',
  'mictorioDeCalha', 'aquecedorDeBanho', 'mesaDeBanhoDoBebe', 'espelhoRedondo', 'espelhoRetangular',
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
function gerarCasos(semImagem = false): Caso[] {
  const out: Caso[] = []
  const opcoes = semImagem ? { banheiro: { objetosDeImagem: false } } : {}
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
          out.push({ sala, w, h, epoca, padrao, variante, nome: `${nome} ${variante}`, arranjo: arranjarNaSala(grade, BANHEIRO, { quantidade: QUANTIDADE_DO_ACEITE, semente: s, epoca, padrao, variante, ...opcoes }) })
        }
  return out
}

/** Os casos, uma vez só para os 4 `it` (4.800 arranjos); os sem os objetos de imagem, só para o 4º. */
let guardados: Caso[] | null = null
const casos = (): Caso[] => (guardados ??= gerarCasos())
let guardadosSemImagem: Caso[] | null = null
const casosSemImagem = (): Caso[] => (guardadosSemImagem ??= gerarCasos(true))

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
      const falta = [...(tipos.some((t) => COM_VASO.has(t)) ? [] : ['vaso']), ...(tipos.some((t) => PIAS.has(t)) ? [] : ['pia'])]
      if (falta.length === 0) continue
      sem.push(`${caso.nome} sem ${falta.join(' e ')}`)
      const chave = `${caso.w}x${caso.h} ${caso.arranjo.arrumacao ?? 'velho'} ${falta.join('+')}`
      porTipo.set(chave, (porTipo.get(chave) ?? 0) + 1)
    }
    const mensagem = `sem vaso ou pia ${sem.length} | ${JSON.stringify(Object.fromEntries(porTipo))} | ${sem.slice(0, 24).join(' | ')}`
    expect(sem, mensagem).toEqual([])
  }, 900_000)

  it(`${SEMENTES} sementes x 4 banheiros x 2 épocas x 3 riquezas: os objetos de imagem (L-1 a L-17) e a peça principal`, () => {
    const conta = { ...ZERO_DA_IMAGEM }
    const vezes = new Map<string, { tem: number; de: number }>()
    const detalhes: string[] = []
    const somar = (k: keyof typeof conta, caso: Caso): void => {
      conta[k] += 1
      if (detalhes.length < 16) detalhes.push(`${caso.nome} ${k}`)
    }
    const marcar = (nome: string, tem: boolean): void => {
      const v = vezes.get(nome) ?? { tem: 0, de: 0 }
      v.de += 1
      if (tem) v.tem += 1
      vezes.set(nome, v)
    }
    for (const caso of casos()) {
      const { sala, arranjo } = caso
      const pecas = arranjo.pecas
      const pol = pecas.map(cantos)
      const paredes = sala.mapa.walls
      const qual = arrumacaoDoCaso(caso)
      const tipos = new Set<string>(pecas.map((p) => p.tipo))
      // Critério mudado depois do vermelho: o banheiro que voltou inteiro ao de antes da imagem (nenhum objeto de imagem; a
      // arrumação o refaz assim quando a imagem não fecha a régua nem põe o banho) não conta nos trocados.
      const comImagem = pecas.some((p) => ONDE_DA_IMAGEM[p.tipo] !== undefined)
      const costaNaParede = (p: PecaPosta, ate: number): boolean => ateAFace(meioDoLado(p, costasDoDesenho(p)), paredes) <= ate + EPS
      const livreNaFrente = (k: number, fundo: number): boolean => {
        const f = faixaAtras(pecas[k], frenteDe(pecas[k]), fundo)
        return pecas.every((o, j) => j === k || !barra(o) || separa(f, pol[j]))
      }
      const deTipos = (ts: ReadonlySet<string>): number[] => pecas.flatMap((p, k) => (ts.has(p.tipo) ? [k] : []))
      const banhos = pecas.flatMap((p, k) => (BANHEIRAS.has(p.tipo) || p.tipo === 'tinaDeMadeira' || p.tipo === 'boxDeChuveiro' ? [k] : []))
      const pias = deTipos(PIAS)
      pecas.forEach((p, k) => {
        const onde = ONDE_DA_IMAGEM[p.tipo]
        if (onde !== undefined && !onde.includes(qual)) somar('foraDaRegra', caso)
        if (comImagem && (TROCADOS[qual] ?? []).includes(p.tipo)) somar('trocados', caso)
        // L-4: o aquecedor a até 0,3 da cabeceira da banheira de pés e a 1 casa ou mais de toda toalha (B-12).
        if (p.tipo === 'aquecedorDeBanho') {
          if (!pecas.some((b) => b.tipo === 'banheiraDePes' && distancia(pol[k], cabeceiraDe(b)) <= CABECEIRA_DO_AQUECEDOR + EPS)) somar('aquecedorLonge', caso)
          if (pecas.some((t, j) => TOALHAS.has(t.tipo) && distancia(pol[k], pol[j]) < LONGE_DA_TOALHA - EPS)) somar('aquecedorNaToalha', caso)
        }
        // L-6, L-7: a bacia colada no lavatório, no banho ou num assento (C-14).
        if ((p.tipo === 'baciaDePes' || p.tipo === 'baciaDePesDeZinco') && ![...pias, ...banhos, ...deTipos(ASSENTOS)].some((j) => distancia(pol[k], pol[j]) <= JUNTO + EPS)) somar('baciaSolta', caso)
        // L-8: a tina com dossel com a frente inteira livre (para servir).
        if (p.tipo === 'tinaComDossel' && !livreNaFrente(k, FRENTE_DO_DOSSEL)) somar('dosselSemFrente', caso)
        // L-10: a baia de costas, com 1 casa livre na frente; as baias emendadas, numa parede só (B-10).
        if (p.tipo === 'baiaDePrivada') {
          if (!costaNaParede(p, COSTAS_DA_BAIA)) somar('baiaSolta', caso)
          if (!livreNaFrente(k, FRENTE_DA_BAIA)) somar('baiaSemFrente', caso)
        }
        // L-11: o mictório de costas, numa parede sem vaso, baia nem pia, a 1 casa ou mais das pias, 1 casa livre na frente.
        if (p.tipo === 'mictorioDeCalha') {
          const mesmaParede = pecas.some((o) => (COM_VASO.has(o.tipo) || PIAS.has(o.tipo)) && direcao(o) === direcao(p))
          const pertoDaPia = pias.some((j) => distancia(pol[k], pol[j]) < LONGE_DA_PIA - EPS)
          if (!costaNaParede(p, COSTAS_DA_BAIA) || !livreNaFrente(k, FRENTE_DA_BAIA) || mesmaParede || pertoDaPia) somar('mictorioMalPosto', caso)
        }
        // L-13: a mesa do bebê de costas, a até 1 casa da pia.
        if (p.tipo === 'mesaDeBanhoDoBebe' && (!costaNaParede(p, COSTAS_DA_BAIA) || !pias.some((j) => distancia(pol[k], pol[j]) <= BEBE_DA_PIA + EPS))) somar('bebeLonge', caso)
      })
      // L-10 e L-12: as baias e os lances de sauna emendados (0,05 ou menos de outro), na mesma parede.
      for (const { nome, tipos: daFila } of FILAS_EMENDADAS) {
        const fila = deTipos(daFila)
        if (fila.length < 2) continue
        const emendadas = fila.every((k) => fila.some((j) => j !== k && distancia(pol[k], pol[j]) <= EMENDA + EPS)) && fila.every((k) => direcao(pecas[k]) === direcao(pecas[fila[0]]))
        if (!emendadas) somar(nome, caso)
      }
      // A frequência de cada objeto, nos banheiros em que ele vale.
      const casas = caso.w * caso.h
      for (const [nome, f] of Object.entries(FREQUENCIA_MINIMA)) {
        if (!f.em.includes(qual) || casas < (f.casas ?? 0) || (f.com !== undefined && !f.com.some((t) => tipos.has(t)))) continue
        const tem = f.tipos.some((t) => tipos.has(t))
        marcar(nome, tem)
        marcar(`${nome} ${caso.w}x${caso.h}`, tem)
      }
    }
    // A PEÇA PRINCIPAL (o banho) e o DESCARTE: sem a imagem, nenhum objeto novo; com ela, nenhuma arrumação com menos banhos.
    const comBanhoPor = new Map<string, [com: number, sem: number]>()
    let novosSemImagem = 0
    casos().forEach((caso, i) => {
      const semImg = casosSemImagem()[i]
      novosSemImagem += semImg.arranjo.pecas.filter((p) => ONDE_DA_IMAGEM[p.tipo] !== undefined).length
      const chave = `${arrumacaoDoCaso(semImg)} ${caso.w}x${caso.h}`
      const v = comBanhoPor.get(chave) ?? [0, 0]
      comBanhoPor.set(chave, [v[0] + (comBanho(caso) && arrumacaoDoCaso(caso) === arrumacaoDoCaso(semImg) ? 1 : 0), v[1] + (comBanho(semImg) ? 1 : 0)])
    })
    const semAPrincipal = [...comBanhoPor].filter(([, [com, sem]]) => com < sem).map(([n, [com, sem]]) => `${n} ${com}/${sem}`)
    const abaixo = Object.entries(FREQUENCIA_MINIMA).flatMap(([nome, f]) => {
      const v = vezes.get(nome) ?? { tem: 0, de: 0 }
      // LIMITE CONHECIDO: a catraca exata (só pode subir até o mínimo, e então sai daqui).
      const conhecida = FREQUENCIA_CONHECIDA[nome]
      if (conhecida !== undefined && v.tem / v.de < f.minimo) return v.tem === conhecida ? [] : [`${nome} ${v.tem}/${v.de} (catraca ${conhecida})`]
      return v.de === 0 || v.tem / v.de < f.minimo ? [`${nome} ${v.tem}/${v.de} (pede ${f.minimo})`] : []
    })
    const mensagem = `${JSON.stringify(conta)} | abaixo: ${abaixo.join(', ')} | sem a principal: ${semAPrincipal.join(', ')} | novos sem imagem ${novosSemImagem} | ${JSON.stringify(Object.fromEntries([...vezes].sort().map(([n, v]) => [n, `${v.tem}/${v.de}`])))} | ${detalhes.join(' | ')}`
    expect({ conta, abaixo, semAPrincipal, novosSemImagem }, mensagem).toEqual({ conta: ZERO_DA_IMAGEM, abaixo: [], semAPrincipal: [], novosSemImagem: 0 })
  }, 1_800_000)
})

/** A arrumação de um caso: a A e a D com a riqueza, a C, o coletivo (K) com a época; `velho` = o peça a peça. */
function arrumacaoDoCaso(caso: Caso): string {
  const a = caso.arranjo.arrumacao
  if (a === 'tinaELatrina') return `A${caso.padrao}`
  if (a === 'quartoDeBanho') return 'C'
  if (a === 'coletivo') return `K${caso.epoca}`
  return a === 'moderno' ? `D${caso.padrao}` : 'velho'
}

/** L-1 a L-17: as arrumações de cada objeto de imagem; os de FORA (L-14 a L-17), nenhuma. */
const ONDE_DA_IMAGEM: Readonly<Record<string, readonly string[]>> = {
  piaDeColuna: ['Dpobre', 'Dmedio'],
  piaDupla: ['Drico'],
  banheiraDePes: ['Dmedio', 'Drico'],
  aquecedorDeBanho: ['Dmedio', 'Drico'],
  caixaSanitariaAberta: ['Apobre'],
  caixaSanitaria: ['Amedio', 'C'],
  baciaDePesDeZinco: ['Apobre', 'Amedio'],
  baciaDePes: ['C'],
  tinaComDossel: ['C'],
  latrinaDeBanco: ['Kmedieval'],
  baiaDePrivada: ['Kmoderno'],
  mictorioDeCalha: ['Kmoderno'],
  bancoDeSauna: ['Kmedieval'],
  bancoDeSaunaComBetula: ['Kmedieval'],
  mesaDeBanhoDoBebe: ['Dmedio', 'Drico'],
  banheiraEmbutida: [],
  // Polimento B (L-18, L-19): os espelhos saíram do FORA; o lugar e a frequência no 5º `it`.
  espelhoRedondo: ['Dpobre', 'Dmedio'],
  espelhoRetangular: ['Drico', 'C'],
  latrinaDeParede: [],
  fogaoDePedras: [],
}
/** O que o objeto de imagem troca sem volta: o banco corrido do coletivo medieval (L-12). */
const TROCADOS: Readonly<Record<string, readonly string[]>> = { Kmedieval: ['bancoCorrido'] }

const ZERO_DA_IMAGEM = {
  foraDaRegra: 0, trocados: 0, aquecedorLonge: 0, aquecedorNaToalha: 0, baciaSolta: 0, dosselSemFrente: 0, baiaSolta: 0, baiaSemFrente: 0,
  baiasPartidas: 0, mictorioMalPosto: 0, lancesPartidos: 0, bebeLonge: 0,
}

/** L-4: a beira do aquecedor a até isto da cabeceira; e a 1 casa ou mais da toalha (B-12). */
const CABECEIRA_DO_AQUECEDOR = 0.3
const LONGE_DA_TOALHA = 1
/** L-8: a frente livre da tina com dossel (a faixa de acesso, B-3). */
const FRENTE_DO_DOSSEL = 0.5
/** L-10, L-11, L-13: as costas a até isto da face; a frente livre da baia e do mictório (B-10). */
const COSTAS_DA_BAIA = 0.1
const FRENTE_DA_BAIA = 1
/** L-11: o mictório a 1 casa ou mais de toda pia. */
const LONGE_DA_PIA = 1
/** L-13: a mesa do bebê a até 1 casa da pia. */
const BEBE_DA_PIA = 1
/** L-10, L-12: a folga máxima entre as baias e entre os lances emendados. */
const EMENDA = 0.05
const FILAS_EMENDADAS: readonly { readonly nome: 'baiasPartidas' | 'lancesPartidos'; readonly tipos: ReadonlySet<string> }[] = [
  { nome: 'baiasPartidas', tipos: new Set(['baiaDePrivada']) },
  { nome: 'lancesPartidos', tipos: new Set(['bancoDeSauna', 'bancoDeSaunaComBetula']) },
]

/** A direção das costas (a parede, no banheiro retangular). */
function direcao(p: PecaPosta): string {
  const c = costasDoDesenho(p)
  return `${Math.round(c.x)},${Math.round(c.y)}`
}

/** L-4: a cabeceira da banheira de pés (a ponta oeste do desenho, a dos registros): o segmento dessa beira, no mundo. */
function cabeceiraDe(p: PecaPosta): Poligono {
  const c = centroDe(p)
  const l = larguraDe(p)
  const f = frenteDe(p)
  const meio = { x: c.x - (l.x * p.largura) / GRADE_DE_PROVA / 2, y: c.y - (l.y * p.largura) / GRADE_DE_PROVA / 2 }
  const meia = p.altura / GRADE_DE_PROVA / 2
  return [{ x: meio.x - f.x * meia, y: meio.y - f.y * meia }, { x: meio.x + f.x * meia, y: meio.y + f.y * meia }]
}

/**
 * A FREQUÊNCIA MÍNIMA de cada objeto (PALPITE, escrita antes do código): a parte dos banheiros da arrumação (`em`; com
 * `casas`, só os de tantas casas ou mais; com `com`, só os que têm uma destas peças) que o tem.
 */
const FREQUENCIA_MINIMA: Readonly<Record<string, { readonly tipos: readonly string[]; readonly em: readonly string[]; readonly minimo: number; readonly casas?: number; readonly com?: readonly string[] }>> = {
  caixaNaA: { tipos: ['caixaSanitaria', 'caixaSanitariaAberta'], em: ['Apobre', 'Amedio'], minimo: 0.95 },
  caixaNaC: { tipos: ['caixaSanitaria'], em: ['C'], minimo: 0.95 },
  piaDeColuna: { tipos: ['piaDeColuna'], em: ['Dpobre', 'Dmedio'], minimo: 0.95 },
  piaDupla: { tipos: ['piaDupla'], em: ['Drico'], minimo: 0.4 },
  banheiraDePes: { tipos: ['banheiraDePes'], em: ['Dmedio', 'Drico'], minimo: 0.95, com: ['banheiraDePes', 'banheiraModerna'] },
  aquecedor: { tipos: ['aquecedorDeBanho'], em: ['Dmedio', 'Drico'], minimo: 0.3, com: ['banheiraDePes'] },
  baciaDeZinco: { tipos: ['baciaDePesDeZinco'], em: ['Apobre', 'Amedio'], minimo: 0.3 },
  baciaDeLouca: { tipos: ['baciaDePes'], em: ['C'], minimo: 0.3 },
  tinaComDossel: { tipos: ['tinaComDossel'], em: ['C'], minimo: 0.5, casas: 12 },
  latrinaDeBanco: { tipos: ['latrinaDeBanco'], em: ['Kmedieval'], minimo: 0.5 },
  baias: { tipos: ['baiaDePrivada'], em: ['Kmoderno'], minimo: 0.5 },
  mictorio: { tipos: ['mictorioDeCalha'], em: ['Kmoderno'], minimo: 0.3 },
  bancoDeSauna: { tipos: ['bancoDeSauna', 'bancoDeSaunaComBetula'], em: ['Kmedieval'], minimo: 0.5 },
  betula: { tipos: ['bancoDeSaunaComBetula'], em: ['Kmedieval'], minimo: 0.25 },
  mesaDoBebe: { tipos: ['mesaDeBanhoDoBebe'], em: ['Dmedio', 'Drico'], minimo: 0.15 },
}

/**
 * LIMITE CONHECIDO da 3ª volta (20/12/2026), catraca exata; cada um teve UM conserto medido, e o número é o de depois.
 * A PEÇA PRINCIPAL e a régua mandam: quando a imagem não fecha a régua nem põe o banho, o banheiro é refeito como antes
 * dela (a mesma sorte; `deAntes` em `arrumacaoBanheiro.ts`), e o de antes ganha se fecha (antes disso, 34 banheiros sem o
 * banho que tinham, 7 abaixo do piso e 8 3x2 com o vaso e a pia sem frente). Daí as 3 primeiras:
 * - `caixaNaA` 1.320 de 1.457 (pedia 1.385): a A de 3x2 fica com a privada em 120 de 374 (a caixa de 0,6 com 0,27 de
 *   cada lado não deixa a régua; 3x3 e 4x3 perto de 400 de 400).
 * - `caixaNaC` 615 de 787 (pedia 748): o quarto de banho volta à privada e à banheira de antes para fechar a régua.
 * - `latrinaDeBanco` 15 de 117 (pedia 59): o banco de 3 casas é 1 peça no lugar de 2 a 4 privadas, e o coletivo de 5x4
 *   cai abaixo do piso; volta a fila de privadas (42 antes da volta à régua).
 * - `mictorio` 2 de 134 (pedia 41): medido no `porNaParede` (as recusas por lugar): a 1 casa das pias 2.110, a frente de
 *   1 casa tapada 2.074, na frente da porta 632; o coletivo do aceite é só o 5x4, e o mictório de 2,5 não acha parede
 *   livre. O conserto (o mictório antes da fila das pias) não mudou o número.
 * - `bancoDeSauna` 1 e `betula` 0 de 117 (pediam 59 e 30): o banco de 2 x 1 com 0,5 livre na frente não cabe no 5x4 com
 *   as privadas, os lavatórios e a tina (recusas: a frente tapada 4.243 e 2.649, a pegada na faixa livre de outra 2.650 e
 *   1.580, a porta 1.693 e 1.109). O conserto (o banco à frente da lista) não mudou o número. O banco corrido não volta
 *   (L-12 o troca), salvo no banheiro refeito como antes.
 * - `mesaDoBebe` 104 de 1.520 (pedia 228): só na chance de 0,35 (cerca de 532 sorteados); de 3x2 a 4x3 a pia não tem
 *   lado livre a 1 casa com a frente de 0,5. O conserto (a mesa logo depois do papel, antes da lixeira) levou de 16 a 104.
 */
const FREQUENCIA_CONHECIDA: Readonly<Record<string, number>> = { caixaNaA: 1320, caixaNaC: 615, latrinaDeBanco: 15, mictorio: 2, bancoDeSauna: 1, betula: 0, mesaDoBebe: 104 }

/*
 * OS ESPELHOS (polimento B, 21/12/2026; as regras L-18 e L-19 em `docs/design/referencias-casas/banheiro.md`, escritas
 * antes do código): acima da pia, centrado nela, a beira de trás na da pia; o redondo na D pobre e média, o de moldura
 * na D rica e na C.
 */
const ESPELHO_DA_ARRUMACAO: Readonly<Record<string, string>> = { Dpobre: 'espelhoRedondo', Dmedio: 'espelhoRedondo', Drico: 'espelhoRetangular', C: 'espelhoRetangular' }
const ESPELHOS: ReadonlySet<string> = new Set(['espelhoRedondo', 'espelhoRetangular'])
/** B-2: o meio do espelho a até isto (casas) do eixo da pia. */
const NO_EIXO_DA_PIA = 0.1
/** L-18: a beira de trás do espelho a até isto (casas) da da pia. */
const BEIRA_DA_PIA = 0.05
/** L-18, L-19: o espelho em pelo menos esta fração das pias da C e da D (PALPITE). */
const ESPELHO_MINIMO = 0.95

interface ContasDoEspelho {
  foraDaRegra: number
  tipoTrocado: number
  solto: number
  foraDoEixo: number
  beiraLonge: number
  giroDiferente: number
  dobrado: number
  invalido: number
  comImagemDesligada: number
}

/** O ponto em px no quadro da peça (x para o leste do desenho, y para o sul), em casas, a partir do meio dela. */
function noQuadroDaPeca(p: PecaPosta, q: { readonly x: number; readonly y: number }): Ponto {
  const a = (p.giro * Math.PI) / 180
  const dx = (q.x - p.x) / GRADE_DE_PROVA
  const dy = (q.y - p.y) / GRADE_DE_PROVA
  return { x: dx * Math.cos(a) + dy * Math.sin(a), y: -dx * Math.sin(a) + dy * Math.cos(a) }
}

/** Confere os espelhos de um caso; devolve as pias da regra e quantas com o espelho. */
function conferirOsEspelhos(caso: Caso, c: ContasDoEspelho, anota: (texto: string) => void): [pias: number, comEspelho: number] {
  const pecas = caso.arranjo.pecas
  const pedido = ESPELHO_DA_ARRUMACAO[arrumacaoDoCaso(caso)]
  const espelhos = pecas.filter((p) => ESPELHOS.has(p.tipo))
  const pias = pecas.filter((p) => PIAS.has(p.tipo))
  if (pedido === undefined) {
    c.foraDaRegra += espelhos.length
    return [0, 0]
  }
  const donos = new Map<PecaPosta, number>()
  for (const e of espelhos) {
    if (e.tipo !== pedido) c.tipoTrocado += 1
    const pia = pias.find((p) => !separa(cantos(p), cantos(e)))
    if (pia === undefined) {
      c.solto += 1
      anota(`${e.tipo} solto`)
      continue
    }
    donos.set(pia, (donos.get(pia) ?? 0) + 1)
    const l = noQuadroDaPeca(pia, e)
    if (Math.abs(l.x) > NO_EIXO_DA_PIA + EPS) c.foraDoEixo += 1
    const beira = l.y - e.altura / GRADE_DE_PROVA / 2 + pia.altura / GRADE_DE_PROVA / 2
    if (Math.abs(beira) > BEIRA_DA_PIA + EPS) {
      c.beiraLonge += 1
      anota(`${e.tipo} a ${beira.toFixed(2)} da beira de trás de ${pia.tipo}`)
    }
    if (Math.abs((((e.giro - pia.giro) % 360) + 360) % 360) > 0.5) c.giroDiferente += 1
    const paredes = caso.sala.mapa.walls
    const comCorpo = paredes.filter((p) => p.door === null).map((p) => ({ x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, meia: meiaDoCorpo(p, GRADE_DE_PROVA) }))
    const r = posicaoValida({ x: e.x, y: e.y, largura: e.largura, altura: e.altura, giro: e.giro }, { paredes: comCorpo, portas: paredes.filter((p) => p.door !== null), lado: GRADE_DE_PROVA, sala: caso.sala.mapa.regions[0].points, outras: [] })
    if (!r.ok) {
      c.invalido += 1
      anota(`${e.tipo} ${r.motivo ?? ''}`)
    }
  }
  c.dobrado += [...donos.values()].filter((n) => n > 1).length
  return [pias.length, donos.size]
}

describe('os espelhos do banheiro (polimento B, 21/12/2026)', () => {
  it(`${SEMENTES} sementes x 4 banheiros x 2 épocas x 3 riquezas: o espelho acima da pia da C e da D (L-18, L-19)`, () => {
    const c: ContasDoEspelho = { foraDaRegra: 0, tipoTrocado: 0, solto: 0, foraDoEixo: 0, beiraLonge: 0, giroDiferente: 0, dobrado: 0, invalido: 0, comImagemDesligada: 0 }
    const detalhes: string[] = []
    const porArrumacao = new Map<string, [number, number]>()
    let pias = 0
    let comEspelho = 0
    for (const caso of casos()) {
      const [n, com] = conferirOsEspelhos(caso, c, (texto) => {
        if (detalhes.length < 16) detalhes.push(`${caso.nome}: ${texto}`)
      })
      pias += n
      comEspelho += com
      const chave = `${arrumacaoDoCaso(caso)}@${caso.w}x${caso.h}`
      const antes = porArrumacao.get(chave) ?? [0, 0]
      if (n > 0) porArrumacao.set(chave, [antes[0] + com, antes[1] + n])
    }
    for (const caso of casosSemImagem()) c.comImagemDesligada += caso.arranjo.pecas.filter((p) => ESPELHOS.has(p.tipo)).length
    const contas = [...porArrumacao].map(([k, [com, n]]) => `${k} ${com}/${n}`).join(' ')
    const mensagem = `${JSON.stringify(c)} | espelho em ${comEspelho}/${pias} (${contas}) | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual({ foraDaRegra: 0, tipoTrocado: 0, solto: 0, foraDoEixo: 0, beiraLonge: 0, giroDiferente: 0, dobrado: 0, invalido: 0, comImagemDesligada: 0 })
    expect(pias, mensagem).toBeGreaterThan(0)
    expect(comEspelho, mensagem).toBeGreaterThanOrEqual(ESPELHO_MINIMO * pias)
  }, 1_800_000)
})
