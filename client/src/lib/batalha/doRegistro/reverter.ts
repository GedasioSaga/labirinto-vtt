import { inserirCarta, removerCarta, type TurnosDaCena } from '../turnos'
import { voltarCarta } from '../cartaDeVolta'
import type { Reversao } from './tipos'
import { semAVez } from './vez'
import { combateSemALinha, comSelo, comValor, naOrdemDe, semAReacaoComTecnica } from './semALinha'
import { combateVazio } from '../combate'
import { passivasLigadas } from '../passivas'
import { semUmaQueda } from '../rastro'
import { selosComONivel } from '../contador'
import { semEvoluida } from '../escolhaEEvolucao'

/**
 * O Desfazer nos turnos (corte de `registro.ts`, Fase 3): `reverterTurnos` volta cada tipo de
 * reversão sobre o estado de agora. Importe de `registro.ts`, como sempre.
 */

/**
 * Bugs da batalha, rodada 2 (28/11/2026): o Desfazer do "X entrou na luta" tira a carta do dono de
 * companions, e a escolha dele ("quem vai") não fica esperando por quem já não está na ordem (o
 * `escolherCompanions` o recusaria). Ainda com outra carta na ordem, a escolha fica.
 */
function semAEscolhaDeQuemSaiu(turnos: TurnosDaCena, personagemId: string | null): TurnosDaCena {
  const escolhendo = turnos.escolhendoCompanions
  if (personagemId === null || escolhendo === undefined || !escolhendo.includes(personagemId) || turnos.cartas.some((carta) => carta.personagemId === personagemId)) return turnos
  const resto = escolhendo.filter((id) => id !== personagemId)
  const { escolhendoCompanions: _saiu, ...semEscolha } = turnos
  return resto.length === 0 ? semEscolha : { ...semEscolha, escolhendoCompanions: resto }
}

/**
 * Desfaz na ordem dos turnos o que a reversão guarda. Ficha, equipe e regras
 * não moram aqui (a store as volta por outro caminho): para elas, o MESMO
 * estado. A composta volta da última parte para a primeira.
 */
