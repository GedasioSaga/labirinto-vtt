import type { ColheitaDoObjeto, ColheitaFeita, Prop } from '../../types/mapa/objetos'
import { nomeDoObjeto } from '../automacao/nomes'
import { TEXTO_DA_FICHA_RECUSADA } from '../fichaRecusada'
import { nomeParaOMestre } from '../nomeDoVerbete'
import type { ItemNaVista, VistaDaColheita } from './vista'

/** Os textos do que se colhe (ideia 5 do dono, 25/12/2026), para o mestre e para as jogadoras. */

/** O aviso do mestre: ele lê o nome de verdade, também do item que elas ainda não conhecem. */
export function fraseDaColheita(prop: Pick<Prop, 'playerLabel' | 'mobilia' | 'colheita'>, quem: string, levou: readonly ItemNaVista[]): string {
  const linhas = levou.map(({ id, nome, quantidade }) => {
    const linha = prop.colheita?.itens.find((uma) => uma.id === id)
    const escondido = linha?.desconhecido === true ? ' (desconhecido para os jogadores)' : ''
    return `${quantidade} ${linha === undefined ? nome : nomeParaOMestre(linha.item)}${escondido}`
  })
  return `${quem} colheu em ${nomeDoObjeto(prop).nome}: ${linhas.join(', ')}.`
}

/** Quando o objeto volta a dar, para quem o encontrou vazio. */
export function fraseDaVolta({ volta, para }: Pick<VistaDaColheita, 'volta' | 'para'>): string {
  const acabou = para === 'grupo' ? 'Já colheram tudo aqui.' : 'Você já colheu tudo aqui.'
  if (volta === null) return `${acabou} Não volta a dar.`
  if (volta === undefined) return acabou
  return `${acabou} ${volta === 1 ? 'Volta a dar amanhã.' : `Volta a dar em ${volta} dias.`}`
}

/** Por que ela não colheu. As chaves são as recusas do fio (`net/protocoloDaColheita.ts`), mais a da ficha que o Lobby não aceitou. */
const RECUSAS = {
  longe: 'Chegue mais perto, sem parede no meio, para colher.',
  parado: 'O mestre parou o jogo: espere para colher.',
  pausa: 'O jogo está em pausa: espere para colher.',
  batalha: 'Na batalha não dá para colher.',
  indisponivel: 'Não há mais o que colher aqui.',
  ficha_recusada: TEXTO_DA_FICHA_RECUSADA,
} as const

export function textoDaRecusa(motivo: keyof typeof RECUSAS): string {
  return RECUSAS[motivo]
}

/** O que entrou na mochila dela. */
export function fraseDoQueLevou(levou: readonly ItemNaVista[], sobrou: boolean): string {
  if (levou.length === 0) return 'Não coube na mochila: ficou aqui.'
  const foi = `Foi para a mochila: ${levou.map(({ nome, quantidade }) => `${quantidade} ${nome}`).join(', ')}.`
  return sobrou ? `${foi} O resto não coube e ficou aqui.` : foi
}

/** As três regras do mestre numa frase, na ficha do objeto. */
export function fraseDasRegras({ vezes, para, sai }: Pick<ColheitaDoObjeto, 'vezes' | 'para' | 'sai'>): string {
  const quem = vezes === 'sempre' ? 'Quem colher' : para === 'grupo' ? 'O grupo, junto,' : 'Cada jogador'
  const oque = sai === 'tudo' ? 'a lista toda' : 'um item da lista, sorteado'
  const quando = { uma: 'uma vez só', dia: 'e pode levar de novo a cada dia do mapa', sempre: 'quantas vezes quiser' }[vezes]
  return `${quem} leva ${oque}, ${quando}.`
}

/** O que já saiu, para o mestre: quem levou, o quê e em que dia. */
export function fraseDoQueSaiu({ itens, para }: Pick<ColheitaDoObjeto, 'itens' | 'para'>, { quem, dia, levou }: ColheitaFeita): string {
  const lista = levou.flatMap(({ id, quantidade }) => {
    const linha = itens.find((uma) => uma.id === id)
    return linha === undefined ? [] : [`${quantidade} ${nomeParaOMestre(linha.item)}`]
  })
  const oque = lista.length === 0 ? 'itens que saíram da lista' : lista.join(', ')
  return para === 'grupo' ? `O grupo já levou ${oque} (por último, ${quem}, no dia ${dia}).` : `${quem} já levou ${oque} (no dia ${dia}).`
}
