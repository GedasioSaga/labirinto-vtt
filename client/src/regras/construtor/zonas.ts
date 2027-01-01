/** OS GESTOS DA ZONA: pintar a beira da rua, encher, esvaziar, refazer e mudar a ficha. A zona com contorno é o bairro (`bairro.ts`). */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, enxugar, medirLinha, type Caixa, type MedidaDaLinha, type Ponto } from '../cidade/contas'
import { ZONAS, ehVazia, paletaPadrao } from './catalogo'
import type { Cidade, Quarteirao } from './cidade'
import { fazer } from './fazer'
import { alargar } from './indice'
import { VAGO, faixasCheias, linhaDaRua, temForma } from './lugares'
import { Recusa } from './mesa'
import { LADOS, type EstiloDaCasa, type Faixa, type FaixasDaRua, type Feito, type Lado, type Rua, type TipoDeZona, type Zona } from './tipos'
import { vestirCasa } from './vestir'

/** A que distância do meio-fio se pergunta se o pincel pegou aquele lado. */
const LOTE_PERTO_E_LONGE = [1.6, 5]
const RAIO_DO_LUGAR_ABERTO = 30
/** A zona do mesmo tipo a até isto cresce, em vez de nascer outra. */
const ZONA_ENCOSTADA = 14

/** O que o pincel tem na mão. Com `zona`, é ela que cresce. */
export interface JeitoDaZona {
  readonly tipo: TipoDeZona
  readonly estilo: EstiloDaCasa
  /** Ausente = a primeira paleta do estilo. */
  readonly cores?: string
  readonly zona?: number
}

/** A zona em que este gesto trabalha: a escolhida, a vizinha igual, ou uma nova. A que tem contorno cresce por ele, e não por aqui. */
export function zonaPara(c: Cidade, jeito: JeitoDaZona, perto: Ponto | null): Zona {
  const escolhida = jeito.zona === undefined ? null : c.pega('zonas', jeito.zona)
  if (escolhida !== null && escolhida.tipo === jeito.tipo && !temForma(escolhida)) return escolhida
  const vizinha = perto === null ? null : zonaEncostada(c, jeito, perto)
  return vizinha ?? c.mesa.poe('zonas', novaZona(c, jeito))
}

/** O registro de uma zona nova. Ela nasce sem nome: quem dá nome é ele. */
export const novaZona = (c: Cidade, jeito: JeitoDaZona, resto: Partial<Zona> = {}): Zona => ({
  id: 0, tipo: jeito.tipo, nome: '', estilo: jeito.estilo, cores: jeito.cores ?? paletaPadrao(jeito.estilo), andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5,
  semente: c.mesa.semente * 1000 + c.mesa.proximo, gente: null, ...resto,
})

function zonaEncostada(c: Cidade, { tipo, estilo }: JeitoDaZona, [x, y]: Ponto): Zona | null {
  let melhor: { readonly d: number; readonly z: Zona } | null = null
  for (const o of c.casas.perto([x - ZONA_ENCOSTADA, y - ZONA_ENCOSTADA, x + ZONA_ENCOSTADA, y + ZONA_ENCOSTADA])) {
    const z = c.pega('zonas', o.casa.zona)
    const d = comprimento(o.casa.x - x, o.casa.y - y)
    if (z !== null && !temForma(z) && z.tipo === tipo && z.estilo === estilo && d < ZONA_ENCOSTADA && (melhor === null || d < melhor.d)) melhor = { d, z }
  }
  return melhor === null ? null : melhor.z
}

// ---------------------------------------------------------------- a beira da rua

/** O que a faixa pintada vira: de quem é, e a vez do sorteio. */
type NovoDono = (antiga: Faixa) => readonly [zona: number, vez: number]
export type Dentro = (x: number, y: number) => boolean

/** O pedaço de faixa vira outro valor, e as vizinhas iguais se juntam. */
export function pintarFaixa(faixas: readonly Faixa[], t0: number, t1: number, valor: NovoDono): readonly Faixa[] {
  const pedacos: Faixa[] = []
  for (const f of faixasCheias(faixas)) {
    const [a, b] = [Math.max(f[0], t0), Math.min(f[1], t1)]
    if (b - a <= 1e-6) {
      pedacos.push(f)
      continue
    }
    if (a > f[0] + 1e-6) pedacos.push([f[0], a, f[2], f[3]])
    pedacos.push([a, b, ...valor(f)])
    if (b < f[1] - 1e-6) pedacos.push([b, f[1], f[2], f[3]])
  }
  const juntas: Faixa[] = []
  for (const f of pedacos) {
    const u = juntas[juntas.length - 1]
    if (u !== undefined && u[2] === f[2] && u[3] === f[3]) juntas[juntas.length - 1] = [u[0], f[1], u[2], u[3]]
    else juntas.push(f)
  }
  return juntas.filter((f) => f[2] !== 0)
}

