/**
 * OS BAIRROS DESTA CENA na aba População: cada bairro da cidade do mapa aberto, com as casas, quem mora em cada uma, a riqueza e o perigo.
 * É a mesma conta da ficha do Construtor (`regras/construtor/genteDoMapa.ts`): o que muda num lugar aparece no outro. Só lê; mudar é no mapa.
 */
import { useMemo, useState } from 'react'
import { tituloDaZona, ZONAS } from '../../regras/construtor/catalogo'
import { chaveDoMorador, nomeDoOficio, type Morador } from '../../regras/construtor/gente'
import { fichaQueVale, ligacaoDoBairro, quemMora } from '../../regras/construtor/genteDoMapa'
import type { Olhar } from '../../regras/construtor/olhar'
import type { Casa, Escolhido, Zona } from '../../regras/construtor/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { useMapStore } from '../../stores/mapStore'
import { pegarACidade } from '../../stores/pegarACidade'
import { PERIGO_EM_PALAVRAS, RIQUEZA_EM_PALAVRAS } from '../construtor/gente/QuemMoraNoBairro'
import { useCidadeAberta, useCidadesDaPopulacao, useConta, useOlhar } from '../construtor/useOlhar'
import { nomeDaZona } from '../gente/rotulosDaZona'
import { Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'
import { ChevronDownIcon } from '../icons'
import './bairros.css'
import { quantos } from './rotulosDaPopulacao'

/** Quantas pessoas a lista mostra de cada vez: um bairro tem milhares. */
const POR_VEZ = 60

/** Pega a Cidade, escolhe o que foi clicado e leva a vista até lá. */
function verNoMapa(olhar: Olhar, item: Escolhido): void {
  const { cidade, grid } = useMapStore.getState().map
  const grade = cidade?.grade ?? grid
  const casa = item.tabela === 'casas' ? olhar.pega('casas', item.id) : null
  const caixa = casa === null ? olhar.caixaDe([item]) : ([casa.x, casa.y, casa.x, casa.y] as const) // as const: os quatro lados da caixa
  pegarACidade()
  useConstrutorStore.getState().escolher([item])
  if (caixa !== null) useAdventureStore.getState().goToPoint(null, { x: ((caixa[0] + caixa[2]) / 2) * grade, y: ((caixa[1] + caixa[3]) / 2) * grade })
}

export default function BairrosDaCena() {
  useCidadeAberta()
  const olhar = useOlhar()
  const conta = useConta()
  const [aberto, setAberto] = useState<number | null>(null)
  if (olhar === null || conta === null) return <Nota>Lendo a cidade deste mapa.</Nota>
  const { zonas } = olhar.dados.tabelas
  const comCasa = conta.porZona.filter(([, casas]) => casas > 0).flatMap(([id, casas, pessoas]) => {
    const zona = zonas.find((z) => z.id === id)
    return zona === undefined ? [] : [{ zona, casas, pessoas }]
  })
  if (comCasa.length === 0) return <Nota>Os bairros deste mapa ainda não têm casas.</Nota>
  return (
    <>
      <Nota>Para mudar alguém, clique em Ver no mapa e abra a casa da pessoa.</Nota>
      <ul className="pop-zonas" aria-label="Bairros desta cena">
        {comCasa.map(({ zona, casas, pessoas }) => <Bairro key={zona.id} olhar={olhar} zona={zona} casas={casas} pessoas={pessoas} aberto={aberto === zona.id} aoAbrir={() => setAberto(aberto === zona.id ? null : zona.id)} />)}
      </ul>
    </>
  )
}

function Bairro({ olhar, zona, casas, pessoas, aberto, aoAbrir }: { readonly olhar: Olhar; readonly zona: Zona; readonly casas: number; readonly pessoas: number; readonly aberto: boolean; readonly aoAbrir: () => void }) {
  const de = { map: useMapStore((s) => s.map), cidades: useCidadesDaPopulacao() }
  const { riqueza, perigo } = fichaQueVale(de, zona)
  const ligacao = ligacaoDoBairro(de, zona.id)
  const corpo = `bairro-da-cena-${zona.id}`
  return (
    <li className="pop-zona">
      <button type="button" className="pop-zona__cab" aria-expanded={aberto} aria-controls={corpo} onClick={aoAbrir}>
        <span className="pop-bairro__ponto" style={{ background: ZONAS[zona.tipo].cor }} />
        <span className="pop-zona__txt">
          <b>{tituloDaZona(zona)}</b>
          <small className="pop-moradia__estado">{`${quantos(casas, 'casa', 'casas')}, ${RIQUEZA_EM_PALAVRAS(riqueza)} e ${PERIGO_EM_PALAVRAS(perigo)}`}</small>
        </span>
        <span className="pop-zona__num">{pessoas.toLocaleString('pt-BR')}<small>{pessoas === 1 ? 'pessoa' : 'pessoas'}</small></span>
        <span className="pop-zona__seta"><ChevronDownIcon /></span>
      </button>
      {aberto && (
        <div className="pop-zona__corpo" id={corpo}>
          {ligacao !== null && <p className="gr-nota">{`As mesmas pessoas de ${nomeDaZona(ligacao.zona.nome, ligacao.zona.padrao)}, na lista das zonas.`}</p>}
          <Botao variante="latao" tamanho="p" onClick={() => verNoMapa(olhar, { tabela: 'zonas', id: zona.id })}>Ver no mapa</Botao>
          <Pessoas olhar={olhar} bairro={zona.id} />
        </div>
      )}
    </li>
  )
}

function Pessoas({ olhar, bairro }: { readonly olhar: Olhar; readonly bairro: number }) {
  const map = useMapStore((s) => s.map)
  const cidades = useCidadesDaPopulacao()
  const [ate, setAte] = useState(POR_VEZ)
  // Só as casas que enchem a lista de agora: contar o bairro inteiro é do worker.
  const { gente, temMais } = useMemo(() => {
    const achadas: { readonly casa: Casa; readonly pessoa: Morador }[] = []
    for (const casa of olhar.dados.tabelas.casas) {
      if (casa.zona !== bairro) continue
      for (const pessoa of quemMora(olhar, { map, cidades }, casa)) achadas.push({ casa, pessoa })
      if (achadas.length > ate) break
    }
    return { gente: achadas.slice(0, ate), temMais: achadas.length > ate }
  }, [olhar, map, cidades, bairro, ate])
  return (
    <>
      <ul className="pop-pessoas" aria-label="Quem mora aqui">
        {gente.map(({ casa, pessoa }) => (
          <li key={`${casa.id}-${chaveDoMorador(pessoa)}`} className="pop-sala pop-bairro__pessoa">
            <span className="pop-sala__nome">{pessoa.nome}<small>{`${nomeDoOficio(pessoa)}, ${pessoa.idade} anos`}</small></span>
            <Botao variante="fantasma" tamanho="p" aria-label={`Ver a casa de ${pessoa.nome}`} onClick={() => verNoMapa(olhar, { tabela: 'casas', id: casa.id })}>Ver a casa</Botao>
          </li>
        ))}
      </ul>
      {temMais && <Botao variante="fantasma" tamanho="p" onClick={() => setAte(ate + POR_VEZ)}>{`Mostrar mais ${POR_VEZ}`}</Botao>}
    </>
  )
}
