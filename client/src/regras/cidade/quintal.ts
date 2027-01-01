/**
 * O QUINTAL DAS CASAS (P30): pátios, puxados, muretas, hortas e copas no chão que sobrou dentro do bairro. Só enfeite:
 * não segura passo nem visão. Cada coisa nasce do lugar dela (a casa, o ponto da grade), nunca de uma fila, para um gesto
 * num canto não trocar o quintal do outro. Fora do bairro só nasce o campo em volta, se ligado (`campo.ts`). Puro.
 */
import type { BairroDoMapa, CasaLeve } from '../../types/mapa/cidade'
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from './blocoDoQuintal'
import { campoDaCidade, temChaoForaDosBairros } from './campo'
import { CASA, FORA, LIVRE, RESERVADO, RUA, caixaDosPontos, caixasSeTocam, cantosDoRetangulo, comprimento, curto, dentroDoContorno, mistura, naMalha, novaMalha, sorte, varrerContorno, varrerLinha, type Caixa, type Ponto } from './contas'
import { copaDoTamanho, moitaDaSorte } from './copas'
import { campoDeAreia, plantasDaTerra } from './emVolta/naCidade'
import { giroDoMoinho } from './estilo'
import { meioDoLargo, vidaDoParque } from './formatos/parque'
import { arvoreDoImperio, vidaDoImperio } from './imperio/vidaDoImperio'
import { campoDaCena } from './mar/campoDaCena'
import { portoDaCidade } from './mar/porto'
import { BAIRRO, MODELO, medidaDoModelo, X, Y, cantosDaCasa, lugarDaCasa } from './modelos'
import { quemFicaNaPraca } from './pecasDaPraca'
import { quintalDoConstrutor } from '../construtor/quintal'
import { vidaDaPraca } from './praca'
import { barradoDoQuintal, caixaDaRua, riscar, riscarARua, riscarAAgua, riscarOBarrado, type CenaDaCidade } from './terreno'
import { arvoreDoSul, vidaBranca } from './vidaBranca'

const VOLTA = Math.PI * 2
const PASSO_DAS_COPAS = 2.6
/** Dos pontos da grade, quantos tentam uma copa ou moita. */
const VONTADE_DE_COPA = 0.62
const MAIOR_PATIO = 4.5
const MENOR_PATIO = 3

export interface QuintalDaCidade {
  readonly pecas: readonly PecaDoQuintal[]
  /** Quantos pátios couberam em cada bairro. */
  readonly patios: ReadonlyMap<number, number>
  /** Quantas roças e copas nasceram no campo em volta. */
  readonly noCampo: number
}

type Deitavel = 'horta' | 'galinheiro' | 'troncos' | 'varal'

/** O chafariz e a feira de cada praça que não é de bairro nenhum, e as copas do parque grande. */
function vidaDosLargos(cena: CenaDaCidade, pecas: PecaDoQuintal[]): void {
  const trilhas = cena.ruas.filter((r) => r.largo === 'miolo').map((r) => r.linha)
  for (const { linha, largura, largo } of cena.ruas) {
    if (largo !== 'praca' && largo !== 'parque') continue
    const volta = linha.slice(0, -1)
    if (largo === 'parque') {
      vidaDoParque(volta, trilhas.filter(([p]) => dentroDoContorno(volta, p[0], p[1]) || comprimento(p[0] - volta[0][0], p[1] - volta[0][1]) < largura), pecas, (x, y, raio, h) => arvoreDaTerra(cena, x, y, raio, h) ?? copaDoTamanho(x, y, raio, h))
      continue
    }
    const [x, y] = meioDoLargo(volta)
    vidaDaPraca({ x, y, raio: curto(Math.min(...volta.map(([px, py]) => comprimento(px - x, py - y)))) }, pecas, cena.estilo)
  }
}

