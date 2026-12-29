/**
 * EFEITO 14, A GRADE, A JAULA E O PORTÃO (26/12/2026, ideia 8): a peça `alvo` abre ou fecha, com o empurrão de quem está embaixo
 * (`comPassagemNoMapa`), a mesma troca do clique do mestre. A alavanca move a peça trancada: a tranca é para a mão. A peça de um mapa
 * antigo, sem a seção ligada, liga ao ser movida; a que o mestre desligou fica parada. A volta devolve o estado de antes.
 */
import type { MapData, Prop } from '../../../types/map'
import { passagemFechada } from '../../abreEFecha/estado'
import { pecaQueAbre } from '../../abreEFecha/tabela'
import { comPassagemNoMapa } from '../../abreEFecha/trocar'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

function pecaDe(mapa: MapData, id: string): Prop | undefined {
  const prop = mapa.props.find((p) => p.id === id)
  return prop !== undefined && pecaQueAbre(prop.mobilia) !== undefined ? prop : undefined
}

export const efeitoDePassagem: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'passagem') return null
    const peca = pecaDe(mundo.mapa, efeito.alvo)
    if (peca === undefined) return null
    // A ponte que espera esvaziar já foi mandada subir: a volta de quem a abaixou agora é deixá-la subir.
    return peca.abreEFecha?.espera === true || passagemFechada(peca) ? 'fechada' : 'aberta'
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'passagem' || pecaDe(mundo.mapa, efeito.alvo) === undefined) return mundo
    const abrir = passo.sentido === 'volta' ? passo.antes === 'aberta' : efeito.valor === 'abrir'
    return comMapa(mundo, comPassagemNoMapa(mundo.mapa, efeito.alvo, abrir))
  },
}
