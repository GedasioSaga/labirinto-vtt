import { useEffect, useRef, type RefObject } from 'react'
import { distanciaEntreFichas, pegadaDaCasa, type Casa, type LadoDaMira, type PegadaNaGrade } from '../../../lib/batalha/area'
import { ouvirCasaNoMapa, ouvirCliqueNoMapa, useMiraNoMapa, type MiraNoMapa } from '../../../stores/batalha/miraNoMapa'

/** A área num ponto: a casa clicada vale até `ate` casas de quem usa (ausente = sem limite conferido, como na grade do cartão). */
interface CasaNoMapa {
  deQuemAge: PegadaNaGrade
  ate: number | undefined
  escolher: (casa: Casa) => void
  recusar: (motivo: string) => void
}

/**
 * O CLIQUE NO MAPA com a mira aberta. `escolherLado` (04/12/2026): vira a área para o lado do clique e trava. `casa`
 * (29/12/2026): escolhe o centro da área num ponto, a mesma escolha da grade do cartão. `null` = a mira não usa. Só vale
 * para a mira que esta tela pôs no chão (`publicada`): outra que abriu depois tem o clique dela.
 */
export function useCliqueNoMapa(publicada: RefObject<MiraNoMapa | null>, escolherLado: ((lado: LadoDaMira) => void) | null, casa: CasaNoMapa | null): void {
  const agora = useRef({ escolherLado, casa })
  agora.current = { escolherLado, casa }
  const ouveOLado = escolherLado !== null
  const ouveACasa = casa !== null

  useEffect(() => {
    const minha = (): boolean => publicada.current !== null && useMiraNoMapa.getState().local === publicada.current
    const desligar = [
      ...(ouveOLado ? [ouvirCliqueNoMapa((lado) => minha() && agora.current.escolherLado?.(lado))] : []),
      ...(ouveACasa
        ? [
            ouvirCasaNoMapa((clicada) => {
              const { casa: regra } = agora.current
              if (regra === null || !minha()) return
              const { ate } = regra
              if (ate !== undefined && distanciaEntreFichas(regra.deQuemAge, pegadaDaCasa(clicada)) > ate) regra.recusar(`Essa casa está fora do alcance (até ${ate} ${ate === 1 ? 'casa' : 'casas'}).`)
              else regra.escolher(clicada)
            }),
          ]
        : []),
    ]
    return () => desligar.forEach((desliga) => desliga())
  }, [ouveOLado, ouveACasa, publicada])
}
