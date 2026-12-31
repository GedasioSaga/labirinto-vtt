/** Os sons prontos que um objeto pode fazer (`prontos.ts` os sintetiza). Só a lista: quem lê o arquivo não carrega o gerador. */

/** Como a fonte começa no mapa gravado: `pronto:alarme`. O resto é `midia:<id>`, um arquivo da biblioteca de sons. */
export const PREFIXO_DO_SOM_PRONTO = 'pronto:'

export const SONS_PRONTOS = [
  { id: 'alarme', nome: 'Alarme' },
  { id: 'sirene', nome: 'Sirene' },
  { id: 'zumbido', nome: 'Zumbido elétrico' },
  { id: 'maquina', nome: 'Máquina' },
  { id: 'fogo', nome: 'Fogo' },
  { id: 'agua', nome: 'Água corrente' },
  { id: 'cachoeira', nome: 'Cachoeira' },
  { id: 'lava', nome: 'Lava grossa' },
  { id: 'goteira', nome: 'Goteira' },
  { id: 'relogio', nome: 'Relógio' },
  { id: 'cristal', nome: 'Cristal mágico' },
  { id: 'radio', nome: 'Rádio fora do ar' },
  { id: 'danca', nome: 'Música de festa' },
] as const

export type SomPronto = (typeof SONS_PRONTOS)[number]['id']

/** O som pronto de uma fonte, ou `null` (é arquivo, ou não existe nesta versão). */
export function somProntoDaFonte(fonte: unknown): SomPronto | null {
  if (typeof fonte !== 'string' || !fonte.startsWith(PREFIXO_DO_SOM_PRONTO)) return null
  const id = fonte.slice(PREFIXO_DO_SOM_PRONTO.length)
  return SONS_PRONTOS.find((som) => som.id === id)?.id ?? null
}

export function ehSomPronto(fonte: unknown): fonte is string {
  return somProntoDaFonte(fonte) !== null
}
