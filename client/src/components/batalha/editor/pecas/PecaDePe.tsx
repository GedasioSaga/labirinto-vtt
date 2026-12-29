import { LADOS_DO_DADO, PASSA_DO_DADO_MAX, PRECO_DO_DE_PE_MAX, SOBE_DO_DADO_MAX, TURNOS_DA_PECA_MAX, VIDA_DO_DE_PE_MAX, type CondicoesDoDePe, type DadoDoDePe } from '../../../../lib/batalha/mecanica/pecas'
import { Caixa, Campo, Escolher, Frase, Nota, Numero, Segmentos, Texto } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import { ATRIBUTOS_DAS_PECAS, turnos, type OpcaoDaPeca } from './vocabulario'

/** O que cada condição ganha ao ser ligada; depois a pessoa muda os números. */
const DADO_DE_PARTIDA: DadoDoDePe = { lados: 20, passa: 10 }
const SP_DE_PARTIDA = 10
const PERDE_DE_PARTIDA = 5
const SOBE_DE_PARTIDA = 2
const VIDA_NO_FIM_DE_PARTIDA = 10

const DADOS: readonly OpcaoDaPeca<string>[] = LADOS_DO_DADO.map((lados) => ({ valor: String(lados), rotulo: `d${lados}` }))
const JEITOS: readonly OpcaoDaPeca<CondicoesDoDePe['jeito']>[] = [
  { valor: 'todas', rotulo: 'todas' },
  { valor: 'uma', rotulo: 'qualquer uma' },
]

/** Sem atributo somado, um "a partir de" acima do dado nunca passaria (o leitor recusa): o teto é o próprio dado. */
function tetoDoDado(dado: DadoDoDePe): number {
  return dado.soma === undefined ? dado.lados : PASSA_DO_DADO_MAX
}

function dadoValido(dado: DadoDoDePe): DadoDoDePe {
  return { ...dado, passa: Math.min(dado.passa, tetoDoDado(dado)) }
}

/** As condições sem uma delas (a caixa desligada tira a chave inteira). */
function semCondicao(condicoes: CondicoesDoDePe, fora: 'sp' | 'dado' | 'perde' | 'derrubar'): CondicoesDoDePe {
  const { [fora]: _antes, ...sem } = condicoes
  return sem
}

interface CondicoesProps {
  /** "para ativar" / "a cada turno": entra no nome lido de cada campo. */
  quando: string
  valor: CondicoesDoDePe
  /** O SP e o "derrubar alguém" só existem a cada turno (o SP para entrar é o Custo da habilidade). */
  aCadaTurno: boolean
  atributos: readonly OpcaoDaPeca<string>[]
  onChange: (condicoes: CondicoesDoDePe) => void
}

function LinhaDoDado({ quando, dado, atributos, onChange }: { quando: string; dado: DadoDoDePe; atributos: readonly OpcaoDaPeca<string>[]; onChange: (dado: DadoDoDePe) => void }) {
  const semSoma = (): DadoDoDePe => {
    const { soma: _antes, ...sem } = dado
    return dadoValido(sem)
  }
  const semSubir = (): DadoDoDePe => {
    const { sobe: _antes, ...sem } = dado
    return sem
  }
  const primeiro = atributos[0]?.valor
  return (
    <Frase sub>
      <Escolher rotulo={`Qual dado ${quando}`} valor={String(dado.lados)} opcoes={DADOS} onChange={(lados) => onChange(dadoValido({ ...dado, lados: Number(lados) }))} />
      <Texto>passa com</Texto>
      <Numero rotulo={`A partir de quanto o dado passa ${quando}`} valor={dado.passa} minimo={1} maximo={tetoDoDado(dado)} onChange={(passa) => onChange({ ...dado, passa })} />
      <Texto>ou mais</Texto>
      {primeiro !== undefined && <Caixa rotulo="somando" marcado={dado.soma !== undefined} onChange={(sim) => onChange(sim ? { ...dado, soma: primeiro } : semSoma())} />}
      {dado.soma !== undefined && <Escolher rotulo={`Atributo somado ao dado ${quando}`} valor={dado.soma} opcoes={atributos} onChange={(soma) => onChange({ ...dado, soma })} />}
      <Caixa rotulo="fica mais difícil a cada turno" marcado={dado.sobe !== undefined} onChange={(sim) => onChange(sim ? { ...dado, sobe: SOBE_DE_PARTIDA } : semSubir())} />
      {dado.sobe !== undefined && (
        <>
          <Texto>sobe</Texto>
          <Numero rotulo={`Quanto a dificuldade sobe ${quando}`} valor={dado.sobe} minimo={1} maximo={SOBE_DO_DADO_MAX} onChange={(sobe) => onChange({ ...dado, sobe })} />
        </>
      )}
    </Frase>
  )
}

