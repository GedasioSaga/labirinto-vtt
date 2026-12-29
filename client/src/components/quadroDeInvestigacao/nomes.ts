import type { CoisaNaVista } from '../../regras/quadro/vista'

/** Como se chama cada coisa presa, para o leitor de tela e para a lista de barbantes. */
export function nomeDaCoisa(coisa: CoisaNaVista): string {
  if (coisa.tipo === 'cartao') return coisa.nome
  if (coisa.tipo === 'foto') return coisa.legenda ?? 'Foto sem legenda'
  return coisa.texto
}

const TIPOS = { foto: 'Foto', bilhete: 'Bilhete', cartao: 'Cartão' } as const

export const tipoDaCoisa = (coisa: CoisaNaVista): string => TIPOS[coisa.tipo]

/** "Foto: a porta dos fundos". */
export const rotuloDaCoisa = (coisa: CoisaNaVista): string => `${tipoDaCoisa(coisa)}: ${nomeDaCoisa(coisa)}`
