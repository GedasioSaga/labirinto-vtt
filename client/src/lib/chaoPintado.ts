import type { AlvoDoBaldePorId, Drawing, PinceladaDeTextura, Region, RegionPoint } from '../types/map'
import { formaDoBalde, type RecorteDoBalde } from './baldeDeTextura'
import { perguntarDentroDoContorno } from './contornoEmFaixas'
import type { Caixa } from './texturas'

/**
 * O CHÃO PINTADO NUM PONTO (CONTRATO.md 11.11, a borda do penhasco do
 * continente no Desenhado): o id da textura que a ferramenta Texturas deixou
 * por cima naquele ponto, ou `null` (nada pintado, a borracha passou, ou uma
 * sala foi posta por cima). É o "chão do lado alto" que escolhe a linha de
 * cima da borda: grama, terra ou neve; `null` = a primeira (a grama).
 *
 * Os passos valem na ordem, o de depois por cima (como `pixi/texturasRaster.ts`
 * pinta): a resposta é a do ÚLTIMO passo que cobre o ponto. A força não conta:
 * a pincelada fraca ainda é o chão que o mestre escolheu ali.
 *
 * Puro: sem DOM nem Pixi. Cada tela pergunta com os passos que ELA recebeu.
 */

export type ConsultaDoChao = (p: RegionPoint) => string | null

const SEM_REGIOES: readonly Region[] = []
const SEM_DESENHOS: readonly Drawing[] = []

/** A mancha de um passo: o polígono cheio (`raio` `null`), ou tudo a até `raio` px do risco. */
interface Mancha {
  readonly pontos: readonly RegionPoint[]
  readonly raio: number | null
}

interface Passo {
  readonly caixa: Caixa
  readonly cobre: Cobre
  /**
   * O que o passo cobre como CHÃO: o mesmo que `cobre`, menos os recortes do
   * Balde. O traço desenhado por cima da tinta (a estrada a Pincel na grama)
   * esconde a textura, mas não abre buraco no chão; o recorte de área é
   * desenho cheio, que já é chão (`formasDeChao`).
   */
  readonly chao: Mancha
  readonly cobreComoChao: Cobre
  /** O que fica no ponto quando este passo o cobre (`null` = a borracha, a sala). */
  readonly textura: string | null
}

const NADA: ConsultaDoChao = () => null

type Cobre = (p: RegionPoint) => boolean

/** O dentro do polígono, com as arestas separadas só na primeira pergunta: a maioria dos passos nem chega a ser perguntada. */
function dentroDe(pontos: readonly RegionPoint[]): Cobre {
  let dentro: ((x: number, y: number) => boolean) | null = null
  return (p) => {
    dentro ??= perguntarDentroDoContorno(pontos.flatMap((q) => [q.x, q.y]))
    return dentro(p.x, p.y)
  }
}

const cobreAMancha = ({ pontos, raio }: Mancha): Cobre => (raio === null ? dentroDe(pontos) : (p) => pertoDoCaminho(p, pontos, false, raio))

interface PassoGuardado {
  readonly regioes: readonly Region[]
  readonly desenhos: readonly Drawing[]
  readonly passo: Passo | null
}

/** Cada passo guarda a forma da última conta: a borda viva pergunta do mesmo mapa bloco a bloco, com as mesmas listas. */
const passosGuardados = new WeakMap<PinceladaDeTextura, PassoGuardado>()

function passoPronto(item: PinceladaDeTextura, regioes: readonly Region[], desenhos: readonly Drawing[]): Passo | null {
  const guardado = passosGuardados.get(item)
  if (guardado !== undefined && guardado.regioes === regioes && guardado.desenhos === desenhos) return guardado.passo
  const passo = passoDe(item, regioes, desenhos)
  passosGuardados.set(item, { regioes, desenhos, passo })
  return passo
}

/** Os passos que ainda têm forma, na ordem em que foram dados. */
function passosDe(passos: readonly PinceladaDeTextura[], regioes: readonly Region[], desenhos: readonly Drawing[]): Passo[] {
  const lista: Passo[] = []
  for (const item of passos) {
    const passo = passoPronto(item, regioes, desenhos)
    if (passo !== null) lista.push(passo)
  }
  return lista
}

/** O último passo que cobre o ponto responde; `comoChao` pergunta pelo chão (`Passo.chao`), não pela textura à vista. */
function consultaDos(lista: readonly Passo[], comoChao: boolean): ConsultaDoChao {
  return (p) => {
    for (let i = lista.length - 1; i >= 0; i -= 1) {
      const passo = lista[i]
      const { caixa } = passo
      if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY) continue
      if (comoChao ? passo.cobreComoChao(p) : passo.cobre(p)) return passo.textura
    }
    return null
  }
}

