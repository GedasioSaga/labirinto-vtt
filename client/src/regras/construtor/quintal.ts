/**
 * O QUINTAL QUE O CONSTRUTOR FAZ: a praça, a plantação e a planta que o mestre desenhou, e os fundos de cada casa que nasceu nele. Vira
 * peça do quintal da cidade, e por isso a jogadora recebe só a que já viu. Cada enfeite nasce da semente da casa, nunca de uma fila: a
 * mesma casa tem o mesmo quintal para sempre. As medidas são as do protótipo aprovado. Puro.
 */
import type { CasaLeve, CidadeDoMapa } from '../../types/mapa/cidade'
import { gravarQuintal, PECAS_DO_QUINTAL, type NomeDaPecaDoQuintal, type PecaDoQuintal } from '../cidade/blocoDoQuintal'
import { caixaDosPontos, caixasSeTocam, comprimento, curto, medirLinha, sorte, type Caixa, type Ponto } from '../cidade/contas'
import { N } from '../cidade/modelos'
import { CHAOS_DO_RETALHO, emRetalhos, type ChaoDoRetalho } from '../cidade/retalho'
import { ZONAS } from './catalogo'
import { temSoDele, type ConstrutorNoMapa } from './guardado'
import { distanciaAoContorno } from './indice'
import type { Area, Casa, Planta } from './tipos'

type CasaComQuintal = Pick<Casa, 'id' | 'x' | 'y' | 'giro' | 'w' | 'd' | 'q' | 'uso' | 'semente' | 'verde' | 'solta' | 'caminho'> & { readonly cal: boolean; readonly laje: boolean }
type PlantaNoLugar = Pick<Planta, 'peca' | 'x' | 'y' | 'giro' | 'tam'>

/** O que a conta da cidade leva do Construtor: só o que se desenha. */
export interface DoConstrutor {
  /** Os bairros que nasceram nele: o quintal das casas é daqui, e não o de `quintalDoBairro`. */
  readonly bairros: readonly number[]
  readonly casas: readonly CasaComQuintal[]
  readonly areas: readonly Area[]
  readonly plantas: readonly PlantaNoLugar[]
}

const prontos = new WeakMap<ConstrutorNoMapa, DoConstrutor>()
export function doConstrutor(c: ConstrutorNoMapa): DoConstrutor {
  let pronto = prontos.get(c)
  if (pronto === undefined) {
    pronto = separar(c)
    prontos.set(c, pronto)
  }
  return pronto
}
function separar({ dados: { tabelas: t }, elo }: ConstrutorNoMapa): DoConstrutor {
  const doMapa = new Set(elo.pracas.map(([area]) => area))
  const nascidos = new Set(elo.nascidos)
  const daqui = new Set(t.zonas.filter((z) => z.p === undefined || nascidos.has(z.id)).map((z) => z.id))
  return {
    bairros: elo.nascidos, areas: t.areas.filter((a) => !doMapa.has(a.id)), plantas: t.plantas.map(({ peca, x, y, giro, tam }) => ({ peca, x, y, giro, tam })),
    casas: t.casas.filter((c) => daqui.has(c.zona)).map(({ id, x, y, giro, w, d, q, uso, semente, verde, solta, caminho, telhado }) => ({
      id, x, y, giro, w, d, q, uso, semente, cal: telhado.material === 'cal', laje: telhado.forma === 'laje', ...(verde === undefined ? {} : { verde }), ...(solta === undefined ? {} : { solta }), ...(caminho === undefined ? {} : { caminho }),
    })),
  }
}

/** O que sobra da cidade quando outra ferramenta tira tudo o que o mapa sabe dela. `null` = nada. */
export function soOConstrutor(cidade: CidadeDoMapa | undefined): CidadeDoMapa | null {
  const construtor = cidade?.construtor
  if (cidade === undefined || construtor === undefined || !temSoDele(construtor)) return null
  return { grade: cidade.grade, proximo: cidade.proximo, bairros: [], casas: [], quintal: gravarQuintal(quintalDoConstrutor(doConstrutor(construtor), [])), construtor, ...(cidade.tirado === undefined ? {} : { tirado: cidade.tirado }) }
}

