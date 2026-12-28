import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { itemParaDar } from '../../lib/itemParaDar'
import { estrelaDeItem, formaAoSoltar, itemDoAcervoNoMapa, objetoDeItem } from '../../lib/itemNoMapa'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import type { PinItem, Prop } from '../../types/map'

/**
 * AS PEÇAS DE UM PUZZLE NO CHÃO, todas de uma vez: em volta do meio da vista, cada uma na sua casa, sem cobrir outra
 * peça nem o que já estava ali. Puro: quem chama grava, num passo só do desfazer.
 */
interface Ponto {
  x: number
  y: number
}

/** O vão entre as peças, em lados de peça: encostadas, o mestre não pega a que quer. */
const VAO = 0.3

/** Se `ponto` encosta em algo do mapa: o centro a menos de meia peça da caixa dele. */
function ocupado(ponto: Ponto, lado: number, props: readonly Pick<Prop, 'x' | 'y' | 'width' | 'height'>[]): boolean {
  return props.some((prop) => Math.abs(ponto.x - prop.x) < (lado + prop.width) / 2 && Math.abs(ponto.y - prop.y) < (lado + prop.height) / 2)
}

/** Os `quantos` lugares livres mais perto do centro, em anéis de casas. */
export function lugaresEspalhados(centro: Ponto, quantos: number, lado: number, props: readonly Pick<Prop, 'x' | 'y' | 'width' | 'height'>[]): Ponto[] {
  const passo = lado * (1 + VAO)
  const lugares: Ponto[] = []
  // O teto cobre o mapa cheio: passado dele, as que sobram caem no próximo anel mesmo ocupado, e nunca somem.
  const ANEIS_A_PROCURAR = 24
  for (let anel = 0; lugares.length < quantos; anel += 1) {
    const doAnel: Ponto[] = []
    for (let linha = -anel; linha <= anel; linha += 1) {
      for (let coluna = -anel; coluna <= anel; coluna += 1) {
        if (Math.max(Math.abs(linha), Math.abs(coluna)) === anel) doAnel.push({ x: centro.x + coluna * passo, y: centro.y + linha * passo })
      }
    }
    doAnel.sort((a, b) => Math.hypot(a.x - centro.x, a.y - centro.y) - Math.hypot(b.x - centro.x, b.y - centro.y))
    lugares.push(...doAnel.filter((ponto) => anel > ANEIS_A_PROCURAR || !ocupado(ponto, lado, props)))
  }
  return lugares.slice(0, quantos)
}

export interface PecaAPor {
  item: ItemDoCatalogo
  quantas: number
}

/**
 * Os objetos das peças. A que empilha (a tábua do barco) é um objeto só com a conta; as outras, um objeto cada. `paraElas`: a
 * peça que nasceu de um verbete do Prelúdio vai como os jogadores podem lê-la; a forma sai da peça de verdade, como no soltar.
 */
export function pecasNoChao(
  pecas: readonly PecaAPor[],
  centro: Ponto,
  lado: number,
  props: readonly Pick<Prop, 'x' | 'y' | 'width' | 'height'>[],
  escondidas: boolean,
  novoId: () => string,
  paraElas: ItemParaElas,
): Prop[] {
  const noMapa = pecas.flatMap(({ item, quantas }) => {
    const deVerdade = itemDoAcervoNoMapa(itemParaDar(item, []))
    if (deVerdade === null) return []
    const base: PinItem = { ...paraElas(deVerdade), livre: true }
    const forma = formaAoSoltar(deVerdade, false)
    return item.empilhavel ? [{ item: quantas > 1 ? { ...base, quantidade: quantas } : base, forma }] : Array.from({ length: quantas }, () => ({ item: base, forma }))
  })
  const lugares = lugaresEspalhados(centro, noMapa.length, lado, props)
  return noMapa.map(({ item, forma }, i) => {
    const objeto = forma === 'estrela' ? estrelaDeItem(novoId(), lugares[i], lado, item) : objetoDeItem(novoId(), lugares[i], lado, item)
    return escondidas ? { ...objeto, secret: true } : objeto
  })
}
