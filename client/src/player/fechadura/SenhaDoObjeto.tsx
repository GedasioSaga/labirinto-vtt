import { useCallback, useEffect, useState } from 'react'
import { MolduraDaFechadura } from '../../fechaduras/MolduraDaFechadura'
import type { EstadoDaMoldura } from '../../fechaduras/tipos'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { textoDaRecusaDoObjeto, type TrancaDoObjetoNoFio } from '../../net/protocoloDoObjeto'
import type { ObjetoDoJogador } from '../conexao/partesDoEstado'

/**
 * O COFRE COM SENHA NA TELA DA JOGADORA (23/12/2026): a mesma moldura e as mesmas telas da porta (o teclado e o disco),
 * no lugar do minigame. Esta página não sabe a senha nem a combinação: manda a tentativa, e o mestre diz se abriu. Acertou,
 * o desfecho chega e quem montou troca esta tela pela do baú (`pagina/telasPorCima.tsx`).
 */

/** Sem resposta do mestre neste tempo, a tela para de esperar (o mesmo prazo da porta). */
const ESPERA_DO_HOST_MS = 10_000

interface SenhaDoObjetoProps {
  objeto: ObjetoDoJogador
  trancado: TrancaDoObjetoNoFio
  aoTentar: (senha: string) => void
  aoFechar: () => void
}

/** Nada termina sozinho aqui: quem encerra é a resposta do mestre. */
const NADA = (): void => undefined

export function SenhaDoObjeto({ objeto, trancado, aoTentar, aoFechar }: SenhaDoObjetoProps) {
  const [semResposta, setSemResposta] = useState(false)
  const esperando = objeto.venceuEnviado
  useEffect(() => {
    if (!esperando) return
    const relogio = window.setTimeout(() => setSemResposta(true), ESPERA_DO_HOST_MS)
    return () => {
      window.clearTimeout(relogio)
      setSemResposta(false)
    }
  }, [esperando])

  const { tipo, dificuldade, dica, quantos } = trancado
  const [fechadura] = useState<Fechadura>(() => ({ tipo, dificuldade, ...(dica === undefined ? {} : { dica }) }))
  const estado: EstadoDaMoldura =
    objeto.recusa !== null
      ? { fase: 'recusado', texto: objeto.recusaTexto ?? textoDaRecusaDoObjeto(objeto.recusa) }
      : semResposta
        ? { fase: 'recusado', texto: 'O mestre não respondeu. Feche e tente de novo.' }
        : { fase: esperando ? 'conferindo' : 'jogando' }
  const tentar = useCallback((senha: string) => aoTentar(senha), [aoTentar])
  return (
    <MolduraDaFechadura
      fechadura={fechadura}
      semente={objeto.semente}
      titulo={`${objeto.nome} trancado`}
      estado={estado}
      aviso={objeto.senhaRecusada ?? null}
      aoTerminar={NADA}
      aoTentarSenha={tentar}
      aoTentarDeNovo={NADA}
      aoFechar={aoFechar}
      asCegas={quantos}
    />
  )
}
