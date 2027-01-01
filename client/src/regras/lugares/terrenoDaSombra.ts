/**
 * CABE ALI? A conta da sombra que anda com o mouse: o que segura cada casa do mapa, e por que um lugar não cabe num canto. O terreno é lido uma vez,
 * e só de novo quando algo do mapa que o segura muda; a água, o morro e a caverna são lidos só nas casas da sombra. A ficha e o pino não seguram
 * nada, porque saem andando. Pura.
 */
import { larguraDoRio } from '../../lib/agua/dados'
import { curvaGuardada, pontosDoFio } from '../../lib/agua/forma'
import { aguaNoPiso } from '../../lib/agua/regra'
import { caixaDaPeca } from '../../lib/foraDoMapa/caixas'
import { MAP_SIDE_MAX } from '../../lib/mapFactory'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { curvaDoTrilho } from '../../lib/trilhosNaSelecao'
import type { Agua, MapData, RegionPoint } from '../../types/map'
import type { EntradaDoLugar, TamanhoDoLugar } from '../../types/mapa/lugares'
import { CELULAS, celulaEm, ehAberta, lerBlocos } from '../caverna/malha'
import { cavernaDoPiso } from '../caverna/noMapa'
import { caixaDosPontos, dentroDoContorno, type Caixa, type Ponto } from '../cidade/contas'
import { pesDoMoinho } from '../cidade/gestosDosMoinhos'
import { nomeDaBase } from '../marinha/escolhas'
import { nomeDaMega } from '../megaestruturas/escolhas'
import { alturaNoPonto } from '../relevo/altura'
import { MAR_NA_AREIA, MAR_NA_FAIXA, marETerra } from './beiraDoMar'
import { nomeNaPlaca } from './montar'
import { FAIXA_DE_MAR } from './praia'
import { contador, ocupacaoDoMapa } from './terrenoLivre'
import { lugaresVivos } from './vivos'

const TEM_AGUA = 'Tem água aqui.'
const TEM_LAVA = 'Tem lava aqui.'
const NO_MORRO = 'Passa na beira de um morro.'
const NA_CAVERNA = 'Tem uma caverna aqui.'
const MAR_NO_SECO = 'O mar da praia tem de cair na água. Gire com R ou chegue mais perto.'
const FIM_DO_MAPA = `O mapa não passa de ${MAP_SIDE_MAX} casas.`

/** Encostar não é entrar: a borda que só toca a casa do lado não a toma, em casas. */
const SO_ENCOSTA = 0.05
/** Meia grossura de uma parede, em casas: a que corre na linha da grade segura os dois lados. */
const MEIA_PAREDE = 0.25
/** O passo de um traço, em casas. */
const PASSO = 0.5

/** A lava e a água escondida dos jogadores não entram na conta de quem anda (`aguaNoPiso`), mas são coisas do mestre no terreno. */
const foraDaContaDoPasso = ({ liquido, secret }: Agua): boolean => liquido === 'lava' || secret === true

/** O que só se lê onde a sombra passa, por andar. */
interface Leituras {
  /** `fundo` = a água é só o mar em volta do mapa, que não segura nada: serve à praia. */
  readonly molha: { readonly le: (q: number) => boolean; readonly fundo: boolean } | null
  readonly altura: ((q: number) => number) | null
  readonly cavada: ((q: number) => boolean) | null
}

export interface TerrenoDaSombra {
  readonly colunas: number
  readonly linhas: number
  /** O motivo que segura cada casa; 0 = livre. */
  readonly quem: Uint16Array
  readonly motivos: readonly string[]
  readonly quantas: (c: number, l: number, w: number, h: number) => number
  readonly andares: readonly Leituras[]
}

/** Guarda a leitura de cada casa: a sombra que anda uma casa lê só a fileira nova. */
function guardada<T extends number | boolean>(casas: number, ler: (q: number) => T): (q: number) => T {
  const lidas: T[] = new Array<T>(casas)
  return (q) => (lidas[q] ??= ler(q))
}

