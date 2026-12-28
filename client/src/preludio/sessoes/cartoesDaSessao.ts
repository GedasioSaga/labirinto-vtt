import { useEffect, useMemo, useState } from 'react'
import { compararTitulos } from '../../lib/preparo/enciclopedia'
import { lugaresDoQuadro } from '../../lib/preparo/leituraDoQuadro'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import type { Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { verbeteDoCartao } from '../quadro/cartaoSemTldraw'
import { lerQuadroAtual, quadroDaSessao, useQuadros } from '../quadro/estadoDosQuadros'
import { quadroAberto, useEscolhaNoQuadro } from '../quadro/quadroAtivo'

/**
 * OS CARTÕES DO QUADRO DA SESSÃO, para o "Revelar hoje" os oferecer (28/12/2026):
 * o mestre monta a sessão no quadro, e quase nunca cita ninguém no roteiro. Com o
 * quadro na tela, são os dele, relidos a cada escolha; nas outras abas, os da foto
 * guardada. Só lê.
 */

const NENHUM: readonly string[] = []

async function cartoesGuardados(quadroId: string): Promise<readonly string[]> {
  const atual = await lerQuadroAtual(quadroId)
  const foto = atual.t === 'naoGravado' ? atual.quadro.tldraw : atual.lido.estado === 'ok' || atual.lido.estado === 'somenteLeitura' ? atual.lido.valor?.tldraw : undefined
  return lugaresDoQuadro(foto).flatMap((lugar) => (lugar.tipo === 'cartao' ? [lugar.nome] : []))
}

export interface CartoesDaSessao {
  readonly temQuadro: boolean
  /** Um de cada, pelo nome, sem os da Lixeira. */
  readonly verbetes: readonly Verbete[]
}

/** `ligado` falso = ninguém vai olhar, e o disco não é lido. */
export function useCartoesDaSessao(sessaoId: string, ligado: boolean): CartoesDaSessao {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const lista = useQuadros((estado) => estado.lista)
  const escolha = useEscolhaNoQuadro((estado) => estado.escolha)
  const [ids, setIds] = useState(NENHUM)
  const quadroId = quadroDaSessao(lista, sessaoId)?.id

  useEffect(() => {
    if (ligado && lista.t === 'nao-lida') void useQuadros.getState().recarregar()
  }, [ligado, lista.t])

  useEffect(() => {
    if (!ligado || quadroId === undefined) {
      setIds(NENHUM)
      return
    }
    const naTela = quadroAberto()
    if (naTela !== null) {
      setIds(naTela.cartoes().map(({ verbeteId }) => verbeteId))
      return
    }
    let vivo = true
    cartoesGuardados(quadroId).then(
      (guardados) => {
        if (vivo) setIds(guardados)
      },
      () => {
        // O quadro que não abre já avisa na aba dele: aqui só faltam os atalhos, e a busca continua.
        if (vivo) setIds(NENHUM)
      },
    )
    return () => {
      vivo = false
    }
  }, [ligado, quadroId, escolha])

  const doQuadro = useMemo(() => {
    const achados = new Map<string, Verbete>()
    for (const id of ids) {
      const verbete = verbeteDoCartao(verbetes, id)
      if (verbete !== undefined && verbete.tipo !== 'sessao' && !estaNaLixeira(verbete)) achados.set(verbete.id, verbete)
    }
    return [...achados.values()].sort((a, b) => compararTitulos(a.titulo, b.titulo))
  }, [ids, verbetes])
  return { temQuadro: quadroId !== undefined, verbetes: doQuadro }
}
