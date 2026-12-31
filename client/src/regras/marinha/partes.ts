/** AS PARTES QUE TODA BASE USA: a terra e a praia, o cais, o pátio com o emblema, o que enfeita e o que cresce em volta. Puro. */
import type { TipoMobilia } from '../../types/map'
import type { LugarDoCanhao, PredioDaBase } from '../../types/mapa/marinha'
import { dentroDoContorno, type Ponto } from '../cidade/contas'
import { comFolga } from './formas'
import { andando, apontarPara, daBeira, deFrentePara, girado, longe, type JeitoDoObjeto, type Obra } from './obra'
import { porPredio, type OndePor, type VezDosPredios } from './predios'

/** O que o jeito recebe para fazer a planta dele. */
export interface Pedido {
  readonly predios: Readonly<Record<PredioDaBase, number>>
  readonly canhoes: Readonly<Record<LugarDoCanhao, number>>
  readonly noMar: boolean
}

/** A costa com um cais que sai dela: os pontos da faixa dão lugar aos quatro cantos do cais. `rumo` = para onde ele vai. */
export function comCais(contorno: readonly Ponto[], de: Ponto, rumo: Ponto, largura: number, comprido: number): { readonly contorno: Ponto[]; readonly raiz: Ponto; readonly ponta: Ponto; readonly caixa: readonly Ponto[] } {
  const l = Math.hypot(rumo[0], rumo[1]) || 1
  const [ux, uy] = [rumo[0] / l, rumo[1] / l]
  const ao = ([x, y]: Ponto): number => (x - de[0]) * ux + (y - de[1]) * uy
  const lado = ([x, y]: Ponto): number => (x - de[0]) * -uy + (y - de[1]) * ux
  const meia = largura / 2
  const naFaixa = contorno.map((p) => Math.abs(lado(p)) < meia && ao(p) > 0)
  /** Onde a costa cruza a linha a `t` casas do eixo do cais, do lado de fora. */
  const cruza = (t: number): number => Math.max(0, ...contorno.flatMap((p, i) => {
    const q = contorno[(i + 1) % contorno.length]
    const [a, b] = [lado(p) - t, lado(q) - t]
    return a > 0 === b > 0 ? [] : [ao(p) + ((ao(q) - ao(p)) * a) / (a - b)]
  }))
  const costa = Math.max(...contorno.filter((_, i) => naFaixa[i]).map(ao), cruza(0))
  const em = (d: number, t: number): Ponto => [Math.round((de[0] + ux * d - uy * t) * 100) / 100, Math.round((de[1] + uy * d + ux * t) * 100) / 100]
  const fim = costa + comprido
  // No sentido do relógio, quem anda pela costa com o mar à esquerda passa do lado negativo para o positivo.
  const canto = [em(cruza(-meia) - 0.1, -meia), em(fim, -meia), em(fim, meia), em(cruza(meia) - 0.1, meia)]
  const n = contorno.length
  const primeiro = naFaixa.findIndex((v, i) => v && !naFaixa[(i + n - 1) % n])
  const novo: Ponto[] = []
  if (primeiro < 0) {
    const corte = contorno.findIndex((p, i) => {
      const q = contorno[(i + 1) % n]
      return lado(p) < 0 && lado(q) >= 0 && ao(p) > 0
    })
    contorno.forEach((p, i) => {
      novo.push(p)
      if (i === corte) novo.push(...canto)
    })
  } else {
    for (let k = 0; k < n; k += 1) {
      const i = (primeiro + k) % n
      if (k === 0) novo.push(...canto)
      if (!naFaixa[i]) novo.push(contorno[i])
    }
  }
  return { contorno: novo, raiz: em(costa - 1.5, 0), ponta: em(fim - 1.2, 0), caixa: [em(costa - 1.6, meia), em(fim, meia), em(fim, -meia), em(costa - 1.6, -meia)] }
}

/** A praia e a grama da terra. Em terra firme, só um gramado que some no chão do mapa. */
export function porTerra(o: Obra, contorno: readonly Ponto[], noMar: boolean, { chao = 'grama-calma', praia = 'areia', faixa = 1.8 }: { readonly chao?: string; readonly praia?: string; readonly faixa?: number } = {}): void {
  if (!noMar) return o.canteiro(comFolga(contorno, -0.6), chao, 1.2)
  o.terraFirme(contorno)
  // A praia passa da costa: a água a cobre, e não sobra vão entre as duas.
  o.canteiro(comFolga(contorno, 1), praia, 0)
  o.canteiro(comFolga(contorno, -faixa), chao, 0.9)
}