function pintarOAndar(map: MapData, piso: number, { colunas, linhas, quem }: Pick<TerrenoDaSombra, 'colunas' | 'linhas' | 'quem'>, motivo: (frase: string) => number): void {
  const { grid } = map
  const casasDe = ([x0, y0, x1, y1]: Caixa, fazer: (q: number) => void): void => {
    for (let l = Math.max(0, Math.floor(y0 + SO_ENCOSTA)); l < Math.min(linhas, Math.ceil(y1 - SO_ENCOSTA)); l += 1) {
      for (let c = Math.max(0, Math.floor(x0 + SO_ENCOSTA)); c < Math.min(colunas, Math.ceil(x1 - SO_ENCOSTA)); c += 1) fazer(l * colunas + c)
    }
  }
  const caixa = (c: Caixa, frase: string): void => {
    const qual = motivo(frase)
    casasDe(c, (q) => { quem[q] = qual })
  }
  const contorno = (pontos: readonly RegionPoint[], frase: string): void => {
    const [P, qual] = [pontos.map((p): Ponto => [p.x / grid, p.y / grid]), motivo(frase)]
    casasDe(caixaDosPontos(P), (q) => { if (dentroDoContorno(P, (q % colunas) + 0.5, Math.floor(q / colunas) + 0.5)) quem[q] = qual })
  }
  /** A faixa de um traço, e não a caixa dele: a de um rio na diagonal fecharia o mapa. `soNoLivre` = a parede de uma sala não toma a casa do lado de fora dela. */
  const faixa = (pontos: readonly RegionPoint[], meia: number, frase: string, soNoLivre = false): void => {
    const qual = motivo(frase)
    for (let i = 1; i < pontos.length; i += 1) {
      const [a, b] = [pontos[i - 1], pontos[i]]
      const passos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / grid / PASSO))
      for (let k = 0; k <= passos; k += 1) {
        const [x, y] = [(a.x + ((b.x - a.x) * k) / passos) / grid, (a.y + ((b.y - a.y) * k) / passos) / grid]
        const tocadas: number[] = []
        casasDe([x - meia - SO_ENCOSTA, y - meia - SO_ENCOSTA, x + meia + SO_ENCOSTA, y + meia + SO_ENCOSTA], (q) => tocadas.push(q))
        if (!soNoLivre || tocadas.every((q) => quem[q] === 0 || quem[q] === qual)) for (const q of tocadas) quem[q] = qual
      }
    }
  }
  const daqui = <T extends object>(lista: readonly T[] | undefined): readonly T[] => (lista ?? []).filter((item) => pisoDe(item) === piso)
  const daPeca = (b: ReturnType<typeof caixaDaPeca>, frase: string): void => {
    if (b !== null) caixa([b.minX / grid, b.minY / grid, b.maxX / grid, b.maxY / grid], frase)
  }

  for (const d of daqui(map.drawings)) {
    if ('points' in d && d.kind !== 'polygon') faixa(d.points, Math.max(MEIA_PAREDE, d.width / 2 / grid), d.kind === 'path' ? 'Passa um caminho aqui.' : 'Tem um desenho aqui.')
    else if (d.kind === 'line') faixa([{ x: d.x1, y: d.y1 }, { x: d.x2, y: d.y2 }], Math.max(MEIA_PAREDE, d.width / 2 / grid), 'Tem um desenho aqui.')
    else daPeca(caixaDaPeca('drawing', d, grid), 'Tem um desenho aqui.')
  }
  for (const { points, width } of daqui(map.lines)) faixa(points, Math.max(MEIA_PAREDE, width / 2 / grid), 'Tem um desenho aqui.')
  for (const { shape, op, noFundo } of daqui(map.floor)) {
    if (op === 'add' && noFundo !== true && shape.kind === 'corridor') faixa(shape.points, Math.max(...shape.points.map((p) => p.width)) / 2 / grid, map.cidade === undefined ? 'Passa um caminho aqui.' : 'Passa uma rua aqui.')
  }
  for (const a of daqui(map.aguas).filter(foraDaContaDoPasso)) {
    const [pontos, frase] = [pontosDoFio(curvaGuardada(a, grid)), a.liquido === 'lava' ? TEM_LAVA : TEM_AGUA]
    if (a.tipo === 'rio') faixa(pontos, larguraDoRio(a) / 2, frase)
    else contorno(pontos, frase)
  }
  for (const a of daqui(map.abismos)) contorno(a.pontos, 'Tem um buraco aqui.')
  for (const t of daqui(map.trilhos)) faixa(curvaDoTrilho(t, grid), t.bitola / 2 + MEIA_PAREDE, 'Passa um trilho aqui.')
  for (const c of daqui(map.carimbos)) daPeca(caixaDaPeca('carimbo', c, grid), 'Tem árvore ou pedra aqui.')
  for (const r of daqui(map.barranco?.riscos)) faixa(r.pontos, MEIA_PAREDE, 'Passa um barranco aqui.')
  if (piso === 0) for (const p of map.penhascos ?? []) faixa(p.pontos, p.raio / grid, 'Tem um penhasco aqui.')
  for (const e of daqui(map.stairs)) daPeca(caixaDaPeca('stair', e, grid), 'Tem uma escada aqui.')
  for (const p of daqui(map.props)) daPeca(caixaDaPeca('prop', p, grid), 'Tem um objeto aqui.')
  for (const r of daqui(map.regions)) contorno(r.points, r.room === undefined || r.room === null ? 'Tem uma área sua aqui.' : 'Tem uma sala aqui.')
  if (piso === 0 && map.cidade !== undefined) {
    // As casas, os monumentos e os aquedutos saem da conta do terreno livre, lida num mapa que só tem a cidade.
    const qual = motivo('Tem casa da cidade aqui.')
    const so: MapData = { ...map, walls: [], regions: [], props: [], tokens: [], pins: [], drawings: [], stairs: [], lines: [], lights: [], floor: [], texturas: [], carimbos: [], aguas: [], trilhos: [], abismos: [], penhascos: [], cavernas: [], lugares: [], barranco: undefined, alturas: undefined }
    ocupacaoDoMapa(so, 0).m.forEach((v, q) => { if (v === 1 && quem[q] === 0) quem[q] = qual })
    const { grade, moinhos } = map.cidade
    for (const moinho of moinhos?.lugares ?? []) {
      const { linha, largura } = pesDoMoinho(moinho)
      faixa(linha.map(([x, y]) => ({ x: x * grade, y: y * grade })), (largura / 2) * (grade / grid), 'Tem um moinho aqui.')
    }
  }
  const pronto = (nome: string, { x, y, largura, altura }: { readonly x: number; readonly y: number; readonly largura: number; readonly altura: number }): void => caixa([x / grid, y / grid, (x + largura) / grid, (y + altura) / grid], `Aqui já está “${nome}”.`)
  for (const b of daqui(map.basesDaMarinha)) pronto(b.nome.trim() === '' ? nomeDaBase(b) : b.nome, b)
  for (const m of daqui(map.megaestruturas)) pronto(m.nome.trim() === '' ? nomeDaMega(m) : m.nome, m)
  for (const l of daqui(lugaresVivos(map))) pronto(nomeNaPlaca(map, l), l)
  for (const { x1, y1, x2, y2 } of daqui(map.walls)) faixa([{ x: x1, y: y1 }, { x: x2, y: y2 }], MEIA_PAREDE - SO_ENCOSTA, 'Tem uma parede aqui.', true)
}

