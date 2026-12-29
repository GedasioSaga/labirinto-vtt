/**
 * A peça "De pé" no núcleo da store (28/12/2026): "está caindo agora?" é decidido UMA vez por queda, pela linha que a
 * causou (`naLinha`, que o rastro chama), com o mapa, a cena e o combate dela. A conferência de toda gravação (`emDia`) só
 * decide a queda que não veio de linha nenhuma. A regra mora em `lib/batalha/queda.ts`; a resposta e a cobrança de cada
 * vez, em `stores/batalha/queda.ts`.
 */
import { pegadaDaFicha } from '../../../lib/batalha/area'
import { aliadosNaLuta, quemLutaPeloDono } from '../../../lib/batalha/equipes'
import type { MesaDaBatalha } from '../../../lib/batalha/mesa'
import { comQuedasEmDia, motivoDaQuedaFechada, podeFicarDePe, quedaNaHora, quedaResolvida, seloDePeDe, tecnicasDaQueda } from '../../../lib/batalha/queda'
import type { ContextoDosRequisitos } from '../../../lib/batalha/requisitos/contexto'
import { contextoDosRequisitos } from '../../../lib/batalha/requisitos/montar'
import { motivoDosRequisitosNoMenu } from '../../../lib/batalha/requisitos/portao'
import { seguraDePe, type CartaDaOrdem, type QuedaNaBatalha, type TurnosDaCena } from '../../../lib/batalha/turnos'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { personagemDoTokenNa, type FichasDaMesa } from '../cena'
import type { BatalhaDaCena } from '../tipos'

/** O que as quedas pedem do núcleo: a mesa e as fichas dela agora. */
export interface ContextoDasQuedas {
  mesa: MesaDaBatalha
  mesaDoRpg: () => FichasDaMesa
}

/** As quedas presas à mesa do núcleo. */
export function criarQuedasDaCena({ mesa, mesaDoRpg }: ContextoDasQuedas) {
  /** O retrato dos requisitos na hora da queda, com o lugar de cada um no mapa. */
  const contextoNaQueda = (sceneKey: string, turnos: TurnosDaCena, personagem: Personagem, sistema: SistemaDeRpg, carta: CartaDaOrdem): ContextoDosRequisitos => {
    const { personagens } = mesaDoRpg()
    const aliados = aliadosNaLuta(personagem.id, turnos.cartas.map((outra) => outra.personagemId), { equipes: mesa.equipes(), personagens, invocados: quemLutaPeloDono(turnos) })
    const doMapa =
      mesa.posicaoDoToken === undefined
        ? {}
        : {
            pegadaDoToken: (tokenId: string) => {
              const posicao = mesa.posicaoDoToken?.(sceneKey, tokenId) ?? null
              return posicao === null ? null : (posicao.pegada ?? pegadaDaFicha(posicao.casa, mesa.fichaDaCena?.(sceneKey, tokenId)?.size))
            },
            frenteDoToken: (tokenId: string) => mesa.posicaoDoToken?.(sceneKey, tokenId)?.direcao ?? null,
          }
    return contextoDosRequisitos({
      personagem,
      sistema,
      tokenId: carta.tokenId,
      cartaId: carta.id,
      turnos,
      personagens,
      personagemDoToken: personagemDoTokenNa(turnos),
      aliados,
      ...doMapa,
      ...(mesa.naLuz === undefined ? {} : { naLuz: (tokenId: string) => mesa.naLuz?.(sceneKey, tokenId) ?? null }),
      visao: 'tudo',
      naQueda: true,
    })
  }

  /** As técnicas que a pergunta "Você caiu" oferece agora: têm a peça, e nada além do preço as fecha. */
  const idsAbertos = (sceneKey: string, turnos: TurnosDaCena, personagem: Personagem, carta: CartaDaOrdem): string[] => {
    const { sistema } = mesaDoRpg()
    if (sistema === null || !podeFicarDePe(personagem)) return []
    const combate = turnos.combate?.[personagem.id]
    const ctx = contextoNaQueda(sceneKey, turnos, personagem, sistema, carta)
    const abertas = tecnicasDaQueda(personagem, sistema, combate).filter((tecnica) => motivoDaQuedaFechada(tecnica, personagem, sistema, combate, motivoDosRequisitosNoMenu(tecnica.cartao.requisitos, 'usar', ctx)) === null)
    return abertas.map((tecnica) => tecnica.cartao.id)
  }

  /** A cena com as quedas em dia com a vida das fichas (`comQuedasEmDia`). Nada muda = a MESMA cena. */
  const emDia = (sceneKey: string, cena: BatalhaDaCena): BatalhaDaCena => {
    const { personagens, sistema } = mesaDoRpg()
    const turnos = comQuedasEmDia(cena.turnos, personagens, sistema, (personagem, carta) => idsAbertos(sceneKey, cena.turnos, personagem, carta))
    return turnos === cena.turnos ? cena : { ...cena, turnos, turnosRev: cena.turnosRev + 1 }
  }

  /**
   * A linha levou a vida desta ficha a 0, ou bateu em quem já responde ou está de pé: a decisão da queda, que vale para a
   * linha inteira (o prêmio, os gatilhos, os invocados) e para a gravação. `turnos` já traz o combate que a linha mudou.
   * `null` = a ficha não tem a peça: caiu, como sempre. `antes` é para onde o Desfazer da linha volta.
   */
  const naLinha = (sceneKey: string, turnos: TurnosDaCena, personagemId: string): { antes: QuedaNaBatalha | null; depois: QuedaNaBatalha } | null => {
    const antes = turnos.quedas?.[personagemId]
    if (antes !== undefined && seguraDePe(turnos.quedas, personagemId)) return { antes, depois: antes }
    const personagem = mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
    const carta = turnos.cartas.find((candidata) => candidata.personagemId === personagemId && candidata.bando === undefined)
    if (personagem === undefined || carta === undefined || !podeFicarDePe(personagem)) return null
    // Quem tinha caído e levantou está inteiro: é para lá que o Desfazer desta linha volta, com a conta da primeira queda.
    const inteiro = antes?.fase === 'caiu' ? quedaResolvida(antes) : antes
    return { antes: inteiro ?? null, depois: quedaNaHora(inteiro, carta.tokenId, seloDePeDe(turnos.selos, carta.tokenId) !== null, () => idsAbertos(sceneKey, turnos, personagem, carta)) }
  }

  return { contextoNaQueda, emDia, naLinha }
}
