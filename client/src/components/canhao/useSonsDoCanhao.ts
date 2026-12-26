import { useEffect, useRef } from 'react'
import { partituraDoTiro, tocarToques, type Ouvidos, type SomDoCanhao, type Toque } from '../../lib/canhao/somDoCanhao'
import type { TiroNaTela } from '../../lib/canhao/desenhoDoTiro'
import { mesaDoCanhao } from '../../lib/canhao/mesaDoCanhao'
import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { CanhaoResolvido } from '../../regras/canhao'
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
  const { ctx } = saida
  if (typeof BaseAudioContext !== 'undefined' && ctx instanceof BaseAudioContext) tocarToques<AudioNode>({ ctx, mestre: mesaDoCanhao(ctx, preferencia.volume) }, toques, 1, 1)
  else tocarToques(saida, toques, preferencia.volume)
}

/** Um som da mira, na mão de quem está no canhão, na força que o mestre deu ao som dele. O morteiro e o gigante, mais graves. */
export function tocarNaMao(som: SomDoCanhao, { modelo, efeitos }: Pick<CanhaoResolvido, 'modelo' | 'efeitos'>): void {
  if (efeitos.som > 0) tocarNoCanhao([{ som, em: 0, casas: 0, vol: efeitos.som, afina: modelo === 'morteiro' || modelo === 'gigante' ? 0.7 : 1 }])
}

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
