import { useEffect, useState } from 'react'
import { noOcioso } from '../../lib/noOcioso'
import { FRENTE_DA_MAQUINA, type MaquinaDoCassino } from '../../regras/cassino/maquinas'
import type { NivelDoCassino } from '../../regras/cassino/niveis'
import { jogarNoites, NOITES_DA_CONTA } from '../../regras/cassino/noites'

/** Quantas noites por folga: cabe num pedaço de quadro. */
const POR_FOLGA = 25
const PRAZO_MS = 400

/** O que já se contou nesta sessão: voltar a uma escolha responde na hora. */
const contadas = new Map<string, readonly number[]>()

/** De cada 100 noites, quantas acabam no lucro, uma resposta por opção de linhas da máquina. Conta nas folgas da tela; `null` = ainda contando. */
export function useNoitesNoLucro(maquina: MaquinaDoCassino, nivel: NivelDoCassino, apostaMinima: number, fichas: number): readonly number[] | null {
  const chave = `${maquina}/${nivel}/${apostaMinima}/${fichas}`
  const [, avisar] = useState(0)
  useEffect(() => {
    if (contadas.has(chave)) return
    const mesas = FRENTE_DA_MAQUINA[maquina].opcoesDeLinhas.map((linhas) => jogarNoites({ maquina, nivel, aposta: { valor: apostaMinima, linhas }, fichas }))
    const medidas: number[] = []
    let feitas = 0
    let desistir = noOcioso(function passo() {
      const parte = mesas[medidas.length](POR_FOLGA)
      feitas += POR_FOLGA
      if (feitas >= NOITES_DA_CONTA) {
        medidas.push(Math.round(parte))
        feitas = 0
      }
      if (medidas.length < mesas.length) {
        desistir = noOcioso(passo, PRAZO_MS)
        return
      }
      contadas.set(chave, medidas)
      avisar((n) => n + 1)
    }, PRAZO_MS)
    return () => desistir()
  }, [apostaMinima, chave, fichas, maquina, nivel])
  return contadas.get(chave) ?? null
}