const PERTO_DA_CASA = 12
const PERTO_DA_PLANTA = 4
/** `casas` = as que estão no mapa: a que outra ferramenta moveu ou tirou fica sem o quintal de antes. */
export function quintalDoConstrutor({ casas, areas, plantas }: DoConstrutor, noMapa: readonly CasaLeve[], onde?: Caixa): PecaDoQuintal[] {
  const pecas: PecaDoQuintal[] = []
  const perto = (caixa: Caixa): boolean => onde === undefined || caixasSeTocam(caixa, onde)
  const lugares = new Map(noMapa.map((c) => [c[N], c]))
  for (const a of areas) if (perto(caixaDosPontos(a.p, 2))) daArea(a, pecas)
  for (const c of casas) {
    const tupla = lugares.get(c.id)
    if (tupla === undefined || tupla[1] !== c.x || tupla[2] !== c.y || tupla[3] !== c.giro) continue
    if (perto([c.x - PERTO_DA_CASA, c.y - PERTO_DA_CASA, c.x + PERTO_DA_CASA, c.y + PERTO_DA_CASA])) daCasa(c, pecas)
  }
  for (const p of plantas) if (perto([p.x - PERTO_DA_PLANTA, p.y - PERTO_DA_PLANTA, p.x + PERTO_DA_PLANTA, p.y + PERTO_DA_PLANTA])) por(pecas, p.peca, [p.x, p.y], p.giro, p.tam)
  return pecas
}

// ---------------------------------------------------------------- uma peça

/** As que o catálogo chama por um nome e o quintal do mapa, por outro. */
const NOME_NO_MAPA: Readonly<Record<string, NomeDaPecaDoQuintal>> = { rochedo0: 'rochedo', torre: 'torreEmRuina' }
const ehPeca = (nome: string): nome is NomeDaPecaDoQuintal => PECAS_DO_QUINTAL.some((p) => p === nome)
/** O byte do tamanho não passa disto. */
export const MAIOR_TAMANHO = 2.5
/** `null` = o pintor da cidade não tem essa peça. */
export const nomeNoMapa = (nome: string): NomeDaPecaDoQuintal | null => (ehPeca(nome) ? nome : Object.hasOwn(NOME_NO_MAPA, nome) ? NOME_NO_MAPA[nome] : null)
function por(pecas: PecaDoQuintal[], nome: string, [x, y]: Ponto, giro = 0, tam = 1): void {
  const peca = nomeNoMapa(nome)
  if (peca !== null) pecas.push({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro, tam: Math.min(MAIOR_TAMANHO, tam) })
}
/** O byte do comprimento não passa de 12,75 casas. */
const MAIOR_MURETA = 12
function mureta(pecas: PecaDoQuintal[], a: Ponto, b: Ponto, sebe: boolean): void {
  const comp = comprimento(b[0] - a[0], b[1] - a[1])
  const n = Math.max(1, Math.ceil(comp / MAIOR_MURETA))
  for (let k = 0; k < n; k += 1) {
    const no = (k + 0.5) / n
    pecas.push({ tipo: 'mureta', x: curto(a[0] + (b[0] - a[0]) * no), y: curto(a[1] + (b[1] - a[1]) * no), giro: Math.atan2(b[1] - a[1], b[0] - a[0]), comp: comp / n, sebe })
  }
}

// ---------------------------------------------------------------- a casa

const COPAS = ['copa0', 'copa1', 'copa2', 'copa3', 'laranjeira']
const MOITAS = ['moita0', 'moita1', 'moita2']
const MENOR_QUINTAL = 1.6
const LARGURA_DO_CAMINHO = 1

/** O lugar de cada enfeite se mede da casa: `u` para a direita dela, `v` da fachada para trás. */
type NaCasa = (u: number, v: number) => Ponto
type Sorteio = (k: number) => number

function daCasa(c: CasaComQuintal, pecas: PecaDoQuintal[]): void {
  const q: Sorteio = (k) => sorte(c.semente, 41, k)
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  const em: NaCasa = (u, v) => [c.x + u * co + v * si, c.y + u * si - v * co]
  if (c.caminho !== undefined && c.caminho !== null) caminhoDeTerra(c.caminho, pecas)
  if (c.q > MENOR_QUINTAL) fundos(c, em, q, pecas)
  if (c.caminho === undefined || c.caminho === null) if (c.solta !== true) naFrente(c, em, q, pecas)
}

function caminhoDeTerra(linha: readonly Ponto[], pecas: PecaDoQuintal[]): void {
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    if (l === 0) continue
    const [nx, ny] = [(-(b[1] - a[1]) / l) * (LARGURA_DO_CAMINHO / 2), ((b[0] - a[0]) / l) * (LARGURA_DO_CAMINHO / 2)]
    pecas.push(...emRetalhos([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], 'terra', 0, [false, k < linha.length - 1, false, k > 1]))
  }
}

