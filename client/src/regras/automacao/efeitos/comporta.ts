/**
 * EFEITO 4, COMPORTA (fatia b): o objeto comporta `alvo` abre ou fecha. É o caminho do jogador até a comporta (ordem
 * do dono de 19/12, 22h52: o jogador puxa a alavanca, o toque direto na comporta segue só do mestre). A troca é a
 * mesma do clique do mestre (`trocarComporta` em `stores/mapa/fatiaDaCena.ts`), montada das peças puras: a versão
 * (`trocarVersaoDoMovel`), o "Corta a água" ligado na comporta antiga (`comComportaTrocada`) e, ao abrir, a ficha do
 * leito seco empurrada para a margem (`comFichasEmpurradas`).
 *
 * O `antes` é 'aberta' ou 'fechada'; a volta o devolve (a ficha empurrada fica na margem). Objeto apagado, ou que
 * deixou de ser comporta: nada muda.
 */
import { comComportaTrocada, comportaFechada, ehComporta } from '../../../lib/agua/comporta'
import { comFichasEmpurradas } from '../../../lib/agua/empurraoDaComporta'
import { trocarVersaoDoMovel } from '../../../lib/fabricaDoMapa/objetos'
import type { MapData } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

/** As versões da comporta no catálogo (`lib/mobilia/versoes.ts`). */
type VersaoDaComporta = 'aberta' | 'fechada'

function versaoGuardada(texto: string): VersaoDaComporta | null {
  return texto === 'aberta' || texto === 'fechada' ? texto : null
}

function comportaDe(mapa: MapData, id: string) {
  const prop = mapa.props.find((p) => p.id === id)
  return prop !== undefined && ehComporta(prop) ? prop : undefined
}

export const efeitoDeComporta: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'comporta') return null
    const prop = comportaDe(mundo.mapa, efeito.alvo)
    if (prop === undefined) return null
    return comportaFechada(prop) ? 'fechada' : 'aberta'
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'comporta' || comportaDe(mundo.mapa, efeito.alvo) === undefined) return mundo
    const versao = passo.sentido === 'volta' ? versaoGuardada(passo.antes) : efeito.valor === 'abrir' ? 'aberta' : 'fechada'
    if (versao === null) return mundo
    const antes = mundo.mapa
    const depois = comComportaTrocada(trocarVersaoDoMovel(antes, efeito.alvo, versao), efeito.alvo)
    return comMapa(mundo, comFichasEmpurradas(antes, depois))
  },
}
