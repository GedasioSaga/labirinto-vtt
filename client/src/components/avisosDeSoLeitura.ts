import { useCallback, useEffect, useMemo } from 'react'
import { useSoLeituraStore, type ArquivoSoLeitura } from '../stores/soLeituraStore'
import type { ToastMessage } from '../stores/toastStore'

/**
 * O AVISO DE "ABERTO SÓ PARA LEITURA" (Fase 2, item 3) na pilha de avisos que
 * já existe (`Toast`), sem tela nova. A marca é ESTADO, e não evento: fica na
 * pilha enquanto o arquivo estiver marcado em `useSoLeituraStore`, com o texto
 * pronto (`.aviso`), como instrução (sem prazo; pede uma ação: atualizar o app
 * ou consertar o arquivo).
 *
 * Dispensar esconde aquele aviso enquanto a mesma marca durar. A marca sai
 * (outra aventura, arquivo lido limpo) e volta: o aviso aparece de novo.
 */

const PREFIXO = 'so-leitura:'

/** Mesma marca e mesmo texto que o mestre dispensou: chave → aviso. */
type Dispensados = Readonly<Record<string, string>>

/** As marcas como avisos de instrução, antes dos outros. Sem marca a mostrar, a lista é a MESMA (a pilha não se redesenha à toa). */
export function avisosComSoLeitura(toasts: ToastMessage[], arquivos: Readonly<Record<string, ArquivoSoLeitura>>, dispensados: Dispensados): ToastMessage[] {
  const marcas = Object.entries(arquivos)
    .filter(([chave, arquivo]) => dispensados[chave] !== arquivo.aviso)
    .map(([chave, arquivo]): ToastMessage => ({ id: `${PREFIXO}${chave}`, kind: 'instrucao', text: arquivo.aviso }))
  return marcas.length === 0 ? toasts : [...marcas, ...toasts]
}

/** Só o que ainda está marcado com o mesmo texto continua dispensado. */
function dispensadosQueValem(atual: Dispensados, arquivos: Readonly<Record<string, ArquivoSoLeitura>>): Dispensados {
  const valem = Object.entries(atual).filter(([chave, aviso]) => arquivos[chave]?.aviso === aviso)
  return valem.length === Object.keys(atual).length ? atual : Object.fromEntries(valem)
}

/** A pilha do App com os avisos de só leitura; `dispensar` é o da store de avisos, para os outros. */
export function useAvisosDeSoLeitura(toasts: ToastMessage[], dispensar: (id: string) => void): { toasts: ToastMessage[]; onDismiss: (id: string) => void } {
  const arquivos = useSoLeituraStore((state) => state.arquivos)
  const dispensados = useSoLeituraStore((state) => state.dispensados)
  useEffect(() => useSoLeituraStore.setState((atual) => ({ dispensados: dispensadosQueValem(atual.dispensados, arquivos) })), [arquivos])
  const lista = useMemo(() => avisosComSoLeitura(toasts, arquivos, dispensados), [toasts, arquivos, dispensados])
  const onDismiss = useCallback(
    (id: string) => {
      if (!id.startsWith(PREFIXO)) {
        dispensar(id)
        return
      }
      const chave = id.slice(PREFIXO.length)
      const aviso = useSoLeituraStore.getState().arquivos[chave]?.aviso
      if (aviso !== undefined) useSoLeituraStore.setState((atual) => ({ dispensados: { ...atual.dispensados, [chave]: aviso } }))
    },
    [dispensar],
  )
  return { toasts: lista, onDismiss }
}
