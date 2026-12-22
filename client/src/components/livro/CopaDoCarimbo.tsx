import { useId } from 'react'
import { ehCopa } from '../../regras/copas'
import { useMapStore } from '../../stores/mapStore'
import type { Carimbo } from '../../types/map'
import { Toggle } from '../Toggle'

const TEXTOS = {
  chave: 'É copa',
  sobre: 'Cobre o que está embaixo e abre em volta da ficha.',
  desligadaNaCena: 'As copas estão desligadas nesta cena: ligue em Esta cena, em Telhado e copa.',
} as const

/**
 * "É copa" (22/12/2026, item 20): o carimbo que cobre quem está embaixo. A árvore já nasce ligada pela espécie; o que o
 * mestre escolhe aqui vence, e voltar ao que a espécie diz apaga a escolha (`null`), para o arquivo não guardar o óbvio.
 */
export function CopaDoCarimbo({ carimbo, travado }: { carimbo: Carimbo; travado: boolean }) {
  const mudarCarimbo = useMapStore((s) => s.mudarCarimbo)
  const ligadaNaCena = useMapStore((s) => s.map.coberturas?.copa?.ligada === true)
  const sobreId = useId()
  const mudar = (copa: boolean) => mudarCarimbo(carimbo.id, { copa: copa === ehCopa({ tipo: carimbo.tipo }) ? null : copa })
  return (
    <div className="lb-field">
      <Toggle label={TEXTOS.chave} checked={ehCopa(carimbo)} disabled={travado} describedBy={sobreId} onChange={mudar} />
      <p id={sobreId} className="lb-field__hint">
        {ligadaNaCena ? TEXTOS.sobre : TEXTOS.desligadaNaCena}
      </p>
    </div>
  )
}
