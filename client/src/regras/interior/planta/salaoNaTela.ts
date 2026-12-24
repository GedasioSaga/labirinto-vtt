import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { ACESSO_PELA_SALA_MODERNA, ACESSO_PELO_SALAO } from './acesso'
import { FAIXAS_DA_PLANTA, type OpcoesResolvidas } from './limitesDaPlanta'
import type { ProgramaDaCasa } from './programa'

/*
 * QUANTAS PLANTAS DA TELA NÃO TÊM CORREDOR (24/12/2026, o conselho dos cômodos, item 8): a casa medieval sem corredor é a
 * regra, e o corredor é a exceção de quem tem dinheiro (`como-se-divide-uma-casa.md` §2.3). Até aqui as seis plantas de
 * toda casa tinham corredor.
 */

/** De seis cartões, quantos são da casa de salão (`casaDeSalao.ts`). */
const COTA_DO_SALAO: Readonly<Record<Epoca, Readonly<Record<PadraoDaZona, number>>>> = {
  medieval: { pobre: 5, medio: 4, rico: 3 },
  moderno: { pobre: 1, medio: 1, rico: 1 },
}
const CARTOES_DA_COTA = 6

type CasaDaCota = Pick<ProgramaDaCasa, 'tipo' | 'epoca' | 'padrao'>

/** A casa de família e a do mercador (24/12/2026: com a ala da loja do lado do salão); a de um cômodo já não tem corredor. */
export const temCota = (p: CasaDaCota): boolean => p.tipo === 'familia' || p.tipo === 'mercador'

/** Das `n` plantas da tela, quantas são sem corredor: a mesma parte de seis, para cima. */
export const semCorredorEm = (p: CasaDaCota, n: number): number => (temCota(p) ? Math.ceil((COTA_DO_SALAO[p.epoca][p.padrao] * n) / CARTOES_DA_COTA) : 0)

/** As opções da casa de salão: quem abre para quem, e o quarto que se vê da porta (no medieval, a cama é do salão). */
export function opcoesDoSalao(epoca: Epoca, o: OpcoesResolvidas): OpcoesResolvidas {
  const medieval = epoca === 'medieval'
  const tabela = { ...(medieval ? ACESSO_PELO_SALAO : ACESSO_PELA_SALA_MODERNA), ...o.hierarquiaDeAcesso.tabela }
  // O salão é a casa quase toda: come-se, recebe-se e passa-se por ele. O teto do tamanho dele é o da faixa da sala.
  const salaAteOQuarto = FAIXAS_DA_PLANTA.salaAteOQuarto.maximo
  return { ...o, salaAteOQuarto, quartoNaoVistoDaRua: medieval ? false : o.quartoNaoVistoDaRua, hierarquiaDeAcesso: { ...o.hierarquiaDeAcesso, tabela } }
}

/** A casa pobre pequena pode juntar a sala e a cozinha num cômodo de uso misto, com a cama ao lado. */
export const cabeOUsoMisto = (p: CasaDaCota & Pick<ProgramaDaCasa, 'casas'>, o: OpcoesResolvidas): boolean => p.epoca === 'medieval' && p.padrao === 'pobre' && p.casas <= o.casasDoUmComodo
