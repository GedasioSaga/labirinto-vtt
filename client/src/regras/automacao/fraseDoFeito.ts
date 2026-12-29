/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: A FRASE DO QUE O "ACIONAR AGORA" FEZ (fatia d2, 20/12/2026; plano §4, passo 6): "Fechou a
 * Grande Comporta e baixou o Canal do coletor." O plano é o MESMO que o app do mestre roda (`planoDoToque` com a
 * origem 'mestre', que força), então a frase diz a ida ou a volta certa; sem nada a rodar, diz por quê.
 * Pura: o nome de cada alvo chega pronto, como em `frases.ts`.
 */
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao } from '../../types/map'
import type { EstadoAgora } from './condicao'
import { comMaiuscula, comPontoFinal, juntarNaFrase, partesDoEfeito, verboDaVolta, type NomeNaFrase } from './frases'
import { planoDoToque, type PassoDoPlano, type RecusaDoToque } from './plano'

/** O verbo da frase no passado, 3ª pessoa: o infinitivo da ida e o presente da volta ("fechar" e "fecha" → "fechou"). */
const PASSADO: Readonly<Record<string, string>> = {
  abrir: 'abriu', abre: 'abriu',
  fechar: 'fechou', fecha: 'fechou',
  erguer: 'ergueu', ergue: 'ergueu',
  abaixar: 'abaixou', abaixa: 'abaixou',
  trancar: 'trancou', tranca: 'trancou',
  destrancar: 'destrancou', destranca: 'destrancou',
  baixar: 'baixou', baixa: 'baixou',
  subir: 'subiu', sobe: 'subiu',
  trocar: 'trocou',
  encher: 'encheu',
  pausar: 'pausou', pausa: 'pausou',
  esvaziar: 'esvaziou',
  acender: 'acendeu', acende: 'acendeu',
  apagar: 'apagou', apaga: 'apagou',
  ligar: 'ligou', liga: 'ligou',
  desligar: 'desligou', desliga: 'desligou',
  'pôr': 'pôs',
  tirar: 'tirou', tira: 'tirou',
  'avançar': 'avançou',
  'começar': 'começou',
  somar: 'somou',
  avisar: 'avisou',
  volta: 'voltou',
  para: 'parou',
  devolve: 'devolveu',
  desconta: 'descontou',
}

const noPassado = (verbo: string): string => PASSADO[verbo] ?? verbo

/** "verbo resto" com o verbo no passado ("tira o vapor" → "tirou o vapor"). */
function primeiroNoPassado(texto: string): string {
  const [verbo = '', ...resto] = texto.split(' ')
  return [noPassado(verbo), ...resto].join(' ')
}

/** Um passo dito no passado. A ida: o verbo do efeito. A volta: o que ela faz ("abre" → "abriu a Grande Comporta"). */
function fraseDoPasso(passo: PassoDoPlano, nome: NomeNaFrase | null): string {
  const { verbo, resto } = partesDoEfeito(passo.efeito, nome)
  if (passo.sentido === 'ida') return `${noPassado(verbo)} ${resto}`
  const volta = verboDaVolta(passo.efeito, nome) ?? 'volta ao que era'
  const alvo = nome === null ? resto : `${nome.artigo} ${nome.nome}`
  // Um verbo só ("abre", "sobe"): ele vai na frente, como na ida. Mais de um ("volta a contar"): o alvo na frente.
  return volta.includes(' ') ? `${alvo} ${primeiroNoPassado(volta)}` : `${noPassado(volta)} ${alvo}`
}

const RECUSA: Readonly<Record<RecusaDoToque['recusa'], string>> = {
  semEfeitos: 'Nada a rodar: os eventos estão desligados ou já gastos.',
  gasta: 'Já foi acionada, e "de novo" está em Nada.',
  soOMestre: 'Nada a rodar.',
  longe: 'Nada a rodar.',
  trava: 'Nada a rodar.',
  emperrada: 'Nada a rodar.',
}

/**
 * O que o "Acionar agora" vai fazer, dito no passado como ele fará. `{ recusa }` quando não há o que rodar (sem lista,
 * tudo desligado, "de novo" em Nada). Os passos com atraso entram na frase: eles rodam também, só depois.
 */
export function fraseDoAcionarAgora(
  automacao: AutomacaoDoAcionavel | undefined,
  estados: readonly EstadoAgora[],
  nomeDe: (efeito: EfeitoDaAutomacao) => NomeNaFrase | null,
): { frase: string } | { recusa: string } {
  if (automacao === undefined || automacao.efeitos.length === 0) return { recusa: 'Nada a rodar: ligue um evento antes.' }
  const plano = planoDoToque(automacao, { origem: 'mestre', estados, mochila: [], perto: true, agoraMs: 0 })
  if ('recusa' in plano) return { recusa: RECUSA[plano.recusa] }
  return { frase: comPontoFinal(comMaiuscula(juntarNaFrase(plano.passos.map((passo) => fraseDoPasso(passo, nomeDe(passo.efeito)))))) }
}
