import { olhaNaDiagonal, usaDirecao, type FormaDoAlcance } from '../batalha/alcance/forma'
import { casasDaExplosao } from '../batalha/alcance/casas'
import { casasDaFormaDeQuemUsa, fichaNasCasas, type MapaDoAlcance } from '../batalha/alcance/quemEntra'
import { DIRECOES, distanciaEntreFichas, LADOS_DA_MIRA, pegadaDaCasa, type Casa, type LadoDaMira, type PegadaNaGrade } from '../batalha/area'
import { caminhoDoDeslocamento, type PassoDoDeslocamento } from '../batalha/deslocamento'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { alvosDosSaltos, opcoesDoSalto, type CandidatoDoSalto } from '../batalha/salto'

/**
 * O ROBÔ NO TERRENO (B10 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6 B10; "Ficou da L7c" (k), da
 * L8a (c) e da L8b (a) do laboratório): as contas puras, com o mapa, que a Estratégia Esperta faz para as técnicas que só
 * mexem no lugar das fichas e para as que dependem de onde os outros estão. `robo.ts` lê a vez e chama estas; aqui não há
 * store, rede nem ficha, só casas e números. Decisões do Claude (01/12, §9 do plano, decisão 15):
 *  - "ferido" = abaixo da METADE da vida, o mesmo corte do Resgate;
 *  - a TROCA vale com o aliado ferido colado num inimigo, quando quem usa não está colado em nenhum e tem mais vida que ele;
 *  - o RESGATE puxa para perto de quem usa, então só vale quando quem usa não está colado em inimigo nenhum;
 *  - a MURALHA sai na direção cujas casas (todas livres) mais ficam entre quem usa e o inimigo de alcance curto mais perto,
 *    a 2 casas ou mais;
 *  - a ARMADILHA vai na 1ª casa do caminho do inimigo mais perto (do lado dele) que a área alcança;
 *  - os SALTOS rendem o dano que o motor daria, cada um com a fração do anterior, para os inimigos mais perto.
 */

/** O corte de "ferido" da troca e do Resgate: abaixo da metade da vida. */
export const METADE_DA_VIDA = 0.5

/** O jeito da técnica que só mexe no terreno: trocar de lugar, puxar o aliado (o Resgate) ou erguer a Muralha. */
export type JeitoDoTerreno = 'troca' | 'resgate' | 'muralha'

/**
 * O jeito das peças sem dano que só movem ou só erguem parede; `null` = outra técnica. A troca: o único efeito é o Mover
 * "troca de lugar". O Resgate: o único efeito é o Mover do alvo para perto, sem casa escolhida nem centro, mirando aliado.
 * A Muralha: todo efeito é zona que bloqueia, sem armadilha e sem pega.
 */
export function jeitoDoTerreno(pecas: MecanicaV1 | null): JeitoDoTerreno | null {
  if (pecas === null || pecas.dano !== undefined || pecas.efeitos.length === 0) return null
  const { efeitos } = pecas
  if (efeitos.every((efeito) => efeito.tipo === 'zona' && efeito.bloqueia !== undefined && efeito.armadilha === undefined && efeito.pegas.length === 0)) return 'muralha'
  const [mover] = efeitos
  if (efeitos.length !== 1 || mover === undefined || mover.tipo !== 'mover' || mover.quem !== 'alvo' || mover.rumo !== 'perto') return null
  if (mover.ate === 'troca') return 'troca'
  return mover.ate === undefined && mover.de === undefined && pecas.alvo.quem === 'aliados' ? 'resgate' : null
}

/** Uma ficha na grade com a parte da vida dela (0 = caída). */
export interface FichaNoTerreno {
  tokenId: string
  ficha: PegadaNaGrade
  proporcao: number
}

function coladaEmInimigo(ficha: PegadaNaGrade, inimigos: readonly PegadaNaGrade[]): boolean {
  return inimigos.some((inimigo) => distanciaEntreFichas(ficha, inimigo) <= 1)
}

/**
 * A troca de lugar: o aliado de pé abaixo da metade, colado num inimigo, que a técnica alcança (`alcanca`), com menos vida
 * que quem usa; quem usa não pode estar colado em inimigo (a troca o deixaria no mesmo aperto). `aliados` na ordem do robô
 * (do mais ferido ao menos). `null` = ninguém a trocar.
 */
