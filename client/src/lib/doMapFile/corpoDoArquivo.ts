import type { Prop, Token } from '../../types/map'
import { pecaQueAnda } from '../../regras/veiculo/corpo'

const ehLado = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor > 0

/**
 * O CORPO DO VEÍCULO (`Token.corpo`, V3, 26/12/2026) como vem do disco: o objeto guardado passa pela mesma leitura dos outros
 * objetos do mapa. Objeto torto, sem medidas ou de um tipo que não anda: o campo sai, e a ficha abre no disco de sempre.
 */
export function fichaComCorpoDoArquivo(token: Token, lerObjeto: (prop: Prop) => Prop): Token {
  if (!('corpo' in token)) return token
  const { corpo, ...semCorpo } = token
  // O tipo é o que o app grava; o arquivo pode ter sido editado à mão.
  const objeto: Partial<Prop> | null | undefined = corpo?.objeto
  if (corpo === undefined || typeof objeto !== 'object' || objeto === null || typeof objeto.id !== 'string' || !ehLado(objeto.width) || !ehLado(objeto.height)) return semCorpo
  const lido = lerObjeto(corpo.objeto)
  if (pecaQueAnda(lido.mobilia) === null) return semCorpo
  const { ordem } = corpo
  return { ...semCorpo, corpo: { objeto: lido, ...(Number.isInteger(ordem) && ordem !== undefined && ordem >= 0 ? { ordem } : {}) } }
}
