import { useMemo } from 'react'
import { acharInteiro, inteirosDaPeca, type RefDoInteiro } from '../../regras/lugares/inteiro'
import { useLugarInteiro } from '../../stores/lugarInteiroStore'
import { useMapStore } from '../../stores/mapStore'

/** No laço grande, estas bastam para dizer de que lugar ele é. */
const PECAS_OLHADAS = 20

/**
 * "CIRCO DA LUA: PEGAR INTEIRO" (01/01/2027), na ficha da peça que o mestre clicou: um botão para cada lugar pronto, cena, base ou megaestrutura de que
 * ela faz parte. Pego, a ficha diz onde estão os botões dele.
 */
export function PegarInteiro() {
  const selection = useMapStore((s) => s.selection)
  const map = useMapStore((s) => s.map)
  const pego = useLugarInteiro((s) => s.pego)
  const donos = useMemo(() => {
    const achados = new Map<string, RefDoInteiro>()
    for (const item of selection.slice(0, PECAS_OLHADAS)) for (const ref of inteirosDaPeca(map, item)) achados.set(`${ref.qual}:${ref.id}`, ref)
    return [...achados.values()].flatMap((ref) => {
      const inteiro = acharInteiro(map, ref)
      return inteiro === null ? [] : [{ ref, nome: inteiro.nome }]
    })
    // Só o que muda a resposta: o relógio da vida troca o mapa a cada passo de NPC.
  }, [selection, map.lugares, map.basesDaMarinha, map.megaestruturas, map.walls, map.props])
  const dele = pego === null ? null : acharInteiro(map, pego)
  if (dele !== null) return <p className="lb-section lb-field__hint" role="status">“{dele.nome}” está pego inteiro. Os botões dele estão ao lado, no mapa.</p>
  if (donos.length === 0) return null
  return (
    <div className="lb-section">
      {donos.map(({ ref, nome }) => (
        <button key={`${ref.qual}:${ref.id}`} type="button" className="lb-btn lb-btn--block" title="Mover, copiar, trancar ou tirar o lugar todo de uma vez" onClick={() => useLugarInteiro.getState().pegar(ref)}>
          {nome}: pegar inteiro
        </button>
      ))}
    </div>
  )
}
