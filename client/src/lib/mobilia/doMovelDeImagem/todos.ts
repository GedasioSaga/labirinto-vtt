/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). As 8 salas juntas: os dados, um valor por móvel (`porMovelDasSalas`, a chave exata sem cast) e as salas na ordem.
 */
import type { DadosDoMovelDeImagem } from './forma'
import { IDS_DA_TAVERNA, IDS_DA_SALA_DE_ESTAR, IDS_DO_QUARTO, IDS_DA_COZINHA, IDS_DO_BANHEIRO, IDS_DA_LOJA, IDS_DA_ADEGA, IDS_DA_OFICINA, IDS_DA_MARINHA, IDS_DO_CASSINO, IDS_DOS_MOVEIS_DAS_SALAS, type IdDeMovelDasSalas } from './ids'
import { MOVEIS_DA_TAVERNA, porMovelDaTaverna } from './taverna'
import { MOVEIS_DA_SALA_DE_ESTAR, porMovelDaSalaDeEstar } from './salaDeEstar'
import { MOVEIS_DO_QUARTO, porMovelDoQuarto } from './quarto'
import { MOVEIS_DA_COZINHA, porMovelDaCozinha } from './cozinha'
import { MOVEIS_DO_BANHEIRO, porMovelDoBanheiro } from './banheiro'
import { MOVEIS_DA_LOJA, porMovelDaLoja } from './loja'
import { MOVEIS_DA_ADEGA, porMovelDaAdega } from './adega'
import { MOVEIS_DA_OFICINA, porMovelDaOficina } from './oficina'
import { MOVEIS_DA_MARINHA, porMovelDaMarinha } from './marinha'
import { MOVEIS_DO_CASSINO, porMovelDoCassino } from './cassino'

export const MOVEIS_DAS_SALAS: Readonly<Record<IdDeMovelDasSalas, DadosDoMovelDeImagem>> = {
  ...MOVEIS_DA_TAVERNA,
  ...MOVEIS_DA_SALA_DE_ESTAR,
  ...MOVEIS_DO_QUARTO,
  ...MOVEIS_DA_COZINHA,
  ...MOVEIS_DO_BANHEIRO,
  ...MOVEIS_DA_LOJA,
  ...MOVEIS_DA_ADEGA,
  ...MOVEIS_DA_OFICINA,
  ...MOVEIS_DA_MARINHA,
  ...MOVEIS_DO_CASSINO,
}

/** Um valor por móvel das 8 salas, com a chave exata de cada um. */
export function porMovelDasSalas<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDeMovelDasSalas, T>> {
  return {
    ...porMovelDaTaverna(valor),
    ...porMovelDaSalaDeEstar(valor),
    ...porMovelDoQuarto(valor),
    ...porMovelDaCozinha(valor),
    ...porMovelDoBanheiro(valor),
    ...porMovelDaLoja(valor),
    ...porMovelDaAdega(valor),
    ...porMovelDaOficina(valor),
    ...porMovelDaMarinha(valor),
    ...porMovelDoCassino(valor),
  }
}

export function ehMovelDasSalas(tipo: string | undefined): tipo is IdDeMovelDasSalas {
  return IDS_DOS_MOVEIS_DAS_SALAS.some((t) => t === tipo)
}

/** As 8 salas, na ordem, com os ids de cada uma (os testes e a folha de conferência leem). */
export const SALAS_DOS_MOVEIS: readonly { readonly sala: string; readonly ids: readonly IdDeMovelDasSalas[] }[] = [
  { sala: 'Taverna', ids: IDS_DA_TAVERNA },
  { sala: 'Sala de estar', ids: IDS_DA_SALA_DE_ESTAR },
  { sala: 'Quarto', ids: IDS_DO_QUARTO },
  { sala: 'Cozinha', ids: IDS_DA_COZINHA },
  { sala: 'Banheiro', ids: IDS_DO_BANHEIRO },
  { sala: 'Loja', ids: IDS_DA_LOJA },
  { sala: 'Adega', ids: IDS_DA_ADEGA },
  { sala: 'Oficina', ids: IDS_DA_OFICINA },
  { sala: 'Marinha', ids: IDS_DA_MARINHA },
  { sala: 'Cassino', ids: IDS_DO_CASSINO },
]