/** O chão do cais, com um bote e uma boia ao lado dele. */
export function porCais(o: Obra, { caixa, ponta, raiz }: Pick<ReturnType<typeof comCais>, 'caixa' | 'ponta' | 'raiz'>, material: 'conves-de-navio-cinzento' | 'concreto-do-cais', bote = true): void {
  o.canteiro(caixa, material, 0)
  const meia = longe(caixa[0], caixa[3]) / 2
  o.caminho(Math.max(0.8, meia - 0.7), null, [raiz, ponta])
  o.visita(ponta)
  const [dx, dy] = [(ponta[0] - raiz[0]) / (longe(raiz, ponta) || 1), (ponta[1] - raiz[1]) / (longe(raiz, ponta) || 1)]
  const naAgua = (d: number, t: number): Ponto => [ponta[0] - dx * d - dy * t, ponta[1] - dy * d + dx * t]
  const cabeNaAgua = (p: Ponto): boolean => p[0] > 2 && p[1] > 2 && p[0] < o.largura - 2 && p[1] < o.altura - 2 && !o.naTerra(p)
  const lado = o.sorte() < 0.5 ? 1 : -1
  const doBote = naAgua(2.4, (meia + 1.3) * lado)
  if (bote && cabeNaAgua(doBote)) o.peca('bote', doBote, { giro: girado(apontarPara(raiz, ponta) + o.torto(0, 6)) })
  const daBoia = naAgua(-2, (meia + 3) * -lado)
  if (cabeNaAgua(daBoia)) o.peca('boiaDeSinal', daBoia)
  const deAmarrar = naAgua(4.6, (meia + 3.4) * -lado)
  if (cabeNaAgua(deAmarrar)) o.peca('boiaDeAmarrar', deAmarrar)
  // Na beira do cais: o que se carrega e descarrega.
  const naBeira = (d: number, t: number): Ponto => naAgua(d, t)
  if (meia > 1.5) {
    for (const [tipo, d, t] of [['cordasEnroladas', 0.4, meia - 0.7], ['caixa', 3.2, -(meia - 0.7)], ['barril', 4.2, -(meia - 0.7)]] as const) o.perto(tipo, naBeira(d, t * lado), { giro: o.torto(0, 20), folga: 0.05 }, 0.5)
  }
}

/** O pátio: o disco com o emblema e a faixa pintada que vem do portão. */
export function porPatio(o: Obra, em: Ponto, raio: number, portao: Ponto): void {
  o.largo(em, raio, 'laje-de-base', 0)
  // A faixa desce do pátio ao portão: em pé até a altura dele e deitada no fim.
  const meia = 0.25
  const faixa = (x0: number, y0: number, x1: number, y1: number, material: string): void => o.canteiro([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], material, 0)
  if (portao[1] - em[1] > raio) faixa(em[0] - meia, em[1] + raio * 0.5, em[0] + meia, portao[1] - 2, 'laje-de-base-faixa-azul-em-pe')
  if (Math.abs(portao[0] - em[0]) > 1) faixa(Math.min(em[0], portao[0]) - meia, portao[1] - 2.25, Math.max(em[0], portao[0]) + meia, portao[1] - 1.75, 'laje-de-base-faixa-azul')
  o.peca('circuloDePouso', em, { lados: [raio * 1.7, raio * 1.7] })
  o.caminho(1.3, null, [portao, [em[0], Math.min(portao[1], em[1] + raio)]])
  o.visita(em)
}

/** Põe os prédios pedidos, os que mais precisam de lugar primeiro. */
const ORDEM: readonly PredioDaBase[] = ['comando', 'hangar', 'refeitorio', 'prisao', 'alojamento', 'enfermaria', 'oficina', 'almirante', 'arsenal', 'radio', 'paiol', 'casa']
export function porPredios(o: Obra, pedidos: Readonly<Partial<Record<PredioDaBase, number>>>, onde: OndePor, vezes: VezDosPredios = new Map()): void {
  const maior = Math.max(0, ...Object.values(pedidos))
  // Um de cada por volta: com pouco espaço, falta o segundo alojamento, e não a enfermaria.
  for (let volta = 0; volta < maior; volta += 1) for (const tipo of ORDEM) if ((pedidos[tipo] ?? 0) > volta) porPredio(o, tipo, onde, vezes)
}