function Condicoes({ quando, valor, aCadaTurno, atributos, onChange }: CondicoesProps) {
  const { sp, dado, perde } = valor
  const ligadas = [sp, dado, perde, valor.derrubar].filter((condicao) => condicao !== undefined).length
  const primeiro = atributos[0]?.valor
  return (
    <>
      {ligadas > 1 && (
        <Frase>
          <Texto>Cumpre</Texto>
          <Segmentos rotulo={`Todas ou qualquer uma ${quando}`} valor={valor.jeito} opcoes={JEITOS} onChange={(jeito) => onChange({ ...valor, jeito })} />
        </Frase>
      )}
      {aCadaTurno && (
        <Frase>
          <Caixa rotulo="Pagar SP" marcado={sp !== undefined} onChange={(sim) => onChange(sim ? { ...valor, sp: SP_DE_PARTIDA } : semCondicao(valor, 'sp'))} />
          {sp !== undefined && <Numero rotulo={`SP ${quando}`} valor={sp} minimo={1} maximo={PRECO_DO_DE_PE_MAX} onChange={(n) => onChange({ ...valor, sp: n })} />}
        </Frase>
      )}
      <Frase>
        <Caixa rotulo="Jogar um dado" marcado={dado !== undefined} onChange={(sim) => onChange(sim ? { ...valor, dado: DADO_DE_PARTIDA } : semCondicao(valor, 'dado'))} />
      </Frase>
      {dado !== undefined && <LinhaDoDado quando={quando} dado={dado} atributos={atributos} onChange={(novo) => onChange({ ...valor, dado: novo })} />}
      {primeiro !== undefined && (
        <Frase>
          <Caixa rotulo="Perder atributo até o fim da batalha" marcado={perde !== undefined} onChange={(sim) => onChange(sim ? { ...valor, perde: { atributo: primeiro, n: PERDE_DE_PARTIDA } } : semCondicao(valor, 'perde'))} />
          {perde !== undefined && (
            <>
              <Numero rotulo={`Quanto perde ${quando}`} valor={perde.n} minimo={1} maximo={PRECO_DO_DE_PE_MAX} onChange={(n) => onChange({ ...valor, perde: { ...perde, n } })} />
              <Texto>de</Texto>
              <Escolher rotulo={`Atributo que perde ${quando}`} valor={perde.atributo} opcoes={atributos} onChange={(atributo) => onChange({ ...valor, perde: { ...perde, atributo } })} />
            </>
          )}
        </Frase>
      )}
      {aCadaTurno && (
        <Frase>
          <Caixa rotulo="Derrubar um inimigo na própria vez" marcado={valor.derrubar === true} onChange={(sim) => onChange(sim ? { ...valor, derrubar: true } : semCondicao(valor, 'derrubar'))} />
        </Frase>
      )}
    </>
  )
}

