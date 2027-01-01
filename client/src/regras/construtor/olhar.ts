/**
 * O OLHAR DA TELA: os dados da cidade arrumados para responder na hora "o que há debaixo do mouse", "onde a casa encosta" e "qual é o
 * quarteirão". A conta de verdade corre no worker; aqui só se lê, e por isso o rascunho aparece no mesmo quadro do gesto. Puro.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, medirLinha, type Caixa, type Ponto } from '../cidade/contas'
import { tracoDaForma } from '../cidade/mar/campo'
import type { DadosDaCidade } from './dados'
import { Indice, distanciaAoContorno } from './indice'
import { VAGO, cantosDaCasa, contornoDoBairro, ladoELugar, linhaDaRua, linhaDoMuro, segmento, temForma, type ZonaComForma } from './lugares'
import { ehMoinhoDoLugar, SEM_LUGAR, type PlantasDoLugar } from './pegarDoLugar'
import { LADOS, type Casa, type Escolhido, type Lado, type Planta, type Registros, type Segmento, type Tabela } from './tipos'

export interface BairroVisto {
  readonly zona: ZonaComForma
  readonly contorno: readonly Ponto[]
  readonly caixa: Caixa
}
/** As meias casas de um quarteirão: `chaves` são `linha * COLUNAS + coluna`. */
export interface QuarteiraoVisto {
  readonly caixa: Caixa
  readonly chaves: ReadonlySet<number>
  readonly tem: (x: number, y: number) => boolean
  /** Onde se clicou. */
  readonly em: Ponto
}

/** Um quarteirão maior que isto, em casas da grade, é campo aberto: o mesmo limite de `Cidade.quarteirao`. */
const MAIOR_QUARTEIRAO = 9000
/** Largura da linha na conta das chaves; maior que qualquer mapa em meias casas. */
export const COLUNAS = 65536
const FOLGA_DA_RUA = 0.25
const FOLGA_DO_MURO = 0.6
/** De perto, a margem ainda se pega a esta distância, em casas: a areia é larga, e a linha dela não se vê. */
const PEGA_A_BEIRA = 1.2
/** Cada casa de um lugar vazio, em quadrados de beira: o mesmo de `vaziosDoBairro`. */
const BEIRA_DE_UMA_CASA = 12
const SO_LINHAS = ['obras', 'muros', 'ruas'] as const // as const: cada uma é uma tabela de linha

export class Olhar {
  readonly dados: DadosDaCidade
  readonly ruas = new Indice<Segmento>(14)
  readonly muros = new Indice<Segmento>(14)
  readonly obras = new Indice<Segmento>(14)
  readonly casas = new Indice<Casa>(14)
  readonly plantas = new Indice<Planta>(10)
  readonly bairros = new Map<number, BairroVisto>()
  /** O que nasceu sozinho e ele também pega (`pegarDoLugar.ts`). */
  readonly lugar: PlantasDoLugar = SEM_LUGAR
  private readonly porNumero: { readonly [T in Tabela]: Map<number, Registros[T]> }
  private ultimo: QuarteiraoVisto | null = null
  private readonly vazios = new Map<number, number>()

  constructor(dados: DadosDaCidade) {
    this.dados = dados
    const { tabelas: t } = dados
    const numerar = <R extends { readonly id: number }>(lista: readonly R[]): Map<number, R> => new Map(lista.map((r) => [r.id, r]))
    this.porNumero = {
      ruas: numerar(t.ruas), zonas: numerar(t.zonas), casas: numerar(t.casas), areas: numerar(t.areas), aguas: numerar(t.aguas),
      obras: numerar(t.obras), muros: numerar(t.muros), plantas: numerar(t.plantas), npcs: numerar(t.npcs),
    }
    for (const r of t.ruas) porLinha(this.ruas, r.id, linhaDaRua(r), r.largura)
    for (const o of t.obras) porLinha(this.obras, o.id, linhaDaRua(o), o.largura)
    for (const m of t.muros) porLinha(this.muros, m.id, linhaDoMuro(m), m.largura)
    for (const c of t.casas) this.casas.por(c.id, caixaDosPontos(cantosDaCasa(c)), c)
    for (const p of t.plantas) this.plantas.por(p.id, [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r], p)
    for (const zona of t.zonas) {
      if (!temForma(zona)) continue
      const contorno = contornoDoBairro(zona)
      this.bairros.set(zona.id, { zona, contorno, caixa: caixaDosPontos(contorno) })
    }
  }

  /** O mesmo olhar, com os mesmos índices, sobre outras plantas do lugar: tirar uma árvore não refaz o índice de mil casas. */
  comOLugar(lugar: PlantasDoLugar): Olhar {
    const novo: Olhar = Object.create(this, { lugar: { value: lugar } }) // Object.create devolve any: o protótipo é este Olhar, e só o lugar é outro
    return novo
  }

