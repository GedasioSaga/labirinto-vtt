import type { CarimboImportado } from '../../types/map'
import { carimboDoCatalogo, type CarimboDoCatalogo } from '../../carimbos/catalogo'
import { carimboDeCima } from '../../regras/carimbosDeCima'
import { BLOCOS_VISTOS_DE_CIMA } from './biblioteca'

export interface OpcoesDoTipoDeCarimboProps {
  catalogo: readonly CarimboDoCatalogo[]
  importados: readonly CarimboImportado[]
  /** O tipo que o carimbo já é: aparece mesmo aposentado ou sem catálogo neste aparelho. */
  atual: string
}

/**
 * As opções do Tipo na ficha do carimbo (22/12/2026, item 16), nos mesmos blocos do painel: os vistos de lado, os vistos
 * de cima por grupo e os importados. Numa lista só, as quase duzentas peças de cima enterravam as de lado.
 */
export function OpcoesDoTipoDeCarimbo({ catalogo, importados, atual }: OpcoesDoTipoDeCarimboProps) {
  const conhecido = catalogo.some((c) => c.id === atual) || importados.some((c) => c.id === atual)
  // O aposentado só aparece no objeto que já é dele: a troca oferece o que está em uso.
  const deLado = catalogo.filter((c) => carimboDeCima(c.id) === undefined && (c.aposentado !== true || c.id === atual))
  return (
    <>
      {/* A planta que nasceu sozinha no relevo ou na caverna não está no catálogo, mas tem nome. O tipo que este aparelho não tem (pacote que não chegou) fica com o id. */}
      {!conhecido && <option value={atual}>{carimboDoCatalogo(atual)?.nome ?? atual}</option>}
      <optgroup label="Vistos de lado">{deLado.map(opcao)}</optgroup>
      {BLOCOS_VISTOS_DE_CIMA.map(({ titulo, azulejos }) => (
        <optgroup key={titulo} label={`Vistos de cima: ${titulo}`}>
          {azulejos.flatMap((a) => a.versoes).map(opcao)}
        </optgroup>
      ))}
      {importados.length > 0 && <optgroup label="Importados">{importados.map(opcao)}</optgroup>}
    </>
  )
}

function opcao({ id, nome }: { readonly id: string; readonly nome: string }) {
  return (
    <option key={id} value={id}>
      {nome}
    </option>
  )
}