export function quemTrocar(eu: FichaNoTerreno, aliados: readonly FichaNoTerreno[], inimigos: readonly PegadaNaGrade[], alcanca: (aliado: FichaNoTerreno) => boolean): string | null {
  if (coladaEmInimigo(eu.ficha, inimigos)) return null
  const salvo = aliados.find(
    (aliado) => aliado.tokenId !== eu.tokenId && aliado.proporcao > 0 && aliado.proporcao < METADE_DA_VIDA && aliado.proporcao < eu.proporcao && coladaEmInimigo(aliado.ficha, inimigos) && alcanca(aliado),
  )
  return salvo?.tokenId ?? null
}

/**
 * O Resgate (puxar o aliado para perto de quem usa): o aliado caído ou abaixo da metade, colado num inimigo, que a técnica
 * alcança, do caído ao menos ferido; quem usa não pode estar colado em inimigo (puxar para perto dele não o tiraria do
 * cerco). `null` = ninguém a puxar.
 */
export function quemResgatar(eu: FichaNoTerreno, aliados: readonly FichaNoTerreno[], inimigos: readonly PegadaNaGrade[], alcanca: (aliado: FichaNoTerreno) => boolean): string | null {
  if (coladaEmInimigo(eu.ficha, inimigos)) return null
  const salvos = aliados.filter((aliado) => aliado.tokenId !== eu.tokenId && aliado.proporcao < METADE_DA_VIDA && coladaEmInimigo(aliado.ficha, inimigos) && alcanca(aliado))
  return [...salvos].sort((a, b) => a.proporcao - b.proporcao)[0]?.tokenId ?? null
}

/**
 * A direção da Muralha (a área de quem usa que olha para um lado): a que tem mais casas entre quem usa e o `inimigo` (num
 * caminho mais curto de um ao outro), com todas as casas livres (`livre`); empate, a primeira na ordem da mira.
 * `null` = o inimigo colado (não cabe parede entre os dois), a forma sem direção, ou nenhuma direção corta o caminho.
 */
export function ladoDaMuralha(forma: FormaDoAlcance, eu: PegadaNaGrade, inimigo: PegadaNaGrade, livre: (casa: Casa) => boolean, mapa: MapaDoAlcance): LadoDaMira | null {
  const distancia = distanciaEntreFichas(eu, inimigo)
  if (distancia < 2) return null
  const lados = olhaNaDiagonal(forma) ? LADOS_DA_MIRA : usaDirecao(forma) ? DIRECOES : []
  let melhor: LadoDaMira | null = null
  let nota = 0
  for (const lado of lados) {
    const casas = casasDaFormaDeQuemUsa(forma, eu, lado, mapa)
    if (casas.length === 0 || !casas.every(livre)) continue
    const entre = casasEntre(casas, eu, inimigo)
    if (entre > nota) {
      nota = entre
      melhor = lado
    }
  }
  return melhor
}

/** Quantas das `casas` ficam "entre": num dos caminhos mais curtos de um ao outro (a soma das distâncias não passa da distância entre eles). */
function casasEntre(casas: readonly Casa[], eu: PegadaNaGrade, inimigo: PegadaNaGrade): number {
  const distancia = distanciaEntreFichas(eu, inimigo)
  return casas.filter((casa) => {
    const pegada = pegadaDaCasa(casa)
    return distanciaEntreFichas(pegada, eu) + distanciaEntreFichas(pegada, inimigo) <= distancia
  }).length
}

/**
 * B10i ("Ficou da B10-robô" (c)): a Muralha "num ponto" (a área longe em volta de uma casa, sem direção). O centro, entre as
 * casas que o alcance acende, cuja explosão (todas as casas livres) mais fica entre quem usa e o `inimigo`, como a direção de
 * `ladoDaMuralha`; empate, o primeiro na ordem das casas acesas. `null` = o inimigo colado, ou nenhum centro corta o caminho.
 */
