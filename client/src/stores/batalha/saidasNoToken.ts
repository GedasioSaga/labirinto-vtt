/**
 * Rework das condições (E3, as saídas) e L10b do laboratório (FRM): o que sai de um token quando algo acontece com ele
 * (o dano, a cura, o agir): os selos com a saída e a forma montada com o "acaba quando". Um lugar só, para o golpe
 * (`stores/batalha/golpe.ts`) e, desde a L10e, para a área da forma (`efeitoDaFormaEmVolta`, o dano do "ao ligar" e do
 * "ao acabar").
 */
import type { FormaNaBatalha } from '../../lib/batalha/combate'
import { saidaPegaOAcontecimento, selosSemOsQueSaem, type AcontecimentoDaSaida } from '../../lib/batalha/condicoes'
import type { Reversao } from '../../lib/batalha/registro'
import type { TurnosDaCena } from '../../lib/batalha/turnos'

/**
 * Os selos de `tokenId` que saem com o acontecimento (`selosQueSaemCom`) fora da cena, com o Desfazer (cada um volta) e
 * o texto da linha. Nada sai = os MESMOS turnos, nenhuma parte e texto vazio.
 */
export function saidasNoToken(turnos: TurnosDaCena, tokenId: string, acontecimento: AcontecimentoDaSaida, nomeDoToken: (tokenId: string) => string): { turnos: TurnosDaCena; partes: Reversao[]; texto: string } {
  const saida = selosSemOsQueSaem(turnos.selos, tokenId, acontecimento, nomeDoToken(tokenId))
  const marcada = formaQueSaiCom(turnos, tokenId, acontecimento)
  if (saida.sairam.length === 0 && marcada === null) return { turnos, partes: [], texto: '' }
  const partes = saida.sairam.map((selo): Reversao => ({ tipo: 'selo', seloId: selo.id, antes: selo }))
  let novos: TurnosDaCena = saida.sairam.length === 0 ? turnos : { ...turnos, selos: saida.selos }
  if (marcada !== null) {
    partes.push({ tipo: 'forma', personagemId: marcada.personagemId, antes: marcada.antes })
    novos = { ...novos, formas: { ...(novos.formas ?? {}), [marcada.personagemId]: marcada.depois } }
  }
  return { turnos: novos, partes, texto: saida.texto }
}

/**
 * L10b (FRM): a forma montada de quem tem `tokenId` com uma saída do "acaba quando" que vale para o acontecimento fica
 * marcada (`acabou`, o porquê); a conferência depois da linha (`formasQueAcabam`, stores/batalha/formas.ts) a desliga.
 */
function formaQueSaiCom(turnos: TurnosDaCena, tokenId: string, acontecimento: AcontecimentoDaSaida): { personagemId: string; antes: FormaNaBatalha; depois: FormaNaBatalha } | null {
  const personagemId = turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId ?? null
  const forma = personagemId === null ? undefined : turnos.formas?.[personagemId]
  if (personagemId === null || forma === undefined || forma.acabou !== undefined) return null
  if (!(forma.saidas ?? []).some((saida) => saidaPegaOAcontecimento(saida, acontecimento))) return null
  const porque = acontecimento.tipo === 'cura' ? 'recebeu cura' : acontecimento.tipo === 'agir' ? 'agiu' : 'tomou dano'
  return { personagemId, antes: forma, depois: { ...forma, acabou: porque } }
}
