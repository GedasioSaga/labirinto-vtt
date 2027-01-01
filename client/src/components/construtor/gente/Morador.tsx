/** UM MORADOR NA FICHA DA CASA: fechado, o nome e o que ele faz; aberto, o dia dele e tudo o que dá para mudar. */
import { useId, useState } from 'react'
import { OFICIOS } from '../../../regras/construtor/catalogo'
import { chaveDoMorador, CRIANCA, nomeDoOficio, outroNome, rotina, type Morador } from '../../../regras/construtor/gente'
import type { PartesDaPessoa } from '../../../regras/construtor/gestosDaGente'
import { numeroNoCenso, type Ligacao } from '../../../regras/construtor/genteDoMapa'
import type { Olhar } from '../../../regras/construtor/olhar'
import type { Casa } from '../../../regras/construtor/tipos'
import { censoDaPessoa, fichaDaPessoa } from '../../../regras/cidade/quemMora'
import { pessoaDoCenso } from '../../../regras/populacao/censo'
import { fazerNoConstrutor } from '../../../stores/construtor/fazerNoConstrutor'
import { mudarQuemMora } from '../../../stores/construtor/genteDaTela'
import { useMaoDoConstrutor } from '../../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../../stores/mapStore'
import { LETRAS_DA_PESSOA } from '../../../types/populacao'
import { acharNaRua, porNaRua } from '../../cidade/porNaRua'
import { Botao, Contador, Icone, Lista, Nome } from '../pecas'

const IDADE: readonly [number, number] = [0, 120]
/** Quem volta de madrugada passa das 24h: 29 são as 5h do dia seguinte. */
const [SAI_ATE, VOLTA_ATE] = [23, 29]
const emHoras = (v: number): string => `${((v % 24) + 24) % 24}h`
const OUTRO = 'outro'

function oficiosNaLista(ela: boolean): readonly (readonly [string, string])[] {
  const nomes = Object.entries(OFICIOS).flatMap(([id, o]): (readonly [string, string])[] => (o === undefined ? [] : [[id, o.nome[ela ? 1 : 0]]]))
  return [[CRIANCA, 'criança'], ...nomes.sort((a, b) => a[1].localeCompare(b[1], 'pt'))]
}

/** Um ofício da lista, ou o que ele escrever. */
function Oficio({ pessoa: p, parado, aoMudar }: { readonly pessoa: Morador; readonly parado: boolean; readonly aoMudar: (oficio: string) => void }) {
  const [escrevendo, setEscrevendo] = useState(false)
  const lista = oficiosNaLista(p.ela)
  const daLista = lista.some(([id]) => id === p.oficio)
  return (
    <>
      <Lista rotulo="Ofício" parado={parado} valor={escrevendo || !daLista ? OUTRO : p.oficio} opcoes={[...lista, [OUTRO, 'Outro, que eu escrevo']]} aoEscolher={(id) => {
        setEscrevendo(id === OUTRO)
        if (id !== OUTRO) aoMudar(id)
      }} />
      {(escrevendo || !daLista) && <Nome rotulo="Qual ofício" valor={daLista ? '' : p.oficio} maior={LETRAS_DA_PESSOA.oficio} aoMudar={(oficio) => {
        setEscrevendo(false)
        aoMudar(oficio)
      }} />}
    </>
  )
}

function Anotacoes({ valor, aoMudar }: { readonly valor: string; readonly aoMudar: (nota: string) => void }) {
  const id = useId()
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>Suas anotações</label>
      <textarea key={valor} id={id} className="lb-ctr-campo lb-ctr-anotacoes" rows={2} defaultValue={valor} maxLength={LETRAS_DA_PESSOA.nota} placeholder="Só você lê" onBlur={(e) => {
        const nova = e.target.value.trim()
        if (nova !== valor) aoMudar(nova)
      }} />
    </div>
  )
}

interface DoMorador {
  readonly olhar: Olhar
  readonly casa: Casa
  readonly pessoa: Morador
  readonly ligacao: Ligacao | null
  readonly aberto: boolean
  readonly aoAbrir: () => void
}

