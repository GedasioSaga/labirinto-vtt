import type { PadraoDaZona } from '../../../types/mapa/epoca'
import type { HierarquiaDeAcesso } from './limitesDaPlanta'
import { ANEXOS_DE_TRABALHO, quartoDeCasal, type ComodoDoPrograma, type UsoDoComodo } from './programa'

/*
 * A HIERARQUIA DE ACESSO (P3a.1, revisão de arquiteto de 18/12/2026 sobre a folha do P3a): quem pode dar porta para
 * quem. É uma TABELA (`ACESSO_DO_USO`: o cômodo e os vizinhos de onde ele pode receber a porta), com a opção
 * `hierarquiaDeAcesso` (liga e desliga, a cadeia de anexos e a suíte do rico; a tabela pode ser trocada por uso).
 * - quarto e banho: pelo corredor ou o hall; no rico, o banho também pelo quarto de casal (a suíte);
 * - escritório, biblioteca, jantar e capela: pela sala, o hall ou o corredor; o jantar também pela cozinha;
 * - adega, despensa e porão: pela cozinha ou o corredor;
 * - oficina, estábulo, paiol, depósito, armazém e quintal: pela cozinha, o corredor, o quintal ou outro anexo de
 *   trabalho, mas nunca só por uma cadeia de 2 ou mais anexos (o quintal distribui: o estábulo pelo quintal vale);
 * - nenhum cômodo social ou privado se alcança só através de um cômodo de serviço.
 * `porAsPortas` (`portas.ts`) monta a árvore pela tabela; `trocarParaOAcesso` (`troca.ts`) troca os cômodos de
 * retângulo até ela fechar; `violacoesDeAcesso` confere a planta pronta por fora (o robô e a troca).
 */

/** Os anexos de trabalho (a cadeia conta só eles; o quintal distribui). Moram em `programa.ts` desde o P5.1. */
export { ANEXOS_DE_TRABALHO }

/** Os cômodos de serviço: ninguém social ou privado se alcança só através deles. */
export const SERVICO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['cozinha', 'despensa', 'porao', 'adega', ...ANEXOS_DE_TRABALHO])

/** Os sociais e os privados (o que não pode depender de passar pelo serviço). */
export const SOCIAL_OU_PRIVADO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['salaDeEstar', 'jantar', 'escritorio', 'biblioteca', 'capela', 'loja', 'lavabo', 'quarto', 'banheiro'])

const DA_SALA: readonly UsoDoComodo[] = ['salaDeEstar', 'hall', 'corredor']
const DO_ANEXO: readonly UsoDoComodo[] = ['cozinha', 'corredor', 'quintal', 'loja', ...ANEXOS_DE_TRABALHO]

/**
 * De onde cada cômodo pode receber a porta (o vizinho que já está ligado à entrada). A loja entra nos anexos por causa
 * do depósito da loja do mercador (P3b). A suíte (banho pelo quarto de casal, no rico) é a opção `suite`.
 */
export const ACESSO_DO_USO: Readonly<Record<UsoDoComodo, readonly UsoDoComodo[]>> = {
  quarto: ['corredor', 'hall'],
  banheiro: ['corredor', 'hall'],
  lavabo: ['corredor', 'hall', 'salaDeEstar'],
  escritorio: DA_SALA,
  biblioteca: DA_SALA,
  capela: DA_SALA,
  // O jantar também abre para a cozinha, mas como porta a mais (`ACESSO_A_MAIS`): pela cozinha só, ele seria social
  // alcançado só através do serviço.
  jantar: DA_SALA,
  adega: ['cozinha', 'corredor'],
  despensa: ['cozinha', 'corredor'],
  porao: ['cozinha', 'corredor'],
  oficina: DO_ANEXO,
  estabulo: DO_ANEXO,
  paiol: DO_ANEXO,
  deposito: DO_ANEXO,
  armazem: DO_ANEXO,
  quintal: DO_ANEXO,
  cozinha: [...DA_SALA, 'jantar'],
  salaDeEstar: ['hall', 'corredor', 'jantar', 'loja'],
  hall: ['salaDeEstar', 'corredor', 'loja'],
  loja: ['hall', 'corredor', 'salaDeEstar'],
  corredor: ['salaDeEstar', 'hall', 'jantar', 'loja'],
}

