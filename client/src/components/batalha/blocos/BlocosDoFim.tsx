import { ATRIBUTOS_DA_REACAO_MAX, CD_MAX, type MecanicaV1, type ReacaoDaMecanica } from '../../../lib/batalha/mecanica/modelo'
import { frasesDaReacao, type FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import { Bloco, CampoInteiro, Escolha, Marcar, type BlocosProps, type Opcao } from './controles'

/** O bloco da reação (quando a técnica vai no lugar dela), que a linha Acerto do editor mostra como "Defesa". */

type TipoDaDefesa = ReacaoDaMecanica['defesa']['tipo']

const DEFESAS: readonly Opcao<TipoDaDefesa>[] = [
  { valor: 'anula', rotulo: 'Anula' },
  { valor: 'fica', rotulo: 'Fica com %' },
  { valor: 'rola', rotulo: 'Rola o d20' },
  { valor: 'nenhuma', rotulo: 'Toma inteiro' },
]

/** O total do d20 que anula, de partida (o do Aparar, H20). */
const ANULA_DE_PARTIDA = 15
/** A parte do dano que fica, de partida (o Bloqueio, H19). */
const PORCENTO_DE_PARTIDA = 50

function defesaNova(tipo: TipoDaDefesa, ficha: FichaDaPrevia): ReacaoDaMecanica['defesa'] {
  if (tipo === 'fica') return { tipo, porcento: PORCENTO_DE_PARTIDA }
  if (tipo !== 'rola') return { tipo }
  const primeiro = ficha.sistema.atributos.at(0)
  return { tipo, atributos: primeiro === undefined ? [] : [primeiro.id], anulaCom: ANULA_DE_PARTIDA }
}

/**
 * L3 (uma coisa, um lugar): o "Devolve em quem atacou" de antes da linha Reação vai para a peça Devolve o golpe, que lê
 * igual (sem duas saídas, o que ficou ÷ N, sem atributo). Já com a peça, o de antes só sai (a técnica não aceita os dois).
 */
function comODevolveNaPeca(mecanica: MecanicaV1): MecanicaV1 {
  const reacao = mecanica.reacao
  if (reacao?.devolve === undefined) return mecanica
  const { devolve, ...semDevolve } = reacao
  const pecas = mecanica.pecas ?? []
  if (pecas.some((peca) => peca.tipo === 'devolve')) return { ...mecanica, reacao: semDevolve }
  return { ...mecanica, reacao: semDevolve, pecas: [...pecas, { tipo: 'devolve', escolha: false, divide: devolve.divididoPor, soma: '' }] }
}

export function BlocoDaReacao({ mecanica, ficha, onChange }: Pick<BlocosProps, 'mecanica' | 'ficha' | 'onChange'>) {
  const { reacao } = mecanica
  if (reacao === undefined) return null
  const { defesa } = reacao
  const trocar = (nova: ReacaoDaMecanica) => onChange({ ...mecanica, reacao: nova })
  const rola = defesa.tipo === 'rola'
  const soNoDado = rola ? 'Na reação que rola o dado, o d20 decide: anula ou toma inteiro.' : null
  const contra = reacao.valeContra ?? []
  const trocarContra = (tipo: 'overload' | 'surpresa', sim: boolean) => {
    const { valeContra: _antes, ...resto } = reacao
    const novos = sim ? [...contra.filter((item) => item !== tipo), tipo] : contra.filter((item) => item !== tipo)
    trocar(novos.length === 0 ? resto : { ...resto, valeContra: novos })
  }
  const trocarAtributo = (id: string, sim: boolean) => {
    if (defesa.tipo !== 'rola') return
    const atributos = sim ? [...defesa.atributos.filter((atual) => atual !== id), id] : defesa.atributos.filter((atual) => atual !== id)
    trocar({ ...reacao, defesa: { ...defesa, atributos } })
  }
  return (
    <Bloco numero={8} titulo="Reação" frase={frasesDaReacao(mecanica, ficha).join(' ')} abertoAoMontar>
      <Escolha
        legenda="Defesa"
        opcoes={DEFESAS}
        valor={defesa.tipo}
        onChange={(tipo) => {
          const { devolve: _devolve, curaDoQueChegava: _cura, ...semExtras } = reacao
          // A que rola não devolve nem cura (o motor ainda não faz): os dois saem junto.
          trocar({ ...(tipo === 'rola' ? semExtras : reacao), defesa: defesaNova(tipo, ficha) })
        }}
      />
      {defesa.tipo === 'fica' && (
        <div className="lb-mec__linha">
          <CampoInteiro rotulo="Toma só" valor={defesa.porcento} minimo={1} maximo={99} depois="% do dano" onChange={(porcento) => trocar({ ...reacao, defesa: { ...defesa, porcento } })} />
        </div>
      )}
      {defesa.tipo === 'rola' && (
        <>
          <fieldset className="lb-mec__escolha">
            <legend className="lb-mec__legenda">d20 + o maior modificador entre</legend>
            {ficha.sistema.atributos.map((atributo) => (
              <Marcar
                key={atributo.id}
                rotulo={atributo.nome}
                marcado={defesa.atributos.includes(atributo.id)}
                bloqueio={!defesa.atributos.includes(atributo.id) && defesa.atributos.length >= ATRIBUTOS_DA_REACAO_MAX ? `Até ${ATRIBUTOS_DA_REACAO_MAX} atributos.` : null}
                onChange={(sim) => trocarAtributo(atributo.id, sim)}
              />
            ))}
          </fieldset>
          <div className="lb-mec__linha">
            <CampoInteiro rotulo="Anula com" valor={defesa.anulaCom} minimo={1} maximo={CD_MAX} depois="ou mais" onChange={(anulaCom) => trocar({ ...reacao, defesa: { ...defesa, anulaCom } })} />
          </div>
        </>
      )}
      {reacao.devolve !== undefined && (
        <div className="lb-mec__linha">
          <p className="lb-field__hint">
            Devolve em quem atacou o que ficou{reacao.devolve.divididoPor === 1 ? '' : ` ÷ ${reacao.devolve.divididoPor}`}, sem reação dele (o jeito de antes). O que volta agora mora na peça Devolve o golpe.
          </p>
          <button type="button" className="lb-btn" onClick={() => onChange(comODevolveNaPeca(mecanica))}>
            Passar para a peça
          </button>
        </div>
      )}
      <Marcar
        rotulo="Parte do dano que chegava vira vida"
        marcado={reacao.curaDoQueChegava !== undefined}
        bloqueio={reacao.curaDoQueChegava === undefined ? soNoDado : null}
        onChange={(sim) => {
          const { curaDoQueChegava: _antes, ...resto } = reacao
          trocar(sim ? { ...resto, curaDoQueChegava: PORCENTO_DE_PARTIDA } : resto)
        }}
      />
      {reacao.curaDoQueChegava !== undefined && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <CampoInteiro rotulo="Cura" valor={reacao.curaDoQueChegava} minimo={1} maximo={100} depois="% do que chegava" onChange={(curaDoQueChegava) => trocar({ ...reacao, curaDoQueChegava })} />
        </div>
      )}
      <Marcar rotulo="Vale também contra Overload" marcado={contra.includes('overload')} onChange={(sim) => trocarContra('overload', sim)} />
      <Marcar rotulo="Vale também contra Surpresa" marcado={contra.includes('surpresa')} onChange={(sim) => trocarContra('surpresa', sim)} />
      <Marcar
        rotulo="Só o mestre usa"
        marcado={reacao.soOMestre === true}
        onChange={(sim) => {
          const { soOMestre: _antes, ...resto } = reacao
          trocar(sim ? { ...resto, soOMestre: true } : resto)
        }}
      />
      <p className="lb-field__hint">Escolhida antes do d20; depois do dado não troca. Atordoado e Paralisado não reagem, nem com técnica.</p>
    </Bloco>
  )
}