/** O `jeito` de `puxado` que pinta tabuinha, telha e palha em duas águas (`TELHAS_DO_PUXADO`, em `texturas/cidade/pintor.ts`). */
const JEITOS_DO_PUXADO = [4, 2, 7]
function fundos(c: CasaComQuintal, em: NaCasa, q: Sorteio, pecas: PecaDoQuintal[]): void {
  const { w, d, q: fundo, uso } = c
  const meia = w / 2
  const atras = (v: number): number => d / 2 + v
  const deitada = Math.abs(Math.round((c.giro / Math.PI) * 2) % 2) === 1 ? '90' : '0'
  const lado = q(21) < 0.5 ? -1 : 1
  if (fundo > 2.4 && uso !== 'templo' && q(20) < (uso === 'nobre' ? 0.2 : 0.5) && !c.laje) {
    const [frente, comprido] = [1.8 + q(22) * Math.min(1.8, w * 0.3), 1.5 + q(23) * 0.6]
    const [x, y] = em(lado * (meia - frente / 2 - 0.1), atras(comprido / 2))
    const comum = { x: curto(x), y: curto(y), giro: c.giro, frente, fundo: comprido }
    pecas.push(c.cal ? { tipo: 'anexo', ...comum, jeito: Math.floor(q(24) * 1000) } : { tipo: 'puxado', ...comum, jeito: JEITOS_DO_PUXADO[Math.floor(q(24) * JEITOS_DO_PUXADO.length)] })
  }
  if (uso === 'nobre' || uso === 'templo') {
    // Jardim de verdade: sebe em volta e árvores em pares.
    const quinas = [em(-meia, atras(0.4)), em(-meia, atras(fundo)), em(meia, atras(fundo)), em(meia, atras(0.4))]
    for (let k = 1; k < quinas.length; k += 1) mureta(pecas, quinas[k - 1], quinas[k], true)
    for (const u of [-0.62, 0.62]) por(pecas, COPAS[Math.floor(q(25) * 4)], em(u * meia, atras(fundo * 0.58)), q(26) * 6, 0.8)
    if (fundo > 4) por(pecas, uso === 'templo' ? 'estatua' : q(27) < 0.5 ? 'poco' : 'laranjeira', em(0, atras(fundo * 0.55)), 0, 0.9)
    return
  }
  if (uso === 'oficina' || uso === 'porto') {
    const carga = uso === 'porto' ? ['caixas', 'sacos', 'cordas', 'barrilDePeixe'] : [`troncos${deitada}`, 'barril', 'caixas', 'carroca']
    for (let k = 0; k < Math.min(3, Math.floor(w / 3)); k += 1) if (q(30 + k) < 0.75) por(pecas, carga[Math.floor(q(33 + k) * carga.length)], em((q(36 + k) - 0.5) * w * 0.7, atras(1.4 + q(39 + k) * Math.max(0.2, fundo - 2.6))), 0, 0.9)
    return
  }
  const livre = -lado
  if (c.laje) {
    if (q(28) < 0.6) por(pecas, COPAS[Math.floor(q(25) * 4)], em(livre * meia * 0.5, atras(fundo * 0.6)), q(26) * 6, 0.7)
    return
  }
  const coisa = q(29)
  const aqui = em(livre * meia * 0.42, atras(1.3 + q(31) * Math.max(0, fundo - 2.8)))
  if (coisa < 0.34) por(pecas, `horta${deitada}`, aqui, 0, 0.92)
  else if (coisa < 0.5) por(pecas, `varal${deitada}`, aqui, 0, 0.92)
  else if (coisa < 0.6) por(pecas, `galinheiro${deitada}`, aqui, 0, 0.85)
  else if (coisa < 0.68) por(pecas, 'barril', aqui)
  const verde = c.verde ?? ZONAS[uso].verde
  if (fundo > 2.6 && q(32) < verde) por(pecas, COPAS[Math.floor(q(33) * COPAS.length)], em(lado * meia * 0.45, atras(fundo - 1.2)), q(34) * 6, 0.62 + q(35) * 0.3)
  if (q(37) < verde * 0.7) por(pecas, MOITAS[Math.floor(q(38) * 3)], em(livre * meia * 0.86, atras(fundo - 0.6)), q(39) * 6, 0.8)
  // Muro só de um lado: o do vizinho é dele, e dois encostados viram listra.
  if (fundo > 3 && q(40) < 0.6) mureta(pecas, em(meia + 0.4, atras(0.2)), em(meia + 0.4, atras(fundo - 0.2)), q(41) < 0.45)
}