/** A consulta dos passos (`MapData.texturas`); sem passos, sempre `null`. */
export function consultaDoChaoPintado(
  passos: readonly PinceladaDeTextura[] | undefined,
  regioes: readonly Region[],
  desenhos: readonly Drawing[],
): ConsultaDoChao {
  if (passos === undefined || passos.length === 0) return NADA
  const lista = passosDe(passos, regioes, desenhos)
  return lista.length === 0 ? NADA : consultaDos(lista, false)
}

/** O chão pintado como sim ou não, com a caixa de toda a tinta posta (fora dela não há tinta). */
export interface TintaDoChao {
  readonly tem: (p: RegionPoint) => boolean
  readonly caixa: Caixa
}

/**
 * A MESMA regra da consulta, como sim ou não (levantamento de 25/11/2026, Nº
 * 25: o terreno alto lia a tinta de outro jeito, somando a força e com
 * "Conta como Chão" desligado): os passos na ordem, o último vale e a força
 * não conta. Só o traço por cima da tinta não fura o chão (`Passo.chao`).
 * `null` = nenhum passo deixa textura.
 */
export function tintaDoChao(passos: readonly PinceladaDeTextura[] | undefined, regioes: readonly Region[], desenhos: readonly Drawing[]): TintaDoChao | null {
  if (passos === undefined || passos.length === 0) return null
  const lista = passosDe(passos, regioes, desenhos)
  const poem = lista.filter((passo) => passo.textura !== null)
  if (poem.length === 0) return null
  const consulta = consultaDos(lista, true)
  return { tem: (p) => consulta(p) !== null, caixa: poem.map((passo) => passo.caixa).reduce(juntaCaixas) }
}

/** As colunas e linhas de células cujo centro cai na caixa. */
interface FaixaDeCelulas {
  readonly col0: number
  readonly row0: number
  readonly cols: number
  readonly rows: number
}

function faixaDaCaixa(caixa: Caixa, lado: number): FaixaDeCelulas {
  const contar = (primeira: number, ate: number): number => {
    let n = 0
    while ((primeira + n + 0.5) * lado <= ate) n += 1
    return n
  }
  const col0 = Math.ceil(caixa.minX / lado - 0.5)
  const row0 = Math.ceil(caixa.minY / lado - 0.5)
  return { col0, row0, cols: contar(col0, caixa.maxX), rows: contar(row0, caixa.maxY) }
}

/**
 * Enche as células com o centro no polígono, a regra de `dentroDoPoligono`
 * por LINHA: os cruzamentos da altura do centro são contados uma vez, e cada
 * célula só vê quantos ficam à direita dela.
 */
function encherPoligono(marcas: Uint8Array, { col0, row0, cols, rows }: FaixaDeCelulas, lado: number, pontos: readonly RegionPoint[]): void {
  for (let r = 0; r < rows; r += 1) {
    const y = (row0 + r + 0.5) * lado
    const cruzamentos: number[] = []
    for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i, i += 1) {
      const a = pontos[i]
      const b = pontos[j]
      if (a.y > y === b.y > y) continue
      // A mesma expressão de `dentroDoPoligono`: o centro em cima da linha arredonda para o mesmo lado.
      const x = ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
      // Ponto torto do arquivo: lá a comparação com ele dá sempre falso.
      if (!Number.isNaN(x)) cruzamentos.push(x)
    }
    cruzamentos.sort((a, b) => a - b)
    let passados = 0
    for (let c = 0; c < cols; c += 1) {
      const x = (col0 + c + 0.5) * lado
      while (passados < cruzamentos.length && !(x < cruzamentos[passados])) passados += 1
      if ((cruzamentos.length - passados) % 2 === 1) marcas[c * rows + r] = 1
    }
  }
}

