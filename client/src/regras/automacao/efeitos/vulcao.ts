/**
 * EFEITO 24, VULCÃO (31/12/2026): o vulcão `alvo` solta uma erupção agora, ou adormece. São as mesmas trocas do cartão dele (`mudarAtividade` e o
 * "Soltar uma agora" de `mudarErupcao`). O alvo é `andar:forma`, porque o id da forma só vale no andar dela.
 *
 * O `antes` guarda a atividade e a hora da última erupção solta; a volta devolve as duas. Vulcão apagado: nada muda.
 */
import type { MapData } from '../../../types/map'
import type { AtividadeDoVulcao, VulcaoDaMontanha } from '../../../types/mapa/vulcao'
import { mudarAtividade, mudarErupcao, vulcaoPeloId } from '../../relevo/vulcao'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

const ATIVIDADES: readonly AtividadeDoVulcao[] = ['dormindo', 'fumegando', 'erupcao']

export const alvoDoVulcao = (piso: number, forma: string): string => `${piso}:${forma}`

export function lugarDoAlvo(alvo: string): { readonly piso: number; readonly forma: string } | null {
  const [piso, forma = ''] = alvo.split(':')
  return forma === '' || !Number.isInteger(Number(piso)) ? null : { piso: Number(piso), forma }
}

export function vulcaoDoAlvo(map: MapData, alvo: string): VulcaoDaMontanha | null {
  const lugar = lugarDoAlvo(alvo)
  return lugar === null ? null : vulcaoPeloId(map, lugar.piso, lugar.forma)
}

const guardar = ({ atividade, erupcao }: VulcaoDaMontanha): string => `${atividade}|${erupcao?.desde ?? ''}`

function guardado(texto: string): Pick<VulcaoDaMontanha, 'atividade'> & { readonly desde: number | undefined } | null {
  const [qual, desde = ''] = texto.split('|')
  const atividade = ATIVIDADES.find((a) => a === qual)
  return atividade === undefined ? null : { atividade, desde: desde === '' ? undefined : Number(desde) }
}

export const efeitoDoVulcao: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'vulcao') return null
    const vulcao = vulcaoDoAlvo(mundo.mapa, efeito.alvo)
    return vulcao === null ? null : guardar(vulcao)
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'vulcao') return mundo
    const lugar = lugarDoAlvo(efeito.alvo)
    const vulcao = vulcaoDoAlvo(mundo.mapa, efeito.alvo)
    if (lugar === null || vulcao === null) return mundo
    const depois = passo.sentido === 'volta' ? guardado(passo.antes) : efeito.valor === 'soltar' ? { atividade: 'erupcao' as const, desde: mundo.agoraMs } : { atividade: 'dormindo' as const, desde: vulcao.erupcao?.desde }
    if (depois === null) return mundo
    const comAtividade = mudarAtividade(mundo.mapa, lugar.piso, lugar.forma, depois.atividade).map
    return comMapa(mundo, depois.desde === vulcao.erupcao?.desde ? comAtividade : mudarErupcao(comAtividade, lugar.piso, lugar.forma, { desde: depois.desde }).map)
  },
}