/** Longe do que não combina: a pólvora de quem dorme, a prisão do portão. */
export const notaDosVizinhos = (o: Obra, portao: Ponto) => (em: Ponto, tipo: PredioDaBase): number => {
  const perto = (qual: PredioDaBase): number => Math.min(...o.predios.filter((p) => p.tipo === qual).map((p) => longe([(p.de[0] + p.ate[0]) / 2, (p.de[1] + p.ate[1]) / 2], em)), 99)
  if (tipo === 'paiol') return perto('alojamento') < 20 ? 4 : 0
  if (tipo === 'alojamento') return perto('paiol') < 20 ? 4 : perto('alojamento') < 15 ? 1.5 : 0
  if (tipo === 'prisao') return Math.max(0, 5 - longe(em, portao) / 6)
  return tipo === 'refeitorio' ? Math.min(3, perto('alojamento') / 12) : 0
}

interface Enfeite {
  readonly tipo: TipoMobilia
  readonly quantos: number
  readonly jeito?: JeitoDoObjeto
  /** Encostado no muro, com as costas para ele. */
  readonly noMuro?: true
  /** Virado para o pátio. */
  readonly deFrente?: true
}
const e = (tipo: TipoMobilia, quantos: number, mais: Omit<Enfeite, 'tipo' | 'quantos'> = {}): Enfeite => ({ tipo, quantos, ...mais })

/** O que enche o pátio: do maior para o menor, cada um onde couber, longe do próximo igual. */
export function enfeitar(o: Obra, area: readonly Ponto[], patio: Ponto, lista: readonly Enfeite[], dentro: (p: Ponto) => boolean = () => true): void {
  const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  for (const { tipo, quantos, jeito, noMuro, deFrente } of lista) {
    const feitos: Ponto[] = []
    const [w, h] = jeito?.lados ?? o.tamanho(tipo, jeito?.versao)
    const alto = Math.max(w, h)
    for (let t = 0; t < quantos * 50 && feitos.length < quantos; t += 1) {
      const p: Ponto = [o.entre(x0, x1), o.entre(y0, y1)]
      if (!dentroDoContorno(area, p[0], p[1]) || !dentro(p)) continue
      const beira = daBeira(area, p)
      if (beira < alto / 2 + 0.7 || (noMuro === true && beira > alto / 2 + 2.6) || feitos.some((f) => longe(f, p) < Math.max(5, alto * 1.6))) continue
      const giro = jeito?.giro ?? (deFrente === true || noMuro === true ? deFrentePara(p, patio) + o.torto(0, 6) : o.torto(0, 24))
      if (!o.cabe(tipo, p, { folga: 0.6, ...jeito, giro })) continue
      o.peca(tipo, p, { ...jeito, giro })
      feitos.push(p)
    }
  }
}

/** As cargas soltas perto dos prédios: caixa, barril, corda, aos dois e três, nunca iguais. */
export function cargas(o: Obra, area: readonly Ponto[], quantas: number): void {
  const dePilha: readonly TipoMobilia[] = ['pilhaDeCaixas', 'pilhaTortaDeCaixotes', 'barrisEmDuasCamadas', 'paletesDeMadeira', 'sacosEmPilha']
  const soltas: readonly TipoMobilia[] = ['caixa', 'barril', 'caixaReforcada', 'cordasEnroladas', 'barril', 'caixoteAberto', 'fardoAmarrado']
  for (let t = 0, feitas = 0; t < quantas * 10 && feitas < quantas && o.predios.length > 0; t += 1) {
    const p = o.escolhe(o.predios)
    if (p.andar !== undefined) continue
    const [lado, k] = [Math.floor(o.sorte() * 4), o.sorte()]
    const em: Ponto = lado % 2 === 0 ? [p.de[0] + (p.ate[0] - p.de[0]) * k, lado === 0 ? p.de[1] - 1.3 : p.ate[1] + 1.3] : [lado === 1 ? p.de[0] - 1.3 : p.ate[0] + 1.3, p.de[1] + (p.ate[1] - p.de[1]) * k]
    if (!dentroDoContorno(area, em[0], em[1])) continue
    const maior = o.perto(o.escolhe(dePilha), em, { giro: o.torto(0, 9), folga: 0.2 }, 0.6)
    if (maior === null) continue
    feitas += 1
    o.vezes(1 + Math.floor(o.sorte() * 3), () => void o.perto(o.escolhe(soltas), [maior[0] + o.torto(0, 1.6), maior[1] + o.torto(0, 1.6)], { giro: o.torto(0, 40), folga: 0.08 }, 1))
  }
}

