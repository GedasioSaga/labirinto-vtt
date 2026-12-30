import type { Prop, Token } from '../../types/map'
import type { CargaDoGuindaste } from '../../types/mapa/fichas'
import { temGuindaste } from '../../regras/veiculo/guindaste'
import { pecaQueAnda } from '../../regras/veiculo/corpo'

const ehLado = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor > 0

/** O que serve de objeto guardado: o tipo é o que o app grava; o arquivo pode ter sido editado à mão. */
const ehObjeto = (objeto: Partial<Prop> | null | undefined): boolean =>
  typeof objeto === 'object' && objeto !== null && typeof objeto.id === 'string' && ehLado(objeto.width) && ehLado(objeto.height)

const ehOrdem = (ordem: unknown): ordem is number => typeof ordem === 'number' && Number.isInteger(ordem) && ordem >= 0

/** A carga do guindaste pela mesma leitura. Torta: a ficha abre com o gancho vazio. */
function lerCarga(carga: CargaDoGuindaste | undefined, lerObjeto: (prop: Prop) => Prop): { carga?: CargaDoGuindaste } {
  if (typeof carga !== 'object' || carga === null || !ehObjeto(carga.objeto)) return {}
  const objeto = lerObjeto(carga.objeto)
  if (objeto.mobilia === undefined) return {}
  return { carga: { objeto, ...(ehOrdem(carga.ordem) ? { ordem: carga.ordem } : {}), giro: Number.isFinite(carga.giro) ? carga.giro : 0 } }
}

/**
 * O CORPO DO VEÍCULO (`Token.corpo`, V3, 26/12/2026) como vem do disco: o objeto guardado passa pela mesma leitura dos outros
 * objetos do mapa. Objeto torto, sem medidas ou de um tipo que não anda: o campo sai, e a ficha abre no disco de sempre.
 */
export function fichaComCorpoDoArquivo(token: Token, lerObjeto: (prop: Prop) => Prop): Token {
  if (!('corpo' in token)) return token
  const { corpo, ...semCorpo } = token
  if (corpo === undefined || !ehObjeto(corpo?.objeto)) return semCorpo
  const lido = lerObjeto(corpo.objeto)
  if (pecaQueAnda(lido.mobilia) === null) return semCorpo
  const { ordem } = corpo
  const doGancho = temGuindaste({ corpo: { objeto: lido } }) ? lerCarga(corpo.carga, lerObjeto) : {}
  return { ...semCorpo, corpo: { objeto: lido, ...(ehOrdem(ordem) ? { ordem } : {}), ...doGancho } }
}