function lerOAndar(map: MapData, piso: number, colunas: number, casas: number): Leituras {
  const { grid } = map
  const meio = (q: number): RegionPoint => ({ x: ((q % colunas) + 0.5) * grid, y: (Math.floor(q / colunas) + 0.5) * grid })
  const molha = aguaNoPiso(map, piso)
  const caverna = cavernaDoPiso(map, piso)
  const blocos = caverna === undefined ? null : lerBlocos(caverna.blocos)
  return {
    molha: molha === null ? null : { le: guardada(casas, (q) => molha(meio(q))), fundo: !(map.aguas ?? []).some((a) => pisoDe(a) === piso && !foraDaContaDoPasso(a)) },
    altura: map.alturas === undefined ? null : guardada(casas, (q) => alturaNoPonto(map, meio(q), piso)),
    cavada: caverna === undefined || blocos === null ? null : guardada(casas, (q) => {
      const { x, y } = meio(q)
      return ehAberta(celulaEm(blocos, Math.floor((x / caverna.grade) * CELULAS), Math.floor((y / caverna.grade) * CELULAS)))
    }),
  }
}

/** Tudo o que segura o terreno. A ficha que anda e a luz que pisca não estão aqui: com elas o terreno é o mesmo. */
export const oQueSegura = (m: MapData): readonly unknown[] => [
  m.width, m.height, m.grid, m.walls, m.regions, m.props, m.drawings, m.stairs, m.lines, m.floor, m.carimbos, m.aguas, m.trilhos, m.abismos, m.barranco, m.penhascos, m.cavernas, m.alturas, m.cidade,
  m.lugares, m.basesDaMarinha, m.megaestruturas, m.ladoDeFora,
]
export const mesmasListas = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])
let ultimo: { readonly segura: readonly unknown[]; readonly terreno: TerrenoDaSombra } | null = null

