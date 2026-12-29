/**
 * A peça "De pé" no núcleo da store (28/12/2026): quais técnicas a ficha pode ativar ao chegar a 0 de vida, a conferência
 * que toda gravação da cena faz (`emDia`) e a queda que o rastro deixa para depois (`adiada`). A regra mora em
 * `lib/batalha/queda.ts`; a resposta e a cobrança de cada vez, em `stores/batalha/queda.ts`.
 */
import { pegadaDaFicha } from '../../../lib/batalha/area'
import { aliadosNaLuta, quemLutaPeloDono } from '../../../lib/batalha/equipes'
import type { MesaDaBatalha } from '../../../lib/batalha/mesa'
import { comQuedasEmDia, motivoDaQuedaFechada, podeFicarDePe, seloDePeDe, tecnicasDaQueda, type TecnicaDaQueda } from '../../../lib/batalha/queda'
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
  /** O retrato dos requisitos na hora da queda. `sceneKey` `null` = sem o lugar no mapa (as distâncias ficam "não sei"). */
  const contextoNaQueda = (sceneKey: string | null, turnos: TurnosDaCena, personagem: Personagem, sistema: SistemaDeRpg, carta: CartaDaOrdem): ContextoDosRequisitos => {
    const { personagens } = mesaDoRpg()
    const aliados = aliadosNaLuta(personagem.id, turnos.cartas.map((outra) => outra.personagemId), { equipes: mesa.equipes(), personagens, invocados: quemLutaPeloDono(turnos) })
    const doMapa =
      sceneKey === null || mesa.posicaoDoToken === undefined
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
      ...(sceneKey === null || mesa.naLuz === undefined ? {} : { naLuz: (tokenId: string) => mesa.naLuz?.(sceneKey, tokenId) ?? null }),
      visao: 'tudo',
      naQueda: true,
    })
  }

  /** As técnicas que a pergunta "Você caiu" oferece agora: têm a peça, e nada além do preço as fecha. */
  const tecnicasAbertas = (sceneKey: string | null, turnos: TurnosDaCena, personagem: Personagem, carta: CartaDaOrdem): TecnicaDaQueda[] => {
    const { sistema } = mesaDoRpg()
    if (sistema === null || !podeFicarDePe(personagem)) return []
    const combate = turnos.combate?.[personagem.id]
    const ctx = contextoNaQueda(sceneKey, turnos, personagem, sistema, carta)
    return tecnicasDaQueda(personagem, sistema, combate).filter((tecnica) => motivoDaQuedaFechada(tecnica, personagem, sistema, combate, motivoDosRequisitosNoMenu(tecnica.cartao.requisitos, 'usar', ctx)) === null)
  }

  const idsAbertos = (sceneKey: string | null, turnos: TurnosDaCena, personagem: Personagem, carta: CartaDaOrdem): string[] => tecnicasAbertas(sceneKey, turnos, personagem, carta).map((tecnica) => tecnica.cartao.id)

  /** A cena com as quedas em dia com a vida das fichas (`comQuedasEmDia`). Nada muda = a MESMA cena. */
  const emDia = (sceneKey: string, cena: BatalhaDaCena): BatalhaDaCena => {
    const { personagens, sistema } = mesaDoRpg()
    const turnos = comQuedasEmDia(cena.turnos, personagens, sistema, (personagem, carta) => idsAbertos(sceneKey, cena.turnos, personagem, carta))
    return turnos === cena.turnos ? cena : { ...cena, turnos, turnosRev: cena.turnosRev + 1 }
  }

  /**
   * A queda que não é queda ainda: quem chegou a 0 nesta linha e pode responder a pergunta, ou já está de pé. O rastro a
   * guarda com quem bateu (o prêmio por derrubar espera). `null` = caiu de verdade, como sempre.
   */
  const adiada = (turnos: TurnosDaCena, personagemId: string): QuedaNaBatalha | null => {
    const antes = turnos.quedas?.[personagemId]
    if (antes !== undefined && seguraDePe(turnos.quedas, personagemId)) return antes
    if (antes?.fase === 'caiu') return null
    const personagem = mesaDoRpg().personagens.find((candidato) => candidato.id === personagemId)
    const carta = turnos.cartas.find((candidata) => candidata.personagemId === personagemId && candidata.bando === undefined)
    if (personagem === undefined || carta === undefined || !podeFicarDePe(personagem)) return null
    const base: QuedaNaBatalha = antes ?? { tokenId: carta.tokenId, fase: 'inteiro' }
    if (seloDePeDe(turnos.selos, carta.tokenId) !== null) return { ...base, fase: 'dePe' }
    const tecnicas = idsAbertos(null, turnos, personagem, carta)
    return tecnicas.length === 0 ? null : { ...base, fase: 'pergunta', tecnicas }
  }

  return { contextoNaQueda, tecnicasAbertas, emDia, adiada }
}
