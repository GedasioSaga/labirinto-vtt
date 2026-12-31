import { papelDaParede } from '../../lib/caminhamento/malha'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Wall } from '../../types/map'

/*
 * O ESPAÇO FECHADO POR PAREDES (População usa os cômodos, 26/12/2026): "sala feita só de paredes também é cômodo". As
 * paredes do piso viram uma grade de meia casa com a marca de onde o passo é barrado, e a enchente a partir de um ponto
 * diz se ele está fechado e que casinhas são dele. Toda parede que barra o passo cerca: a porta (aberta ou fechada) e a
 * janela inclusive. A casa é o cômodo mais os que se ligam a ele por porta sem passar pela rua.
 *
 * Mais barato que o balde de tinta (`lib/baldeDeTinta.ts`), que devolve o contorno: aqui a grade é montada uma vez por
 * piso e cada enchente é só conta de inteiros, para a cidade de cem casas caber num clique.
 */

/** Meias casas por casa da grade: parede em casa inteira ou meia casa nunca cai em cima de um centro. */
const PARTES = 2
/** A ponta da parede cresce isto, em casas: a fresta de desenho entre duas paredes não abre a casa. */
const FOLGA_DA_PONTA = 0.04
/**
 * Quanto a parede anda para a direita antes da conta, em casinhas. A de 45 graus encaixada na grade passa pelo meio exato
 * das casinhas, e cada meio em cima dela ligava os dois lados: a sala se lia como rua.
 */
const DESEMPATE = 1e-6
/** Um cômodo maior que isto, em casas da grade, não é casa: é praça murada ou caverna. */
export const MAIOR_COMODO_CASAS = 400
/** A casa inteira (cômodos ligados por porta) até isto; maior que isso, cada cômodo conta sozinho (masmorra). */
export const MAIOR_CASA_CASAS = 900
/** O outro lado da porta é olhado a esta distância do meio dela, em casas. */
const OUTRO_LADO_CASAS = 0.3

interface PortaDoEspaco {
  readonly id: string
  /** A casinha de cada lado da porta. */
  readonly lados: readonly [number, number]
}

export interface EspacoDoPiso {
  readonly piso: number
  /** O lado da casinha, em px. */
  readonly passo: number
  readonly colunas: number
  readonly linhas: number
  /** 1 = há parede entre a casinha e a da direita / a de baixo. Índice = linha × colunas + coluna, com a beira de fora. */
  readonly leste: Uint8Array
  readonly sul: Uint8Array
  readonly portas: readonly PortaDoEspaco[]
}

/** A casinha do ponto; -1 fora do mapa. A beira (uma casinha em volta) é a rua. */
export function casinhaDe(e: Pick<EspacoDoPiso, 'passo' | 'colunas' | 'linhas'>, x: number, y: number): number {
  const c = Math.floor(x / e.passo) + 1
  const l = Math.floor(y / e.passo) + 1
  return c < 0 || l < 0 || c >= e.colunas || l >= e.linhas ? -1 : l * e.colunas + c
}

/** O meio da casinha, em px de mundo. */
export function meioDaCasinha(e: Pick<EspacoDoPiso, 'passo' | 'colunas'>, i: number): { x: number; y: number } {
  return { x: ((i % e.colunas) - 0.5) * e.passo, y: (Math.floor(i / e.colunas) - 0.5) * e.passo }
}

function marcarParede(w: Wall, passo: number, colunas: number, linhas: number, leste: Uint8Array, sul: Uint8Array): void {
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  if (comprimento === 0) return
  const sobra = (FOLGA_DA_PONTA * passo * PARTES) / comprimento
  const [dx, dy] = [w.x2 - w.x1, w.y2 - w.y1]
  // Em casinhas, com a beira de 1: o meio da casinha (c, l) fica em (c + 0,5, l + 0,5).
  const ax = (w.x1 - dx * sobra) / passo + 1 + DESEMPATE
  const ay = (w.y1 - dy * sobra) / passo + 1
  const bx = (w.x2 + dx * sobra) / passo + 1 + DESEMPATE
  const by = (w.y2 + dy * sobra) / passo + 1
  const [y0, y1] = [Math.min(ay, by), Math.max(ay, by)]
  for (let l = Math.max(0, Math.ceil(y0 - 0.5)); l < linhas && l + 0.5 < y1; l += 1) {
    const c = Math.floor(ax + ((l + 0.5 - ay) / (by - ay)) * (bx - ax) - 0.5)
    if (c >= 0 && c < colunas) leste[l * colunas + c] = 1
  }
  const [x0, x1] = [Math.min(ax, bx), Math.max(ax, bx)]
  for (let c = Math.max(0, Math.ceil(x0 - 0.5)); c < colunas && c + 0.5 < x1; c += 1) {
    const l = Math.floor(ay + ((c + 0.5 - ax) / (bx - ax)) * (by - ay) - 0.5)
    if (l >= 0 && l < linhas) sul[l * colunas + c] = 1
  }
}

