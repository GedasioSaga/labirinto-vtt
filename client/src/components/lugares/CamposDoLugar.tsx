import { corDaTinta, TINTAS_DA_INDUSTRIA } from '../../regras/dieselpunk/cores'
import { corDoPano, TINTAS_DO_LUGAR } from '../../regras/lugares/cores'
import { CORES_DO_LUGAR, ehCena, ehDoFrostpunk, temEstado, type EntradaDoLugar, type EscolhasDoLugar, type GenteDoLugar, type TamanhoDoLugar, type TipoDeLugar } from '../../types/mapa/lugares'
import { emQuadrados, Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { EscolhasDaIndustria, HORAS, NOME_DA_HORA, NOME_DO_ESTADO } from './EscolhasDaIndustria'
import { EscolhasDoFrostpunk, NOME_DA_NEVE, NOME_DO_ESTADO_NO_FRIO } from './EscolhasDoFrostpunk'
import { AO_LADO_DA_COR, O_QUE_TRAZ, temaDoTipo } from './temas'

/** AS ESCOLHAS DE UM LUGAR PRONTO, as mesmas antes de pôr e no cartão do lugar que já está no mapa: tamanho, cor, entrada, gente e o que cada tema tem. */

const TAMANHOS: readonly { readonly id: TamanhoDoLugar; readonly nome: string }[] = [{ id: 'pequeno', nome: 'Pequeno' }, { id: 'medio', nome: 'Médio' }, { id: 'grande', nome: 'Grande' }]
const ENTRADAS: readonly { readonly id: EntradaDoLugar; readonly nome: string }[] = [{ id: 0, nome: 'Embaixo' }, { id: 1, nome: 'À esquerda' }, { id: 2, nome: 'Em cima' }, { id: 3, nome: 'À direita' }]
const GENTES: readonly { readonly id: GenteDoLugar; readonly nome: string }[] = [{ id: 'nenhuma', nome: 'Ninguém' }, { id: 'pouca', nome: 'Pouca' }, { id: 'media', nome: 'Média' }, { id: 'cheia', nome: 'Cheio' }]
const GENTE_NA_FRASE: Readonly<Record<GenteDoLugar, string>> = { nenhuma: 'sem gente', pouca: 'pouca gente', media: 'gente média', cheia: 'cheio de gente' }

const tintasDoTipo = (tipo: TipoDeLugar): Readonly<Record<EscolhasDoLugar['cor'], { readonly nome: string }>> => (temEstado(tipo) ? TINTAS_DA_INDUSTRIA : TINTAS_DO_LUGAR)
const nomeEntre = <T,>(opcoes: readonly { readonly id: T; readonly nome: string }[], id: T): string => opcoes.find((o) => o.id === id)?.nome ?? ''

/** As escolhas dadas, numa linha só e em minúsculas: "médio, vinho, entrada embaixo, gente média". */
export function escolhasNaFrase(tipo: TipoDeLugar, escolhas: Partial<EscolhasDoLugar>): string {
  if (ehCena(tipo)) return NOME_DA_HORA[escolhas.hora ?? 'dia'].toLocaleLowerCase('pt-BR')
  const { tamanho, cor, entrada, gente, estado, neve, hora } = escolhas
  return [
    ...(tamanho === undefined ? [] : [nomeEntre(TAMANHOS, tamanho)]),
    ...(cor === undefined ? [] : [tintasDoTipo(tipo)[cor].nome]),
    ...(entrada === undefined ? [] : [`entrada ${nomeEntre(ENTRADAS, entrada)}`]),
    ...(gente === undefined ? [] : [GENTE_NA_FRASE[gente]]),
    ...(estado === undefined ? [] : [(ehDoFrostpunk(tipo) ? NOME_DO_ESTADO_NO_FRIO : NOME_DO_ESTADO)[estado]]),
    ...(neve === undefined ? [] : [neve === 'nenhuma' ? 'sem neve' : `neve ${NOME_DA_NEVE[neve]}`]),
    ...(hora === undefined ? [] : [NOME_DA_HORA[hora]]),
    // A régua no automático chega aqui sem número, mas chega.
    ...('chamines' in escolhas ? [escolhas.chamines === undefined ? 'chaminés no automático' : `${escolhas.chamines} ${escolhas.chamines === 1 ? 'chaminé' : 'chaminés'}`] : []),
    ...('calor' in escolhas ? [escolhas.calor === undefined ? 'calor no automático' : `calor até ${emQuadrados(escolhas.calor)}`] : []),
  ].join(', ').toLocaleLowerCase('pt-BR')
}

interface CamposDoLugarProps {
  readonly escolhas: EscolhasDoLugar
  readonly mudar: (muda: Partial<EscolhasDoLugar>) => void
  /** O lugar já está no mapa. */
  readonly jaPosto?: true
}

export function CamposDoLugar({ escolhas, mudar, jaPosto }: CamposDoLugarProps) {
  const tema = temaDoTipo(escolhas.tipo)
  // A cena pronta é feita à mão: dela só se troca a hora.
  if (ehCena(escolhas.tipo) || tema === 'cenas') {
    return (
      <>
        <Escolha rotulo="Hora" opcoes={HORAS} valor={escolhas.hora ?? 'dia'} aoEscolher={(hora) => mudar({ hora })} />
        {jaPosto !== true && ehCena(escolhas.tipo) && <p className="lb-field__hint">{O_QUE_TRAZ[escolhas.tipo]}</p>}
      </>
    )
  }
  const industria = temEstado(escolhas.tipo)
  const tintas = tintasDoTipo(escolhas.tipo)
  return (
    <>
      <Escolha rotulo="Tamanho" opcoes={TAMANHOS} valor={escolhas.tamanho} aoEscolher={(tamanho) => mudar({ tamanho })} />
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">
          Cor
          <output>{tintas[escolhas.cor].nome}</output>
        </p>
        <GrupoDeEscolha
          rotulo="Cor"
          className="lb-lugares__cores"
          opcaoClassName="lb-cidade-cor"
          opcoes={CORES_DO_LUGAR.map((cor) => ({ valor: cor, nome: tintas[cor].nome }))}
          valor={escolhas.cor}
          aoEscolher={(cor) => mudar({ cor })}
          desenhar={(cor) => <span className="lb-cidade-cor__tons"><span style={{ background: industria ? corDaTinta(cor) : corDoPano(cor) }} /><span style={{ background: AO_LADO_DA_COR[tema] }} /></span>}
        />
      </div>
      <Escolha rotulo="Entrada" opcoes={ENTRADAS} valor={escolhas.entrada} aoEscolher={(entrada) => mudar({ entrada })} />
      <Escolha rotulo={industria ? 'Gente de fundo' : 'Gente visitando'} opcoes={GENTES} valor={escolhas.gente} aoEscolher={(gente) => mudar({ gente })} />
      {tema === 'dieselpunk' && <EscolhasDaIndustria escolhas={escolhas} mudar={mudar} />}
      {tema === 'frostpunk' && <EscolhasDoFrostpunk escolhas={escolhas} mudar={mudar} jaPosto={jaPosto} />}
    </>
  )
}
