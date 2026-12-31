import { create } from 'zustand'
import { avisoDeSoLeitura, type ArquivoComFormato, type GravacaoRecusada, type MotivoDaRecusa } from '../lib/formatoDosArquivos'

/**
 * ARQUIVOS ABERTOS SÓ PARA LEITURA (Fase 2, item 3 do plano de arrumação): o
 * lugar único onde a tela lê "este arquivo abriu, mas não grava por cima". A
 * regra (o número conhecido, a frase, a recusa) é de `lib/formatoDosArquivos.ts`;
 * aqui só o estado.
 *
 * Duas fontes:
 * - a MESA ABERTA (`aventura` e `mapa`): o número veio do arquivo e mora no
 *   próprio dado (`Adventure.version`, `MapData.versaoDoFormato`), e
 *   `stores/soLeituraDaMesa.ts` (`ligarSoLeituraDaMesa`) a acompanha sozinho;
 * - os arquivos do app (`acervo`, `pastas`, `rpg:<pastaId>`): quem lê o arquivo
 *   marca pela recusa que a leitura devolveu (`marcarPelaRecusa`).
 */

export interface ArquivoSoLeitura {
  arquivo: ArquivoComFormato
  motivo: MotivoDaRecusa
  /** A frase pronta para a tela (`avisoDeSoLeitura`). */
  aviso: string
}

interface SoLeituraState {
  /** Chave → arquivo aberto só para leitura. Vazio = tudo grava normalmente. */
  arquivos: Readonly<Record<string, ArquivoSoLeitura>>
  /** Chave → o texto do aviso que o mestre dispensou. Mora aqui, e não na pilha: ela nasce de novo a cada troca de tela. */
  dispensados: Readonly<Record<string, string>>
}

export const useSoLeituraStore = create<SoLeituraState>()(() => ({ arquivos: {}, dispensados: {} }))

export function marcarSoLeitura(chave: string, arquivo: ArquivoComFormato, motivo: MotivoDaRecusa): void {
  const atual = useSoLeituraStore.getState().arquivos[chave]
  if (atual !== undefined && atual.arquivo === arquivo && JSON.stringify(atual.motivo) === JSON.stringify(motivo)) return
  const arquivos = { ...useSoLeituraStore.getState().arquivos, [chave]: { arquivo, motivo, aviso: avisoDeSoLeitura(arquivo, motivo) } }
  useSoLeituraStore.setState({ arquivos })
}

export function liberarSoLeitura(chave: string): void {
  const { arquivos } = useSoLeituraStore.getState()
  if (!Object.hasOwn(arquivos, chave)) return
  const { [chave]: _liberado, ...resto } = arquivos
  useSoLeituraStore.setState({ arquivos: resto })
}

/** A leitura devolveu uma recusa (marca) ou não (libera). */
export function marcarPelaRecusa(chave: string, recusa: GravacaoRecusada | null | undefined): void {
  if (recusa === null || recusa === undefined) liberarSoLeitura(chave)
  else marcarSoLeitura(chave, recusa.arquivo, recusa.motivo)
}
