/**
 * EFEITO 13, RALO (21/12/2026; plano `docs/planos/ralo-que-suga/PLANO.md` §2): o ralo `alvo` suga o gás em volta ou
 * para. A troca é a mesma da ficha do ralo ("Sugar agora", `comRaloSugando` em `regras/ralo.ts`): só o `sugando` da
 * peça muda; o gás pintado fica intacto, e quem desenha e pergunta lê o gás que vale (`gasSugado`).
 *
 * O `antes` é 'sugando' ou 'parado'; a volta o devolve. Peça apagada, ou que deixou de ser ralo: nada muda.
 */
import { comRaloSugando, ehRalo } from '../../ralo'
import type { MapData } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

/** O que o `antes` guarda. */
type ComoEstava = 'sugando' | 'parado'

function estadoGuardado(texto: string): ComoEstava | null {
  return texto === 'sugando' || texto === 'parado' ? texto : null
}

function raloDe(mapa: MapData, id: string) {
  const prop = mapa.props.find((p) => p.id === id)
  return prop !== undefined && ehRalo(prop) ? prop : undefined
}

export const efeitoDeRalo: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'ralo') return null
    const prop = raloDe(mundo.mapa, efeito.alvo)
    if (prop === undefined) return null
    return prop.ralo?.sugando === true ? 'sugando' : 'parado'
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'ralo' || raloDe(mundo.mapa, efeito.alvo) === undefined) return mundo
    const estado = passo.sentido === 'volta' ? estadoGuardado(passo.antes) : efeito.valor === 'sugar' ? 'sugando' : 'parado'
    if (estado === null) return mundo
    const depois = comRaloSugando(mundo.mapa, efeito.alvo, estado === 'sugando')
    return depois === mundo.mapa ? mundo : comMapa(mundo, depois)
  },
}
