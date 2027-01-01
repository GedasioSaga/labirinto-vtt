/** QUEM MORA NO BAIRRO: de onde vem a gente, quantos por casa, no que trabalham, a que horas saem, a riqueza, o perigo e quem anda na rua. */
import { porCasaDaZona, zonasParaMorar } from '../../../regras/cidade/quemMora'
import { OFICIOS } from '../../../regras/construtor/catalogo'
import { fichaQueVale, ligacaoDoBairro, type Ligacao } from '../../../regras/construtor/genteDoMapa'
import { areaDasRuas } from '../../../regras/construtor/genteNaRua'
import type { FichaDaGente, Zona } from '../../../regras/construtor/tipos'
import { useAdventureStore } from '../../../stores/adventureStore'
import { fazerNoConstrutor } from '../../../stores/construtor/fazerNoConstrutor'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { PADROES_DA_ZONA } from '../../../types/mapa/epoca'
import { USOS_DA_ZONA } from '../../../types/populacao'
import { Escolha } from '../../cidade/Escolha'
import { nomeDaZona } from '../../gente/rotulosDaZona'
import { LinkDoLivro } from '../../livro/LinkDoLivro'
import { NOME_DO_PADRAO, NOME_DO_USO } from '../../populacao/rotulosDaPopulacao'
import { Botao, Contador, Lista, Medida, Secao, emPalavras, porCento } from '../pecas'
import { useCidadesDaPopulacao, useConta } from '../useOlhar'
import './gente.css'

const POR_CASA: readonly [number, number] = [0, 30]
const PESO: readonly [number, number] = [0, 10]
const PESO_NOVO = 3
const DESVIO: readonly [number, number] = [-4, 6]
const NA_RUA: readonly [number, number] = [0, 200]
const emDesvio = (v: number): string => (v === 0 ? 'na hora do ofício' : `${Math.abs(v)} ${Math.abs(v) === 1 ? 'hora' : 'horas'} mais ${v < 0 ? 'cedo' : 'tarde'}`)
export const RIQUEZA_EM_PALAVRAS = emPalavras('pobre', 'comum', 'rico', [0.3, 0.7])
export const PERIGO_EM_PALAVRAS = emPalavras('seguro', 'comum', 'perigoso', [0.3, 0.6])
const nomeComum = (oficio: string): string => OFICIOS[oficio]?.nome[0] ?? oficio
const SO_DESTE_MAPA = ''

type Mudar = (partes: Partial<FichaDaGente> | null, juntar?: string) => void

export function QuemMoraNoBairro({ zona: z }: { readonly zona: Zona }) {
  const map = useMapStore((s) => s.map)
  const cidades = useCidadesDaPopulacao()
  const conta = useConta()?.porZona.find(([id]) => id === z.id)
  const de = { map, cidades }
  const ligacao = ligacaoDoBairro(de, z.id)
  const gente = fichaQueVale(de, z)
  const [menos, mais] = gente.porCasa
  const mudar: Mudar = (partes, juntar) => fazerNoConstrutor({ tipo: 'mudarGente', id: z.id, partes }, { juntar })
  const [, casas = 0, moradores = 0] = conta ?? []
  return (
    <Secao titulo="Quem mora aqui">
      {casas > 0 && <p className="lb-ctr-nota">{`${moradores.toLocaleString('pt-BR')} ${moradores === 1 ? 'morador' : 'moradores'}, ${(moradores / casas).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por casa.`}</p>}
      {z.p !== undefined && <DeQueZona bairro={z.id} ligacao={ligacao} />}
      <Contador rotulo="Por casa, no mínimo" valor={menos} limites={POR_CASA} aoMudar={(v) => mudar({ porCasa: [v, Math.max(v, mais)] })} />
      <Contador rotulo="Por casa, no máximo" valor={mais} limites={POR_CASA} aoMudar={(v) => mudar({ porCasa: [Math.min(v, menos), v] })} />
      {ligacao === null ? <NoQueTrabalham oficios={gente.oficios} mudar={mudar} /> : <DaZona ligacao={ligacao} />}
      <Medida rotulo="A que horas saem" limites={DESVIO} passo={1} valor={gente.sai} dizer={emDesvio} aoMudar={(sai, juntar) => mudar({ sai }, juntar)} />
      <Medida rotulo="A que horas voltam" limites={DESVIO} passo={1} valor={gente.volta} dizer={emDesvio} aoMudar={(volta, juntar) => mudar({ volta }, juntar)} />
      {ligacao === null && <Medida rotulo="Riqueza" limites={[0, 1]} passo={0.05} valor={gente.riqueza} dizer={RIQUEZA_EM_PALAVRAS} aoMudar={(riqueza, juntar) => mudar({ riqueza }, juntar)} />}
      <Medida rotulo="Perigo" limites={[0, 1]} passo={0.05} valor={gente.perigo} dizer={PERIGO_EM_PALAVRAS} aoMudar={(perigo, juntar) => mudar({ perigo }, juntar)} />
      {z.p !== undefined && <Medida rotulo="Gente andando na rua" limites={NA_RUA} passo={5} valor={areaDasRuas(map, z.id)?.quantidade ?? 0} dizer={(v) => (v === 0 ? 'ninguém' : `até ${v}`)} aoMudar={(quanta, juntar) => fazerNoConstrutor({ tipo: 'genteNaRua', id: z.id, quanta }, { juntar })} />}
      {z.gente !== undefined && <div className="lb-ctr-linha"><Botao ic="refaz" texto="Voltar à gente de costume" titulo="A gente que este tipo de bairro tem de fábrica" ao={() => mudar(null)} /></div>}
    </Secao>
  )
}

