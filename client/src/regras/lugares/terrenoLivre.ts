/**
 * ONDE CABE UM LUGAR PRONTO: o pedaço livre mais perto de um ponto. O que é do mestre fica como está: sala, parede, objeto, água, desenho, árvore,
 * rua, casa, monumento e aqueduto da cidade, ficha e pino seguram o terreno deles. Do chão, só os Caminhos contam: o lugar pode nascer em cima do gramado. Puro.
 */
import { naAreiaPintada } from '../../lib/agua/bancos'
import { aguaNoPiso } from '../../lib/agua/regra'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import { CASA, FORA, LIVRE, RESERVADO, RUA, caixaDosPontos, dentroDoContorno, type Caixa, type Ponto } from '../cidade/contas'
import { ESCOLHAS_PADRAO } from '../cidade/gestos'
import { MEIO_AQUEDUTO, cantosDoMonumento } from '../cidade/imperio/obstaculos'
import { cenaDoMapa } from '../cidade/noMapa'
import { marComTerra } from '../cidade/obstaculos'
import { casasDoMapa } from '../cidade/paredes'
import { caixasDoMestre } from '../cidade/pronta/coisasDoMestre'
import { terrenoDoBairro } from '../cidade/terreno'
import { lugaresVivos } from './vivos'

/** Onde pôr: no livre mais perto de um ponto (px de mundo), ou com o canto de cima e da esquerda exatamente em `em` (casas). */
export type OndeCai = { readonly x: number; readonly y: number } | { readonly em: Ponto }
/** O que nasce no canto apontado: passando da borda, o mapa cresce. */
export const noCanto = (map: MapData, em: Ponto, [w, h]: Ponto): { readonly em: Ponto; readonly cresceu: boolean } => ({ em, cresceu: em[0] + w > Math.ceil(map.width) || em[1] + h > Math.ceil(map.height) })

/** Em volta do que já existe, em casas. */
const FOLGA = 1
/** Acima disto, em casas de lado, a busca anda de duas em duas. */
const MAPA_GRANDE = 320

/** Só o que está no piso dado, e do chão só os Caminhos (a rua é um deles). */
function soDoPiso(map: MapData, piso: number): MapData {
  const doPiso = <T extends object>(lista: readonly T[]): T[] => lista.filter((item) => pisoDe(item) === piso)
  return {
    ...map,
    walls: doPiso(map.walls), regions: doPiso(map.regions), props: doPiso(map.props), drawings: doPiso(map.drawings), stairs: doPiso(map.stairs), lines: doPiso(map.lines), floor: [], texturas: [],
    ...(map.carimbos === undefined ? {} : { carimbos: doPiso(map.carimbos) }), ...(map.aguas === undefined ? {} : { aguas: doPiso(map.aguas) }),
  }
}

/** O mapa em casas: 1 = ocupada. */
export interface Ocupacao {
  readonly colunas: number
  readonly linhas: number
  readonly m: Uint8Array
}

