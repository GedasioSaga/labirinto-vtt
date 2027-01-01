/** AS PLANTAS EM VOLTA: o botão que limpa de uma vez o que nasce fora dos bairros, na ficha da cidade e na de cada bairro. */
import { semPlantasEmVolta } from '../../regras/cidade/doLugar/marcas'
import { fazerNoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import { Botao, Secao } from './pecas'

/** `bairro` nulo = em volta da cidade inteira. */
export function PlantasEmVolta({ bairro }: { readonly bairro: number | null }) {
  const tirado = useMapStore((s) => s.map.cidade?.tirado)
  const temCidade = useMapStore((s) => s.map.cidade !== undefined)
  if (!temCidade) return null
  const sairam = semPlantasEmVolta(tirado, bairro ?? 'cidade')
  // Com as da cidade inteira fora, as do bairro voltam junto com elas, na ficha da cidade.
  const pelaCidade = bairro !== null && tirado?.emVolta === 'cidade'
  return (
    <Secao titulo="Plantas em volta">
      <Botao ic="verde" texto={sairam ? 'Devolver as plantas em volta' : 'Tirar as plantas em volta'} parado={pelaCidade} ao={() => fazerNoConstrutor({ tipo: 'plantasEmVolta', bairro, tira: !sairam })} />
      <p className="lb-ctr-nota">
        {pelaCidade ? 'Saíram com as da cidade inteira: devolva na ficha da cidade.' : bairro === null ? 'As árvores, moitas e roças de fora dos bairros. As pedras e o que você plantou ficam.' : 'As que nascem do lado de fora deste bairro. As pedras e o que você plantou ficam.'}
      </p>
    </Secao>
  )
}