export function LinhaDoMorador({ aberto, aoAbrir, ...resto }: DoMorador) {
  const { pessoa: p } = resto
  return (
    <li className="lb-ctr-morador">
      <button type="button" className="lb-ctr-morador__bt" aria-expanded={aberto} onClick={aoAbrir}>
        <b>{p.nome}</b>
        <small>{`${nomeDoOficio(p)}, ${p.idade === 1 ? '1 ano' : `${p.idade} anos`}`}</small>
        <Icone nome="desce" />
      </button>
      {aberto && <Aberto {...resto} />}
    </li>
  )
}

function Aberto({ olhar, casa, pessoa: p, ligacao }: Omit<DoMorador, 'aberto' | 'aoAbrir'>) {
  const parado = casa.trancada
  const chave = chaveDoMorador(p)
  const mudar = (partes: PartesDaPessoa): void => mudarQuemMora(casa, p, partes)
  return (
    <div className="lb-ctr-morador__corpo">
      <ol className="lb-ctr-rotina" aria-label={`O dia de ${p.nome}`}>
        {rotina(olhar, casa, p).map(([hora, frase]) => <li key={`${hora}-${frase}`}><b>{hora}</b><span>{frase}</span></li>)}
      </ol>
      <Nome rotulo="Nome" valor={p.nome} maior={LETRAS_DA_PESSOA.nome} aoMudar={(nome) => mudar({ nome: nome === '' ? null : nome })} />
      <div className="lb-ctr-linha"><Botao ic="refaz" texto="Trocar o nome" titulo="Sorteia outro nome" parado={parado} ao={() => mudar({ nome: outroNome(p, Math.random(), Math.random()) })} /></div>
      <Lista rotulo="Ele ou ela" parado={parado} opcoes={[['ela', 'Ela'], ['ele', 'Ele']]} valor={p.ela ? 'ela' : 'ele'} aoEscolher={(v) => mudar({ ela: v === 'ela' })} />
      <Contador rotulo="Idade" valor={p.idade} limites={IDADE} parado={parado} aoMudar={(idade) => mudar({ idade })} />
      <Oficio pessoa={p} parado={parado} aoMudar={(oficio) => mudar({ oficio: oficio === '' ? null : oficio })} />
      <Contador rotulo="Sai às" valor={p.sai} limites={[0, SAI_ATE]} dizer={emHoras} parado={parado} aoMudar={(sai) => mudar({ sai })} />
      <Contador rotulo="Volta às" valor={p.volta} limites={[0, VOLTA_ATE]} dizer={emHoras} parado={parado} aoMudar={(volta) => mudar({ volta })} />
      <Nome rotulo="Jeito" valor={p.jeito} maior={LETRAS_DA_PESSOA.traco} aoMudar={(jeito) => mudar({ jeito: jeito === '' ? null : jeito })} />
      <Anotacoes valor={p.nota ?? ''} aoMudar={(nota) => mudar({ nota: nota === '' ? null : nota })} />
      <div className="lb-ctr-linha">
        {ligacao !== null && <NaRua casa={casa} pessoa={p} ligacao={ligacao} />}
        <Botao ic="mover" texto="Levar para outra casa" parado={parado} ao={() => useMaoDoConstrutor.getState().pedir({ tipo: 'levarMorador', casa: casa.id, chave })} />
        <Botao ic="apagar" texto="Tirar daqui" perigo parado={parado} ao={() => fazerNoConstrutor({ tipo: 'tirarMorador', casa: casa.id, chave })} />
      </div>
    </div>
  )
}

/** A pessoa da População vira uma ficha diante da porta, ou a tela vai até a que ela já é. */
function NaRua({ casa, pessoa, ligacao: { cidade, zona } }: { readonly casa: Casa; readonly pessoa: Morador; readonly ligacao: Ligacao }) {
  const tokens = useMapStore((s) => s.map.tokens)
  const n = numeroNoCenso(chaveDoMorador(pessoa))
  if (n === null) return null
  const p = { ...pessoaDoCenso(cidade, zona, n), oficio: nomeDoOficio(pessoa) }
  return fichaDaPessoa(tokens, censoDaPessoa(cidade, p)) === undefined
    ? <Botao ic="ruas" texto="Pôr na rua" titulo="Vira uma ficha diante da casa. Os jogadores veem a ficha, sem o nome" ao={() => porNaRua(casa, cidade, zona, p)} />
    : <Botao ic="ruas" texto="Achar no mapa" ao={() => acharNaRua(cidade, p)} />
}