export function ocupacaoDoMapa(map: MapData, piso: number): Ocupacao {
  const { grid } = map
  const [colunas, linhas] = [Math.ceil(map.width), Math.ceil(map.height)]
  const m = new Uint8Array(colunas * linhas)
  const por = ([x0, y0, x1, y1]: Caixa, folga = FOLGA): void => {
    for (let l = Math.max(0, Math.floor(y0 - folga)); l < Math.min(linhas, Math.ceil(y1 + folga)); l += 1) {
      for (let c = Math.max(0, Math.floor(x0 - folga)); c < Math.min(colunas, Math.ceil(x1 + folga)); c += 1) m[l * colunas + c] = 1
    }
  }
  /** A faixa de um traço, ponto a ponto. */
  const porTraco = (a: Ponto, b: Ponto, meia: number): void => {
    const passos = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])))
    for (let k = 0; k <= passos; k += 1) {
      const [x, y] = [a[0] + ((b[0] - a[0]) * k) / passos, a[1] + ((b[1] - a[1]) * k) / passos]
      por([x - meia, y - meia, x + meia, y + meia], 0.4)
    }
  }
  for (const caixa of caixasDoMestre(soDoPiso(map, piso), grid)) por(caixa)
  for (const f of map.tokens) if (pisoDe(f) === piso) por([f.x / grid - 0.5, f.y / grid - 0.5, f.x / grid + 0.5, f.y / grid + 0.5])
  for (const p of map.pins) if (pisoDe(p) === piso) por([p.x / grid - 0.5, p.y / grid - 0.5, p.x / grid + 0.5, p.y / grid + 0.5])
  // O Caminho e a rua contam pela faixa deles, e não pela caixa: a de uma rua torta tomaria o bairro.
  for (const { shape, op, ...resto } of map.floor) {
    if (op !== 'add' || shape.kind !== 'corridor' || pisoDe(resto) !== piso) continue
    for (let i = 1; i < shape.points.length; i += 1) {
      const [a, b] = [shape.points[i - 1], shape.points[i]]
      porTraco([a.x / grid, a.y / grid], [b.x / grid, b.y / grid], Math.max(a.width, b.width) / 2 / grid)
    }
  }
  if (piso === 0) {
    for (const { cantos } of casasDoMapa(map)?.casas ?? []) {
      const [xs, ys] = [cantos.map((p) => p[0] / grid), cantos.map((p) => p[1] / grid)]
      por([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 0.4)
    }
    // O pátio do palácio e a areia da arena não têm peça que barre, e são do monumento. Ele pode estar torto: a caixa tomaria a rua do lado.
    const daCidade = (map.cidade?.grade ?? grid) / grid
    for (const monumento of map.cidade?.monumentos ?? []) {
      const P = cantosDoMonumento(monumento, FOLGA / daCidade)
      const [x0, y0, x1, y1] = caixaDosPontos(P)
      for (let l = Math.max(0, Math.floor(y0 * daCidade)); l < Math.min(linhas, Math.ceil(y1 * daCidade)); l += 1) {
        for (let c = Math.max(0, Math.floor(x0 * daCidade)); c < Math.min(colunas, Math.ceil(x1 * daCidade)); c += 1) if (dentroDoContorno(P, (c + 0.5) / daCidade, (l + 0.5) / daCidade)) m[l * colunas + c] = 1
      }
    }
    for (const { p } of map.cidade?.aquedutos ?? []) p.forEach(([x, y], i) => { if (i > 0) porTraco([p[i - 1][0] * daCidade, p[i - 1][1] * daCidade], [x * daCidade, y * daCidade], MEIO_AQUEDUTO * daCidade) })
  }
  for (const lugar of lugaresVivos(map) ?? []) if (pisoDe(lugar) === piso) por([lugar.x / grid, lugar.y / grid, (lugar.x + lugar.largura) / grid, (lugar.y + lugar.altura) / grid])
  return { colunas, linhas, m }
}