/**
 * DE PÉ (pedido de 28/12/2026): quem cai a 0 de vida e ativa a técnica fica de pé por N turnos. Cada condição (o dado, o
 * atributo, o SP e o derrubar alguém) liga e desliga com o valor dela. O que mora noutro lugar só é lembrado aqui: o SP
 * para entrar é o Custo da habilidade, e a hora em que ela abre é o "Só abre quando" dos Requisitos.
 */
export function PecaDePe({ peca, mecanica, aoMudar, arredores }: PropsDaPeca<'dePe'>) {
  const atributos = arredores?.atributos?.flatMap((atributo) => (atributo.id === undefined ? [] : [{ valor: atributo.id, rotulo: atributo.nome }])) ?? ATRIBUTOS_DAS_PECAS
  const comForma = (mecanica.pecas ?? []).some((outra) => outra.tipo === 'transformacao')
  return (
    <>
      <Frase>
        <Texto>Fica de pé por</Texto>
        <Numero rotulo="Por quantos turnos" valor={peca.turnos} minimo={1} maximo={TURNOS_DA_PECA_MAX} onChange={(n) => aoMudar({ ...peca, turnos: n })} />
        <Texto>{turnos(peca.turnos)}, com</Texto>
        <Numero rotulo="Com quanta vida fica" valor={peca.vida} minimo={0} maximo={VIDA_DO_DE_PE_MAX} onChange={(vida) => aoMudar({ ...peca, vida })} />
        <Texto>de vida</Texto>
      </Frase>
      {comForma && <Nota>A Transformação desta habilidade liga junto e dura estes mesmos turnos.</Nota>}
      <Campo rotulo="Para ativar">
        <Condicoes quando="para ativar" valor={peca.entrada} aCadaTurno={false} atributos={atributos} onChange={(entrada) => aoMudar({ ...peca, entrada })} />
        <Nota>O SP para ativar é o Custo da habilidade; na queda, a Ação não conta. Se o dado falhar, o custo não volta e ele cai.</Nota>
        {mecanica.limite.overload === true && !comForma && (
          <>
            <Frase>
              <Caixa rotulo="Cansa como todo Overload" marcado={peca.cansa} onChange={(cansa) => aoMudar({ ...peca, cansa })} />
            </Frase>
            <Nota>{peca.cansa ? 'Depois de usada, os atributos ficam pela metade até o fim da batalha.' : 'Usada, não mexe nos atributos de quem usou.'}</Nota>
          </>
        )}
      </Campo>
      <Campo rotulo="A cada turno, para seguir de pé">
        <Condicoes quando="a cada turno" valor={peca.cadaTurno} aCadaTurno atributos={atributos} onChange={(cadaTurno) => aoMudar({ ...peca, cadaTurno })} />
        <Nota>O app cobra no começo da própria vez; o turno em que ativou não cobra. Se falhar, cai.</Nota>
      </Campo>
      <Campo rotulo="Quando os turnos acabam">
        <Frase>
          <Segmentos
            rotulo="Como acaba"
            valor={peca.aoAcabar === 0 ? 'cai' : 'vive'}
            opcoes={[
              { valor: 'cai', rotulo: 'cai de verdade' },
              { valor: 'vive', rotulo: 'aguentou: segue de pé' },
            ]}
            onChange={(como) => aoMudar({ ...peca, aoAcabar: como === 'cai' ? 0 : VIDA_NO_FIM_DE_PARTIDA })}
          />
          {peca.aoAcabar > 0 && (
            <>
              <Texto>com</Texto>
              <Numero rotulo="Com quanta vida fica no fim" valor={peca.aoAcabar} minimo={1} maximo={VIDA_DO_DE_PE_MAX} onChange={(aoAcabar) => aoMudar({ ...peca, aoAcabar })} />
              <Texto>de vida</Texto>
            </>
          )}
        </Frase>
        <Frase>
          <Caixa rotulo="Se receber cura antes, para de pagar e segue de pé" marcado={peca.curado} onChange={(curado) => aoMudar({ ...peca, curado })} />
        </Frase>
      </Campo>
    </>
  )
}
