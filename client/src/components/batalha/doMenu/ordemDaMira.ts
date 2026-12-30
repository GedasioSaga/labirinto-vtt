/**
 * A ORDEM DA MIRA E O "SÓ SE" NA TELA: os alvos na ordem da mira (os blocos até cada um), as posições da tela e o alvo
 * do "só se" lido do recorte. Saiu de `dadosDoMenu.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de
 * lá, como sempre.
 */

import { soSeVale, type SoSe } from '../../../lib/batalha/requisitos/soSe'
import { atrasDaFrente, direcaoDaRotacao, type Casa, type PegadaNaGrade } from '../../../lib/batalha/area'
import type { SeloQueMudaOAlcance } from '../../../lib/batalha/alcance/condicoes'
import type { MapaDoAlcance } from '../../../lib/batalha/alcance/quemEntra'
import { pegadaDaFichaEm, pegadaNoRelevo } from '../../../lib/batalha/movimentoEmBatalha'
import { blocosEntreTokens, ordenarAlvosDaMira } from '../../../lib/batalha/ordemDosAlvos'
import type { CartaParaJogador } from '../../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { AlvoNoContexto, QuemUsaNoContexto } from '../../../lib/batalha/requisitos/contexto'
import { contextoDoMenuDoJogador } from '../../../lib/batalha/requisitos/montar'
import type { AlvoDoSoSeNaTela, AlvoNaMira, FichaComPosicao, GradeDaMira, PosicoesDaTela } from './tiposDaMira'

/**
 * C4 (lote de 01/11): os alvos na ordem da mira, do ponto de vista de `deTokenId`:
 * inimigos do mais perto ao mais longe, os aliados depois, quem age por último
 * (`ordenarAlvosDaMira`). `tamanhoDaCasa` ausente (a Arena) = a conta em px, que
 * dá a mesma ordem fora do empate dentro da casa.
 */
export function alvosNaOrdemDaMira<T extends AlvoNaMira>(alvos: readonly T[], fichas: readonly FichaComPosicao[], deTokenId: string, tamanhoDaCasa?: number, mapa?: MapaDoAlcance, condicoes?: readonly SeloQueMudaOAlcance[]): T[] {
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha] as const))
  const ponto = (tokenId: string) => {
    const ficha = porId.get(tokenId)
    return ficha === undefined || ficha.x === undefined || ficha.y === undefined ? undefined : { x: ficha.x, y: ficha.y }
  }
  const temCasa = tamanhoDaCasa !== undefined && Number.isFinite(tamanhoDaCasa) && tamanhoDaCasa > 0
  const casa = temCasa ? tamanhoDaCasa : 1
  const origem = ponto(deTokenId)
  const ordenados = ordenarAlvosDaMira(alvos, (tokenId) => blocosEntreTokens(origem, ponto(tokenId), casa))
  if (!temCasa || origem === undefined) return ordenados
  // F2 (fatia F, Giro de Pá): a casa de cada alvo em relação a quem age, para a mira marcar quem está na área.
  const casaDe = (p: { x: number; y: number }): Casa => ({ col: Math.floor(p.x / casa), row: Math.floor(p.y / casa) })
  const daOrigem = casaDe(origem)
  // Construtor C3: a ficha inteira na grade, pela mesma casa de referência do passo em batalha, com o corpo onde ele está e a altura dele (`pegadaNoRelevo`, o mesmo do host).
  const pegadaDe = (p: { x: number; y: number }, tokenId: string): PegadaNaGrade => {
    return pegadaNoRelevo({ ...porId.get(tokenId), ...p }, casa, mapa?.relevo)
  }
  const deQuemAge = pegadaDe(origem, deTokenId)
  const frente = direcaoDaRotacao(porId.get(deTokenId)?.rotation)
  return ordenados.map((alvo) => {
    const p = ponto(alvo.tokenId)
    if (p === undefined) return alvo
    const dele = casaDe(p)
    const naGrade: GradeDaMira = { ficha: pegadaDe(p, alvo.tokenId), deQuemAge, frente }
    if (mapa !== undefined) naGrade.mapa = mapa
    if (condicoes !== undefined && condicoes.length > 0) naGrade.condicoes = condicoes
    return { ...alvo, deslocamento: { col: dele.col - daOrigem.col, row: dele.row - daOrigem.row }, naGrade }
  })
}

