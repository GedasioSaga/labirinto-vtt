import { PILHAS_MAX, PILHAS_MIN, type PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { rotuloDaDuracao, TURNOS_DA_PECA, type DuracaoDaPeca, type PecaDoGatilho } from '../../../../lib/itens/modelo'
import { NUMERO_DO_ITEM_MAX, PECAS_DO_GATILHO_MAX, TURNOS_DO_GATILHO_MAX } from '../../../../lib/itens/pecasDoItem'
import { Escolher, Frase, Nota, Numero, PorDaLista, Segmentos, Texto, Tirar } from '../../../batalha/editor/pecas/controlesDaPeca'
import type { PropsDaPecaDaCondicao } from '../registro'
import './estilo'
import { AO_DISPARAR_NA_TELA, EFEITOS_DO_GATILHO_NA_TELA, efeitoDoGatilhoNovo, outrasDoContexto, turnos, type OpcaoDaCondicao } from './vocabulario'

type GatilhoDaPeca = PecaDaCondicaoDa<'gatilho'>['gatilho']

/**
 * Os prazos do "Põe condição": de 1 a 10 turnos (`TURNOS_DA_PECA`, o mesmo teto do leitor do gatilho,
 * `gatilhoLido`) ou o fim da batalha, com o rótulo de toda tela (`rotuloDaDuracao`).
 */
const DURACOES: readonly (OpcaoDaCondicao<string> & { duracao: DuracaoDaPeca })[] = ([...TURNOS_DA_PECA, 'fim'] satisfies DuracaoDaPeca[]).map((duracao) => ({ valor: String(duracao), rotulo: rotuloDaDuracao(duracao), duracao }))
const textoDaDuracao = (duracao: DuracaoDaPeca): string => String(duracao)

/** O "Tira condição" sem nome: as negativas (a frase diz "perde as condições negativas"). */
const AS_NEGATIVAS = ''

interface EfeitoProps {
  efeito: PecaDoGatilho
  nomes: readonly string[]
  aoMudar: (efeito: PecaDoGatilho) => void
}

/** Os campos de um efeito, depois do "o que faz". */
function CamposDoEfeito({ efeito, nomes, aoMudar }: EfeitoProps) {
  const condicoes = nomes.map((nome): OpcaoDaCondicao<string> => ({ valor: nome, rotulo: nome }))
  switch (efeito.tipo) {
    case 'dano':
      return (
        <>
          <Numero rotulo="Dano" valor={efeito.valor} minimo={1} maximo={NUMERO_DO_ITEM_MAX} onChange={(valor) => aoMudar({ ...efeito, valor })} />
          <Texto>de dano</Texto>
        </>
      )
    case 'curar':
      return (
        <>
          <Numero rotulo="Cura" valor={efeito.fixo} minimo={1} maximo={NUMERO_DO_ITEM_MAX} onChange={(fixo) => aoMudar({ ...efeito, fixo })} />
          <Texto>de vida</Texto>
        </>
      )
    case 'condicao':
      return (
        <>
          <Escolher rotulo="Qual condição" valor={efeito.nome} opcoes={condicoes} onChange={(nome) => aoMudar({ ...efeito, nome })} />
          <Escolher
            rotulo="Por quanto tempo"
            valor={textoDaDuracao(efeito.duracao)}
            opcoes={DURACOES}
            onChange={(texto) => {
              const duracao = DURACOES.find((opcao) => opcao.valor === texto)?.duracao
              if (duracao !== undefined) aoMudar({ ...efeito, duracao })
            }}
          />
        </>
      )
    case 'tirar':
      return (
        <Escolher
          rotulo="Qual condição tira"
          valor={efeito.nome ?? AS_NEGATIVAS}
          opcoes={[{ valor: AS_NEGATIVAS, rotulo: 'as condições negativas' }, ...condicoes]}
          onChange={(nome) => aoMudar({ tipo: 'tirar', nome: nome === AS_NEGATIVAS ? null : nome })}
        />
      )
  }
}

/** "Uma vez" some e "a cada X" continua: o padrão do dono (pedido de 26/11), que dá para trocar logo ao lado. */
function comVezes(gatilho: GatilhoDaPeca, vezes: GatilhoDaPeca['vezes']): GatilhoDaPeca {
  return { ...gatilho, vezes, aoDisparar: vezes === 'cada' ? 'continua' : 'some' }
}

type QuandoDispara = 'turnos' | 'pilhas'

const QUANDO_DISPARA: readonly { valor: QuandoDispara; rotulo: string }[] = [
  { valor: 'turnos', rotulo: 'depois de X turnos' },
  { valor: 'pilhas', rotulo: 'ao chegar a N pilhas' },
]

/**
 * L5 (PIL): troca o "quando". As pilhas partem do teto da condição (a que soma pilha), senão do mínimo; disparam uma vez
 * só ("a cada" não existe nelas). De volta aos turnos, o gatilho de antes, sem o N.
 */
function comQuando(gatilho: GatilhoDaPeca, quando: QuandoDispara, condicao: PropsDaPecaDaCondicao<'gatilho'>['condicao']): GatilhoDaPeca {
  if (quando === 'turnos') {
    const { pilhas: _pilhas, ...semPilhas } = gatilho
    return semPilhas
  }
  const teto = condicao.prazo.deNovo === 'pilha' ? (condicao.prazo.teto ?? PILHAS_MAX) : PILHAS_MIN
  return { ...gatilho, vezes: 'uma', pilhas: Math.min(PILHAS_MAX, Math.max(PILHAS_MIN, teto)) }
}

/**
 * DEPOIS DE X TURNOS (`corpoGatilho` do protótipo; o gatilho da 0.6.4, igual): conta os turnos de quem
 * está com ela e, ao chegar, dá dano, cura, põe ou tira condição, uma vez ou a cada X; ao disparar, esta
 * condição some ou continua. Os efeitos guardam o NOME da condição (como o gatilho de antes). O gatilho
 * tem sempre ao menos um efeito: sem nenhum, o leitor o recusa (para tirar o último, tire a peça).
 * L5 (PIL): ou AO CHEGAR A N PILHAS (a Toxina Cumulativa: "5 pilhas: Paralisado, e some"), uma vez, na hora em que a
 * condição junta as N; o aviso diz quando ela não soma pilha ou quando o N passa do teto dela.
 */
export function PecaGatilho({ peca, condicao, contexto, aoMudar }: PropsDaPecaDaCondicao<'gatilho'>) {
  const { gatilho } = peca
  const mudar = (novo: GatilhoDaPeca) => aoMudar({ ...peca, gatilho: novo })
  const nomes = outrasDoContexto(contexto, condicao.id).map((outra) => outra.nome)
  const mudarEfeito = (indice: number, efeito: PecaDoGatilho) => mudar({ ...gatilho, pecas: gatilho.pecas.map((atual, i) => (i === indice ? efeito : atual)) })
  const tirarEfeito = (indice: number) => mudar({ ...gatilho, pecas: gatilho.pecas.filter((_, i) => i !== indice) })
  const umSo = gatilho.pecas.length <= 1
  const { pilhas } = gatilho
  return (
    <>
      <Frase>
        <Texto forte>Dispara</Texto>
        <Segmentos rotulo="Quando dispara" valor={pilhas === undefined ? 'turnos' : 'pilhas'} opcoes={QUANDO_DISPARA} onChange={(quando) => mudar(comQuando(gatilho, quando, condicao))} />
      </Frase>
      {pilhas === undefined ? (
        <Frase>
          <Texto forte>Depois de</Texto>
          <Numero rotulo="Turnos até disparar" valor={gatilho.turnos} minimo={1} maximo={TURNOS_DO_GATILHO_MAX} onChange={(n) => mudar({ ...gatilho, turnos: n })} />
          <Texto>{`${turnos(gatilho.turnos)} com ela,`}</Texto>
          <Segmentos
            rotulo="Quantas vezes"
            valor={gatilho.vezes}
            opcoes={[
              { valor: 'uma', rotulo: 'uma vez' },
              { valor: 'cada', rotulo: `a cada ${gatilho.turnos} ${turnos(gatilho.turnos)}` },
            ]}
            onChange={(vezes) => mudar(comVezes(gatilho, vezes))}
          />
        </Frase>
      ) : (
        <>
          <Frase>
            <Texto forte>Ao chegar a</Texto>
            <Numero rotulo="Pilhas até estourar" valor={pilhas} minimo={PILHAS_MIN} maximo={PILHAS_MAX} onChange={(n) => mudar({ ...gatilho, pilhas: n })} />
            <Texto>pilhas, uma vez:</Texto>
          </Frase>
          {condicao.prazo.deNovo !== 'pilha' ? (
            <Nota>Esta condição não soma pilhas: em "Se ganhar de novo", escolha somar uma pilha para o gatilho disparar.</Nota>
          ) : condicao.prazo.teto !== undefined && pilhas > condicao.prazo.teto ? (
            <Nota>{`O teto desta condição é ${condicao.prazo.teto} pilhas: com ${pilhas}, o gatilho nunca dispara.`}</Nota>
          ) : null}
        </>
      )}
      <ul className="lb-pc__lista">
        {gatilho.pecas.map((efeito, indice) => (
          <li key={indice} className="lb-pc__item">
            <Escolher rotulo="O que faz" valor={efeito.tipo} opcoes={EFEITOS_DO_GATILHO_NA_TELA} onChange={(tipo) => mudarEfeito(indice, efeitoDoGatilhoNovo(tipo, nomes))} />
            <CamposDoEfeito efeito={efeito} nomes={nomes} aoMudar={(novo) => mudarEfeito(indice, novo)} />
            {!umSo && <Tirar rotulo="Tirar o efeito" onClick={() => tirarEfeito(indice)} />}
          </li>
        ))}
      </ul>
      {gatilho.pecas.length < PECAS_DO_GATILHO_MAX ? (
        <Frase>
          <PorDaLista rotulo="Efeito" opcoes={EFEITOS_DO_GATILHO_NA_TELA} onPor={(tipo) => mudar({ ...gatilho, pecas: [...gatilho.pecas, efeitoDoGatilhoNovo(tipo, nomes)] })} />
        </Frase>
      ) : (
        <Nota>{`No máximo ${PECAS_DO_GATILHO_MAX} efeitos num gatilho.`}</Nota>
      )}
      <Frase>
        <Texto forte>Ao disparar</Texto>
        <Segmentos rotulo="Ao disparar" valor={gatilho.aoDisparar} opcoes={AO_DISPARAR_NA_TELA} onChange={(aoDisparar) => mudar({ ...gatilho, aoDisparar })} />
      </Frase>
    </>
  )
}