/** O terreno dos andares dados. O mesmo mapa, com a ficha em outro canto, devolve o mesmo terreno. */
export function prepararTerreno(map: MapData, pisos: readonly number[]): TerrenoDaSombra {
  const segura = [...pisos, ...oQueSegura(map)]
  if (ultimo !== null && mesmasListas(ultimo.segura, segura)) return ultimo.terreno
  const [colunas, linhas] = [Math.ceil(map.width), Math.ceil(map.height)]
  const quem = new Uint16Array(colunas * linhas)
  const motivos: string[] = ['']
  const indice = new Map<string, number>()
  const motivo = (frase: string): number => {
    const ja = indice.get(frase)
    if (ja !== undefined) return ja
    indice.set(frase, motivos.length)
    return motivos.push(frase) - 1
  }
  for (const piso of pisos) pintarOAndar(map, piso, { colunas, linhas, quem }, motivo)
  const m = new Uint8Array(quem.length)
  for (let q = 0; q < m.length; q += 1) if (quem[q] !== 0) m[q] = 1
  const terreno: TerrenoDaSombra = { colunas, linhas, quem, motivos, quantas: contador({ colunas, linhas, m }), andares: pisos.map((piso) => lerOAndar(map, piso, colunas, quem.length)) }
  ultimo = { segura, terreno }
  return terreno
}

/** O canto de cima e da esquerda da sombra com o ponteiro no meio dela, em casas inteiras, sem sair pelo começo do mapa. */
export const cantoDaSombra = ([x, y]: Ponto, [w, h]: Ponto): Ponto => [Math.max(0, Math.round(x - w / 2)), Math.max(0, Math.round(y - h / 2))]

export interface ContaDaSombra {
  readonly cabe: boolean
  /** Cabe, e o mapa cresce para ela caber. */
  readonly cresce: boolean
  /** Por que não cabe, em poucas palavras. */
  readonly porque: string | null
  /** Passa do maior mapa que existe: nem por cima. */
  readonly semMapa: boolean
  /** A praia cai na beira do mar do mapa, e usa o mar dele. */
  readonly noMar: boolean
}
export interface PraiaNaMao {
  readonly entrada: EntradaDoLugar
  readonly tamanho: TamanhoDoLugar
}

const dentroDe = (c: number, l: number, [x, y, w, h]: readonly [number, number, number, number]): boolean => c >= x && l >= y && c < x + w && l < y + h

/** O lugar de `w` por `h` casas cabe com o canto em `[x, y]`? */
export function conferir({ colunas, linhas, quem, motivos, quantas, andares }: TerrenoDaSombra, [x, y]: Ponto, [w, h]: Ponto, praia?: PraiaNaMao): ContaDaSombra {
  const nao = (porque: string, semMapa = false): ContaDaSombra => ({ cabe: false, cresce: false, porque, semMapa, noMar: false })
  if (x + w > MAP_SIDE_MAX || y + h > MAP_SIDE_MAX) return nao(FIM_DO_MAPA, true)
  const cresce = x + w > colunas || y + h > linhas
  const [c1, l1] = [Math.min(colunas, x + w), Math.min(linhas, y + h)]
  const sim = (noMar: boolean): ContaDaSombra => ({ cabe: true, cresce, porque: null, semMapa: false, noMar })
  if (x >= c1 || y >= l1) return sim(false)
  const conta = new Map<string, number>()
  const mais = (frase: string): void => void conta.set(frase, (conta.get(frase) ?? 0) + 1)
  if (quantas(x, y, c1 - x, l1 - y) > 0) for (let l = y; l < l1; l += 1) for (let c = x; c < c1; c += 1) if (quem[l * colunas + c] !== 0) mais(motivos[quem[l * colunas + c]])
  const partes = praia === undefined ? null : marETerra(praia.entrada, [x, y], [w, h], FAIXA_DE_MAR[praia.tamanho])
  let [noMar, naAreia] = [0, 0]
  for (const { molha, altura, cavada } of andares) {
    if (molha === null && altura === null && cavada === null) continue
    for (let l = y; l < l1; l += 1) {
      for (let c = x; c < c1; c += 1) {
        const q = l * colunas + c
        if (molha !== null && (partes !== null || !molha.fundo) && molha.le(q)) {
          if (partes === null) mais(TEM_AGUA)
          else if (dentroDe(c, l, partes.mar)) noMar += 1
          else naAreia += 1
        }
        if (cavada?.(q) === true) mais(NA_CAVERNA)
        if (altura !== null && ((c > x && altura(q) !== altura(q - 1)) || (l > y && altura(q) !== altura(q - colunas)))) mais(NO_MORRO)
      }
    }
  }
  if (conta.size > 0) return nao([...conta].reduce((a, b) => (b[1] > a[1] ? b : a))[0])
  // A praia longe de qualquer água traz o mar dela; molhada, o mar do mapa tem de encher a faixa, e a areia ficar em terra.
  if (partes === null || noMar + naAreia === 0) return sim(false)
  const naBeira = noMar >= partes.mar[2] * partes.mar[3] * MAR_NA_FAIXA && naAreia <= partes.terra[2] * partes.terra[3] * MAR_NA_AREIA
  return naBeira ? sim(true) : nao(MAR_NO_SECO)
}