/** A grade das paredes do piso. */
export function espacoDoPiso(map: Pick<MapData, 'walls' | 'grid' | 'width' | 'height'>, piso: number): EspacoDoPiso {
  const passo = map.grid / PARTES
  const colunas = Math.ceil(map.width * PARTES) + 2
  const linhas = Math.ceil(map.height * PARTES) + 2
  const leste = new Uint8Array(colunas * linhas)
  const sul = new Uint8Array(colunas * linhas)
  const portas: PortaDoEspaco[] = []
  const medida = { passo, colunas, linhas }
  for (const w of map.walls) {
    const papel = papelDaParede(w)
    if (papel === 'ignora' || pisoDe(w) !== piso) continue
    marcarParede(w, passo, colunas, linhas, leste, sul)
    if (papel === 'parede') continue
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (comprimento === 0) continue
    const nx = (-(w.y2 - w.y1) / comprimento) * OUTRO_LADO_CASAS * map.grid
    const ny = ((w.x2 - w.x1) / comprimento) * OUTRO_LADO_CASAS * map.grid
    const [mx, my] = [(w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2]
    portas.push({ id: w.id, lados: [casinhaDe(medida, mx + nx, my + ny), casinhaDe(medida, mx - nx, my - ny)] })
  }
  return { piso, ...medida, leste, sul, portas }
}

/** A casinha é da beira de fora do mapa (a rua)? */
export function naBeiraDeFora(e: Pick<EspacoDoPiso, 'colunas' | 'linhas'>, i: number): boolean {
  const c = i % e.colunas
  const l = Math.floor(i / e.colunas)
  return c === 0 || l === 0 || c === e.colunas - 1 || l === e.linhas - 1
}

/** As casinhas ao lado de `de` sem parede no meio. `de` não pode ser da beira de fora: ela não tem as quatro. */
export function casinhasAoLado(e: EspacoDoPiso, de: number): number[] {
  const livres: number[] = []
  if (e.leste[de] !== 1) livres.push(de + 1)
  if (e.leste[de - 1] !== 1) livres.push(de - 1)
  if (e.sul[de] !== 1) livres.push(de + e.colunas)
  if (e.sul[de - e.colunas] !== 1) livres.push(de - e.colunas)
  return livres
}

/** O cômodo de `inicio`: as casinhas até as paredes; `null` = aberto (chegou à rua) ou maior que `MAIOR_COMODO_CASAS`. */
export function comodoFechado(e: EspacoDoPiso, inicio: number, maior = MAIOR_COMODO_CASAS): ReadonlySet<number> | null {
  if (inicio < 0) return null
  const teto = maior * PARTES * PARTES
  const vistas = new Set<number>([inicio])
  const fila = [inicio]
  for (let i = 0; i < fila.length; i += 1) {
    const de = fila[i] ?? 0
    if (naBeiraDeFora(e, de) || vistas.size > teto) return null
    for (const v of casinhasAoLado(e, de)) {
      if (vistas.has(v)) continue
      vistas.add(v)
      fila.push(v)
    }
  }
  return vistas
}

/** Todos os espaços fechados do piso de uma vez, até `maior` casas da grade: 1 = a casinha é de dentro de um deles. */
export function dentroDosFechados(e: EspacoDoPiso, maior: number): Uint8Array {
  const { colunas, leste, sul } = e
  const total = colunas * e.linhas
  const teto = maior * PARTES * PARTES
  const dentro = new Uint8Array(total)
  const vistas = new Uint8Array(total)
  const fila = new Int32Array(total)
  for (let inicio = 0; inicio < total; inicio += 1) {
    if (vistas[inicio] === 1) continue
    vistas[inicio] = 1
    fila[0] = inicio
    let fim = 1
    let aberto = false
    const olhar = (v: number, parede: number): void => {
      if (parede === 1 || vistas[v] === 1) return
      vistas[v] = 1
      fila[fim++] = v
    }
    for (let i = 0; i < fim; i += 1) {
      const de = fila[i]
      if (naBeiraDeFora(e, de)) {
        // A rua inteira é um espaço só: a beira se liga a tudo o que não tem parede no meio.
        aberto = true
        if (de % colunas < colunas - 1) olhar(de + 1, leste[de])
        if (de % colunas > 0) olhar(de - 1, leste[de - 1])
        if (de + colunas < total) olhar(de + colunas, sul[de])
        if (de >= colunas) olhar(de - colunas, sul[de - colunas])
        continue
      }
      olhar(de + 1, leste[de])
      olhar(de - 1, leste[de - 1])
      olhar(de + colunas, sul[de])
      olhar(de - colunas, sul[de - colunas])
    }
    if (!aberto && fim <= teto) for (let i = 0; i < fim; i += 1) dentro[fila[i]] = 1
  }
  return dentro
}

/**
 * A casa de `inicio`: o cômodo dele e os que se ligam por porta sem passar pela rua. `fora` diz que casinhas não entram
 * (as que são de uma Sala desenhada). Casa grande demais (a masmorra em que tudo se liga por porta): só o cômodo dele.
 */
export function casaDeParedes(e: EspacoDoPiso, inicio: number, fora: (casinha: number) => boolean = () => false): ReadonlySet<number> | null {
  const comodo = comodoFechado(e, inicio)
  if (comodo === null) return null
  const casa = new Set(comodo)
  const teto = MAIOR_CASA_CASAS * PARTES * PARTES
  const faltam = new Set(e.portas)
  let achou = true
  while (achou) {
    achou = false
    for (const porta of faltam) {
      const [a, b] = porta.lados
      const outro = casa.has(a) ? b : casa.has(b) ? a : -1
      if (outro < 0) continue
      faltam.delete(porta)
      if (casa.has(outro) || fora(outro)) continue
      const dele = comodoFechado(e, outro)
      if (dele === null) continue
      for (const casinha of dele) casa.add(casinha)
      if (casa.size > teto) return comodo
      achou = true
    }
  }
  return casa
}
