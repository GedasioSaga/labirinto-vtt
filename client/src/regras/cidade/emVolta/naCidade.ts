/**
 * O TERRENO NA CONTA DA CIDADE (P57): onde é campo aberto, o que nasce nele, e a planta que cresce dentro da cidade no lugar da de sempre.
 * Roda com o quintal e no mesmo passo dele. Puro.
 */
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'
import { CASA, FORA, LIVRE, RUA, caixaDosPontos, mistura, naMalha, novaMalha, sorte, varrerContorno, varrerLinha, type Caixa, type Malha, type Ponto } from '../contas'
import { moitaDaSorte } from '../copas'
import { ficaAqui } from '../doLugar/marcas'
import { MEIO_AQUEDUTO } from '../imperio/obstaculos'
import { aguaEm } from '../mar/campo'
import { campoDaCena } from '../mar/campoDaCena'
import { cantosDaCasa } from '../modelos'
import { barradoDoQuintal, linhaDaMuralha, riscar, riscarAAgua, riscarOBarrado, type CenaDaCidade } from '../terreno'
import { ehChaoDoTerreno } from './chaoEmVolta'
import { ehCampo } from './escolhasDoTerreno'
import { plantasDoCampo } from './vidaDoCampo'
import { criarNoChao } from '../campo'
import { plantaDoTerreno, vidaDoTerreno } from './vidaDoTerreno'

/** Rua mais larga que isto é avenida ou estrada, com árvore ao lado: nada do terreno nasce rente a ela. */
const ESTRADA = 5
const AO_LADO_DA_ESTRADA = 1.6
const RENTE = 0.6
const EM_VOLTA_DA_CASA = 1
/** As copas entre o muro e os bairros: o passo da grade delas, quantas nascem e a folga até o muro. */
const PASSO_DAS_COPAS = 2.6
const VONTADE_NA_AREIA = 0.3
const LONGE_DO_MURO = 2.4

