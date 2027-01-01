/**
 * O FORMATO 86 DO MAPA (01/01/2027): a gente do Construtor de cidade. O personagem do mestre com casa (ou sem), quem ele tirou de uma casa,
 * quem ele levou para outra, a família presa à casa num bairro ligado à População, e a idade, as horas e a anotação de um morador. O app de
 * antes jogaria a cidade guardada fora por causa do personagem sem casa, e gravaria por cima sem o resto. Com o 86 ele abre só para leitura
 * e avisa. Cidade sem nada disso grava igual ao que era. Quem lê é `regras/construtor/dadosDeFora.ts`.
 */
import type { PessoasDaCasa } from '../../regras/construtor/tipos'
import type { MapData } from '../../types/map'

export type MapaDoFormato86 = Pick<MapData, 'cidade'>

const daqui = ({ fora, vieram, familia, mudou }: PessoasDaCasa): boolean =>
  fora !== undefined || vieram !== undefined || familia !== undefined || Object.values(mudou ?? {}).some((p) => p.idade !== undefined || p.sai !== undefined || p.volta !== undefined || p.nota !== undefined)

export function usaCampoDoFormato86({ cidade }: MapaDoFormato86): boolean {
  const tabelas = cidade?.construtor?.dados.tabelas
  return tabelas !== undefined && (tabelas.npcs.length > 0 || tabelas.casas.some((c) => c.pessoas !== undefined && daqui(c.pessoas)))
}