/** A casa de um cômodo só (24/12/2026): sem corredor, a alcova, a despensa e o quintal abrem para o próprio cômodo. */
export const ACESSO_SEM_CORREDOR: Readonly<Partial<Record<UsoDoComodo, readonly UsoDoComodo[]>>> = {
  quarto: ['salaDeEstar', 'corredor', 'hall'],
  despensa: ['salaDeEstar', 'cozinha', 'corredor'],
  quintal: ['salaDeEstar', 'despensa', ...DO_ANEXO],
}

/**
 * A casa de salão medieval (24/12/2026, `casaDeSalao.ts`): os cômodos abrem para o salão e uns para os outros, sem
 * corredor. A câmara de dentro se alcança pela do lado, e a tina fica no quarto do casal.
 */
export const ACESSO_PELO_SALAO: Readonly<Record<UsoDoComodo, readonly UsoDoComodo[]>> = {
  ...ACESSO_DO_USO,
  quarto: ['salaDeEstar', 'quarto', 'corredor', 'hall'],
  banheiro: ['quarto', 'hall', 'corredor'],
  despensa: ['cozinha', 'salaDeEstar', 'corredor'],
  adega: ['cozinha', 'salaDeEstar', 'corredor'],
  porao: ['cozinha', 'salaDeEstar', 'corredor'],
  deposito: ['salaDeEstar', ...DO_ANEXO],
  armazem: ['salaDeEstar', ...DO_ANEXO],
  oficina: ['salaDeEstar', ...DO_ANEXO],
  estabulo: ['salaDeEstar', ...DO_ANEXO],
  paiol: ['salaDeEstar', ...DO_ANEXO],
  quintal: ['salaDeEstar', ...DO_ANEXO],
}
/** A moderna: os quartos abrem para a sala ou para o hall de dentro; ninguém passa por um quarto. */
export const ACESSO_PELA_SALA_MODERNA: Readonly<Record<UsoDoComodo, readonly UsoDoComodo[]>> = { ...ACESSO_PELO_SALAO, quarto: ['salaDeEstar', 'corredor', 'hall'], banheiro: ['corredor', 'hall'] }

/** As portas que só entram como segunda porta (o cômodo já tem o acesso da tabela): o jantar com a cozinha. */
export const ACESSO_A_MAIS: Readonly<Partial<Record<UsoDoComodo, readonly UsoDoComodo[]>>> = { jantar: ['cozinha'], cozinha: ['jantar'] }

/** A tabela que vale: a de fábrica com as trocas da opção. */
const tabelaDe = (h: HierarquiaDeAcesso): Readonly<Record<UsoDoComodo, readonly UsoDoComodo[]>> => ({ ...ACESSO_DO_USO, ...h.tabela })

/** `para` pode receber a porta que dá para `de`, pela tabela (sem a cadeia). */
export function acessoPermitido(de: ComodoDoPrograma, para: ComodoDoPrograma, padrao: PadraoDaZona, h: HierarquiaDeAcesso): boolean {
  if (!h.ligado) return true
  if (tabelaDe(h)[para.uso].includes(de.uso)) return true
  return h.suite && padrao === 'rico' && para.uso === 'banheiro' && de.uso === 'quarto' && quartoDeCasal(de.variante)
}

/** A porta a mais entre `a` e `b` é permitida (a tabela num dos sentidos, ou `ACESSO_A_MAIS`). */
export function portaAMaisPermitida(a: ComodoDoPrograma, b: ComodoDoPrograma, padrao: PadraoDaZona, h: HierarquiaDeAcesso): boolean {
  if (acessoPermitido(a, b, padrao, h) || acessoPermitido(b, a, padrao, h)) return true
  return (ACESSO_A_MAIS[a.uso]?.includes(b.uso) ?? false) || (ACESSO_A_MAIS[b.uso]?.includes(a.uso) ?? false)
}

