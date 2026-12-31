import type { ContaNaLoja, FiadoDaLoja } from '../../types/mapa/loja'
import type { Vez } from './agir'
import { escrever } from './escrita'
import { atrasada, dividaDe, type MudancaNoLivro } from './livro'
import { casaDe, contaDela, liga, livreNaBolsa, valorDe, type MundoDaLoja } from './mundo'
import { misturar } from './sorteio'

/** O FIADO: ela leva hoje e paga até o prazo. O limite é do mestre e não se diz; quem não paga encontra o que ele escolheu. */

const limiteDe = (mundo: MundoDaLoja, conta: ContaNaLoja): number => conta.limite ?? valorDe(mundo, 'fiado')

/** Quem está atrasada e a loja não vende: nem à vista. */
export const naoVendeAEla = (mundo: MundoDaLoja, quem: string): boolean => liga(mundo, 'fiado') && casaDe(mundo).fiado.quemNaoPaga === 'naoVende' && atrasada(contaDela(mundo, quem), mundo.dia)

/** Quanto o atraso sobe o preço dela, em %. */
export const subidaDoAtraso = (mundo: MundoDaLoja, quem: string): number => (liga(mundo, 'fiado') && casaDe(mundo).fiado.quemNaoPaga === 'sobe' && atrasada(contaDela(mundo, quem), mundo.dia) ? casaDe(mundo).fiado.sobe : 0)

/** `null` = pode pendurar. O limite não aparece na frase. */
export function porQueNaoPendura(mundo: MundoDaLoja, quem: string, saldo: number): string | null {
  if (!liga(mundo, 'fiado')) return 'Esta loja não vende fiado.'
  if (saldo <= 0) return 'Não há o que pendurar.'
  const conta = contaDela(mundo, quem)
  return dividaDe(conta) + saldo > limiteDe(mundo, conta) ? 'A loja não pendura tanto. Pague uma parte antes.' : null
}

export const novoFiado = (mundo: MundoDaLoja, valor: number): FiadoDaLoja => ({ id: `f${misturar(mundo.semente, mundo.vez, 'fiado').toString(36)}`, valor, dia: mundo.dia, vence: mundo.dia + casaDe(mundo).fiado.prazo })

/** O pagamento abate a parte que vence primeiro. */
export function abater(conta: Pick<ContaNaLoja, 'fiados'>, valor: number): MudancaNoLivro['fiados'] {
  let falta = valor
  return [...(conta.fiados ?? [])].sort((a, b) => a.vence - b.vence || a.dia - b.dia).flatMap((parte) => {
    const paga = Math.min(falta, parte.valor)
    falta -= paga
    return paga === 0 ? [] : [{ antes: parte, depois: paga === parte.valor ? null : { ...parte, valor: parte.valor - paga } }]
  })
}

export function pagarFiado({ mundo, p, quem, eventos }: Vez, valor: number): string | undefined {
  const conta = contaDela(mundo, quem)
  const deve = dividaDe(conta)
  if (deve === 0) return 'Você não deve nada aqui.'
  if (!Number.isSafeInteger(valor) || valor < 1) return 'Pague em moedas inteiras.'
  if (valor > deve) return 'É mais do que você deve.'
  if (valor > livreNaBolsa(p)) return 'A bolsa não cobre.'
  const escrito = escrever(mundo, quem, { caixa: valor, fiados: abater(conta, valor) })
  if (typeof escrito === 'string') return escrito
  p.bolsa -= valor
  eventos.push({ t: 'fechou', quem, saldo: valor, levou: [], vendeu: [], poupou: 0, motivo: 'pagouFiado', ...escrito })
  return undefined
}
