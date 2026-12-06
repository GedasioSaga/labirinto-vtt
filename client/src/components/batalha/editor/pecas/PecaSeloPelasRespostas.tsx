import { NOME_DO_SELO_MAX } from '../../../../lib/batalha/combate'
import { FORMULA_DA_PECA_MAX, GOLPES_DO_ATACAR_REFORCADO_MAX, TURNOS_DO_SELO_PERGUNTADO_MAX, type CondicaoDaPeca, type PecaSeloPelasRespostas as Peca } from '../../../../lib/batalha/mecanica/pecas'
import { Caixa, EscolherCondicao, Frase, Nota, Numero, Segmentos, Texto, TextoCurto } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import { ATRIBUTOS_DAS_PECAS } from './vocabulario'

const NATUREZAS = [
  { valor: 'buff', rotulo: 'Positiva' },
  { valor: 'debuff', rotulo: 'Negativa' },
] as const

/** O que a peça liga ao marcar a caixa (os números de partida que o dono ajusta). */
const ATRIBUTO_DE_PARTIDA: NonNullable<Peca['atributo']> = { opcoes: ['forca', 'agilidade'], formula: 'Espírito * 0,2' }
const CONDICAO_DO_ATACAR: CondicaoDaPeca = { nome: 'Queimando', turnos: 1 }
const REFORCO_DE_PARTIDA: NonNullable<Peca['reforcaOAtacar']> = { golpes: 3, formula: 'Espírito * 0,3', condicao: CONDICAO_DO_ATACAR }

/** A peça sem a chave opcional (a caixa desmarcada tira a chave, uma coisa, um lugar). */
function sem<K extends 'atributo' | 'soNosAliados' | 'reforcaOAtacar'>(peca: Peca, chave: K): Omit<Peca, K> {
  const { [chave]: _fora, ...resto } = peca
  return resto
}

/**
 * SELO PELAS RESPOSTAS (migração das habilidades, docs/design/migracao-habilidades/PLANO.md, P5): ao usar, a batalha pergunta
 * quantos turnos e, se quiser, qual atributo ganha; o selo sai com isso. Opcional: só nos aliados (o dano nos outros) e o
 * Atacar do dono reforçado enquanto o selo está num aliado.
 */
export function PecaSeloPelasRespostas({ peca, aoMudar }: PropsDaPeca<'seloPelasRespostas'>) {
  const { atributo, reforcaOAtacar: reforco } = peca
  const alternarAtributo = (id: string, sim: boolean) => {
    if (atributo === undefined) return
    const opcoes = sim ? [...atributo.opcoes, id] : atributo.opcoes.filter((outro) => outro !== id)
    if (opcoes.length > 0) aoMudar({ ...peca, atributo: { ...atributo, opcoes } })
  }
  return (
    <>
      <Frase>
        <Texto>O selo</Texto>
        <TextoCurto rotulo="Nome do selo" valor={peca.nome} maximo={NOME_DO_SELO_MAX} placeholder="Bênção" onChange={(nome) => aoMudar({ ...peca, nome })} />
        <Segmentos rotulo="O selo é" valor={peca.natureza} opcoes={NATUREZAS} onChange={(natureza) => aoMudar({ ...peca, natureza })} />
      </Frase>
      <Frase>
        <Texto>Pergunta quantos turnos, de</Texto>
        <Numero rotulo="Mínimo de turnos" valor={peca.turnos.minimo} minimo={1} maximo={peca.turnos.maximo} onChange={(minimo) => aoMudar({ ...peca, turnos: { ...peca.turnos, minimo } })} />
        <Texto>a</Texto>
        <Numero rotulo="Máximo de turnos" valor={peca.turnos.maximo} minimo={peca.turnos.minimo} maximo={TURNOS_DO_SELO_PERGUNTADO_MAX} onChange={(maximo) => aoMudar({ ...peca, turnos: { ...peca.turnos, maximo } })} />
      </Frase>
      <Caixa rotulo="Pergunta qual atributo ganha" marcado={atributo !== undefined} onChange={(sim) => aoMudar(sim ? { ...peca, atributo: ATRIBUTO_DE_PARTIDA } : sem(peca, 'atributo'))} />
      {atributo !== undefined && (
        <>
          <div className="lb-pc__campo" role="group" aria-label="Os atributos que entram na pergunta">
            {ATRIBUTOS_DAS_PECAS.map((opcao) => (
              <Caixa key={opcao.valor} rotulo={opcao.rotulo} marcado={atributo.opcoes.includes(opcao.valor)} onChange={(sim) => alternarAtributo(opcao.valor, sim)} />
            ))}
          </div>
          <Frase>
            <Texto>O atributo escolhido soma</Texto>
            <TextoCurto rotulo="Quanto o atributo ganha (fórmula)" valor={atributo.formula} maximo={FORMULA_DA_PECA_MAX} largo onChange={(formula) => aoMudar({ ...peca, atributo: { ...atributo, formula } })} />
          </Frase>
        </>
      )}
      <Caixa rotulo="Só nos aliados marcados (o dano vai só nos outros)" marcado={peca.soNosAliados === true} onChange={(sim) => aoMudar(sim ? { ...peca, soNosAliados: true } : sem(peca, 'soNosAliados'))} />
      <Caixa rotulo="Reforça o Atacar do dono enquanto o selo está num aliado" marcado={reforco !== undefined} onChange={(sim) => aoMudar(sim ? { ...peca, reforcaOAtacar: REFORCO_DE_PARTIDA } : sem(peca, 'reforcaOAtacar'))} />
      {reforco !== undefined && (
        <Frase>
          <Texto>O Atacar vira</Texto>
          <Numero rotulo="Golpes do Atacar reforçado" valor={reforco.golpes} minimo={1} maximo={GOLPES_DO_ATACAR_REFORCADO_MAX} onChange={(golpes) => aoMudar({ ...peca, reforcaOAtacar: { ...reforco, golpes } })} />
          <Texto>golpes, cada um com +</Texto>
          <TextoCurto rotulo="Dano a mais de cada golpe (fórmula)" valor={reforco.formula} maximo={FORMULA_DA_PECA_MAX} largo onChange={(formula) => aoMudar({ ...peca, reforcaOAtacar: { ...reforco, formula } })} />
          <Texto>de dano e deixa</Texto>
          <EscolherCondicao rotulo="Condição do Atacar reforçado" valor={reforco.condicao} nenhuma={false} onChange={(condicao) => aoMudar({ ...peca, reforcaOAtacar: { ...reforco, condicao: condicao ?? CONDICAO_DO_ATACAR } })} />
        </Frase>
      )}
      <Nota>Quem usa responde na hora; o NPC e o robô ficam com o mínimo de turnos e o primeiro atributo.</Nota>
    </>
  )
}