  pega<T extends Tabela>(tabela: T, id: number): Registros[T] | null {
    return this.porNumero[tabela].get(id) ?? (tabela === 'plantas' ? (this.lugar.pega(id) as Registros[T] | null) : null) // as: aqui a tabela é 'plantas', e o TypeScript não estreita o T
  }

  exige<T extends Tabela>(tabela: T, id: number): Registros[T] {
    const r = this.pega(tabela, id)
    if (r === null) throw new Error(`Não há ${tabela} ${id}`)
    return r
  }

  enderecoNaRua(id: number, x: number, y: number): { readonly rua: number; readonly lado: Lado; readonly t: number } {
    return { rua: id, ...ladoELugar(linhaDaRua(this.exige('ruas', id)), x, y) }
  }

  /** O bairro que manda neste chão: onde dois se cobrem, o de maior `ordem`. */
  donoDoChao(x: number, y: number): ZonaComForma | null {
    let dono: ZonaComForma | null = null
    for (const { zona, contorno, caixa } of this.bairros.values()) {
      if (x < caixa[0] || x > caixa[2] || y < caixa[1] || y > caixa[3] || (dono !== null && (dono.ordem ?? 0) > (zona.ordem ?? 0))) continue
      if (dentroDoContorno(contorno, x, y)) dono = zona
    }
    return dono
  }

  /** O que um clique aqui pega; `folga` = quantas casas da grade o dedo erra. */
  alvoEm(x: number, y: number, folga: number): Escolhido | null {
    const caixa: Caixa = [x - folga, y - folga, x + folga, y + folga]
    const longe = (p: Planta): number => comprimento(p.x - x, p.y - y)
    // A do lugar só se pega quando aparece maior que o erro do dedo: de longe, o clique na mata é do bairro.
    // O alcance do barco é uma roda em volta do casco: quem clica na tábua do píer quer o píer, e não o barco encostado.
    const naObra = this.emCimaDeObra(x, y)
    const planta = [...this.plantas.perto(caixa), ...this.lugar.perto(caixa).filter((p) => p.r >= folga)].filter((p) => longe(p) < Math.max(p.r, folga) && (!naObra || this.emCimaDeObra(p.x, p.y)))
      .sort((a, b) => Number(b.grupo === 'solta') - Number(a.grupo === 'solta') || longe(a) - longe(b)).at(0)
    if (planta?.grupo === 'solta') return { tabela: 'plantas', id: planta.id }
    const casa = this.casas.perto(caixa).find((c) => dentroDoContorno(cantosDaCasa(c), x, y))
    if (casa !== undefined) return { tabela: 'casas', id: casa.id }
    if (planta !== undefined) return { tabela: 'plantas', id: planta.id }
    for (const tabela of SO_LINHAS) {
      let melhor: { readonly d: number; readonly id: number } | null = null
      for (const s of this[tabela].perto(caixa)) {
        const d = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
        if (d < folga && (melhor === null || d < melhor.d)) melhor = { d, id: s.id }
      }
      if (melhor !== null) return { tabela, id: melhor.id }
    }
    const area = this.dados.tabelas.areas.find((a) => distanciaAoContorno(a.p, x, y) < 0)
    if (area !== undefined) return { tabela: 'areas', id: area.id }
    const terra = this.beiraEm(x, y, Math.max(folga, PEGA_A_BEIRA))
    if (terra !== null) return { tabela: 'aguas', id: terra }
    const agua = this.aguaEm(x, y)
    if (agua !== null && agua.faz !== 'terra') return { tabela: 'aguas', id: agua.id }
    const dono = this.donoDoChao(x, y)
    return dono === null ? null : { tabela: 'zonas', id: dono.id }
  }

