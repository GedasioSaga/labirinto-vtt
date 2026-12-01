/**
 * L8 do laboratório de mecânicas (SAL, docs/design/laboratorio-de-mecanicas/PLANO.md §6 L8): para onde o 2º golpe que
 * salta vai (o Ricochete da Rosa, o raio que pula de inimigo em inimigo). Cada salto sai do último alvo para o candidato
 * mais perto dele (a distância do xadrez de borda a borda, `distanciaEntreFichas`, a mesma do "perto" e da área), a até N
 * casas e à vista dele: a parede e a Muralha "passagem e visão" cortam, pela regra da mira (`hasLineOfSight` com os
 * segmentos do `MapaDoAlcance`, onde o host, a Arena e o treino já põem a Muralha). Ninguém perto = os saltos acabam.
 *
 * Puro: sem store, sem rede, sem Pixi.
 */

import { hasLineOfSight } from '../linhaDeVisao'
import { distanciaEntreFichas, type PegadaNaGrade } from './area'
import type { MapaDoAlcance } from './alcance/quemEntra'
import { centroDaCasa } from './blocos'
import type { GolpeDaBatalha } from './combate'
import { acertouOAlvo } from './rastro'

/** Uma ficha para onde o golpe pode saltar: o token e a ficha inteira na grade. */
export interface CandidatoDoSalto {
  tokenId: string
  ficha: PegadaNaGrade
}

/** O centro de cada casa da ficha inteira, em px de mundo (a ficha 2x2 tem o centro na quina, onde a ponta da parede cortaria tudo). */
function centros(ficha: PegadaNaGrade, grade: number): { x: number; y: number }[] {
  const lista: { x: number; y: number }[] = []
  for (let row = ficha.row; row < ficha.row + ficha.tamanho; row += 1) {
    for (let col = ficha.col; col < ficha.col + ficha.tamanho; col += 1) lista.push(centroDaCasa({ col, row }, grade))
  }
  return lista
}

/** Alguma casa de `de` vê alguma casa de `ate` (a regra da mira: basta uma linha livre). */
function seVeem(de: PegadaNaGrade, ate: PegadaNaGrade, mapa: MapaDoAlcance): boolean {
  if (mapa.segmentos.length === 0) return true
  const daqui = centros(de, mapa.grade)
  const dali = centros(ate, mapa.grade)
  return daqui.some((origem) => dali.some((destino) => hasLineOfSight(origem, destino, mapa.segmentos)))
}

/** O próximo alvo do salto a partir de `de`: o mais perto a até `casas`, à vista; no empate, o primeiro da lista. `null` = ninguém. */
export function proximoDoSalto(de: PegadaNaGrade, candidatos: readonly CandidatoDoSalto[], casas: number, mapa: MapaDoAlcance): CandidatoDoSalto | null {
  let melhor: { candidato: CandidatoDoSalto; distancia: number } | null = null
  for (const candidato of candidatos) {
    const distancia = distanciaEntreFichas(de, candidato.ficha)
    if (distancia > casas || (melhor !== null && distancia >= melhor.distancia)) continue
    if (seVeem(de, candidato.ficha, mapa)) melhor = { candidato, distancia }
  }
  return melhor?.candidato ?? null
}

/**
 * Os alvos dos saltos, em ordem: do `ultimo` alvo, até `saltos` vezes, cada um saindo do anterior. Quem o golpe já pegou
 * (os alvos dele e os saltos de antes) não entra de novo.
 */
export function alvosDosSaltos(ultimo: PegadaNaGrade, candidatos: readonly CandidatoDoSalto[], salto: { casas: number; saltos: number }, mapa: MapaDoAlcance): string[] {
  const alvos: string[] = []
  let de = ultimo
  let livres = candidatos
  for (let vez = 0; vez < salto.saltos; vez += 1) {
    const proximo = proximoDoSalto(de, livres, salto.casas, mapa)
    if (proximo === null) break
    alvos.push(proximo.tokenId)
    de = proximo.ficha
    livres = livres.filter((candidato) => candidato.tokenId !== proximo.tokenId)
  }
  return alvos
}

/**
 * L8c ("quem usa escolhe"): para quem o salto pode ir a partir de `de`: os candidatos a até `casas` e à vista dele, do mais
 * perto ao mais longe (no empate, a ordem da lista). O 1º é o que `proximoDoSalto` escolheria. A mira lista estes; o host
 * confere o escolhido contra a mesma lista.
 */