/** Enche as células com o centro a até `raio` do risco, medindo cada trecho só contra as células perto dele. */
function encherRisco(marcas: Uint8Array, { col0, row0, cols, rows }: FaixaDeCelulas, lado: number, pontos: readonly RegionPoint[], raio: number): void {
  // Ponto que não é número: a distância ao risco inteiro não existe, e ele não cobre nada.
  if (!pontos.every(finito)) return
  const ultimo = Math.max(1, pontos.length - 1)
  for (let i = 0; i < ultimo; i += 1) {
    const a = pontos[i]
    const b = pontos[Math.min(i + 1, pontos.length - 1)]
    // Uma célula de folga em volta: quem decide é a distância, a caixa só poupa.
    const c0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - raio) / lado) - 1 - col0)
    const c1 = Math.min(cols - 1, Math.ceil((Math.max(a.x, b.x) + raio) / lado) + 1 - col0)
    const r0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - raio) / lado) - 1 - row0)
    const r1 = Math.min(rows - 1, Math.ceil((Math.max(a.y, b.y) + raio) / lado) + 1 - row0)
    for (let c = c0; c <= c1; c += 1) {
      for (let r = r0; r <= r1; r += 1) {
        const k = c * rows + r
        if (marcas[k] === 0 && distanciaAoSegmento({ x: (col0 + c + 0.5) * lado, y: (row0 + r + 0.5) * lado }, a, b) <= raio) marcas[k] = 1
      }
    }
  }
}

/** As células que um passo cobre: trios (coluna, primeira linha, linha depois da última), coluna por coluna. */
interface Cobertura {
  /** A sala ou o desenho que o passo enche. Outro objeto = forma mexida; nenhum dos dois = o passo traz a própria forma. */
  readonly regiao: Region | undefined
  readonly desenho: Drawing | undefined
  readonly lado: number
  readonly area: Caixa
  readonly poe: boolean
  readonly corridas: readonly number[]
}

/** Cada passo guarda a última cobertura dele: num arrasto, só o passo da forma arrastada é refeito. */
const coberturas = new WeakMap<PinceladaDeTextura, Cobertura>()

function alvoPeloId(item: PinceladaDeTextura): AlvoDoBaldePorId | null {
  if (item.tipo === 'sala') return { tipo: 'regiao', id: item.regiao }
  return (item.tipo === 'balde' || item.tipo === 'esvaziar') && item.alvo.tipo !== 'area' ? item.alvo : null
}

function corridasDaMancha(chao: Mancha, caixa: Caixa, lado: number): number[] {
  const faixa = faixaDaCaixa(caixa, lado)
  const { col0, row0, cols, rows } = faixa
  const marcas = new Uint8Array(cols * rows)
  if (chao.raio === null) encherPoligono(marcas, faixa, lado, chao.pontos)
  else encherRisco(marcas, faixa, lado, chao.pontos, chao.raio)
  const corridas: number[] = []
  for (let c = 0; c < cols; c += 1) {
    let r = 0
    while (r < rows) {
      const comeco = r
      while (r < rows && marcas[c * rows + r] === 1) r += 1
      if (r > comeco) corridas.push(col0 + c, row0 + comeco, row0 + r)
      r += 1
    }
  }
  return corridas
}

function coberturaDe(item: PinceladaDeTextura, regioes: readonly Region[], desenhos: readonly Drawing[], lado: number, area: Caixa): Cobertura {
  const alvo = alvoPeloId(item)
  const regiao = alvo?.tipo === 'regiao' ? regioes.find((r) => r.id === alvo.id) : undefined
  const desenho = alvo?.tipo === 'desenho' ? desenhos.find((d) => d.id === alvo.id) : undefined
  const guardada = coberturas.get(item)
  if (guardada !== undefined && guardada.regiao === regiao && guardada.desenho === desenho && guardada.lado === lado && mesmaCaixa(guardada.area, area)) return guardada
  // Só a forma do alvo entra: o que está por cima dela (os recortes do Balde) não tira chão.
  const passo = passoDe(item, regiao === undefined ? SEM_REGIOES : [regiao], desenho === undefined ? SEM_DESENHOS : [desenho])
  const corridas = passo === null ? [] : corridasDaMancha(passo.chao, cortada(passo.caixa, area), lado)
  const cobertura: Cobertura = { regiao, desenho, lado, area, poe: passo !== null && passo.textura !== null, corridas }
  coberturas.set(item, cobertura)
  return cobertura
}

const SEM_TINTA = 1
const COM_TINTA = 2

/**
 * As células de `lado` px (alinhadas à origem do mundo, como os blocos do
 * Chão) cujo CENTRO tem chão pintado pela regra de `tintaDoChao`. Cada passo só
 * olha as células da caixa dele dentro da `area` (o mapa: coordenada torta
 * do arquivo não vira um laço sem fim), na ordem: o de depois vale por cima.
 * É a tinta posta em blocos, para quem pensa o chão em peças ("Fora do
 * Chão", `lib/offFloor.ts`). Sem tinta, nenhuma.
 */
