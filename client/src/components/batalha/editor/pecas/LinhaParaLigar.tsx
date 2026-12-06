import { Frase, Numero, Segmentos, Texto } from './controlesDaPeca'
import { CARGAS_DA_CARREGADA, CARGAS_MAX, paraLigarDe, requisitosComParaLigar, VIDA_DE_PARTIDA, type EscolhaDoParaLigar } from './paraLigarDaForma'
import type { ArredoresDaPeca } from './registro'

type JeitoDoParaLigar = EscolhaDoParaLigar['tipo']

const JEITOS_DO_PARA_LIGAR: readonly { valor: JeitoDoParaLigar; rotulo: string }[] = [
  { valor: 'nada', rotulo: 'Nada' },
  { valor: 'nivelAnterior', rotulo: 'Nível anterior' },
  { valor: 'concentracao', rotulo: 'Concentração' },
  { valor: 'vidaAbaixo', rotulo: 'Vida abaixo de' },
]

const VIDA_MAX = 99

function escolhaDoJeito(jeito: JeitoDoParaLigar): EscolhaDoParaLigar {
  if (jeito === 'concentracao') return { tipo: 'concentracao', n: CARGAS_DA_CARREGADA }
  if (jeito === 'vidaAbaixo') return { tipo: 'vidaAbaixo', porcento: VIDA_DE_PARTIDA }
  return { tipo: jeito }
}

function nota(jeito: JeitoDoParaLigar): string {
  if (jeito === 'nivelAnterior') return 'liga só com a Parte de baixo do grupo ligada, uma por vez'
  if (jeito === 'nada') return 'liga sempre que tiver o custo'
  return ''
}

/**
 * M3b (pendência 8): "Para ligar, precisa: Nada | Nível anterior | Concentração N | Vida abaixo de N%". Grava os requisitos do
 * cartão da forma (o mesmo campo da linha Requisitos, que o portão da forma lê). Sem o cartão em volta, ou com outro
 * requisito na linha Requisitos, só diz onde mudar.
 */
export function LinhaParaLigar({ arredores }: { arredores: ArredoresDaPeca | undefined }) {
  const gravar = arredores?.aoMudarOsRequisitos
  const agora = paraLigarDe(arredores?.requisitosDoCartao)
  if (gravar === undefined || agora.tipo === 'outros') {
    return (
      <p className="lb-pc__lido">
        <span className="lb-pc__lido-rot">Para ligar, precisa</span>
        <span className="lb-pc__nota-curta">{agora.tipo === 'outros' ? 'o que está na linha Requisitos (mude lá)' : 'o nível anterior ligado, Concentração ou vida abaixo de N%: na linha Requisitos'}</span>
      </p>
    )
  }
  const escolher = (escolha: EscolhaDoParaLigar) => gravar(requisitosComParaLigar(arredores?.requisitosDoCartao, escolha))
  return (
    <Frase>
      <Texto forte>Para ligar, precisa</Texto>
      <Segmentos rotulo="Para ligar, precisa" valor={agora.tipo} opcoes={JEITOS_DO_PARA_LIGAR} onChange={(jeito) => escolher(escolhaDoJeito(jeito))} />
      {agora.tipo === 'concentracao' && (
        <>
          <Numero rotulo="Cargas de Concentração" valor={agora.n} minimo={1} maximo={CARGAS_MAX} onChange={(n) => escolher({ tipo: 'concentracao', n })} />
          <Texto>{agora.n === 1 ? 'carga (gasta ao ligar)' : 'cargas (gasta ao ligar)'}</Texto>
        </>
      )}
      {agora.tipo === 'vidaAbaixo' && (
        <>
          <Numero rotulo="Vida abaixo de (%)" valor={agora.porcento} minimo={1} maximo={VIDA_MAX} onChange={(porcento) => escolher({ tipo: 'vidaAbaixo', porcento })} />
          <Texto>%</Texto>
        </>
      )}
      {nota(agora.tipo) !== '' && <span className="lb-pc__nota-curta">{nota(agora.tipo)}</span>}
    </Frase>
  )
}
