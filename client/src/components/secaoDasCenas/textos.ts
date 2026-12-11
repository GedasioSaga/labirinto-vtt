import { rotuloDeEspera } from '../../lib/cenaQueEspera'
import type { SceneListItem } from '../../stores/adventureStore'
import type { AbaloContagem, AbaloOrigem, AbaloTextos } from '../../lib/abalo'

/** O aviso depois de enviar: quantos leram, ou que ninguém estava lá para ler. */
export function noteFeedbackText(sent: number | null): string {
  if (sent === null) return 'Não deu para enviar: a mesa online não está aberta.'
  if (sent === 0) return 'Ninguém está nesta cena'
  return sent === 1 ? 'Recado enviado a 1 jogador' : `Recado enviado a ${sent} jogadores`
}

/** O envio do abalo: devolve quantos ouviram em cada faixa, ou `null` com a sala fechada. */
export type AbaloEnvio = (origem: AbaloOrigem, textos: AbaloTextos, vizinhas: string[]) => AbaloContagem | null

/** O aviso depois do abalo: quantos ouviram em cada faixa (faixa sem ninguém fica de fora). */
export function abaloFeedbackText(porFaixa: AbaloContagem | null): string {
  if (porFaixa === null) return 'Não deu para enviar: a mesa online não está aberta.'
  const partes = [
    porFaixa.perto > 0 ? `${porFaixa.perto} nesta cena` : '',
    porFaixa.andar > 0 ? `${porFaixa.andar} nas vizinhas` : '',
    porFaixa.longe > 0 ? `${porFaixa.longe} longe` : '',
  ].filter((parte) => parte !== '')
  if (partes.length === 0) return 'Ninguém ouviu: nenhum jogador nas faixas com texto'
  return `Abalo: ${partes.join(', ')}`
}

/** "Ana", "Ana e Bruno", "Ana, Bruno e Carla". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
}

/** O que a confirmação diz dos pinos de outras cenas que levavam à apagada. */
export function orphanPinsText(count: number): string {
  if (count === 0) return 'Nenhum pino de outra cena leva para cá.'
  if (count === 1) return '1 pino de viagem de outra cena vai ficar sem destino.'
  return `${count} pinos de viagem de outras cenas vão ficar sem destino.`
}

/** O que vai junto com a cena apagada (caça 12/11, E3, decisão 13). */
export function goesWithSceneText(fichas: number): string {
  if (fichas === 0) return 'Vai junto tudo o que está desenhado nela.'
  if (fichas === 1) return 'Vão junto: 1 ficha e tudo o que está desenhado nela.'
  return `Vão junto: ${fichas} fichas e tudo o que está desenhado nela.`
}

/** O que a confirmação diz das cenas de dentro da apagada. Sem nenhuma, não diz nada. */
export function insideScenesText(count: number): string {
  if (count === 0) return ''
  if (count === 1) return 'A cena de dentro dela sobe um nível.'
  return `As ${count} cenas de dentro dela sobem um nível.`
}

/** Por que o Apagar está desligado: quem ainda está na cena. */
export function deleteBlockedText(blockers: readonly string[]): string {
  return `Não dá para apagar: ${joinNames(blockers)} ${blockers.length === 1 ? 'está' : 'estão'} nesta cena.`
}

/** Por que o nome da cena está desabilitado — `undefined` quando ela abre. */
export function unavailableTitle(scene: SceneListItem): string | undefined {
  if (scene.available) return undefined
  return scene.loading === true ? 'Esta cena ainda está sendo lida do disco' : 'O arquivo desta cena não foi encontrado'
}

export function tokenLabel(count: number | null): string {
  if (count === null) return 'indisponível'
  return count === 1 ? '1 token' : `${count} tokens`
}

/** A frase da espera: no título do selo e, repetida, no do nome (no hover a faixa de ações cobre o selo). */
export function esperaTitle(minutes: number): string {
  return `Esperando você ${rotuloDeEspera(minutes)} · Ctrl+J abre a que espera mais`
}

/**
 * O título do nome: o nome inteiro (a linha pode cortá-lo) e, embaixo, por
 * que a cena não abre ou há quanto tempo ela espera o mestre.
 */
export function nameTitle(scene: SceneListItem, minutesWaiting: number | undefined): string {
  const lines = [scene.name]
  const unavailable = unavailableTitle(scene)
  if (unavailable !== undefined) lines.push(unavailable)
  else if (minutesWaiting !== undefined) lines.push(esperaTitle(minutesWaiting))
  return lines.join('\n')
}

/** O título da seta da pasta recolhida: quantas cenas ela esconde, contando as de dentro das de dentro. */
export function insideCountLabel(count: number): string {
  return count === 1 ? 'Mostrar a cena de dentro' : `Mostrar as ${count} cenas de dentro`
}