/** `onde` = a parte que tem de sair certa: o bairro longe dela não se refaz, e o quintal dele não vem. Ausente = a cidade toda. */
export function quintalDaCidade(cena: CenaDaCidade, onde?: Caixa): QuintalDaCidade {
  const pecas: PecaDoQuintal[] = []
  const patios = new Map<number, number>()
  const fica = quemFicaNaPraca(cena.limpas ?? [])
  const conta = ({ contorno }: BairroDoMapa): boolean => onde === undefined || caixasSeTocam(caixaDosPontos(contorno, 2), onde)
  const nascidos = new Set(cena.doConstrutor?.bairros)
  cena.bairros.forEach((bairro, i) => {
    if (conta(bairro) && !nascidos.has(bairro.id)) patios.set(bairro.id, quintalDoBairro(cena, bairro, cena.bairros.slice(0, i), pecas))
  })
  for (const bairro of cena.bairros) if (bairro.praca !== undefined && conta(bairro)) vidaDaPraca(bairro.praca, pecas, cena.estilo, fica)
  if (cena.doConstrutor !== undefined) pecas.push(...quintalDoConstrutor(cena.doConstrutor, cena.casas, onde))
  if (onde === undefined || cena.ruas.some((r) => r.largo !== undefined && caixasSeTocam(caixaDaRua(r), onde))) vidaDosLargos(cena, pecas)
  plantasDaTerra(cena, pecas, 0, false)
  const nosBairros = pecas.length
  if (onde === undefined || temChaoForaDosBairros(cena, onde)) {
    campoDaCidade(cena, pecas)
    campoDeAreia(cena, pecas, (x, y, raio, h) => arvoreDaTerra(cena, x, y, raio, h) ?? copaDoTamanho(x, y, raio, h))
  }
  const noCampo = pecas.length - nosBairros
  if (cena.mar?.deCais !== true && cena.mar?.enfeites?.abismo !== true) portoDaCidade(cena, pecas)
  if (cena.imperio !== undefined || (cena.monumentos ?? []).length > 0) {
    const daCapital = pecas.length
    vidaDoImperio(cena, pecas)
    plantasDaTerra(cena, pecas, daCapital, true)
  }
  for (const [, x, y, tam] of cena.moinhos?.lugares ?? []) pecas.push({ tipo: 'objeto', peca: 'moinho', x, y, giro: giroDoMoinho(x, y), tam })
  return { pecas, patios, noCampo }
}