/** De que zona da População a gente vem. Sem zona, ela é só deste mapa. */
function DeQueZona({ bairro, ligacao }: { readonly bairro: number; readonly ligacao: Ligacao | null }) {
  const cidades = zonasParaMorar({ sessao: 1, cidades: [...useCidadesDaPopulacao()] })
  if (cidades.length === 0) return null
  const zonas = cidades.flatMap((c) => c.zonas.map((zona) => ({ zona, nome: cidades.length === 1 ? nomeDaZona(zona.nome, zona.padrao) : `${c.cidade.nome}: ${nomeDaZona(zona.nome, zona.padrao)}` })))
  return (
    <>
      <Lista rotulo="De onde vem" valor={ligacao?.zona.id ?? SO_DESTE_MAPA} opcoes={[[SO_DESTE_MAPA, 'Só deste mapa'], ...zonas.map(({ zona, nome }) => [zona.id, nome] as const)]} // as const: o par é o valor e o nome
        aoEscolher={(id) => {
          const nova = zonas.find((v) => v.zona.id === id)?.zona
          fazerNoConstrutor({ tipo: 'ligarAZona', id: bairro, zona: nova?.id ?? null, porCasa: nova === undefined ? 1 : porCasaDaZona(nova) })
        }} />
      <p className="lb-ctr-nota">{ligacao === null ? 'Escolha uma zona da População para estas casas serem de gente dela. Trocar muda quem mora aqui.' : 'São as mesmas pessoas da página População: o que você mudar numa aparece na outra.'}</p>
    </>
  )
}

/** No bairro ligado, o trabalho e a riqueza são da zona inteira. */
function DaZona({ ligacao: { cidade, zona } }: { readonly ligacao: Ligacao }) {
  const { editarZona } = useAdventureStore.getState()
  return (
    <>
      <Lista rotulo="No que trabalham" valor={zona.uso} opcoes={USOS_DA_ZONA.map((uso) => [uso, NOME_DO_USO[uso]] as const)} aoEscolher={(uso) => editarZona(cidade.id, zona.id, { uso })} />{/* as const: o par é o valor e o nome */}
      <Escolha rotulo="Riqueza" opcoes={PADROES_DA_ZONA.map((id) => ({ id, nome: NOME_DO_PADRAO[id] }))} valor={zona.padrao} aoEscolher={(padrao) => editarZona(cidade.id, zona.id, { padrao })} />
      <p className="lb-ctr-nota">O trabalho e a riqueza valem na zona inteira.</p>
      <LinkDoLivro rotulo="Abrir na População" aoClicar={() => useLivroDoMestreStore.getState().abrirZonaNaPopulacao(zona.id)} />
    </>
  )
}

function NoQueTrabalham({ oficios, mudar }: { readonly oficios: FichaDaGente['oficios']; readonly mudar: Mudar }) {
  const pesos = Object.entries(oficios).sort((a, b) => b[1] - a[1] || nomeComum(a[0]).localeCompare(nomeComum(b[0]), 'pt'))
  const total = pesos.reduce((soma, [, p]) => soma + p, 0)
  const outros = Object.keys(OFICIOS).filter((o) => !(o in oficios)).map((o) => [o, nomeComum(o)] as const).sort((a, b) => a[1].localeCompare(b[1], 'pt')) // as const: o par é o valor e o nome
  const trocar = (oficio: string, peso: number, juntar?: string): void => {
    const { [oficio]: _antes, ...resto } = oficios
    mudar({ oficios: peso === 0 ? resto : { ...oficios, [oficio]: peso } }, juntar)
  }
  return (
    <div className="lb-field">
      <p className="lb-label">No que trabalham</p>
      <div className="lb-ctr-oficios">
        {pesos.map(([o, peso]) => <Medida key={o} rotulo={nomeComum(o)} limites={PESO} passo={1} valor={peso} dizer={(v) => porCento(v / Math.max(1, total - peso + v))} aoMudar={(v, juntar) => trocar(o, v, juntar)} />)}
      </div>
      <Lista rotulo="Pôr outro ofício" valor="" opcoes={[['', 'Escolher'], ...outros]} aoEscolher={(o) => {
        if (o !== '') trocar(o, PESO_NOVO)
      }} />
    </div>
  )
}