export function celulasDoChaoPintado(
  passos: readonly PinceladaDeTextura[],
  regioes: readonly Region[],
  desenhos: readonly Drawing[],
  lado: number,
  area: Caixa,
): { col: number; row: number }[] {
  if (passos.length === 0 || !(Number.isFinite(lado) && lado > 0)) return []
  const feitas = passos.map((item) => coberturaDe(item, regioes, desenhos, lado, area))
  let col0 = Infinity
  let row0 = Infinity
  let col1 = -Infinity
  let row1 = -Infinity
  for (const { corridas } of feitas) {
    for (let k = 0; k < corridas.length; k += 3) {
      col0 = Math.min(col0, corridas[k])
      col1 = Math.max(col1, corridas[k] + 1)
      row0 = Math.min(row0, corridas[k + 1])
      row1 = Math.max(row1, corridas[k + 2])
    }
  }
  if (!(col0 < col1)) return []
  const altura = row1 - row0
  const estado = new Uint8Array((col1 - col0) * altura)
  // A ordem de saída é a da primeira vez em que cada célula apareceu.
  const ordem: number[] = []
  for (const { corridas, poe } of feitas) {
    for (let k = 0; k < corridas.length; k += 3) {
      const coluna = (corridas[k] - col0) * altura - row0
      for (let i = coluna + corridas[k + 1]; i < coluna + corridas[k + 2]; i += 1) {
        if (estado[i] === 0) ordem.push(i)
        estado[i] = poe ? COM_TINTA : SEM_TINTA
      }
    }
  }
  return ordem.filter((i) => estado[i] === COM_TINTA).map((i) => ({ col: col0 + Math.floor(i / altura), row: row0 + (i % altura) }))
}

/** Uma forma cheia que é chão, com o piso dela. */
export interface FormaDeChao {
  readonly pontos: readonly RegionPoint[]
  readonly piso: number | undefined
}

function finito(p: RegionPoint): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y)
}

/** Sala (com ou sem fundo) ou região comum com fundo; a que o mestre esconde ("Esconder") não. */
function regiaoDeChao(r: Region): boolean {
  return r.hidden !== true && (r.room !== undefined || r.filled !== false) && r.points.length >= 3 && r.points.every(finito)
}

const contornoPorDesenho = new WeakMap<Drawing, RegionPoint[] | null>()

/**
 * O contorno do desenho cheio: a forma do Balde com o desenho sozinho (quem
 * está por cima não tira chão). Guardado pelo desenho: o que não mudou devolve
 * a MESMA lista de pontos, e quem guarda conta por ela não refaz nada.
 */
function contornoDoDesenhoCheio(d: Drawing): RegionPoint[] | null {
  let contorno = contornoPorDesenho.get(d)
  if (contorno === undefined) {
    contorno = formaDoBalde({ tipo: 'desenho', id: d.id }, SEM_REGIOES, [d])?.contorno ?? null
    contornoPorDesenho.set(d, contorno)
  }
  return contorno
}

const formasGuardadas = new WeakMap<readonly Region[], { desenhos: readonly Drawing[]; formas: FormaDeChao[] }>()

/**
 * AS FORMAS CHEIAS QUE SÃO CHÃO além das peças e da tinta (levantamento de
 * 25/11/2026, frente D: uma definição só de chão): Sala, região com fundo e
 * desenho cheio (polígono do Balde do Pincel, forma preenchida; a mesma
 * mancha que o Balde de textura enche). Quem lê: o terreno alto
 * (`lib/terrenoAlto.ts`), o "Fora do Chão: bloqueado" (`lib/offFloor.ts`) e o
 * abrigo da chuva (`lib/abrigoDoAmbiente.ts`). As mesmas listas devolvem a
 * MESMA lista.
 */
export function formasDeChao(regioes: readonly Region[], desenhos: readonly Drawing[]): FormaDeChao[] {
  const guardada = formasGuardadas.get(regioes)
  if (guardada !== undefined && guardada.desenhos === desenhos) return guardada.formas
  const formas: FormaDeChao[] = regioes.filter(regiaoDeChao).map((r) => ({ pontos: r.points, piso: r.piso }))
  for (const d of desenhos) {
    const pontos = contornoDoDesenhoCheio(d)
    if (pontos !== null) formas.push({ pontos, piso: d.piso })
  }
  formasGuardadas.set(regioes, { desenhos, formas })
  return formas
}

function passoSemRecorte(caixa: Caixa, chao: Mancha, textura: string | null): Passo {
  const cobreComoChao = cobreAMancha(chao)
  return { caixa, cobre: cobreComoChao, chao, cobreComoChao, textura }
}