export function pontoDaMuralha(forma: Extract<FormaDoAlcance, { tipo: 'ponto' }>, eu: PegadaNaGrade, inimigo: PegadaNaGrade, livre: (casa: Casa) => boolean, mapa: MapaDoAlcance): Casa | null {
  if (distanciaEntreFichas(eu, inimigo) < 2) return null
  let melhor: Casa | null = null
  let nota = 0
  for (const centro of casasDaFormaDeQuemUsa(forma, eu, null, mapa)) {
    const casas = casasDaExplosao({ forma, centro: pegadaDaCasa(centro), ...mapa })
    if (casas.length === 0 || !casas.every(livre)) continue
    const entre = casasEntre(casas, eu, inimigo)
    if (entre > nota) {
      nota = entre
      melhor = centro
    }
  }
  return melhor
}

/**
 * B10i ("Ficou da B10-robô" (e)): onde o aliado puxado pelo Resgate para (`aliado`, `casas` casas para perto de `eu`): o
 * mesmo caminho do motor (`caminhoDoDeslocamento`, como `deslocar` da mesa), parando antes da casa que não está `livre`
 * (outra ficha, a Muralha) ou fora da grade. A pegada de chegada, com o tamanho do aliado.
 */
export function chegadaDoPuxao(eu: PegadaNaGrade, aliado: PegadaNaGrade, casas: number, livre: (casa: Casa) => boolean, mapa: MapaDoAlcance): PegadaNaGrade {
  const passo = (_de: Casa, para: Casa): PassoDoDeslocamento => {
    if (para.col < 0 || para.row < 0 || para.col >= mapa.colunas || para.row >= mapa.linhas) return 'borda'
    return livre(para) ? 'livre' : 'parede'
  }
  const caminho = caminhoDoDeslocamento({ col: eu.col, row: eu.row }, { col: aliado.col, row: aliado.row }, casas, 'perto', passo)
  const ultima = caminho.casas[caminho.casas.length - 1]
  return ultima === undefined ? aliado : { ...aliado, col: ultima.col, row: ultima.row }
}

/** B10i ("Ficou da B10-robô" (e)): a pegada de chegada não fica colada em inimigo nenhum (a troca e o Resgate só valem assim). */
export function chegaLongeDosInimigos(chegada: PegadaNaGrade, inimigos: readonly PegadaNaGrade[]): boolean {
  return !coladaEmInimigo(chegada, inimigos)
}

/**
 * A casa da armadilha: no `caminho` do inimigo até quem usa (do lado dele), a 1ª casa livre onde a área pode cair
 * (`acesas`, as casas do centro que o alcance deixa). `null` = nenhuma casa do caminho está no alcance.
 */
export function casaDaArmadilha(caminho: readonly Casa[], acesas: ReadonlySet<string>, livre: (casa: Casa) => boolean): Casa | null {
  return caminho.find((casa) => livre(casa) && fichaNasCasas(acesas, pegadaDaCasa(casa))) ?? null
}

/**
 * Quanto os saltos do 2º golpe rendem (L8a): do `ultimo` alvo, os inimigos que o motor pegaria (`alvosDosSaltos`), cada um
 * com a `fracao` do dano do anterior, arredondada para baixo como no motor.
 */
export function rendeDosSaltos(ultimo: PegadaNaGrade, dano: number, candidatos: readonly CandidatoDoSalto[], salto: { fracao: number; casas: number; saltos: number }, mapa: MapaDoAlcance): number {
  let soma = 0
  let atual = dano
  const saltos = alvosDosSaltos(ultimo, candidatos, salto, mapa).length
  for (let vez = 0; vez < saltos; vez += 1) {
    atual = Math.floor(atual * salto.fracao)
    soma += atual
  }
  return soma
}

/** B10b ("Ficou da L8c" (d)): o que um salto de `dano` rende num alvo: se o derruba, e o dano que conta nele (o que passa da vida não conta). */
export interface RendeDoSalto {
  abate: boolean
  dano: number
}

interface CadeiaDoSalto {
  alvos: readonly string[]
  abates: number
  dano: number
}

/** A cadeia `a` rende mais que `b`: mais inimigos derrubados; no empate, mais dano que conta. */
function rendeMais(a: CadeiaDoSalto, b: CadeiaDoSalto): boolean {
  return a.abates > b.abates || (a.abates === b.abates && a.dano > b.dano)
}

