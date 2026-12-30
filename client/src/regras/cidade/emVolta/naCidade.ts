/**
 * O TERRENO NA CONTA DA CIDADE (P57): onde é campo aberto, o que nasce nele, e a planta que cresce dentro da cidade no lugar da de sempre.
 * Roda com o quintal e no mesmo passo dele. Puro.
 */
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'
import { CASA, FORA, LIVRE, RUA, novaMalha, varrerContorno, varrerLinha, type Caixa, type Malha, type Ponto } from '../contas'
import { MEIO_AQUEDUTO } from '../imperio/obstaculos'
import { aguaEm } from '../mar/campo'
import { campoDaCena } from '../mar/campoDaCena'
import { cantosDaCasa } from '../modelos'
import { barradoDoQuintal, linhaDaMuralha, riscar, riscarAAgua, riscarOBarrado, type CenaDaCidade } from '../terreno'
import { ehChaoDeAreia } from './chaoEmVolta'
import { criarNoChao } from '../campo'
import { plantaDoTerreno, vidaDoTerreno } from './vidaDoTerreno'

/** Rua mais larga que isto é avenida ou estrada, com árvore ao lado: nada do terreno nasce rente a ela. */
const ESTRADA = 5
const AO_LADO_DA_ESTRADA = 1.6
const RENTE = 0.6
const EM_VOLTA_DA_CASA = 1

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

/** Na grama, nada. */
export function campoDeAreia(cena: CenaDaCidade, pecas: PecaDoQuintal[]): void {
  const { emVolta, terreno, sementeDaCidade: semente = 1 } = cena
  if (emVolta === undefined || terreno === undefined) return
  const { largura, altura, chao, barrado } = terreno
  const malha = campoAberto(cena, largura, altura, barrado)
  const agua = campoDaCena(cena)
  const nascem: PecaDoQuintal[] = []
  vidaDoTerreno(emVolta, {
    malha, largura, altura, semente, estradas: cena.ruas.filter((r) => !r.beco && r.largura > ESTRADA).map((r) => r.linha),
    agua: agua === null || cena.imperio === undefined ? null : (x, y) => -aguaEm(agua, x, y),
  }, nascem)
  // A areia é a peça de chão da cidade: por cima do piso que o mestre pôs não nasce nada.
  const naAreia = criarNoChao(chao, cena.grade, ehChaoDeAreia)
  pecas.push(...nascem.filter((p) => naAreia(p.x, p.y)))
}

/** As copas, moitas e pinheiros de `pecas`, a partir de `de`, viram as plantas desta terra. */
export function plantasDaTerra(cena: Pick<CenaDaCidade, 'emVolta'>, pecas: PecaDoQuintal[], de: number, daRua: boolean): void {
  const { emVolta } = cena
  if (emVolta === undefined) return
  for (let i = de; i < pecas.length; i += 1) {
    const p = pecas[i]
    if (p.tipo !== 'objeto') continue
    const troca: readonly [NomeDaPecaDoQuintal, number] | null = plantaDoTerreno(emVolta.qual, p.peca, p.x, p.y, p.tam, daRua)
    if (troca !== null) pecas[i] = { ...p, peca: troca[0], tam: troca[1] }
  }
}