/**
 * L4 (9b-SOS (a) e (b)): a pegada e a frente de cada ficha pelo que a tela tem (x, y, size e rotation, a mesma conta da
 * ordem da mira), para o "pelas costas" da prévia. Sem o lado da casa (a mesa sem grade) = `undefined`: não sei.
 */
export function posicoesDaTela(fichas: readonly FichaComPosicao[], tamanhoDaCasa: number | undefined): PosicoesDaTela | undefined {
  if (tamanhoDaCasa === undefined || !Number.isFinite(tamanhoDaCasa) || tamanhoDaCasa <= 0) return undefined
  const porId = new Map(fichas.map((ficha) => [ficha.id, ficha] as const))
  return {
    pegadaDoToken: (tokenId) => {
      const ficha = porId.get(tokenId)
      return ficha?.x === undefined || ficha.y === undefined ? null : pegadaDaFichaEm({ x: ficha.x, y: ficha.y }, ficha.size, tamanhoDaCasa)
    },
    frenteDoToken: (tokenId) => direcaoDaRotacao(porId.get(tokenId)?.rotation),
  }
}

/**
 * L4 (9b-SOS (b)): o "Só se" de um alvo na mira de quem joga pela tela do jogador (o menu da vez, o bando e, na Arena,
 * todas as fichas). O retrato é o do menu (`quemUsa`) com só esse alvo. A vida do alvo só entra com a barra dele à vista
 * (decisão do Claude, 04/12: o NPC na LAN fica "não sei" e o x2 da vida não aparece; o host confere). O que a tela não
 * sabe (a marca, quem já agiu) fica "não sei" e não liga, como no host sem certeza.
 */
export function soSeNoAlvoDaTela(quemUsa: QuemUsaNoContexto, posicoes: PosicoesDaTela | undefined, alvoDe: (tokenId: string) => AlvoDoSoSeNaTela | undefined): (soSe: SoSe, tokenId: string) => boolean {
  return (soSe, tokenId) => {
    const sabido = alvoDe(tokenId)
    const alvo: AlvoNoContexto = { tokenId, nome: sabido?.nome ?? 'Ficha', barraVisivel: sabido?.barraVisivel === true }
    if (sabido?.selos !== undefined) alvo.selos = sabido.selos
    if (sabido?.tipo !== undefined) alvo.tipo = sabido.tipo
    if (sabido?.vida !== undefined && alvo.barraVisivel) alvo.vida = sabido.vida
    const minha = posicoes?.pegadaDoToken(quemUsa.tokenId) ?? null
    const dele = posicoes?.pegadaDoToken(tokenId) ?? null
    const frente = posicoes?.frenteDoToken(tokenId) ?? null
    if (tokenId !== quemUsa.tokenId && minha !== null && dele !== null && frente !== null) alvo.deCostas = atrasDaFrente(dele, frente, minha)
    return soSeVale(soSe, { quemUsa, alvos: [alvo] })
  }
}

/**
 * L4 (9b-SOS (b)): o alvo como o recorte do jogador o tem: os selos da carta (para todos que a veem) e a vida só das
 * fichas que esta tela tem (a dele e a dos aliados; na Arena, todas): é a barra que ele vê. Fora da ordem = não sei.
 */
export function alvoDoSoSeNoRecorte(cartas: readonly Pick<CartaParaJogador, 'tokenId' | 'personagemId' | 'nome' | 'selos'>[], fichas: readonly Personagem[], sistema: SistemaDeRpg, tokenId: string): AlvoDoSoSeNaTela | undefined {
  const carta = cartas.find((candidata) => candidata.tokenId === tokenId)
  if (carta === undefined) return undefined
  const ficha = carta.personagemId === undefined ? undefined : fichas.find((candidata) => candidata.id === carta.personagemId)
  const alvo: AlvoDoSoSeNaTela = { nome: ficha?.nome.trim() || carta.nome.trim() || 'Ficha', barraVisivel: ficha !== undefined }
  if (carta.selos !== undefined) alvo.selos = carta.selos.map((selo) => selo.nome)
  const vida = ficha === undefined ? undefined : contextoDoMenuDoJogador(ficha, sistema, tokenId, undefined).quemUsa.vida
  if (vida !== undefined) alvo.vida = vida
  return alvo
}
