/** O PINO LIDO EM FRASES, na tela do mestre: para quem ele existe e como a mesa já passou por ele. */
import type { Pin } from '../../types/map'
import { modoDeQuemVe } from './mudar'
import { estadoDoMestre } from './quemVe'

const juntarE = (nomes: readonly string[]): string => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`)

export type NomeDaFicha = (ficha: string) => string

export function fraseDeQuem(pin: Pin, nomeDe: NomeDaFicha): string {
  const { regra, segredo } = pin
  const modo = modoDeQuemVe(pin)
  if (modo === 'mestre') return 'Só você vê.'
  const pessoas = regra?.soPara ?? []
  const pedeTer = regra?.pedeTer?.trim() ?? ''
  const quem =
    modo === 'todos'
      ? 'Todos veem'
      : modo === 'alguns'
        ? pessoas.length === 0
          ? 'Ninguém vê: escolha quem'
          : `Só ${juntarE(pessoas.map(nomeDe))} ${pessoas.length > 1 ? 'veem' : 'vê'}`
        : pedeTer === ''
          ? 'Ninguém vê: escreva o que é preciso ter'
          : `Só quem tem “${pedeTer}” vê`
  const casas = regra?.escondido?.casas
  const quando = casas === undefined ? '' : casas > 0 ? `, depois de passar a ${casas} casa${casas > 1 ? 's' : ''}` : ', quando a frase dele fizer aparecer'
  const pede = regra?.pedeItem !== undefined ? `“${regra.pedeItem.trim() || 'um item'}”` : segredo !== undefined ? 'uma palavra' : null
  const tranca = pede === null ? '' : ` Trancado: pede ${pede}.`
  const depois = regra?.depois === 'some' ? ' Some depois de usado.' : regra?.depois === 'lembranca' ? ' Depois vira lembrança.' : ''
  return `${quem}${quando}.${tranca}${depois}`
}

export function fraseDoEstado(pin: Pin, nomeDe: NomeDaFicha): string {
  const { soMeu, usado, vistoPor, achadoPor, escondido, resolvido } = estadoDoMestre(pin)
  if (soMeu) return ''
  const passou =
    vistoPor.length > 0
      ? `${juntarE(vistoPor.map(nomeDe))} já ${vistoPor.length > 1 ? 'abriram' : 'abriu'}.`
      : achadoPor.length > 0
        ? `${juntarE(achadoPor.map(nomeDe))} já ${achadoPor.length > 1 ? 'acharam' : 'achou'}.`
        : escondido
          ? 'Ninguém achou ainda.'
          : 'Ninguém abriu ainda.'
  return `${usado ? 'Já foi usado. ' : ''}${resolvido ? 'O grupo marcou como resolvido. ' : ''}${passou}`
}