/** Põe em `pecas` o quintal deste bairro e devolve quantos pátios couberam. `antes` = os que já têm o deles: chão em comum é do primeiro. */
export function quintalDoBairro(cena: CenaDaCidade, bairro: BairroDoMapa, antes: readonly BairroDoMapa[], pecas: PecaDoQuintal[]): number {
  const caixa = caixaDosPontos(bairro.contorno, 2)
  const M = novaMalha(caixa)
  varrerContorno(M, bairro.contorno, (q) => { M.m[q] = LIVRE })
  for (const outro of antes) if (caixasSeTocam(caixaDosPontos(outro.contorno), caixa)) varrerContorno(M, outro.contorno, (q) => { M.m[q] = FORA })
  riscarAAgua(M, campoDaCena(cena))
  riscarOBarrado(M, barradoDoQuintal(cena), bairro, false)
  for (const r of cena.ruas) if (r.linha.length > 1 && caixasSeTocam(caixaDaRua(r), caixa)) riscarARua(M, r, r.beco ? 0.1 : 0.3, RUA)
  for (const c of cena.casas) if (c[X] > caixa[0] - 8 && c[X] < caixa[2] + 8 && c[Y] > caixa[1] - 8 && c[Y] < caixa[3] + 8) varrerContorno(M, cantosDaCasa(c, 0.15), riscar(M, CASA))

  const por = (peca: NomeDaPecaDoQuintal, x: number, y: number, giro = 0, tam = 1): void => {
    pecas.push({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro, tam: curto(tam) })
  }
  const livre = (x: number, y: number): boolean => naMalha(M, x, y) === LIVRE
  const cabeCirculo = (x: number, y: number, r: number): boolean => {
    if (!livre(x, y)) return false
    for (let k = 0; k < 10; k += 1) if (!livre(x + Math.cos((k / 10) * VOLTA) * r, y + Math.sin((k / 10) * VOLTA) * r)) return false
    return r < 1.2 || cabeCirculo(x, y, r / 2)
  }
  const cabeRetangulo = (x: number, y: number, giro: number, w: number, d: number): boolean => {
    const co = Math.cos(giro)
    const si = Math.sin(giro)
    const [pw, pd] = [w / Math.ceil(w * 2), d / Math.ceil(d * 2)]
    for (let u = -w / 2; u <= w / 2 + 0.01; u += pw) for (let v = -d / 2; v <= d / 2 + 0.01; v += pd) if (!livre(x + u * co - v * si, y + u * si + v * co)) return false
    return true
  }
  const reservar = (P: readonly Ponto[]): void => varrerContorno(M, P, riscar(M, RESERVADO))
  const reservarCirculo = (x: number, y: number, r: number): void => reservar(Array.from({ length: 10 }, (_, k): Ponto => [x + Math.cos((k / 10) * VOLTA) * r, y + Math.sin((k / 10) * VOLTA) * r]))
  const copa = (x: number, y: number, raio: number, h: number): void => {
    pecas.push(arvoreDaTerra(cena, x, y, raio, h) ?? copaDoTamanho(x, y, raio, h))
    reservarCirculo(x, y, raio * 0.75)
  }
  /** Peça comprida: a pintada deitada ou a em pé, com o giro que sobra; assim a luz nela erra no máximo 45 graus. */
  const deitado = (nome: Deitavel, x: number, y: number, giro: number, tam = 1): void => {
    let g = giro % Math.PI
    if (g < -Math.PI / 4) g += Math.PI
    if (g >= (3 * Math.PI) / 4) g -= Math.PI
    por(g < Math.PI / 4 ? `${nome}0` : `${nome}90`, x, y, g < Math.PI / 4 ? g : g - Math.PI / 2, tam)
  }

  const circuloLivre = (x: number, y: number, r: number): boolean => {
    for (let k = 0; k < 12; k += 1) if (!livre(x + Math.cos((k / 12) * VOLTA) * r, y + Math.sin((k / 12) * VOLTA) * r)) return false
    return true
  }

  /** O miolo de 6 x 6 ou mais vira pátio calçado, com poço, estátua ou árvore; sem Pátio, vira pomar. */
  const largos = (): number => {
    const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
    const candidatos: [x: number, y: number, r: number, h: number][] = []
    for (let y = Math.ceil(y0) + 2; y < y1 - 2; y += 1) {
      for (let x = Math.ceil(x0) + 2; x < x1 - 2; x += 1) {
        if (!livre(x, y)) continue
        let r = 0
        while (r < MAIOR_PATIO && circuloLivre(x, y, r + 0.5)) r += 0.5
        if (r >= MENOR_PATIO) candidatos.push([x, y, r, sorte(63, x, y)])
      }
    }
    candidatos.sort((a, b) => b[2] - a[2] || a[3] - b[3])
    const postos: [x: number, y: number, r: number][] = []
    for (const [x, y, r, h] of candidatos) {
      if (postos.some((p) => comprimento(p[0] - x, p[1] - y) < p[2] + r + 5)) continue
      postos.push([x, y, r])
      if (bairro.escolhas.patio) patio(x, y, r, h)
      else pomar(x, y, r, h)
    }
    return bairro.escolhas.patio ? postos.length : 0
  }
  const pomar = (x: number, y: number, r: number, h: number): void => {
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4 + h) * VOLTA
      copa(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 1.15, sorte(64, x, y, k))
    }
  }
  const patio = (x: number, y: number, r: number, h: number): void => {
    pecas.push({ tipo: 'patio', x, y, raio: curto(r - 0.4), jeito: Math.floor(h * 255) })
    if (h < 0.34) por('poco', x, y)
    else if (h < 0.5) por('estatua', x, y)
    else if (h < 0.62 && r > 3.8) por('chafariz', x, y, 0, 0.85)
    else copa(x, y, Math.min(2.6, r * 0.62), sorte(65, x, y))
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4 + h * 3) * VOLTA
      const px = x + Math.cos(a) * (r - 0.9)
      const py = y + Math.sin(a) * (r - 0.9)
      const s = sorte(66, x, y, k)
      if (s < 0.3) por('laranjeira', px, py, 0, 0.85)
      else if (s < 0.45) por('barril', px, py)
      else if (s < 0.6) deitado('troncos', px, py, a, 0.9)
    }
    reservarCirculo(x, y, r)
  }

  /** Atrás de cada casa: o puxado, a mureta que divide os lotes, e horta, galinheiro, varal ou lenha. */
  const fundosDaCasa = (casa: CasaLeve): void => {
    const { x, y, giro } = lugarDaCasa(casa)
    const [w, d] = medidaDoModelo(casa[MODELO])
    const q = (k: number): number => sorte(71, Math.round(x * 8), Math.round(y * 8), k)
    const ate = (u: number, v: number): Ponto => [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
    let fundo = d / 2 + 0.2
    if (q(0) < 0.42) {
      const pw = 2 + Math.floor(q(1) * 2)
      const pd = 1.6 + q(2) * 1.4
      const u = (q(3) < 0.5 ? -1 : 1) * (w / 2 - pw / 2)
      const [px, py] = ate(u, -(d / 2 + pd / 2 + 0.2))
      if (cabeRetangulo(px, py, giro, pw - 0.2, pd - 0.3)) {
        pecas.push({ tipo: 'puxado', x: curto(px), y: curto(py), giro, frente: pw, fundo: curto(pd + 0.4), jeito: Math.floor(q(4) * 255) })
        reservar(cantosDoRetangulo(px, py, giro, pw, pd + 0.4))
        fundo += pd * (q(5) < 0.5 ? 0 : 1)
      }
    }
    if (q(6) < 0.36) {
      const u = (q(7) < 0.5 ? -1 : 1) * (w / 2 - 0.1)
      let t = 0
      while (t < 7 && livre(...ate(u, -(d / 2 + 0.4 + t)))) t += 0.25
      if (t > 1.4) {
        const [a, b] = [ate(u, -(d / 2 - 0.1)), ate(u, -(d / 2 + 0.2 + t))]
        pecas.push({ tipo: 'mureta', x: curto((a[0] + b[0]) / 2), y: curto((a[1] + b[1]) / 2), giro: Math.atan2(b[1] - a[1], b[0] - a[0]), comp: curto(comprimento(b[0] - a[0], b[1] - a[1])), sebe: q(8) < 0.4 })
        varrerLinha(M, [a, b], 0.3, riscar(M, RESERVADO))
      }
    }
    const coisa = coisaDosFundos(q(9))
    if (coisa === null) return
    const [nome, cw, cd] = coisa
    for (const u of [0, (w - cw) / 2, -(w - cw) / 2]) {
      for (const vira of [0, Math.PI / 2]) {
        const longe = (vira > 0 ? cw : cd) / 2
        const [px, py] = ate(u, -(fundo + longe + 0.25))
        if (!cabeRetangulo(px, py, giro + vira, cw, cd)) continue
        deitado(nome, px, py, giro + vira)
        reservar(cantosDoRetangulo(px, py, giro + vira, cw, cd))
        return
      }
    }
  }

  /** Copas e moitas no que sobrou. A grade é a do mapa, não a do bairro: mexer no contorno não troca as árvores. */
  const arvores = (): void => {
    for (let j = Math.floor(caixa[1] / PASSO_DAS_COPAS); j * PASSO_DAS_COPAS < caixa[3]; j += 1) {
      for (let i = Math.floor(caixa[0] / PASSO_DAS_COPAS); i * PASSO_DAS_COPAS < caixa[2]; i += 1) {
        const h = sorte(91, i, j)
        if (h > VONTADE_DE_COPA) continue
        const x = (i + 0.5 + (sorte(92, i, j) - 0.5) * 0.9) * PASSO_DAS_COPAS
        const y = (j + 0.5 + (sorte(93, i, j) - 0.5) * 0.9) * PASSO_DAS_COPAS
        if (!livre(x, y)) continue
        const t = h / VONTADE_DE_COPA
        const raio = mistura(1, 2.5, t * t)
        const cabido = [raio, 1.5, 1].find((r) => r <= raio && cabeCirculo(x, y, r))
        if (cabido !== undefined) copa(x, y, cabido, sorte(95, i, j))
        else if (cabeCirculo(x, y, 0.55)) pecas.push(moitaDaSorte(x, y, sorte(96, i, j), sorte(97, i, j)))
      }
    }
  }

  const quantos = largos()
  // Do menor `n` para o maior: casa nova entra no fim e não rouba o quintal de quem já estava.
  if (cena.estilo !== undefined) vidaBranca(cena, bairro, cena.estilo, { M, pecas, livre, cabeRetangulo, reservar })
  else for (const c of cena.casas) if (c[BAIRRO] === bairro.id) fundosDaCasa(c)
  arvores()
  return quantos
}

/** A árvore da cidade branca ou a da capital, no lugar da de sempre; `null` = a de sempre. */
export const arvoreDaTerra = ({ estilo, imperio }: Pick<CenaDaCidade, 'estilo' | 'imperio'>, x: number, y: number, raio: number, h: number): PecaDoQuintal | null =>
  (imperio !== undefined ? arvoreDoImperio(imperio.estilo, x, y, raio, h) : estilo === undefined ? null : arvoreDoSul(estilo, x, y, raio))

/** O que fica atrás da casa e o chão que ocupa, em casas. */
function coisaDosFundos(s: number): readonly [nome: Deitavel, frente: number, fundo: number] | null {
  if (s < 0.34) return ['horta', 3, 2]
  if (s < 0.46) return ['galinheiro', 3, 2]
  if (s < 0.62) return ['troncos', 1.8, 0.9]
  if (s < 0.74) return ['varal', 3, 0.6]
  return null
}
