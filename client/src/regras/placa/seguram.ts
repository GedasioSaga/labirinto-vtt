/**
 * DUAS PLACAS NA MESMA COISA (29/12/2026): a "enquanto há peso" segura o que ligou até o peso sair, e a mesma porta pode ter duas. Quem
 * sai de uma não desfaz o que a outra ainda segura, e o "como estava antes" é o de antes da PRIMEIRA. Regra pura: o aplicador da lista,
 * com essa conta por cima. Só as placas do mesmo mapa se enxergam.
 */
import type { EfeitoDaAutomacao, MapData } from '../../types/map'
import type { AplicadorDeEfeitos } from '../automacao/aplicador'
import { aplicadorDaAutomacao } from '../automacao/efeitos/indice'
import type { MundoDaAutomacao } from '../automacao/mundo'
import { comoVolta } from '../automacao/plano'
import { modoDaPlaca, placaApertada, placaLigada } from './estado'

/** O que as outras placas afundadas fizeram neste mesmo alvo e ainda não desfizeram. */
function quemSegura(mapa: MapData, placaId: string, efeito: EfeitoDaAutomacao): readonly EfeitoDaAutomacao[] {
  if (comoVolta(efeito) !== 'antes') return []
  return mapa.props.flatMap((prop) => {
    if (prop.id === placaId || !placaLigada(prop) || !placaApertada(prop) || modoDaPlaca(prop) !== 'enquanto' || prop.automacao?.puxada !== true) return []
    return prop.automacao.efeitos.filter((outro) => outro.tipo === efeito.tipo && outro.alvo === efeito.alvo && outro.antes !== undefined && comoVolta(outro) === 'antes')
  })
}

const naHora = (efeito: EfeitoDaAutomacao) => ({ sentido: 'ida', indice: 0, efeito, atrasoS: 0 }) as const

/** As duas pedem o mesmo do alvo: abrir e abrir, pôr vapor e pôr vapor. */
const pedemOMesmo = (a: EfeitoDaAutomacao, b: EfeitoDaAutomacao): boolean =>
  a.valor === b.valor && (a.tipo !== 'perigo' || b.tipo !== 'perigo' || a.perigo === b.perigo)

/** O aplicador da lista desta placa "enquanto há peso". */
export function aplicadorDaPlaca(placaId: string): AplicadorDeEfeitos<MundoDaAutomacao> {
  return {
    valorDeAgora(efeito, mundo) {
      const agora = aplicadorDaAutomacao.valorDeAgora(efeito, mundo)
      if (agora === null) return null
      // O "uma vez só" fica para sempre: quem pisa depois dele parte do que ele deixou.
      const daPrimeira = quemSegura(mundo.mapa, placaId, efeito).find(({ umaVezSo }) => umaVezSo !== true)?.antes
      if (daPrimeira !== undefined) return daPrimeira
      if (efeito.antes === undefined || comoVolta(efeito) !== 'antes') return agora
      // Já estava feito por uma ida desta placa que ninguém desfez (o "Acionar agora" do mestre): a volta é a daquela ida.
      return aplicadorDaAutomacao.valorDeAgora(efeito, aplicadorDaAutomacao.aplicar(naHora(efeito), mundo)) === agora ? efeito.antes : agora
    },
    aplicar(passo, mundo) {
      const seguram = passo.sentido === 'volta' ? quemSegura(mundo.mapa, placaId, passo.efeito) : []
      const [outra] = seguram
      if (outra === undefined) return aplicadorDaAutomacao.aplicar(passo, mundo)
      return seguram.some((efeito) => pedemOMesmo(efeito, passo.efeito)) ? mundo : aplicadorDaAutomacao.aplicar(naHora(outra), mundo)
    },
  }
}

/** Outra placa afundada segura o que este efeito fez: quem sai desta não o desfaz. */
export const outraPlacaSegura = (mapa: MapData, placaId: string, efeito: EfeitoDaAutomacao): boolean => quemSegura(mapa, placaId, efeito).length > 0