export const ENFEITES_DO_PATIO = {
  mastro: e('mastroComBandeiraDaMarinha', 1),
  altoFalantes: e('posteDeAltoFalantes', 2, { deFrente: true }),
  holofotes: (n: number): Enfeite => e('holofoteDeVigia', n, { noMuro: true, jeito: { versao: 'noTripe' } }),
  canteiros: (n: number): Enfeite => e('laranjeiraEmCanteiro', n),
  bancos: (n: number): Enfeite => e('bancoDePraca', n, { deFrente: true }),
  estatua: e('estatuaDoAlmirante', 1, { deFrente: true, jeito: { folga: 1.4 } }),
  treino: e('obstaculosDeTreino', 1, { noMuro: true, jeito: { folga: 1 } }),
  arquibancada: e('arquibancadaDeFormatura', 1, { deFrente: true, jeito: { folga: 1 } }),
  gerador: e('geradorDeFora', 1, { noMuro: true, jeito: { versao: 'ligado' } }),
  antena: e('antenaMastro', 1, { jeito: { versao: 'comPratos' } }),
  hastes: e('torreDeHastes', 1, { jeito: { versao: 'inteira', folga: 1 } }),
  radar: e('antenaGiratoria', 1, { jeito: { versao: 'pequena', folga: 0.8 } }),
  sinais: e('mastroDeSinais', 1, { jeito: { versao: 'comBandeiras', folga: 0.8 } }),
  sacos: (n: number): Enfeite => e('sacosDeAreia', n, { jeito: { versao: 'emCurva' } }),
  tanque: e('tanqueDeCombustivel', 1, { noMuro: true }),
  caixaDAgua: e('caixaDAguaElevada', 1, { noMuro: true, jeito: { folga: 0.8 } }),
  morteiros: (n: number): Enfeite => e('pilhaDeBalasDeCanhao', n, { jeito: { versao: 'noBerco' } }),
  sirene: e('sireneDeAlarme', 1, { deFrente: true }),
  sino: e('sinoNoSuporte', 1, { deFrente: true, jeito: { versao: 'deAlarme' } }),
  alvos: (n: number): Enfeite => e('alvoDeArcoEFlecha', n, { noMuro: true, jeito: { versao: 'deTiro' } }),
  comando: e('torreDeComando', 1, { deFrente: true, jeito: { versao: 'nova', folga: 1.2 } }),
} as const // as const: cada um tem a forma dele

const PALMEIRAS = ['palmeira-de-cima', 'palmeira-de-cima-larga', 'palmeira-de-cima-petroleo'] as const // as const: ids fixos
const COPAS = ['copa-redonda', 'copa-redonda-oliva', 'copa-grande', 'copa-redonda-meia-luz', 'copa-aberta'] as const // as const: ids fixos
const MOITAS = ['moita-densa', 'moita-em-roseta', 'moita-densa-comprida', 'touceira-de-capim-tripla', 'moita-em-roseta-trio', 'ilha-de-mato'] as const // as const: ids fixos
const ROCHAS = ['rochedo-facetado', 'pedra-grande', 'rochedo-facetado-ardosia', 'pedra-grande-gasta', 'pedra-de-margem'] as const // as const: ids fixos

/** As pedras na beira do mar, em grupos de tamanhos diferentes, com vãos entre eles. */
export function pedrasDaCosta(o: Obra, costa: readonly Ponto[], quantas: number): void {
  for (let t = 0, feitas = 0; t < quantas * 6 && feitas < quantas; t += 1) {
    const k = Math.floor(o.sorte() * costa.length)
    const [x, y] = costa[k]
    const maior = o.entre(1.8, 3.4)
    if (!o.carimbo(o.escolhe(ROCHAS), [x + o.torto(0, 0.8), y + o.torto(0, 0.8)], maior, { giro: o.entre(0, 360) })) continue
    feitas += 1
    o.vezes(1 + Math.floor(o.sorte() * 2), () => void o.carimbo(o.escolhe(ROCHAS), [x + o.torto(0, maior), y + o.torto(0, maior)], maior * o.entre(0.35, 0.6), { giro: o.entre(0, 360) }))
  }
}

