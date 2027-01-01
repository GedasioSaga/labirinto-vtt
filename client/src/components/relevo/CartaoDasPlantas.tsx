import { alturasDoAndar, comPlantasDaMao } from '../../regras/relevo/noMapa'
import { PINCEL_DE_PLANTAS, useFerramentaDoRelevo, type PlantasNoPincel } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { Cabeca } from '../cidade/Cabeca'
import { Regua } from '../cidade/Regua'
import { Opcoes } from './EscolhasDoRelevo'

/** O PINCEL DE PLANTAS E PEDRAS: tira e põe uma por uma, ou limpa e planta uma área, em qualquer lugar do piso. */

const FAZ = [{ valor: 'tira', nome: 'Tirar' }, { valor: 'poe', nome: 'Pôr' }] as const // `as const`: os valores são os da ferramenta, e não texto solto
const QUAIS: readonly { readonly valor: PlantasNoPincel['quais']; readonly nome: string }[] = [{ valor: 'arvores', nome: 'Árvores' }, { valor: 'mato', nome: 'Mato' }, { valor: 'pedras', nome: 'Pedras' }, { valor: 'tudo', nome: 'Tudo' }]
const tamanhoEmQuadrados = (n: number): string => `${n} ${n === 1 ? 'quadrado' : 'quadrados'}`

export function CartaoDasPlantas() {
  const { tira, quais, tamanho } = useFerramentaDoRelevo((s) => s.novo.plantas)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  const noRelevo = useMapStore((s) => s.noRelevo)
  const mexeu = useMapStore((s) => alturasDoAndar(s.map, s.pisoAtivo)?.plantasDaMao !== undefined)
  return (
    <>
      <Cabeca titulo="Plantas e pedras">{tira ? 'O pincel tira' : 'O pincel põe'}</Cabeca>
      <Opcoes rotulo="O que faz" opcoes={FAZ} valor={tira ? 'tira' : 'poe'} aoEscolher={(faz) => mudarNovo('plantas', { tira: faz === 'tira' })} />
      <Opcoes rotulo="O quê" opcoes={QUAIS} valor={quais} aoEscolher={(v) => mudarNovo('plantas', { quais: v })} />
      <Regua id="lb-relevo-pincel" rotulo="Tamanho do pincel" limites={[PINCEL_DE_PLANTAS.min, PINCEL_DE_PLANTAS.max]} passo={PINCEL_DE_PLANTAS.passo} dizer={tamanhoEmQuadrados} valor={tamanho} aoMudar={(v) => mudarNovo('plantas', { tamanho: v })} />
      <p className="lb-field__hint">Com 1 ou 2 quadrados é uma por clique. O que você tirar ou puser fica assim mesmo que a montanha seja refeita.</p>
      {mexeu && <button type="button" className="lb-btn lb-btn--block" onClick={() => noRelevo((map, piso) => ({ map: comPlantasDaMao(map, piso, undefined), id: null, avisos: [] }))}>Voltar tudo ao que nasceu sozinho</button>}
    </>
  )
}
