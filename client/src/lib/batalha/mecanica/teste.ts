import type { TesteDoSeloNoGolpe } from '../combate'
import type { CdDaDisputa, QuemRola } from '../disputa'
import type { DisputaAMao } from '../mecanicasAMao'
import type { CdDoTeste, NumeroDaCd, NumeroSimples, QuemRolaNoTeste, Teste } from './modelo'

/**
 * O TESTE DA TÉCNICA MONTADA (construtor de mecânicas, fatia C4; seção 2 do
 * plano): a peça `teste` vira a MESMA disputa que a F2 rola à mão
 * (`DisputaAMao`, rolada por `disputa.ts` com a vantagem da F1). Assim não há
 * segunda conta do d20: o host rola ao usar, antes do dano
 * (`comADisputaNoUso`), quem perde não toma nada, e a linha do golpe leva o
 * texto da rolagem (o Desfazer volta junto com ela).
 *
 * - Resistência: o alvo rola d20 + mod do atributo contra a CD (passa com o
 *   total igual ou acima). Passou: nada; com `devolveCusto`, se ninguém
 *   falhou, a técnica não gasta (SP e uso voltam, como a Explosão).
 * - Disputa: d20 + mod de quem usa contra d20 + mod do alvo; o empate fica
 *   com o alvo (a regra da F2: "só pega se ele vencer").
 *
 * Só importa tipos: `leitura.ts` (que o motor inteiro importa) chama daqui.
 * Puro: sem store, sem rede.
 */

function quemRola(quem: QuemRolaNoTeste): QuemRola {
  return quem.vantagem === undefined ? { atributoId: quem.atributo } : { atributoId: quem.atributo, vantagem: quem.vantagem }
}

function cdSimples(numero: NumeroSimples): Exclude<CdDaDisputa, { tipo: 'porCarga' }> {
  return 'fixo' in numero ? { tipo: 'fixa', cd: numero.fixo } : { tipo: 'expressao', formula: numero.formula }
}

function cdNaCarga(numero: NumeroDaCd): number | 'acerta' | { expressao: string } {
  if (numero === 'automatico') return 'acerta'
  return 'fixo' in numero ? numero.fixo : { expressao: numero.formula }
}

/** A CD da peça como a disputa da F2 a lê (a tabela da Concentração: `cargas[0]` = carga 1). */
export function cdDoTeste(cd: CdDoTeste): CdDaDisputa {
  if (!('porCarga' in cd)) return cdSimples(cd)
  const [zero, um, dois, tres] = cd.porCarga
  return { tipo: 'porCarga', semCarga: cdSimples(zero), cargas: [cdNaCarga(um), cdNaCarga(dois), cdNaCarga(tres)] }
}

/**
 * Fase ED4: a disputa do teste do selo (a peça `pega`, o "com teste" do tipo do golpe): o alvo acertado
 * rola d20 + mod do atributo contra a CD de quem usa, depois do dano; passou, o selo não entra. O alvo
 * sem ficha não rola (o selo entra e a linha avisa o mestre).
 */
export function disputaDoTesteDoSelo(pega: TesteDoSeloNoGolpe): DisputaAMao {
  // Kit magnético (E3): a categoria do teste segue para a Resiste de quem testa (o teste do Mover é sempre "deslocamento").
  return { quando: 'acerto', testa: 'alvo', rola: { atributoId: pega.atributoId }, contra: { tipo: 'cd', cd: pega.cd }, avisaSemFicha: true, ...(pega.contra === undefined ? {} : { categoria: pega.contra }) }
}

/** A disputa que o app rola ao usar a técnica montada; `null` = o alvo reage (ou não erra), sem teste. */
export function disputaDoTeste(teste: Teste): DisputaAMao | null {
  switch (teste.tipo) {
    case 'reacao':
    case 'naoErra':
      return null
    case 'resistencia': {
      // Migração das habilidades (P2): o teste no acerto rola depois do golpe e decide a condição (`disputaNoAcerto`).
      const disputa: DisputaAMao = { quando: teste.noAcerto === undefined ? 'uso' : 'acerto', testa: 'alvo', rola: quemRola(teste.alvo), contra: { tipo: 'cd', cd: cdDoTeste(teste.cd) }, avisaSemFicha: true }
      if (teste.contra !== undefined) disputa.categoria = teste.contra
      if (teste.sePassar === 'devolveCusto') disputa.seQuemUsaPerde = { devolveOCusto: true }
      // Fase 5 (B16): quem passa toma metade do dano (a Explosão), e o selo não pega nele.
      if (teste.sePassar === 'metade') disputa.seQuemUsaPerde = { metade: true }
      // P2: quem falha tem os turnos das condições negativas dobrados (a mesma porta da Explosão de antes).
      if (teste.seFalhar === 'dobraDebuffs') disputa.seQuemUsaVence = { dobraOsDebuffs: true }
      return disputa
    }
    case 'disputa':
      return { quando: teste.noAcerto === undefined ? 'uso' : 'acerto', testa: 'quemUsa', rola: quemRola(teste.usuario), contra: { tipo: 'rolagem', quem: quemRola(teste.alvo) }, avisaSemFicha: true, ...(teste.contra === undefined ? {} : { categoria: teste.contra }) }
  }
}