/** O verde do lado de fora do muro: palmeiras perto do mar, moitas e copas em grupos. `serve` = onde pode crescer. */
export function verdeEmVolta(o: Obra, area: readonly Ponto[], quantos: number, serve: (p: Ponto) => boolean, mata = 0.35): void {
  const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  for (let t = 0, feitos = 0; t < quantos * 14 && feitos < quantos; t += 1) {
    const p: Ponto = [o.entre(x0, x1), o.entre(y0, y1)]
    if (!dentroDoContorno(area, p[0], p[1]) || !serve(p)) continue
    const naPraia = daBeira(area, p) < 4
    const deCopa = !naPraia && o.sorte() < mata
    const ok = deCopa ? o.carimbo(o.escolhe(COPAS), p, o.entre(2.6, 4.4), { giro: o.entre(0, 360) }) : naPraia || o.sorte() < 0.3 ? o.carimbo(o.escolhe(PALMEIRAS), p, o.entre(2.6, 3.8), { giro: o.entre(0, 360) }) : o.carimbo(o.escolhe(MOITAS), p, o.entre(1.3, 2.4), { giro: o.entre(0, 360) })
    if (!ok) continue
    feitos += 1
    o.vezes(Math.floor(o.sorte() * 3), () => {
      const q: Ponto = [p[0] + o.torto(0, 2.4), p[1] + o.torto(0, 2.4)]
      if (serve(q)) o.carimbo(o.escolhe(deCopa ? COPAS : MOITAS), q, deCopa ? o.entre(1.8, 3) : o.entre(1, 1.7), { giro: o.entre(0, 360) })
    })
  }
}

/** A doca seca com a boca no mar: a ponta do cais dela é a comporta. `k` = o quanto ela é maior que a de fábrica. */
export const LADOS_DA_DOCA: Ponto = [13, 5.4]
export function porDoca(o: Obra, { ponta, raiz }: Pick<ReturnType<typeof comCais>, 'ponta' | 'raiz'>, k: number, versao: 'comNavio' | 'vazia' | 'alagada'): Ponto {
  const lados: Ponto = [LADOS_DA_DOCA[0] * k, LADOS_DA_DOCA[1] * k]
  const em = andando(ponta, raiz, lados[0] / 2 - 1.3)
  o.peca('docaSeca', em, { giro: apontarPara(raiz, ponta), lados, versao })
  // Em volta da cova se anda, e os guindastes ficam na beira dela, com o braço para o navio.
  const [dx, dy] = [(ponta[0] - raiz[0]) / (longe(raiz, ponta) || 1), (ponta[1] - raiz[1]) / (longe(raiz, ponta) || 1)]
  const aoLado = (d: number, t: number): Ponto => [em[0] - dx * d - dy * t, em[1] - dy * d + dx * t]
  for (const [d, lado] of [[lados[0] * 0.24, 1], [-lados[0] * 0.12, -1]] as const) {
    const g = aoLado(d, (lados[1] / 2 + 2.4) * lado)
    o.perto('guindasteDeCais', g, { giro: apontarPara(g, aoLado(d, 0)), versao: o.escolhe(['parado', 'comCarga']), folga: 0.1 }, 2)
  }
  return em
}

/** A gente do pátio, do cais e das salas: o peso reparte a guarnição. */
export function guarnicao(o: Obra, areas: readonly { readonly area: readonly Ponto[]; readonly peso: number; readonly fazer: 'passeia' | 'trabalha' | 'assiste'; readonly nome: string }[]): void {
  for (const { area, peso, fazer, nome } of areas) {
    const casas = o.casasLivres(area, 0.6)
    if (casas.length > 5) o.gente({ onde: { casas }, peso, fazer, nome })
  }
  const NAS_SALAS: Readonly<Partial<Record<PredioDaBase, number>>> = { refeitorio: 2, alojamento: 1, comando: 1, oficina: 1, hangar: 1, prisao: 0.5, enfermaria: 0.5 }
  o.predios.forEach((p, i) => {
    const peso = p.tipo === 'torre' ? 0 : NAS_SALAS[p.tipo] ?? 0
    if (peso > 0) o.gente({ onde: { predio: i }, peso, fazer: p.tipo === 'refeitorio' || p.tipo === 'alojamento' ? 'passeia' : 'trabalha', nome: p.nome })
  })
}
export const volta = ([x, y]: Ponto, r: number, ry = r): Ponto[] => Array.from({ length: 16 }, (_, i): Ponto => [x + Math.cos((i / 16) * Math.PI * 2) * r, y + Math.sin((i / 16) * Math.PI * 2) * ry])