export function reverterTurnos(turnos: TurnosDaCena, reversao: Reversao): TurnosDaCena {
  switch (reversao.tipo) {
    case 'vez': {
      const { antes } = reversao
      let volta: TurnosDaCena = { ...turnos, vez: antes.vez, rodada: antes.rodada, gastos: antes.gastos }
      if (reversao.mudou !== undefined) volta = semAVez(volta, reversao.mudou)
      // Em ordem crescente de lugar: cada uma volta ao índice que tinha antes de a rodada virar.
      for (const { carta, indice } of [...antes.removidas].sort((a, b) => a.indice - b.indice)) volta = inserirCarta(volta, carta, indice)
      // F2b (revisão, Ignição): a carta que a virada mudou de lugar volta ao de antes (a que entrou depois fica no fim).
      if (antes.ordem !== undefined) volta = { ...volta, cartas: naOrdemDe(volta.cartas, antes.ordem) }
      // A vez de antes pode ter sido tirada depois: aí fica onde está.
      return volta.vez !== null && !volta.cartas.some((carta) => carta.id === volta.vez) ? { ...volta, vez: turnos.vez } : volta
    }
    case 'ordem':
      return { ...turnos, cartas: naOrdemDe(turnos.cartas, reversao.antes) }
    case 'cartaNova': {
      const tirada = removerCarta(turnos, reversao.cartaId)
      return tirada === null ? turnos : semAEscolhaDeQuemSaiu(tirada.turnos, tirada.removida.carta.personagemId)
    }
    case 'cartaRemovida':
      return voltarCarta(turnos, reversao)
    case 'gasto':
      // Outra vez (a vez passou e o gasto zerou): voltar a foto zeraria o gasto da vez de agora.
      if (reversao.vez !== undefined && (turnos.vez !== reversao.vez.cartaId || turnos.rodada !== reversao.vez.rodada)) return turnos
      return { ...turnos, gastos: comValor(turnos.gastos, reversao.cartaId, reversao.antes) }
    case 'acoesExtras':
      return { ...turnos, extras: comValor(turnos.extras, reversao.cartaId, reversao.antes) }
    case 'combate': {
      const { personagemId } = reversao
      const volta = combateSemALinha(turnos.combate?.[personagemId] ?? combateVazio(), reversao.antes ?? combateVazio(), reversao.depois, passivasLigadas(turnos.selos, personagemId))
      return { ...turnos, combate: { ...(turnos.combate ?? {}), [personagemId]: volta } }
    }
    case 'caiu':
      return semUmaQueda(turnos, reversao.tokenId)
    case 'carga': {
      const atual = turnos.combate?.[reversao.personagemId] ?? combateVazio()
      return { ...turnos, combate: { ...(turnos.combate ?? {}), [reversao.personagemId]: { ...atual, carga: reversao.antes } } }
    }
    case 'acaoDevolvida': {
      // Outra vez (a vez passou e o gasto zerou): gastar agora tiraria a ação de outra vez.
      if (turnos.vez !== reversao.cartaId || turnos.rodada !== reversao.rodada) return turnos
      const gasto = turnos.gastos[reversao.cartaId] ?? { simples: 0, movimento: 0, bonus: 0, blocos: 0 }
      return { ...turnos, gastos: { ...turnos.gastos, [reversao.cartaId]: { ...gasto, [reversao.acao]: gasto[reversao.acao] + 1 } } }
    }
    case 'marcaUsada': {
      const { selo } = reversao
      const selos = turnos.selos ?? []
      // Uma marca por alvo: com outra marca (ou esta) lá, nada volta.
      if (selos.some((guardado) => guardado.id === selo.id || (guardado.tokenId === selo.tokenId && guardado.marca === true))) return turnos
      return { ...turnos, selos: [...selos, selo] }
    }
    case 'lembreteDaMarca': {
      const lembretes = turnos.lembretesDaMarca ?? []
      const ficam = lembretes.filter((lembrete) => lembrete.id !== reversao.lembrete.id)
      return ficam.length === lembretes.length ? turnos : { ...turnos, lembretesDaMarca: ficam }
    }
    case 'contador':
      return { ...turnos, selos: selosComONivel(turnos.selos ?? [], reversao.selo, reversao.nome, reversao.danoPorNivel, -reversao.delta) }
    case 'lembreteDaMarcaRespondido': {
      const lembretes = turnos.lembretesDaMarca ?? []
      if (lembretes.some((lembrete) => lembrete.id === reversao.lembrete.id)) return turnos
      return { ...turnos, lembretesDaMarca: [...lembretes, reversao.lembrete] }
    }
    case 'golpe': {
      const golpes = (turnos.golpes ?? []).filter((golpe) => golpe.id !== reversao.golpeId)
      const contras = (turnos.contras ?? []).filter((contra) => contra.golpeId !== reversao.golpeId)
      if (golpes.length === (turnos.golpes?.length ?? 0) && contras.length === (turnos.contras?.length ?? 0)) return turnos
      return { ...turnos, golpes, contras }
    }
    case 'contra': {
      const { contra } = reversao
      const contras = turnos.contras ?? []
      // Já está lá (desfeito duas vezes por caminhos diferentes): nada.
      if (contras.some((guardado) => guardado.golpeId === contra.golpeId && guardado.tokenId === contra.tokenId)) return turnos
      return { ...turnos, contras: [...contras, contra] }
    }
    case 'composta':
      return [...reversao.partes].reverse().reduce(reverterTurnos, turnos)
    case 'queda':
      return reversao.antes === undefined ? turnos : { ...turnos, quedas: comValor(turnos.quedas ?? {}, reversao.personagemId, reversao.antes) }
    case 'forma':
      return { ...turnos, formas: comValor(turnos.formas ?? {}, reversao.personagemId, reversao.antes) }
    case 'selo':
      return { ...turnos, selos: comSelo(turnos.selos ?? [], reversao.seloId, reversao.antes, reversao.editado === true) }
    case 'zona': {
      // Kit magnético (E4): a zona volta como era (ou sai, se nasceu na linha); a lista vazia some dos turnos.
      const { antes, zonaId } = reversao
      const outras = (turnos.zonas ?? []).filter((zona) => zona.id !== zonaId)
      const zonas = antes === null ? outras : [...outras, antes]
      if (zonas.length > 0) return { ...turnos, zonas }
      const { zonas: _fora, ...semZonas } = turnos
      return semZonas
    }
    case 'reacaoComTecnica':
      return semAReacaoComTecnica(turnos, reversao)
    case 'invocadoBateu': {
      const invocados = turnos.invocados ?? []
      if (!invocados.some((invocado) => invocado.tokenId === reversao.tokenId && invocado.jaBateu === true)) return turnos
      return { ...turnos, invocados: invocados.map((invocado) => (invocado.tokenId === reversao.tokenId ? { ...invocado, jaBateu: false } : invocado)) }
    }
    case 'evolucao': {
      const atual = turnos.combate?.[reversao.personagemId]
      const depois = atual === undefined ? undefined : semEvoluida(atual, reversao.cartaoId)
      return atual === undefined || depois === undefined || depois === atual ? turnos : { ...turnos, combate: { ...(turnos.combate ?? {}), [reversao.personagemId]: depois } }
    }
    // A ficha, a equipe e as regras voltam pela mesa; as da invocação mexem no mapa, no personagem temporário e na ficha do dono (a store).
    case 'equipe':
    case 'ficha':
    case 'regras':
    // Fase C: o prazo mora na ficha do mapa e volta pela mesa (a store).
    case 'prazo':
    case 'invocacaoPedida':
    case 'invocacaoColocada':
    case 'invocacaoCancelada':
    case 'invocadoSaiu':
    // C6: a pendência da forma olha o registro (a linha do pedido desfeita) e o cartão volta pela mesa (a store).
    case 'formaPedida':
    case 'formaDecidida':
    case 'cartaoDaForma':
    // A munição mora na mochila da ficha e volta pela mesa (a store).
    case 'municao':
    // E6a: o pente e a recarga moram na mochila (a store as volta pela mesa).
    case 'pente':
    case 'mochila':
    // E6c: as condições moram na ficha e o empurrão no mapa; voltam pela mesa (a store).
    case 'condicoes':
    case 'empurrao':
    // A linha que nasceu junto volta pelo Desfazer dela (a store).
    case 'linhaJunto':
      return turnos
  }
}