/** Pinta os lados de rua que a mancha pega. Devolve quantas casas da grade de beira mudaram. `so`: só nestas ruas. */
export function pintarLados(c: Cidade, dentro: Dentro, caixa: Caixa, valor: NovoDono, so: readonly number[] | null = null): number {
  const ruas = so ?? new Set(c.ruas.perto(alargar(caixa, 9)).map((s) => s.id))
  let pintou = 0
  for (const id of ruas) {
    const rua = c.exige('ruas', id)
    const medida = medirLinha(linhaDaRua(rua))
    const n = Math.max(1, Math.ceil(medida.total))
    const faixas: Record<Lado, readonly Faixa[]> = { ...rua.faixas }
    for (const lado of LADOS) {
      let desde = -1
      for (let i = 0; i <= n; i += 1) {
        const pega = i < n && noLote(rua, medida, lado, ((i + 0.5) / n) * medida.total, dentro)
        if (pega && desde < 0) desde = i
        if (pega || desde < 0) continue
        faixas[lado] = pintarFaixa(faixas[lado], desde / n, i / n, valor)
        pintou += i - desde
        desde = -1
      }
    }
    if (faixas.e !== rua.faixas.e || faixas.d !== rua.faixas.d) c.mesa.troca('ruas', id, { faixas })
  }
  return pintou
}

function noLote(rua: Rua, medida: MedidaDaLinha, lado: Lado, s: number, dentro: Dentro): boolean {
  const a = medida.em(Math.max(0, s - 0.5))
  const b = medida.em(Math.min(medida.total, s + 0.5))
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const sinal = lado === 'e' ? 1 : -1
  const [nx, ny] = [(-(b[1] - a[1]) / l) * sinal, ((b[0] - a[0]) / l) * sinal]
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return LOTE_PERTO_E_LONGE.some((f) => dentro(x + nx * (rua.largura / 2 + f), y + ny * (rua.largura / 2 + f)))
}

/** As casas de um lugar saem (as que nasceram sozinhas) ou só mudam de bairro (as que ele mexeu). */
function trocarMoradores(c: Cidade, dentro: Dentro, caixa: Caixa, zona: Zona | null): void {
  for (const o of c.casas.perto(caixa)) {
    const casa = c.pega('casas', o.id)
    if (casa === null || casa.trancada || !dentro(casa.x, casa.y)) continue
    if (casa.mao) {
      if (zona !== null) c.mesa.troca('casas', casa.id, { zona: zona.id })
    } else if (zona === null || casa.zona !== zona.id) c.mesa.tira('casas', casa.id)
  }
}

// ---------------------------------------------------------------- a mancha

/** O pedaço do chão em que um gesto trabalha. */
export interface Mancha {
  readonly dentro: Dentro
  readonly caixa: Caixa
  readonly meio: Ponto
  readonly comeco: Ponto
}
export function manchaDoTraco(linha: readonly Ponto[], raio: number): Mancha & { readonly linha: readonly Ponto[]; readonly raio: number } {
  const p = enxugar(linha, 0.3)
  const dentro: Dentro = (x, y) => p.some((b, i) => distanciaAoTrecho(x, y, p[Math.max(0, i - 1)][0], p[Math.max(0, i - 1)][1], b[0], b[1]) <= raio)
  return { linha: p, raio, caixa: caixaDosPontos(p, raio), meio: p[p.length - 1], comeco: p[0], dentro }
}
export function manchaDoContorno(p: readonly Ponto[]): Mancha & { readonly contorno: readonly Ponto[] } {
  const caixa = caixaDosPontos(p)
  const dentro: Dentro = (x, y) => x >= caixa[0] && x <= caixa[2] && y >= caixa[1] && y <= caixa[3] && dentroDoContorno(p, x, y)
  return { caixa, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], comeco: p[0], dentro, contorno: p }
}
/** O quarteirão deste ponto como mancha. Onde a rua não fecha a volta, uma roda em volta do clique, e `quarteirao` nulo. */
export function manchaDoQuarteirao(c: Cidade, x: number, y: number): (Mancha & { readonly quarteirao: Quarteirao | null }) | null {
  const q = c.quarteirao(x, y)
  if (q === null) return null
  const aqui: Ponto = [x, y]
  if (!q.aberto) return { quarteirao: q, caixa: q.caixa, meio: aqui, comeco: aqui, dentro: q.tem }
  const r = RAIO_DO_LUGAR_ABERTO
  return { quarteirao: null, caixa: [x - r, y - r, x + r, y + r], meio: aqui, comeco: aqui, dentro: (u, v) => comprimento(u - x, v - y) < r }
}

// ---------------------------------------------------------------- pintar, esvaziar, refazer