function naFrente({ w, d, uso, giro, semente }: CasaComQuintal, em: NaCasa, q: Sorteio, pecas: PecaDoQuintal[]): void {
  const frente = -d / 2
  const moita = MOITAS[Math.abs(Math.floor(semente)) % 3]
  const carga = (nomes: readonly string[]): string => nomes[Math.floor(q(53) * nomes.length)]
  if (uso === 'comercio') {
    if (q(50) < 0.55) por(pecas, q(51) < 0.5 ? 'barraca0' : 'barraca1', em((q(52) - 0.5) * w * 0.5, frente - 0.6), giro, 0.62)
    else if (q(50) < 0.85) por(pecas, carga(['barril', 'caixas', 'sacos']), em((q(52) - 0.5) * w * 0.7, frente - 0.5), 0, 0.62)
  } else if (uso === 'porto' && q(50) < 0.7) por(pecas, carga(['caixas', 'sacos', 'barril']), em((q(52) - 0.5) * w * 0.7, frente - 0.7), 0, 0.7)
  else if (uso === 'nobre' || uso === 'templo') {
    for (const u of [-0.7, 0.7]) por(pecas, moita, em((u * w) / 2, frente - 0.9), q(54) * 6, 0.9)
  } else if (uso === 'simples' && q(50) < 0.3) por(pecas, moita, em((q(52) < 0.5 ? -0.4 : 0.4) * w, frente - 0.2), q(54) * 6, 0.55)
}

// ---------------------------------------------------------------- a praça e a plantação

const ehLavoura = (nome: string | undefined): nome is ChaoDoRetalho => CHAOS_DO_RETALHO.some((c) => c === nome)
const PASSO_DA_CERCA = 4

function daArea(a: Area, pecas: PecaDoQuintal[]): void {
  const q = (...k: readonly number[]): number => sorte(a.semente, 61, ...k)
  const beira = medirLinha([...a.p, a.p[0]])
  if (a.tipo === 'plantacao') {
    pecas.push(...emRetalhos(a.p, ehLavoura(a.lavoura) ? a.lavoura : 'trigo', a.giro ?? 0))
    if (a.cerca !== true) return
    const n = Math.max(3, Math.round(beira.total / PASSO_DA_CERCA))
    // Uma porteira e alguns vãos: cerca fechada inteira parece moldura.
    for (let k = 1; k < n; k += 1) if (q(k) >= 0.16) mureta(pecas, beira.em((k / n) * beira.total), beira.em(((k + 1) / n) * beira.total), q(k, 2) < 0.7)
    return
  }
  pecas.push(...emRetalhos(a.p, 'praca'))
  const meio = miolo(a.p)
  const cabe = -distanciaAoContorno(a.p, meio[0], meio[1])
  if (a.meio !== undefined && a.meio !== 'nada' && cabe > 2) por(pecas, a.meio, meio, 0, Math.min(1.25, a.meio === 'chafariz' ? cabe / 5.5 : cabe / 3.4))
  const roda = (recuo: number, cada: number, f: (k: number, p: Ponto, giro: number) => void): void => {
    const n = Math.floor(beira.total / cada)
    for (let k = 0; k < n; k += 1) {
      const [x, y] = beira.em(((k + 0.5) / n) * beira.total)
      const l = comprimento(meio[0] - x, meio[1] - y) || 1
      const p: Ponto = [x + ((meio[0] - x) / l) * recuo, y + ((meio[1] - y) / l) * recuo]
      if (distanciaAoContorno(a.p, p[0], p[1]) < -recuo * 0.6 && comprimento(p[0] - meio[0], p[1] - meio[1]) > 3.4) f(k, p, Math.atan2(meio[1] - y, meio[0] - x) - Math.PI / 2)
    }
  }
  if (a.arvores === true) roda(1.6, 7.5, (k, p) => por(pecas, k % 3 === 0 ? 'copa3' : 'laranjeira', p, 0, 0.85))
  if (a.barracas === true && cabe > 5) roda(4.6, 6.2, (k, p, giro) => { if (q(k, 7) < 0.62) por(pecas, q(k, 8) < 0.5 ? 'barraca0' : 'barraca1', p, giro, 0.9) })
}

/** O ponto de dentro mais longe da beira, entre alguns: o meio da caixa cai fora de uma praça em L. */
function miolo(p: readonly Ponto[]): Ponto {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  let melhor: Ponto = [(x0 + x1) / 2, (y0 + y1) / 2]
  let fundo = distanciaAoContorno(p, melhor[0], melhor[1]) - 0.5
  for (let i = 1; i < 8; i += 1) {
    for (let j = 1; j < 8; j += 1) {
      const v: Ponto = [x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * j) / 8]
      const d = distanciaAoContorno(p, v[0], v[1])
      if (d < fundo) [melhor, fundo] = [v, d]
    }
  }
  return [curto(melhor[0]), curto(melhor[1])]
}