/** A cidade em casas do mapa: o que está tomado, o que é rua, o que é água e o que só a areia do mar, com a margem dela, toma. */
export function lerACidade(map: MapData): { readonly ocupado: Ocupacao; readonly rua: Uint8Array; readonly agua: Uint8Array; readonly areia: Uint8Array } {
  // O mar com terra cobre o mapa inteiro na conta comum: quem diz onde ele molha é o terreno da cidade.
  const mar = marComTerra(map)
  const ocupado = ocupacaoDoMapa(mar === undefined ? map : { ...map, aguas: map.aguas?.filter((a) => a !== mar) }, 0)
  const cena = cenaDoMapa(map)
  const daCidade = cena.grade / map.grid
  const [W, H] = [map.width / daCidade, map.height / daCidade]
  // Casa nenhuma fica na areia, e por isso o terreno da cidade a conta como o mar: onde molha de verdade, só a água diz.
  const molha = mar === undefined ? null : aguaNoPiso(map, 0)
  const { M } = terrenoDoBairro(cena, { id: 0, contorno: [[0, 0], [W, 0], [W, H], [0, H]], semente: 0, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [] }, cena.casas)
  const [rua, agua, areia] = [new Uint8Array(ocupado.m.length), new Uint8Array(ocupado.m.length), new Uint8Array(ocupado.m.length)]
  const comCoisa = ocupado.m.slice()
  const margem: number[] = []
  for (let j = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1) {
      const v = M.m[j * M.L + i]
      if (v === LIVRE || v === FORA) continue
      const c = Math.floor((M.x0 + (i + 0.5) / 2) * daCidade)
      const l = Math.floor((M.y0 + (j + 0.5) / 2) * daCidade)
      if (c < 0 || l < 0 || c >= ocupado.colunas || l >= ocupado.linhas) continue
      const q = l * ocupado.colunas + c
      ocupado.m[q] = 1
      if (v === RUA) rua[q] = 1
      if (v === RUA || v === CASA || v === RESERVADO) comCoisa[q] = 1
      else if (mar !== undefined && agua[q] === 0 && areia[q] === 0) {
        const meio = { x: (c + 0.5) * map.grid, y: (l + 0.5) * map.grid }
        if (molha?.(meio) === true) agua[q] = 1
        else if (naAreiaPintada(mar.bancos, map.grid, meio.x, meio.y)) areia[q] = 1
        else margem.push(q)
      }
    }
  }
  // Atrás da areia o terreno da cidade ainda barra uma casa de terra seca: a praia pode pisar nela. A beira do penhasco não tem areia, e segue barrada.
  const { colunas } = ocupado
  for (const q of margem.filter((m) => [-colunas - 1, -colunas, -colunas + 1, -1, 1, colunas - 1, colunas, colunas + 1].some((d) => areia[m + d] === 1))) areia[q] = 1
  comCoisa.forEach((v, q) => {
    if (v === 1) areia[q] = 0
  })
  return { ocupado, rua, agua, areia }
}

/** Quantas casas ocupadas há numa caixa: a soma guardada responde sem olhar casa por casa. */
export function contador({ colunas, linhas, m }: Ocupacao): (c: number, l: number, w: number, h: number) => number {
  const soma = new Uint32Array((colunas + 1) * (linhas + 1))
  for (let l = 0; l < linhas; l += 1) {
    let daLinha = 0
    for (let c = 0; c < colunas; c += 1) {
      daLinha += m[l * colunas + c]
      soma[(l + 1) * (colunas + 1) + c + 1] = soma[l * (colunas + 1) + c + 1] + daLinha
    }
  }
  const em = (c: number, l: number): number => soma[l * (colunas + 1) + c]
  return (c, l, w, h) => em(c + w, l + h) - em(c, l + h) - em(c + w, l) + em(c, l)
}

/** O canto do pedaço livre de `w` por `h` casas com o meio mais perto de `alvo`; `null` = não há no mapa. `outrosPisos`: os andares que também têm de estar livres ali. */
export function terrenoLivre(map: MapData, piso: number, [w, h]: Ponto, alvo: Ponto, outrosPisos: readonly number[] = []): Ponto | null {
  // O mar com terra, e o canal da capital, têm a caixa do mapa inteiro: onde eles molham mesmo é a leitura da cidade que diz.
  const ocupacao = piso === 0 && marComTerra(map) !== undefined ? lerACidade(map).ocupado : ocupacaoDoMapa(map, piso)
  for (const outro of outrosPisos) ocupacaoDoMapa(map, outro).m.forEach((v, i) => { if (v === 1) ocupacao.m[i] = 1 })
  const quantas = contador(ocupacao)
  const passo = Math.max(ocupacao.colunas, ocupacao.linhas) > MAPA_GRANDE ? 2 : 1
  let melhor: Ponto | null = null
  let menor = Number.POSITIVE_INFINITY
  for (let l = 0; l + h <= ocupacao.linhas; l += passo) {
    for (let c = 0; c + w <= ocupacao.colunas; c += passo) {
      const d = (c + w / 2 - alvo[0]) ** 2 + (l + h / 2 - alvo[1]) ** 2
      if (d >= menor || quantas(c, l, w, h) > 0) continue
      menor = d
      melhor = [c, l]
    }
  }
  return melhor
}