export function pintarZona(c: Cidade, mancha: Mancha, jeito: JeitoDaZona): Feito<number> {
  return fazer(c, `Pintar ${ZONAS[jeito.tipo].nome.toLowerCase()}`, mancha.meio, () => {
    const zona = zonaPara(c, jeito, mancha.comeco)
    const pintou = pintarLados(c, mancha.dentro, mancha.caixa, (f) => [zona.id, f[2] === zona.id ? f[3] : 0])
    if (pintou === 0) throw new Recusa('Zona nasce na beira da rua: puxe uma rua aqui primeiro.')
    trocarMoradores(c, mancha.dentro, mancha.caixa, zona)
    return zona.id
  })
}

export function apagarZona(c: Cidade, mancha: Mancha): Feito<null> {
  return fazer(c, 'Apagar zona', mancha.meio, () => {
    // Dentro de um bairro o pedaço fica vazio de propósito: sem isso ele se encheria de novo.
    const doBairro = (id: number): boolean => id === VAGO || (id > 0 && (c.bairros.has(id) || c.donoDoChao(...mancha.comeco) !== null))
    pintarLados(c, mancha.dentro, mancha.caixa, (f) => [doBairro(f[2]) ? VAGO : 0, 0])
    trocarMoradores(c, mancha.dentro, mancha.caixa, null)
    return null
  })
}

/** Outra semente só neste pedaço: as casas que ele mexeu ou trancou ficam, o resto nasce de novo em volta delas. */
export function refazerPedaco(c: Cidade, mancha: Mancha): Feito<number> {
  return fazer(c, 'Refazer o quarteirão', mancha.meio, () => {
    pintarLados(c, mancha.dentro, mancha.caixa, (f) => [f[2], f[2] > 0 ? f[3] + 1 : f[3]])
    let sairam = 0
    for (const o of c.casas.perto(mancha.caixa)) {
      const casa = c.pega('casas', o.id)
      if (casa === null || casa.mao || casa.trancada || !mancha.dentro(casa.x, casa.y)) continue
      c.mesa.tira('casas', casa.id)
      sairam += 1
    }
    if (sairam === 0) throw new Recusa('Não há casa que nasceu sozinha neste pedaço para refazer.')
    return sairam
  })
}

// ---------------------------------------------------------------- a ficha

const DE_ROUPA: readonly (keyof Zona)[] = ['estilo', 'cores', 'andares', 'verde']
const DE_CHAO: readonly (keyof Zona)[] = ['tipo', 'tamanho', 'aperto', 'quintal', 'torto']

/** Muda a ficha. Cor e estilo vestem as casas no lugar; tipo, tamanho e aperto fazem nascer outras. */
export function mudarZona(c: Cidade, id: number, partes: Partial<Zona>, nome = 'Mudar a zona'): Feito<void> {
  return fazer(c, nome, null, () => {
    const antes = c.exige('zonas', id)
    const novas: Partial<Zona> = {
      ...partes,
      ...(partes.estilo !== undefined && partes.cores === undefined ? { cores: paletaPadrao(partes.estilo) } : {}),
      ...(partes.tipo !== undefined && partes.tipo !== antes.tipo ? { andares: null, gente: null } : {}),
    }
    const zona = c.mesa.troca('zonas', id, novas)
    const muda = (chaves: readonly (keyof Zona)[]): boolean => chaves.some((k) => k in novas && JSON.stringify(novas[k]) !== JSON.stringify(antes[k]))
    const doChao = muda(DE_CHAO)
    if (!doChao && !muda(DE_ROUPA)) return
    for (const casa of [...c.mesa.t.casas.values()]) {
      if (casa.zona !== id || casa.mao || casa.trancada) continue
      if (doChao) c.mesa.tira('casas', casa.id)
      else c.mesa.troca('casas', casa.id, vestirCasa(zona, { w: casa.w, d: casa.d, semente: casa.semente }))
    }
  })
}

const semADona = ({ e, d }: FaixasDaRua, id: number): FaixasDaRua => ({ e: e.filter((f) => f[2] !== id), d: d.filter((f) => f[2] !== id) })

export function apagarZonaInteira(c: Cidade, id: number): Feito<void> {
  return fazer(c, 'Apagar a zona', null, () => {
    for (const r of [...c.mesa.t.ruas.values()]) if ([...r.faixas.e, ...r.faixas.d].some((f) => f[2] === id)) c.mesa.troca('ruas', r.id, { faixas: semADona(r.faixas, id) })
    for (const casa of [...c.mesa.t.casas.values()]) if (casa.zona === id && !casa.mao && !casa.trancada) c.mesa.tira('casas', casa.id)
  })
}

/** O bairro deste chão, se casa nasce nele. */
export function bairroComCasas(c: Cidade, x: number, y: number): Zona | null {
  const dono = c.donoDoChao(x, y)
  return dono === null || ehVazia(dono) ? null : dono
}