/**
 * B10b ("Ficou da L8c" (d) do laboratório), a Esperta com o mapa e o "quem usa escolhe": os saltos que rendem mais que os
 * do motor (o mais perto, `alvosDosSaltos`). Anda por todas as cadeias que a mira aceitaria (`opcoesDoSalto` de cada alvo de
 * antes, sem repetir, até `saltos`), cada salto com a `fracao` do anterior, arredondada para baixo como o motor, e pesa cada
 * um por `rende`. `null` = nenhuma rende mais que a do motor (o pedido vai sem `saltos`, como antes).
 */
export function saltosQueRendem(
  ultimo: PegadaNaGrade,
  dano: number,
  candidatos: readonly CandidatoDoSalto[],
  salto: { fracao: number; casas: number; saltos: number },
  mapa: MapaDoAlcance,
  rende: (tokenId: string, dano: number) => RendeDoSalto,
): string[] | null {
  const { cadeia, doMotor } = melhorCadeia(ultimo, dano, candidatos, salto, mapa, rende)
  return doMotor ? null : [...cadeia.alvos]
}

/**
 * B10e ("Ficou da B10c" (c) e "Ficou da B10-robô" (d)): o dano que conta nos saltos do golpe, pelo `rende` da Esperta (o
 * "toma 0" e o que passa da vida não contam): a cadeia que ela escolhe com `escolhe` (`saltosQueRendem`), senão a do motor.
 */
export function valorDosSaltos(
  ultimo: PegadaNaGrade,
  dano: number,
  candidatos: readonly CandidatoDoSalto[],
  salto: { fracao: number; casas: number; saltos: number; escolhe?: true },
  mapa: MapaDoAlcance,
  rende: (tokenId: string, dano: number) => RendeDoSalto,
): number {
  if (salto.escolhe === true) return melhorCadeia(ultimo, dano, candidatos, salto, mapa, rende).cadeia.dano
  return somaDaCadeia(alvosDosSaltos(ultimo, candidatos, salto, mapa), dano, salto.fracao, rende).dano
}

/** Os saltos `alvos` em fila, cada um com a `fracao` do anterior arredondada para baixo (como o motor), pesados por `rende`. */
function somaDaCadeia(alvos: readonly string[], dano: number, fracao: number, rende: (tokenId: string, dano: number) => RendeDoSalto): CadeiaDoSalto {
  let atual = dano
  let abates = 0
  let soma = 0
  for (const tokenId of alvos) {
    atual = Math.floor(atual * fracao)
    const noAlvo = rende(tokenId, atual)
    if (noAlvo.abate) abates += 1
    soma += noAlvo.dano
  }
  return { alvos, abates, dano: soma }
}

/** A cadeia que rende mais entre todas as que a mira aceitaria; `doMotor` = nenhuma rende mais que a do motor (fica ela). */
function melhorCadeia(
  ultimo: PegadaNaGrade,
  dano: number,
  candidatos: readonly CandidatoDoSalto[],
  salto: { fracao: number; casas: number; saltos: number },
  mapa: MapaDoAlcance,
  rende: (tokenId: string, dano: number) => RendeDoSalto,
): { cadeia: CadeiaDoSalto; doMotor: boolean } {
  const somar = (alvos: readonly string[]): CadeiaDoSalto => somaDaCadeia(alvos, dano, salto.fracao, rende)
  const doMotor = somar(alvosDosSaltos(ultimo, candidatos, salto, mapa))
  let melhor = doMotor
  const andar = (de: PegadaNaGrade, livres: readonly CandidatoDoSalto[], alvos: readonly string[]): void => {
    if (alvos.length > 0) {
      const cadeia = somar(alvos)
      if (rendeMais(cadeia, melhor)) melhor = cadeia
    }
    if (alvos.length >= salto.saltos) return
    for (const opcao of opcoesDoSalto(de, livres, salto.casas, mapa)) {
      andar(opcao.ficha, livres.filter((candidato) => candidato.tokenId !== opcao.tokenId), [...alvos, opcao.tokenId])
    }
  }
  andar(ultimo, candidatos, [])
  return { cadeia: melhor, doMotor: melhor === doMotor }
}
