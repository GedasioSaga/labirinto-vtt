import { useEffect, useRef } from 'react'
import { partituraDoTiro, tocarToques, type Ouvidos, type SomDoCanhao, type Toque } from '../../lib/canhao/somDoCanhao'
import type { TiroNaTela } from '../../lib/canhao/desenhoDoTiro'
import { obterSaidaDeSom } from '../../lib/sons/contexto'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO CANHÃO NAS DUAS TELAS: o tiro toca uma vez, quando chega; a mira, na mão de quem pegou. Tudo pelo canal
 * "efeitos" do controle de som, com o mudo e o volume dele, e só depois de um gesto (o navegador exige).
 */
/** Um tiro que chegou há mais que isto (aba escondida, volta da queda) não toca atrasado. */
const VELHO_DEMAIS_MS = 400

export function tocarNoCanhao(toques: readonly Toque[]): void {
  const preferencia = preferenciaDoCanal('efeitos')
  if (toques.length === 0 || estaCalado(preferencia)) return
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return
  tocarToques(saida, toques, preferencia.volume)
}

/** Um som da mira, na mão de quem está no canhão. `grosso` = o morteiro e o gigante, mais graves. */
export const tocarNaMao = (som: SomDoCanhao, grosso: boolean, em = 0, vol = 1): void => tocarNoCanhao([{ som, em, casas: 0, vol, afina: grosso ? 0.7 : 1 }])

export function useSonsDoCanhao(tiros: readonly TiroNaTela[], ouvidos: Ouvidos, grid: number): void {
  const tocados = useRef(new Set<string>())
  const ouvidosRef = useRef(ouvidos)
  ouvidosRef.current = ouvidos
  useEffect(() => {
    for (const tiro of tiros) {
      if (tocados.current.has(tiro.id)) continue
      tocados.current.add(tiro.id)
      if (performance.now() - tiro.inicio <= VELHO_DEMAIS_MS) tocarNoCanhao(partituraDoTiro(tiro, ouvidosRef.current, grid))
    }
  }, [tiros, grid])
}
