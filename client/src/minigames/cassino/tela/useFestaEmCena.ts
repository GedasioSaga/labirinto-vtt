import { useCallback, useEffect, useMemo, useState } from 'react'
import { contagemMs, duracaoDaFesta, forcaDaParte, PARTES_DA_FESTA, type ParteDaFesta, type PartesDaFesta } from '../../../regras/cassino/festa'
import type { TamanhoDaFesta } from '../../../regras/cassino/maquinas'
import type { SomDaMaquina } from './audio'
import { quadrosDaFicha } from './desenhoDaFicha'

/**
 * A FESTA EM CENA: o momento parado, o valor subindo, o fecho, e o que sobra na bandeja até a próxima puxada. É um estado só
 * para a tela inteira: a máquina acende, a mesa escurece, as fichas caem e o saldo sobe pela mesma fase.
 */
export interface FestaEmCena {
  /** A puxada que ganhou: uma festa nova começa do zero. */
  vez: number
  tamanho: TamanhoDaFesta
  fase: 'segura' | 'contando' | 'fecho' | 'sobra' | 'some'
  contagemMs: number
}

/** O tempo de a sobra se apagar (`cassino.css`, `.cas-chuva`). */
const SOME_MS = 260
/** As fichas se desenham com a mesa já aberta e parada: no estouro, o desenho delas seguraria o clarão. */
const DESENHAR_AS_FICHAS_EM_MS = 700

/** Quanto vale cada parte nesta tela, de 0 a 1. */
export type ForcasDaFesta = Readonly<Record<ParteDaFesta, number>>

/** `festa` = a da máquina, de 0 a 100. Com movimento reduzido nada treme, clareia nem conta: o valor aparece direto. */
export function forcasDaTela(festa: number, partes: PartesDaFesta | undefined, calmo: boolean): ForcasDaFesta {
  const forcas = Object.fromEntries(PARTES_DA_FESTA.map((parte) => [parte, forcaDaParte(festa, partes, parte)])) as Record<ParteDaFesta, number>
  return calmo ? { ...forcas, clarao: 0, tremor: 0, contagem: 0 } : forcas
}

/** A festa que a tela mostra agora; a sobra na bandeja já não conta. */
export const festejando = (festa: FestaEmCena | null): festa is FestaEmCena & { fase: 'contando' | 'fecho' } => festa?.fase === 'contando' || festa?.fase === 'fecho'

export interface MaoNaFesta {
  segurar(vez: number, ms: number): void
  /** `semContar` = não há valor para subir: a placa já nasce inteira (a abertura da festa do pachinko). */
  comecar(vez: number, tamanho: TamanhoDaFesta, semContar?: boolean): void
  /** Ela não quer esperar a contagem: o valor inteiro e o fecho agora. */
  pular(): void
  /** Outra puxada: o que sobrou na bandeja some. */
  limpar(): void
}

export function useFestaEmCena(contagem: number, som: () => SomDaMaquina | null): [FestaEmCena | null, MaoNaFesta] {
  const [festa, setFesta] = useState<FestaEmCena | null>(null)
  useEffect(() => {
    const relogio = setTimeout(quadrosDaFicha, DESENHAR_AS_FICHAS_EM_MS)
    return () => clearTimeout(relogio)
  }, [])
  const segurar = useCallback(
    (vez: number, ms: number) => {
      som()?.segura(ms / 1000)
      setFesta({ vez, tamanho: 'grande', fase: 'segura', contagemMs: 0 })
    },
    [som],
  )
  const comecar = useCallback(
    (vez: number, tamanho: TamanhoDaFesta, semContar = false) => {
      if (tamanho === 'nada' || tamanho === 'devolveu') {
        setFesta(null)
        return
      }
      const conta = semContar ? 0 : contagemMs(tamanho, contagem)
      som()?.comemora(tamanho, conta / 1000)
      setFesta({ vez, tamanho, fase: conta > 0 ? 'contando' : 'fecho', contagemMs: conta })
    },
    [contagem, som],
  )
  const pular = useCallback(() => setFesta((antes) => (antes?.fase === 'contando' ? { ...antes, fase: 'fecho' } : antes)), [])
  const limpar = useCallback(() => setFesta((antes) => (antes === null || antes.fase === 'some' ? antes : { ...antes, fase: 'some' })), [])
  useEffect(() => {
    if (festa?.fase === 'some') {
      const fim = setTimeout(() => setFesta(null), SOME_MS)
      return () => clearTimeout(fim)
    }
    if (!festejando(festa)) return undefined
    if (festa.fase === 'fecho') som()?.fecho(festa.tamanho)
    const depois = festa.fase === 'contando' ? 'fecho' : 'sobra'
    const fim = setTimeout(() => setFesta({ ...festa, fase: depois }), festa.fase === 'contando' ? festa.contagemMs : duracaoDaFesta(festa.tamanho, 0))
    return () => clearTimeout(fim)
  }, [festa, som])
  const mao = useMemo(() => ({ segurar, comecar, pular, limpar }), [comecar, limpar, pular, segurar])
  return [festa, mao]
}
