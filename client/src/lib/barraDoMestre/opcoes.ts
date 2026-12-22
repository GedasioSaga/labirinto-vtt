/**
 * O "PÔR AQUI" DA BARRA (22/12/2026, item 45): o caminho sem arrasto. Junta tudo que cabe numa casa em grupos e acha pelo
 * nome; a conta escrita na busca ("2d6+3") vira a rolagem. Pura: as listas chegam prontas da tela.
 */
import { formatDiceExpression, lerFormulaDeDados } from '../dice'
import { normalizeForSearch } from '../mapObjects'
import type { ItemDaBarra } from './arrasto'

export interface OpcaoDaBarra extends ItemDaBarra {
  /** O que separa duas de mesmo nome: a categoria do som, a cena de fora, o tipo da peça. */
  detalhe: string
}

export interface GrupoDeOpcoes {
  titulo: string
  opcoes: readonly OpcaoDaBarra[]
}

export interface GrupoAVista extends GrupoDeOpcoes {
  /** Quantas ficaram de fora: "e mais 12: escreva o nome". */
  resto: number
}

/** Sem busca, só o começo de cada grupo: a campanha grande tem 200 sons e 40 cenas. */
const A_VISTA_SEM_BUSCA = 4
const A_VISTA_COM_BUSCA = 8

function rolagensDaConta(texto: string): GrupoAVista[] {
  const lida = lerFormulaDeDados(texto)
  if (!lida.ok) return []
  const formula = formatDiceExpression(lida.pedido)
  return [
    {
      titulo: 'Rolagem',
      resto: 0,
      opcoes: [
        { nome: formula, detalhe: 'A mesa vê', acao: { tipo: 'rolagem', formula } },
        { nome: formula, detalhe: 'Só você vê', acao: { tipo: 'rolagem', formula, escondida: true } },
      ],
    },
  ]
}

export function opcoesAVista(grupos: readonly GrupoDeOpcoes[], texto: string): GrupoAVista[] {
  const busca = normalizeForSearch(texto.trim())
  const limite = busca === '' ? A_VISTA_SEM_BUSCA : A_VISTA_COM_BUSCA
  const achados = grupos.flatMap(({ titulo, opcoes }): GrupoAVista[] => {
    const daBusca = busca === '' ? opcoes : opcoes.filter((opcao) => normalizeForSearch(opcao.nome).includes(busca))
    return daBusca.length === 0 ? [] : [{ titulo, opcoes: daBusca.slice(0, limite), resto: Math.max(0, daBusca.length - limite) }]
  })
  return [...rolagensDaConta(texto), ...achados]
}
