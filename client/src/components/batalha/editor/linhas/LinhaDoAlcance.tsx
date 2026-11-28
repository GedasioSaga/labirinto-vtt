import type { MecanicaV1 } from '../../../../lib/batalha/mecanica/modelo'
import type { FichaDaPrevia } from '../../../../lib/batalha/mecanica/resumo'
import { BlocoDoAlvo } from '../../blocos/BlocoDoAlvo'

/**
 * LINHA ALCANCE (EDITOR.md §5): em quem pega, a forma (o seletor aprovado do
 * alcance, `EscolhaDaForma`) e o tamanho. O mapa 13x13 da coluna do papel
 * acompanha cada clique. ED7: na arma montada, só as formas que o Atacar
 * executa (alvo até N ou anel), com a frase que diz por quê. Kit magnético: a ficha dá os valores do
 * alcance e da área "do valor".
 */
export function LinhaDoAlcance({ mecanica, ficha, naArma = false, onChange }: { mecanica: MecanicaV1; ficha: FichaDaPrevia; naArma?: boolean; onChange: (mecanica: MecanicaV1) => void }) {
  return <BlocoDoAlvo mecanica={mecanica} ficha={ficha} onChange={onChange} naArma={naArma} />
}