  private emCimaDeObra(x: number, y: number): boolean {
    return this.obras.perto([x, y, x, y]).some((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r)
  }

  /** A terra cuja beira passa aqui: a praia se pega pela margem, e o miolo dela continua sendo do bairro. */
  private beiraEm(x: number, y: number, folga: number): number | null {
    let melhor: { readonly id: number; readonly d: number } | null = null
    for (const a of this.dados.tabelas.aguas) {
      if (a.faz !== 'terra') continue
      const d = Math.abs(distanciaAoContorno(tracoDaForma(a), x, y))
      if (d < folga && (melhor === null || d < melhor.d)) melhor = { id: a.id, d }
    }
    return melhor?.id ?? null
  }
  /** A terra mais perto deste ponto, de qualquer distância. */
  terraPertoDe([x, y]: Ponto): number | null {
    return this.beiraEm(x, y, Infinity)
  }

  private aguaEm(x: number, y: number): Registros['aguas'] | null {
    let achada: Registros['aguas'] | null = null
    for (const a of this.dados.tabelas.aguas) {
      if (achada !== null && achada.ordem > a.ordem) continue
      const traco = tracoDaForma(a)
      const cobre = a.raio === undefined || a.raio === 0 ? dentroDoContorno(traco, x, y) : traco.some((b, i) => i > 0 && distanciaAoTrecho(x, y, traco[i - 1][0], traco[i - 1][1], b[0], b[1]) < (a.raio ?? 0))
      if (cobre) achada = a
    }
    return achada
  }

  /** Tudo o que cai na caixa: casa e planta pelo meio; rua, praça e bairro só quando entram inteiros. */
  tudoNaCaixa(caixa: Caixa): readonly Escolhido[] {
    const dentro = (x: number, y: number): boolean => x > caixa[0] && y > caixa[1] && x < caixa[2] && y < caixa[3]
    // O bairro que entrou inteiro leva o que nasceu nele: a casa de lá não precisa ser escolhida uma a uma.
    const bairros = new Set([...this.bairros.values()].filter(({ caixa: c }) => dentro(c[0], c[1]) && dentro(c[2], c[3])).map(({ zona }) => zona.id))
    const { ruas, areas, aguas, obras, muros } = this.dados.tabelas
    const inteiros = <T extends 'aguas' | 'obras' | 'muros'>(tabela: T, lista: readonly Registros[T][]): Escolhido[] => lista.filter((r) => r.trancada !== true && r.p.every(([x, y]) => dentro(x, y))).map(({ id }) => ({ tabela, id }))
    // As do lugar entram num canto com poucas: numa caixa sobre a mata, quem tira é o pincel do Verde.
    const doLugar = bairros.size > 0 ? [] : this.lugar.perto(caixa).filter((p) => dentro(p.x, p.y) && !ehMoinhoDoLugar(p.id))
    return [
      ...[...bairros].map((id): Escolhido => ({ tabela: 'zonas', id })),
      ...this.casas.perto(caixa).filter((c) => dentro(c.x, c.y) && (c.mao || !bairros.has(c.zona))).map(({ id }): Escolhido => ({ tabela: 'casas', id })),
      ...[...this.plantas.perto(caixa).filter((p) => dentro(p.x, p.y)), ...(doLugar.length > MUITAS_DO_LUGAR ? [] : doLugar)].map(({ id }): Escolhido => ({ tabela: 'plantas', id })),
      ...ruas.filter((r) => !bairros.has(r.da ?? 0) && r.p.every(([x, y]) => dentro(x, y))).map(({ id }): Escolhido => ({ tabela: 'ruas', id })),
      ...areas.filter((a) => a.p.every(([x, y]) => dentro(x, y))).map(({ id }): Escolhido => ({ tabela: 'areas', id })),
      // A terra fica de fora: levar uma ilha é com ela sozinha na mão.
      ...inteiros('aguas', aguas.filter((a) => a.faz !== 'terra')), ...inteiros('obras', obras), ...inteiros('muros', muros),
    ]
  }

  /** O quarteirão deste ponto, ou `null` em cima da rua, na água e onde as ruas não fecham a volta. */
  quarteirao(x: number, y: number): QuarteiraoVisto | null {
    if (this.ultimo?.tem(x, y) === true) return this.ultimo
    const { largura, altura } = this.dados
    const contorno = this.bairros.get(this.donoDoChao(x, y)?.id ?? 0)?.contorno
    const fechado = (i: number, j: number): boolean => this.seguraOQuarteirao((i + 0.5) / 2, (j + 0.5) / 2)
    const [i0, j0] = [Math.floor(x * 2), Math.floor(y * 2)]
    if (x < 0 || y < 0 || x >= largura || y >= altura || fechado(i0, j0)) return null
    const chaves = new Set([j0 * COLUNAS + i0])
    const fila = [j0 * COLUNAS + i0]
    let [x0, y0, x1, y1] = [i0, j0, i0, j0]
    for (let q = fila.pop(); q !== undefined; q = fila.pop()) {
      const [i, j] = [q % COLUNAS, Math.floor(q / COLUNAS)]
      if (i === 0 || j === 0 || i >= largura * 2 - 1 || j >= altura * 2 - 1 || chaves.size > MAIOR_QUARTEIRAO * 4) return null
      x0 = Math.min(x0, i)
      y0 = Math.min(y0, j)
      x1 = Math.max(x1, i)
      y1 = Math.max(y1, j)
      for (const [vi, vj] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]] as const) { // as const: pares de números, não listas
        const v = vj * COLUNAS + vi
        // Rua sem saída na beira do bairro não deixa o quarteirão aberto: a beira dele também fecha.
        if (chaves.has(v) || fechado(vi, vj) || (contorno !== undefined && !dentroDoContorno(contorno, (vi + 0.5) / 2, (vj + 0.5) / 2))) continue
        chaves.add(v)
        fila.push(v)
      }
    }
    this.ultimo = { caixa: [x0 / 2, y0 / 2, (x1 + 1) / 2, (y1 + 1) / 2], chaves, em: [x, y], tem: (px, py) => chaves.has(Math.floor(py * 2) * COLUNAS + Math.floor(px * 2)) }
    return this.ultimo
  }

  private seguraOQuarteirao(x: number, y: number): boolean {
    const caixa: Caixa = [x, y, x, y]
    const em = (lista: readonly Segmento[], folga: number): boolean => lista.some((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) <= s.r + folga)
    return em(this.ruas.perto(caixa), FOLGA_DA_RUA) || em(this.muros.perto(caixa), FOLGA_DO_MURO) || em(this.obras.perto(caixa), FOLGA_DA_RUA) || (this.dados.tabelas.aguas.length > 0 && this.aguaEm(x, y)?.faz === 'agua')
  }

  casasDoQuarteirao(q: QuarteiraoVisto): readonly Casa[] {
    return this.casas.perto(q.caixa).filter((c) => q.tem(c.x, c.y))
  }

  /** Quantas casas cabem nos lugares que ele deixou vazios neste bairro. */
  vaziosDe(id: number): number {
    const ja = this.vazios.get(id)
    if (ja !== undefined) return ja
    const bairro = this.bairros.get(id)
    let n = 0
    for (const rua of bairro === undefined ? [] : new Set(this.ruas.perto(bairro.caixa).map((s) => s.id))) {
      const { faixas, ...resto } = this.exige('ruas', rua)
      const medida = medirLinha(linhaDaRua(resto))
      for (const lado of LADOS) {
        for (const [a, b, dona] of faixas[lado]) {
          if (dona !== VAGO) continue
          const [x, y] = medida.em(((a + b) / 2) * medida.total)
          if (this.donoDoChao(x, y)?.id === id) n += Math.max(1, Math.round(((b - a) * medida.total) / BEIRA_DE_UMA_CASA))
        }
      }
    }
    this.vazios.set(id, n)
    return n
  }

  /** Os pontos que marcam até onde uma coisa vai. */
  pontosDe({ tabela, id }: Escolhido): readonly Ponto[] {
    if (tabela === 'casas') {
      const casa = this.pega(tabela, id)
      return casa === null ? [] : cantosDaCasa(casa)
    }
    if (tabela === 'plantas') {
      const p = this.pega(tabela, id)
      return p === null ? [] : [[p.x - p.r, p.y - p.r], [p.x + p.r, p.y + p.r]]
    }
    if (tabela === 'npcs') return []
    if (tabela === 'zonas') {
      const bairro = this.bairros.get(id)
      if (bairro !== undefined) return bairro.contorno
      return this.dados.tabelas.casas.filter((c) => c.zona === id).flatMap((c) => cantosDaCasa(c))
    }
    return this.pega(tabela, id)?.p ?? []
  }

  caixaDe(itens: readonly Escolhido[]): Caixa | null {
    const pontos = itens.flatMap((s) => this.pontosDe(s))
    return pontos.length === 0 ? null : caixaDosPontos(pontos)
  }
}

function porLinha(indice: Indice<Segmento>, id: number, linha: readonly Ponto[], largura: number): void {
  for (let i = 1; i < linha.length; i += 1) indice.por(id, caixaDosPontos([linha[i - 1], linha[i]], largura / 2 + 1), segmento(linha, i, largura, id))
}

/** Mais plantas do lugar que isto numa caixa, e nenhuma delas se escolhe. */
const MUITAS_DO_LUGAR = 300

const olhares = new WeakMap<DadosDaCidade, { readonly base: Olhar; agora: Olhar }>()
/** O mesmo olhar para os mesmos dados e o mesmo lugar: montar o índice de 3.000 casas uma vez por gesto, e não por quadro. */
export function olharDe(dados: DadosDaCidade, lugar: PlantasDoLugar = SEM_LUGAR): Olhar {
  let olhar = olhares.get(dados)
  if (olhar === undefined) {
    const base = new Olhar(dados)
    olhar = { base, agora: base }
    olhares.set(dados, olhar)
  }
  if (olhar.agora.lugar !== lugar) olhar.agora = olhar.base.comOLugar(lugar)
  return olhar.agora
}