export function opcoesDoSalto(de: PegadaNaGrade, candidatos: readonly CandidatoDoSalto[], casas: number, mapa: MapaDoAlcance): CandidatoDoSalto[] {
  return candidatos
    .map((candidato) => ({ candidato, distancia: distanciaEntreFichas(de, candidato.ficha) }))
    .filter(({ candidato, distancia }) => distancia <= casas && seVeem(de, candidato.ficha, mapa))
    .sort((a, b) => a.distancia - b.distancia)
    .map(({ candidato }) => candidato)
}

/** L8c: o motivo da recusa quando um salto escolhido não cabe (o host e a mira dizem a mesma frase). */
export const MOTIVO_DO_SALTO_FORA = 'O salto escolhido não cabe: o alvo precisa estar a até as casas do salto do alvo de antes, à vista dele, e não pode repetir'
/** L8c: escolheu mais saltos do que a técnica dá. */
export const MOTIVO_DE_SALTOS_DEMAIS = 'Saltos escolhidos demais para a técnica'

/**
 * L8c: os saltos que quem usa escolheu, conferidos em ordem: cada um entre as `opcoesDoSalto` do alvo de antes (o 1º sai
 * do `ultimo` alvo pedido), sem repetir, no máximo `salto.saltos`. Lista vazia = não saltar. `{ motivo }` = recusado.
 */
export function saltosEscolhidos(
  ultimo: PegadaNaGrade,
  candidatos: readonly CandidatoDoSalto[],
  salto: { casas: number; saltos: number },
  mapa: MapaDoAlcance,
  escolhidos: readonly string[],
): { alvos: string[] } | { motivo: string } {
  if (escolhidos.length > salto.saltos) return { motivo: MOTIVO_DE_SALTOS_DEMAIS }
  const alvos: string[] = []
  let de = ultimo
  let livres = candidatos
  for (const tokenId of escolhidos) {
    const escolhido = opcoesDoSalto(de, livres, salto.casas, mapa).find((candidato) => candidato.tokenId === tokenId)
    if (escolhido === undefined) return { motivo: MOTIVO_DO_SALTO_FORA }
    alvos.push(tokenId)
    de = escolhido.ficha
    livres = livres.filter((candidato) => candidato.tokenId !== tokenId)
  }
  return { alvos }
}

/** O alvo `tokenId` do golpe já se resolveu e não foi acertado (esquivou, contra-atacou ou passou sem dano). */
export function errouOAlvo(golpe: Pick<GolpeDaBatalha, 'alvos'>, tokenId: string): boolean {
  const alvo = golpe.alvos.find((candidato) => candidato.tokenId === tokenId)
  return alvo !== undefined && acertouOAlvo(alvo) === false
}

/**
 * Os pendentes sem os saltos com "para se errar" que param porque `resolvido` errou o alvo de onde eles saltam, e sem os
 * que saltariam desses (a cadeia para inteira). Nada parou = a MESMA lista. O salto cujo alvo já reagiu saiu dos
 * pendentes antes: fica como está.
 */
export function semOsSaltosParados(golpes: readonly GolpeDaBatalha[], resolvido: GolpeDaBatalha): readonly GolpeDaBatalha[] {
  const parados = new Set(saltosParados(golpes, resolvido).map((golpe) => golpe.id))
  return parados.size === 0 ? golpes : golpes.filter((golpe) => !parados.has(golpe.id))
}

/** Os saltos de `golpes` que param porque `resolvido` errou (a cadeia inteira, em ordem), para a store dizer na linha deles. */
export function saltosParados(golpes: readonly GolpeDaBatalha[], resolvido: GolpeDaBatalha): GolpeDaBatalha[] {
  const parados = new Set<string>()
  const lista: GolpeDaBatalha[] = []
  const fila: GolpeDaBatalha[] = [resolvido]
  for (let atual = fila.pop(); atual !== undefined; atual = fila.pop()) {
    const de = atual
    for (const golpe of golpes) {
      if (parados.has(golpe.id) || golpe.salto?.de !== de.id) continue
      if (!parados.has(de.id) && !errouOAlvo(de, golpe.salto.alvo)) continue
      parados.add(golpe.id)
      lista.push(golpe)
      fila.push(golpe)
    }
  }
  return lista
}
