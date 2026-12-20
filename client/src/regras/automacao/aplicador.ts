/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: a PORTA DE SAÍDA. A regra planeja (`plano.ts`); quem mexe no mundo é um
 * `AplicadorDeEfeitos`, que as fatias (b) (estado, nível, enchente, comporta, porta, luz, no mapa) e (c) (vapor, gás,
 * esteira, relógio, aviso, som, versão) implementam. Aqui moram o contrato e a execução que grava as marcas no
 * acionável: o `antes` de cada efeito que rodou na ida, o `usado` do "uma vez só" e o `puxada` da lista.
 *
 * Quem chama roda os passos de `atrasoS` 0 na hora e agenda os outros (o atraso vive só no app aberto, plano §7);
 * cada passo agendado roda depois com `rodarPasso`, sobre o acionável e o mundo DAQUELA hora.
 */
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao } from '../../types/map'
import type { PassoDoPlano, PlanoDoToque } from './plano'

/**
 * O que as fatias (b) e (c) implementam, para um `Mundo` qualquer (o `MapData` da cena, a mesa, ou os dois juntos).
 * Puro: devolve um mundo novo, nunca muda o recebido.
 */
export interface AplicadorDeEfeitos<Mundo> {
  /**
   * O valor de agora do alvo, guardado como `antes` antes da ida (o nível 'alta', a porta 'fechada', o restante do
   * relógio...). Efeito sem valor a ler (o aviso) devolve ''. `null` = o alvo sumiu: o passo não roda nem marca.
   */
  valorDeAgora(efeito: EfeitoDaAutomacao, mundo: Mundo): string | null
  /**
   * Roda um passo. Ida: o `valor` do efeito. Volta: `como` 'antes' devolve o `antes`; 'contrario' faz o contrário do
   * valor (o relógio que somou N tira N). Alvo que sumiu: o mundo igual.
   */
  aplicar(passo: PassoDoPlano, mundo: Mundo): Mundo
}

const MARCA: true = true

function semAntes(efeito: EfeitoDaAutomacao): EfeitoDaAutomacao {
  if (efeito.antes === undefined) return efeito
  const { antes: _fora, ...sem } = efeito
  return sem
}

function comEfeito(acionavel: AutomacaoDoAcionavel, indice: number, efeito: EfeitoDaAutomacao): AutomacaoDoAcionavel {
  return { ...acionavel, efeitos: acionavel.efeitos.map((atual, i) => (i === indice ? efeito : atual)) }
}

/**
 * O acionável quando o plano começa: a ida marca `puxada` e apaga os `antes` velhos; a volta tira a marca e apaga o
 * `antes` de quem não volta (o aviso, a esteira, o "uma vez só"). O de quem volta sai quando o passo dele roda.
 */
export function comecarPlano(acionavel: AutomacaoDoAcionavel, plano: PlanoDoToque): AutomacaoDoAcionavel {
  if (plano.sentido === 'ida') return { ...acionavel, puxada: MARCA, efeitos: acionavel.efeitos.map(semAntes) }
  const voltam = new Set(plano.passos.map((passo) => passo.indice))
  const { puxada: _fora, ...semMarca } = acionavel
  return { ...semMarca, efeitos: acionavel.efeitos.map((efeito, i) => (voltam.has(i) ? efeito : semAntes(efeito))) }
}

export interface DepoisDoPasso<Mundo> {
  acionavel: AutomacaoDoAcionavel
  mundo: Mundo
}

/**
 * Roda um passo e grava a marca: a ida lê o `antes`, aplica e o guarda (e gasta o "uma vez só"); a volta aplica e
 * apaga o `antes`. O efeito que o mestre trocou ou tirou da lista entre o plano e o passo (outro tipo ou outro alvo
 * naquela posição) não roda.
 */
export function rodarPasso<Mundo>(
  acionavel: AutomacaoDoAcionavel,
  passo: PassoDoPlano,
  mundo: Mundo,
  aplicador: AplicadorDeEfeitos<Mundo>,
): DepoisDoPasso<Mundo> {
  const atual: EfeitoDaAutomacao | undefined = acionavel.efeitos[passo.indice]
  if (atual === undefined || atual.tipo !== passo.efeito.tipo || atual.alvo !== passo.efeito.alvo) return { acionavel, mundo }
  if (passo.sentido === 'volta') return { acionavel: comEfeito(acionavel, passo.indice, semAntes(atual)), mundo: aplicador.aplicar(passo, mundo) }
  const antes = aplicador.valorDeAgora(passo.efeito, mundo)
  if (antes === null) return { acionavel, mundo }
  const marcado: EfeitoDaAutomacao = { ...atual, antes, ...(atual.umaVezSo === true ? { usado: MARCA } : {}) }
  return { acionavel: comEfeito(acionavel, passo.indice, marcado), mundo: aplicador.aplicar(passo, mundo) }
}

/** Roda os passos na ordem dada (o atraso não espera: quem chama escolhe quais passos são de agora). */
export function rodarPassos<Mundo>(
  acionavel: AutomacaoDoAcionavel,
  passos: readonly PassoDoPlano[],
  mundo: Mundo,
  aplicador: AplicadorDeEfeitos<Mundo>,
): DepoisDoPasso<Mundo> {
  return passos.reduce<DepoisDoPasso<Mundo>>((agora, passo) => rodarPasso(agora.acionavel, passo, agora.mundo, aplicador), { acionavel, mundo })
}
