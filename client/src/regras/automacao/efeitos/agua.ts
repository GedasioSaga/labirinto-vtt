/**
 * EFEITO 2, ÁGUA: NÍVEL (fatia b): a água `alvo` vai para a Alta, a Baixa, ou inverte (a Alta baixa, a Baixa sobe,
 * como o puxão do pino Alavanca). A regra é a da alavanca (`lib/lever.ts`): `comNivelDaAgua` e `nivelAoPuxar`. Uma
 * válvula com vários destes mexe em várias águas (a lacuna 2 do `docs/design/esgoto-grande/01-mecanicas.md`).
 *
 * O `antes` é 'alta' ou 'baixa' (a Baixa é o campo ausente); a volta o devolve. Água apagada: nada muda.
 */
import { comNivelDaAgua, nivelAoPuxar } from '../../../lib/lever'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

type Nivel = 'alta' | 'baixa'

/** O `antes` gravado, ou `null` se o arquivo trouxe outra coisa (a volta não faz nada). */
function nivelGuardado(texto: string): Nivel | null {
  return texto === 'alta' || texto === 'baixa' ? texto : null
}

export const efeitoDeNivel: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'nivel') return null
    const agua = (mundo.mapa.aguas ?? []).find((a) => a.id === efeito.alvo)
    if (agua === undefined) return null
    return agua.nivel === 'alta' ? 'alta' : 'baixa'
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'nivel') return mundo
    const agua = (mundo.mapa.aguas ?? []).find((a) => a.id === efeito.alvo)
    if (agua === undefined) return mundo
    const nivel = passo.sentido === 'volta' ? nivelGuardado(passo.antes) : efeito.valor === 'inverter' ? nivelAoPuxar(agua) : efeito.valor
    return nivel === null ? mundo : comMapa(mundo, comNivelDaAgua(mundo.mapa, agua.id, nivel))
  },
}
