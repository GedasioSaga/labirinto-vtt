import type { ModoDoBarulho } from '../../types/mapa/vida'

/**
 * OS TEXTOS DO RUÍDO (rotina de NPC, R3.3, `docs/design/imersao/rotina/DESENHO.md` §3): a escolha de quem reage, na ficha
 * Ruído da página Mesa, e o aviso depois do clique. Moram fora de
 * `rotulosDaVida.ts` só para o R3 não brigar com quem mexe no cartão do dia; mesma regra: nada em `labels.ts`.
 *
 * O aviso diz a verdade: os nomes são os de quem recebeu o som na tela, e "Nenhum jogador ouviu" quando ninguém
 * recebeu. "Só você soube" não existe mais.
 */

/** O nome da escolha, embaixo do botão Ruído: chamá-la também de "Ruído" fazia parecer dois barulhos. */
export const QUEM_REAGE_AO_RUIDO = 'NPCs reagem nesta cena'
/** O começo do aviso. */
const NO_AVISO = 'Ruído'
export const NOME_DO_MODO: Readonly<Record<ModoDoBarulho, string>> = { nao: 'Não', avisa: 'Me avisa', ouvem: 'Ouvem' }
export const DICA_DO_MODO: Readonly<Record<ModoDoBarulho, string>> = {
  nao: 'Os NPCs não reagem ao Ruído. Os jogadores ouvem igual.',
  avisa: 'Os NPCs não reagem, e o aviso diz onde foi e quem ouviu.',
  ouvem: 'O guarda que ouviu claro vai ver; os outros olham. Barulho sozinho nunca flagra.',
}
/** Sem NPC com Jeito e sem gente de fundo ninguém reage em nenhum dos três: diz isso no lugar da explicação do modo. */
export const NINGUEM_REAGE_AO_RUIDO =
  'Nesta cena não há NPC com Jeito nem gente andando: ninguém reage ao ruído, seja qual for a escolha. Para ter quem reaja, solte um Jeito num NPC.'
export const DEIXAR_OUVIREM = 'Deixar ouvirem'

/** O que um NPC fez com o barulho, como o texto precisa. */
export interface ReacaoNoTexto {
  nome: string
  reacao: 'vai' | 'olha' | 'arisco'
}

export interface ResumoDoRuido {
  modo: ModoDoBarulho
  /** O nome da sala onde foi o barulho (`null` = fora de sala). */
  lugar: string | null
  /** A sala secreta que segurou o som (`null` = saiu). */
  presa: string | null
  pausado: boolean
  /** Os NPCs com vida que ouviram, do mais perto ao mais longe. */
  reagiram: readonly ReacaoNoTexto[]
  /** Os nomes dos jogadores que receberam o som na tela. */
  ouviram: readonly string[]
}

/** "Ana", "Ana e Bia", "Ana, Bia e Caio". */
function emLista(nomes: readonly string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1] ?? ''}`
}

/** "Nenhum jogador ouviu.", "Ana ouviu.", "Ana e Bia ouviram." */
export function textoDeQuemOuviu(nomes: readonly string[]): string {
  if (nomes.length === 0) return 'Nenhum jogador ouviu.'
  return `${emLista(nomes)} ${nomes.length === 1 ? 'ouviu' : 'ouviram'}.`
}

/** O que os NPCs fizeram, no modo Ouvem. */
function textoDosNpcs(reagiram: readonly ReacaoNoTexto[]): string {
  if (reagiram.length === 0) return 'Nenhum NPC ouviu.'
  const vai = reagiram.find((r) => r.reacao === 'vai')
  const ariscos = reagiram.filter((r) => r.reacao === 'arisco')
  const partes: string[] = []
  for (const a of ariscos) partes.push(`${a.nome} já veio aqui duas vezes. Não vai de novo e ficou arisco.`)
  if (vai !== undefined) {
    partes.push(`${vai.nome} ouviu claro e vai ver.`)
    if (reagiram.some((r) => r.reacao === 'olha')) partes.push('Os outros só olharam.')
  } else {
    const olharam = reagiram.filter((r) => r.reacao === 'olha').map((r) => r.nome)
    if (olharam.length > 0) partes.push(`${emLista(olharam)} ${olharam.length === 1 ? 'ouviu e só olhou' : 'ouviram e só olharam'}.`)
  }
  return partes.join(' ')
}

/** O aviso do Ruído numa cena com vida. */
export function textoDoRuido(r: ResumoDoRuido): string {
  const jogadores = textoDeQuemOuviu(r.ouviram)
  if (r.presa !== null) {
    const dentro = r.modo === 'ouvem' && !r.pausado && r.reagiram.length > 0 ? ` Lá dentro: ${textoDosNpcs(r.reagiram)}` : ''
    return `${NO_AVISO}: ${r.presa}. Ninguém de fora ouviu.${dentro} ${jogadores}`
  }
  if (r.modo === 'nao') return `${NO_AVISO}: os NPCs não reagem nesta cena. ${jogadores}`
  if (r.modo === 'avisa') return `${NO_AVISO}: ${r.lugar ?? 'fora das salas'}. Os NPCs não reagem. ${jogadores}`
  if (r.pausado) return `Os NPCs estão pausados e não reagem ao barulho. ${jogadores}`
  return `${textoDosNpcs(r.reagiram)} ${jogadores}`
}