function passoDe(item: PinceladaDeTextura, regioes: readonly Region[], desenhos: readonly Drawing[]): Passo | null {
  switch (item.tipo) {
    case 'pincel':
    case 'borracha': {
      if (item.pontos.length === 0 || !(item.raio > 0)) return null
      const { pontos, raio } = item
      const chao: Mancha = { pontos, raio }
      return passoSemRecorte(caixaDe(pontos, raio), chao, item.tipo === 'pincel' ? item.textura : null)
    }
    case 'balde': {
      const forma = formaDoBalde(item.alvo, regioes, desenhos)
      if (forma === null) return null
      const { contorno, recortes } = forma
      const chao: Mancha = { pontos: contorno, raio: null }
      const cobreComoChao = cobreAMancha(chao)
      const recorta = recortes.map(cobreORecorte)
      return { caixa: forma.caixa, cobre: (p) => cobreComoChao(p) && !recorta.some((r) => r(p)), chao, cobreComoChao, textura: item.textura }
    }
    case 'esvaziar': {
      // O Alt + clique do Balde tira a textura da forma inteira (sem recortes, como a sala).
      const forma = formaDoBalde(item.alvo, regioes, desenhos)
      if (forma === null) return null
      const chao: Mancha = { pontos: forma.contorno, raio: null }
      return passoSemRecorte(forma.caixa, chao, null)
    }
    case 'sala': {
      const regiao = regioes.find((r) => r.id === item.regiao)
      if (regiao === undefined || regiao.points.length < 3) return null
      const chao: Mancha = { pontos: regiao.points, raio: null }
      return passoSemRecorte(caixaDe(regiao.points, 0), chao, null)
    }
  }
}

/** A caixa vem antes da conta: um balde grande tem centenas de desenhos por cima, e o ponto está perto de um ou dois. */
function cobreORecorte(r: RecorteDoBalde): Cobre {
  const meia = r.tipo === 'area' ? 0 : r.largura / 2
  const caixa = caixaDe(r.pontos, meia)
  const cobre: Cobre = r.tipo === 'area' ? dentroDe(r.pontos) : (p) => pertoDoCaminho(p, r.pontos, r.fechada, meia)
  return (p) => p.x >= caixa.minX && p.x <= caixa.maxX && p.y >= caixa.minY && p.y <= caixa.maxY && cobre(p)
}

function juntaCaixas(a: Caixa, b: Caixa): Caixa {
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }
}

function cortada(a: Caixa, b: Caixa): Caixa {
  return { minX: Math.max(a.minX, b.minX), minY: Math.max(a.minY, b.minY), maxX: Math.min(a.maxX, b.maxX), maxY: Math.min(a.maxY, b.maxY) }
}

function mesmaCaixa(a: Caixa, b: Caixa): boolean {
  return a.minX === b.minX && a.minY === b.minY && a.maxX === b.maxX && a.maxY === b.maxY
}

function caixaDe(pontos: readonly RegionPoint[], folga: number): Caixa {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const q of pontos) {
    minX = Math.min(minX, q.x)
    minY = Math.min(minY, q.y)
    maxX = Math.max(maxX, q.x)
    maxY = Math.max(maxY, q.y)
  }
  return { minX: minX - folga, minY: minY - folga, maxX: maxX + folga, maxY: maxY + folga }
}

/**
 * O ponto está a até `limite` do caminho? Um ponto só vale pela distância a ele. O pedaço cuja caixa nem chega perto sai
 * sem conta: a borda viva pergunta isto milhões de vezes ao abrir um mapa grande todo pintado (24/12/2026).
 */
function pertoDoCaminho(p: RegionPoint, pontos: readonly RegionPoint[], fechado: boolean, limite: number): boolean {
  if (pontos.length === 1) return Math.hypot(p.x - pontos[0].x, p.y - pontos[0].y) <= limite
  const lados = fechado ? pontos.length : pontos.length - 1
  for (let i = 0; i < lados; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    if ((p.x < a.x - limite && p.x < b.x - limite) || (p.x > a.x + limite && p.x > b.x + limite)) continue
    if ((p.y < a.y - limite && p.y < b.y - limite) || (p.y > a.y + limite && p.y > b.y + limite)) continue
    if (distanciaAoSegmento(p, a, b) <= limite) return true
  }
  return false
}

function distanciaAoSegmento(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const u = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - (a.x + dx * u), p.y - (a.y + dy * u))
}