/**
 * A cadeia de anexos de `para` se a porta vem de `de` (com a cadeia `cadeiaDe`): 0 fora dos anexos; o anexo pela
 * cozinha, pelo corredor ou pelo quintal começa em 1; pelo outro anexo, soma.
 */
export function cadeiaPelaPorta(de: ComodoDoPrograma, cadeiaDe: number, para: ComodoDoPrograma): number {
  if (!ANEXOS_DE_TRABALHO.has(para.uso)) return 0
  return ANEXOS_DE_TRABALHO.has(de.uso) && de.uso !== 'quintal' ? cadeiaDe + 1 : 1
}

/** Uma ligação entre dois cômodos da planta pronta: uma porta ou uma passagem (a boca do corredor). */
export interface LigacaoDaPlanta {
  readonly a: number
  readonly b: number
  readonly passagem: boolean
}

export interface ViolacaoDeAcesso {
  /** O índice do cômodo. */
  readonly comodo: number
  readonly uso: UsoDoComodo
  /** `semAcesso`: nenhum caminho pela tabela; `soPeloServico`: social ou privado que só se alcança passando pelo serviço. */
  readonly tipo: 'semAcesso' | 'soPeloServico'
}

/**
 * Confere a planta PRONTA por fora, sem a árvore do gerador: um cômodo tem acesso se há um caminho da entrada em que
 * cada passo é permitido pela tabela (a passagem sempre é) com a cadeia de anexos dentro da opção; e todo social ou
 * privado se alcança da entrada sem atravessar cômodo de serviço. Desligada, nada viola.
 */
export function violacoesDeAcesso(comodos: readonly ComodoDoPrograma[], ligacoes: readonly LigacaoDaPlanta[], entrada: number, padrao: PadraoDaZona, h: HierarquiaDeAcesso): ViolacaoDeAcesso[] {
  if (!h.ligado) return []
  const n = comodos.length
  const vizinhos: { para: number; passagem: boolean }[][] = comodos.map(() => [])
  for (const l of ligacoes) {
    vizinhos[l.a].push({ para: l.b, passagem: l.passagem })
    vizinhos[l.b].push({ para: l.a, passagem: l.passagem })
  }
  // A menor cadeia com que cada cômodo se alcança pela tabela (busca em largura sobre o par cômodo e cadeia).
  const melhor = new Array<number>(n).fill(Number.POSITIVE_INFINITY)
  melhor[entrada] = 0
  const fila: number[] = [entrada]
  for (let k = 0; k < fila.length; k += 1) {
    const de = fila[k]
    for (const v of vizinhos[de]) {
      if (!v.passagem && !acessoPermitido(comodos[de], comodos[v.para], padrao, h)) continue
      const cadeia = cadeiaPelaPorta(comodos[de], melhor[de], comodos[v.para])
      if (cadeia > h.cadeiaDeAnexos || cadeia >= melhor[v.para]) continue
      melhor[v.para] = cadeia
      fila.push(v.para)
    }
  }
  // O alcance sem atravessar serviço: o serviço é alcançado, mas não passa adiante.
  const semServico = new Uint8Array(n)
  semServico[entrada] = 1
  const fila2: number[] = [entrada]
  for (let k = 0; k < fila2.length; k += 1) {
    const de = fila2[k]
    if (k > 0 && SERVICO.has(comodos[de].uso)) continue
    for (const v of vizinhos[de]) {
      if (semServico[v.para] === 1) continue
      semServico[v.para] = 1
      fila2.push(v.para)
    }
  }
  const saida: ViolacaoDeAcesso[] = []
  for (let i = 0; i < n; i += 1) {
    if (melhor[i] === Number.POSITIVE_INFINITY) saida.push({ comodo: i, uso: comodos[i].uso, tipo: 'semAcesso' })
    if (SOCIAL_OU_PRIVADO.has(comodos[i].uso) && semServico[i] === 0) saida.push({ comodo: i, uso: comodos[i].uso, tipo: 'soPeloServico' })
  }
  return saida
}
