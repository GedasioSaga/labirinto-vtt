import { useMemo } from 'react'
import { casasVazias, porCasaDaZona, zonasParaMorar } from '../../regras/cidade/quemMora'
import { useAdventureStore } from '../../stores/adventureStore'
import { fazerNoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import type { BairroDoMapa } from '../../types/mapa/cidade'
import { TETO_DE_MORADORES_POR_CASA } from '../../types/populacao'
import { nomeDaZona } from '../gente/rotulosDaZona'
import { irParaOMestre } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import { contarCasas } from './Cabeca'
import { Regua } from './Regua'

const LIMITES: readonly [number, number] = [1, TETO_DE_MORADORES_POR_CASA]
const contarPessoas = (n: number): string => (n === 1 ? '1 pessoa' : `${n} pessoas`)

/** De que zona da População vêm os moradores do bairro (P32), e quantos por casa. Só o mestre vê. */
export function QuemMoraNoBairro({ bairro }: { readonly bairro: BairroDoMapa }) {
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const cidadeDoMapa = useMapStore((s) => s.map.cidade)
  const mudarQuemMora = useMapStore((s) => s.mudarQuemMora)
  const cidades = zonasParaMorar(populacao)
  const { id, quemMora } = bairro
  const zona = cidades.flatMap((c) => c.zonas).find((z) => z.id === quemMora?.zona)
  const quantosPorCasa = cidadeDoMapa?.construtor?.dados.tabelas.zonas.find((z) => z.id === id)?.gente?.porCasa?.[1]
  const vazias = useMemo(() => (zona === undefined ? 0 : casasVazias({ cidade: cidadeDoMapa }, zona, id)), [cidadeDoMapa, zona, id])
  if (cidades.length === 0) {
    return (
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Quem mora aqui</p>
        <p className="lb-field__hint">Crie uma cidade com zonas na População para as casas ganharem moradores.</p>
        <LinkDoLivro rotulo="Abrir na População" aoClicar={irParaOMestre('populacao')} />
      </div>
    )
  }
  const escolher = (zonaId: string): void => {
    const nova = cidades.flatMap((c) => c.zonas).find((z) => z.id === zonaId)
    mudarQuemMora(id, nova === undefined ? null : { zona: nova.id, porCasa: porCasaDaZona(nova) })
  }
  // Num mapa do Construtor, mais ou menos gente por casa não troca ninguém de casa.
  const mudarPorCasa = (porCasa: number, juntar: string): void => {
    if (cidadeDoMapa?.construtor !== undefined) fazerNoConstrutor({ tipo: 'mudarGente', id, partes: { porCasa: [porCasa, porCasa] } }, { juntar })
    else if (zona !== undefined) mudarQuemMora(id, { zona: zona.id, porCasa }, juntar)
  }
  return (
    <>
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-cidade-zona">Quem mora aqui</label>
        <select id="lb-cidade-zona" className="lb-input" aria-describedby="lb-cidade-zona-dica" value={zona?.id ?? ''} onChange={(evento) => escolher(evento.target.value)}>
          <option value="">Ninguém</option>
          {cidades.map(({ cidade, zonas }) => (
            <optgroup key={cidade.id} label={cidade.nome}>
              {zonas.map((z) => <option key={z.id} value={z.id}>{nomeDaZona(z.nome, z.padrao)}</option>)}
            </optgroup>
          ))}
        </select>
        <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-zona-dica">
          {zona === undefined ? 'As zonas são da População. Só você vê quem mora em cada casa' : vazias === 0 ? 'Clique numa casa para ver a família dela. Só você vê' : `${contarCasas(vazias)} sem ninguém: a zona só tem ${zona.moradores.toLocaleString('pt-BR')} moradores`}
        </p>
      </div>
      {zona !== undefined && quemMora !== undefined && (
        <Regua key={`por-casa-${id}-${zona.id}`} id="lb-cidade-por-casa" rotulo="Por casa" limites={LIMITES} passo={1} dizer={contarPessoas} valor={quantosPorCasa ?? quemMora.porCasa} aoMudar={mudarPorCasa} />
      )}
    </>
  )
}