const cantosDoMapa = ([x0, y0, x1, y1]: Caixa): readonly Ponto[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

/** `LIVRE` só no campo aberto: fora dos bairros, dos muros, da água e do que o mestre já tinha. */
function campoAberto(cena: CenaDaCidade, largura: number, altura: number, barrado: CenaDaCidade['barrado']): Malha {
  const caixa: Caixa = [0, 0, largura, altura]
  const M = novaMalha(caixa)
  M.m.fill(LIVRE)
  const fora = riscar(M, FORA)
  for (const b of cena.bairros) varrerContorno(M, b.contorno, fora)
  for (const m of cena.muralhas ?? []) if (m.fechada) varrerContorno(M, linhaDaMuralha(m), fora)
  riscarAAgua(M, campoDaCena(cena))
  for (const b of [barradoDoQuintal(cena), barrado]) riscarOBarrado(M, b, { contorno: cantosDoMapa(caixa) }, false)
  for (const r of cena.ruas) if (r.linha.length > 1) varrerLinha(M, r.linha, r.largura / 2 + (r.largura > ESTRADA ? AO_LADO_DA_ESTRADA : RENTE), riscar(M, RUA))
  for (const a of cena.aquedutos ?? []) varrerLinha(M, a.p, MEIO_AQUEDUTO + RENTE, riscar(M, RUA))
  for (const c of cena.casas) varrerContorno(M, cantosDaCasa(c, EM_VOLTA_DA_CASA), riscar(M, CASA))
  return M
}

type Copa = (x: number, y: number, raio: number, h: number) => PecaDoQuintal

/** O chão entre o muro e os bairros continua sendo da cidade: em volta do palácio há árvore, e não coisa do deserto. */
function copasEntreMuros(cena: CenaDaCidade, barrado: CenaDaCidade['barrado'], semente: number, copa: Copa, pecas: PecaDoQuintal[]): void {
  const muros = (cena.muralhas ?? []).filter((m) => m.fechada).map(linhaDaMuralha)
  if (muros.length === 0) return
  const caixa = caixaDosPontos(muros.flat())
  const M = novaMalha(caixa)
  M.m.fill(FORA)
  for (const muro of muros) varrerContorno(M, muro, (q) => { M.m[q] = LIVRE })
  const fora = (q: number): void => { M.m[q] = FORA }
  for (const b of cena.bairros) varrerContorno(M, b.contorno, fora)
  for (const muro of muros) varrerLinha(M, [...muro, muro[0]], LONGE_DO_MURO, fora)
  riscarAAgua(M, campoDaCena(cena))
  for (const b of [barradoDoQuintal(cena), barrado]) riscarOBarrado(M, b, { contorno: cantosDoMapa(caixa) }, false)
  for (const r of cena.ruas) if (r.linha.length > 1) varrerLinha(M, r.linha, r.largura / 2 + RENTE, fora)
  for (const c of cena.casas) varrerContorno(M, cantosDaCasa(c, EM_VOLTA_DA_CASA), fora)
  const livre = (x: number, y: number): boolean => naMalha(M, x, y) === LIVRE
  const cabe = (x: number, y: number, r: number): boolean => Array.from({ length: 10 }, (_, k) => (k / 5) * Math.PI).every((a) => livre(x + Math.cos(a) * r, y + Math.sin(a) * r)) && (r < 1.2 || cabe(x, y, r / 2))
  for (let j = Math.floor(caixa[1] / PASSO_DAS_COPAS); j * PASSO_DAS_COPAS < caixa[3]; j += 1) {
    for (let i = Math.floor(caixa[0] / PASSO_DAS_COPAS); i * PASSO_DAS_COPAS < caixa[2]; i += 1) {
      const h = sorte(91, i, j, semente)
      if (h > VONTADE_NA_AREIA) continue
      const x = (i + 0.5 + (sorte(92, i, j) - 0.5) * 0.9) * PASSO_DAS_COPAS
      const y = (j + 0.5 + (sorte(93, i, j) - 0.5) * 0.9) * PASSO_DAS_COPAS
      if (!livre(x, y)) continue
      const raio = mistura(1, 2.5, (h / VONTADE_NA_AREIA) ** 2)
      const cabido = [raio, 1.5, 1].find((r) => r <= raio && cabe(x, y, r))
      if (cabido !== undefined) pecas.push(copa(x, y, cabido, sorte(95, i, j)))
      else if (cabe(x, y, 0.55)) pecas.push(moitaDaSorte(x, y, sorte(96, i, j), sorte(97, i, j)))
    }
  }
}

/** Na grama e nos campos, nada: a vida deles é a de `campo.ts`. `copa` = a árvore desta cidade. */
export function campoDeAreia(cena: CenaDaCidade, pecas: PecaDoQuintal[], copa: Copa): void {
  const { emVolta, terreno, sementeDaCidade: semente = 1 } = cena
  if (emVolta === undefined || ehCampo(emVolta) || terreno === undefined) return
  const { largura, altura, chao, barrado } = terreno
  const malha = campoAberto(cena, largura, altura, barrado)
  const agua = campoDaCena(cena)
  const nascem: PecaDoQuintal[] = []
  vidaDoTerreno(emVolta, {
    malha, largura, altura, semente, estradas: cena.ruas.filter((r) => !r.beco && r.largura > ESTRADA).map((r) => r.linha),
    agua: agua === null || cena.imperio === undefined ? null : (x, y) => -aguaEm(agua, x, y),
  }, nascem)
  const doCampo = nascem.length
  copasEntreMuros(cena, barrado, semente, copa, nascem)
  plantasDaTerra(cena, nascem, doCampo, false)
  // A areia é a peça de chão da cidade: por cima do piso que o mestre pôs não nasce nada.
  const naAreia = criarNoChao(chao, cena.grade, ehChaoDoTerreno)
  pecas.push(...nascem.filter((p) => ficaAqui(cena.tirado, p.x, p.y) || naAreia(p.x, p.y)))
}

/** As copas, moitas e pinheiros de `pecas`, a partir de `de`, viram as plantas desta terra. */
export function plantasDaTerra(cena: Pick<CenaDaCidade, 'emVolta'>, pecas: PecaDoQuintal[], de: number, daRua: boolean): void {
  const { emVolta } = cena
  if (emVolta === undefined) return
  if (ehCampo(emVolta)) {
    plantasDoCampo(emVolta, pecas, de)
    return
  }
  for (let i = de; i < pecas.length; i += 1) {
    const p = pecas[i]
    if (p.tipo !== 'objeto') continue
    const troca: readonly [NomeDaPecaDoQuintal, number] | null = plantaDoTerreno(emVolta.qual, p.peca, p.x, p.y, p.tam, daRua)
    if (troca !== null) pecas[i] = { ...p, peca: troca[0], tam: troca[1] }
  }
}
