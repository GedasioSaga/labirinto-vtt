import type { LadoDoEfeito } from '../../../lib/batalha/mecanica/modelo'
import { Escolha, type Opcao } from './controles'

/**
 * L4 do laboratório (EMQ, "em quem" por efeito): em quem o efeito pega entre os alvos da técnica que pega todos (a área
 * ou vários): todos, só os inimigos ou só os aliados. Quem usa conta como aliado. O mesmo controle no dano (bloco 6) e na
 * cura e no tirar condições (bloco 7).
 */

type LadoNaTela = LadoDoEfeito | 'todos'

const OPCOES_DO_LADO: readonly Opcao<LadoNaTela>[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'inimigos', rotulo: 'Só inimigos' },
  { valor: 'aliados', rotulo: 'Só aliados' },
]

export function EscolhaDoLado({ lado, onChange }: { lado: LadoDoEfeito | undefined; onChange: (lado: LadoDoEfeito | undefined) => void }) {
  return <Escolha<LadoNaTela> legenda="Pega em" opcoes={OPCOES_DO_LADO} valor={lado ?? 'todos'} onChange={(novo) => onChange(novo === 'todos' ? undefined : novo)} />
}

/** O efeito (ou o dano) com o lado trocado; sem lado, a chave sai (a técnica de antes segue gravada igual). */
export function comLado<T extends { lado?: LadoDoEfeito }>(efeito: T, lado: LadoDoEfeito | undefined): T {
  const copia = { ...efeito }
  if (lado === undefined) delete copia.lado
  else copia.lado = lado
  return copia
}
