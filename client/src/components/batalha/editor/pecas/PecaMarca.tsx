import { NOME_DO_SELO_MAX } from '../../../../lib/batalha/combate'
import { pedidoDaMarca } from '../../../../lib/batalha/comoMarca'
import { desviaComDesvantagem } from '../../../../lib/condicoes/fabrica'
import { Caixa, Escolher, Frase, Nota, Numero, Segmentos, Texto, TextoCurto } from './controlesDaPeca'
import { PagaETesta } from './PagaETesta'
import type { PropsDaPeca } from './registro'
import { FiltroDoGolpe } from './ValeEmDoMedidor'
import type { PecaDa } from '../../../../lib/batalha/mecanica/pecas'
import type { ValeEmDoGolpe } from '../../../../lib/batalha/requisitos/modelo'
import { turnos } from './vocabulario'

/** O teto do SP para marcar (o mesmo do leitor, `lerMarca`). */
const SP_DA_MARCA_MAX = 200
const ROTULOS_DA_MARCA = { paga: 'SP para marcar', como: 'Paga e/ou testa', teste: 'Teste para marcar' }

/**
 * Liga ou tira o "com vantagem". Condições personalizáveis (§1 linha 4, mecânica 7): cada opção liga e desliga sozinha,
 * então tirar a vantagem não mexe mais no "vezes o dano" (o x1 vale sem ela; a marca que não faz nada é aviso).
 */
function comVantagem(peca: PecaDa<'marca'>, com: boolean): PecaDa<'marca'> {
  const { vantagem: _vantagem, ...sem } = peca
  return com ? { ...sem, vantagem: true } : sem
}

/** O "só em" da marca; todo golpe = sem o campo. */
function comSo(peca: PecaDa<'marca'>, so: ValeEmDoGolpe | undefined): PecaDa<'marca'> {
  const { so: _so, ...sem } = peca
  return so === undefined ? sem : { ...sem, so }
}

/**
 * MARCA (D10; `corpoMarca` do protótipo): o acerto deixa uma marca no alvo (sempre, perguntando
 * "Marcar?" com SP e teste, ou só em golpe à distância); o próximo golpe na marca dá N vezes o dano,
 * só do dono ou de qualquer um do grupo, e a marca some ao ser atingida ou no fim dos turnos.
 */
export function PecaMarca({ peca, mecanica, aoMudar }: PropsDaPeca<'marca'>) {
  const pedido = pedidoDaMarca(peca.paga, peca.teste, peca.como)
  // Pedido de 27/11/2026 (o Olhar Artístico): na passiva a Marca vale e sempre pergunta "Marcar?" depois do acerto do dono.
  const naPassiva = mecanica.uso === 'passiva'
  const perguntando = naPassiva || peca.quando === 'pergunta'
  const desvia = desviaComDesvantagem(peca)
  const semEfeito = peca.vezes === 1 && peca.vantagem !== true && !desvia
  return (
    <>
      <Frase>
        <Texto forte>Marca</Texto>
        <Escolher
          rotulo="Quando marca"
          valor={naPassiva && peca.quando === 'aoAcertar' ? 'pergunta' : peca.quando}
          opcoes={
            naPassiva
              ? [
                  { valor: 'pergunta', rotulo: 'quando o dono acerta' },
                  { valor: 'tiro', rotulo: 'quando o dono acerta à distância' },
                ]
              : [
                  { valor: 'aoAcertar', rotulo: 'sempre que acertar' },
                  { valor: 'pergunta', rotulo: 'ao acertar, pergunta "Marcar?"' },
                  { valor: 'tiro', rotulo: 'só em golpe à distância' },
                ]
          }
          onChange={(quando) => aoMudar({ ...peca, quando })}
        />
        <Texto>com o nome</Texto>
        <TextoCurto rotulo="Nome da marca" valor={peca.nome} maximo={NOME_DO_SELO_MAX} placeholder="Marcado" onChange={(nome) => aoMudar({ ...peca, nome })} />
      </Frase>
      {naPassiva && <Nota>Na passiva, depois do acerto a batalha pergunta "Marcar?" a quem tem a passiva (nunca marca sozinha).</Nota>}
      {perguntando && (
        <PagaETesta
          comeco="Para marcar, paga"
          rotulos={ROTULOS_DA_MARCA}
          paga={peca.paga}
          pagaMax={SP_DA_MARCA_MAX}
          teste={peca.teste}
          como={peca.como}
          aoPagar={(paga) => aoMudar({ ...peca, paga })}
          aoTestar={(teste) => aoMudar({ ...peca, teste })}
          aoEscolherComo={(como) => aoMudar({ ...peca, como })}
        />
      )}
      {perguntando && pedido === 'ou' && <Nota>Na hora, quem marca escolhe: pagar o SP ou fazer o teste.</Nota>}
      <Frase>
        <Texto>O próximo golpe na marca dá</Texto>
        {/* Condições personalizáveis (§1 linha 4): o x1 vale sozinho (1 = não multiplica). */}
        <Numero rotulo="Vezes o dano" valor={peca.vezes} minimo={1} maximo={5} onChange={(vezes) => aoMudar({ ...peca, vezes })} />
        <Texto>vezes o dano; aproveita</Texto>
        <Segmentos
          rotulo="Quem aproveita"
          valor={peca.quem}
          opcoes={[
            { valor: 'dono', rotulo: 'só o dono' },
            { valor: 'todos', rotulo: 'qualquer um do grupo' },
          ]}
          onChange={(quem) => aoMudar({ ...peca, quem })}
        />
      </Frase>
      <Frase>
        <Caixa rotulo="E sai com vantagem (o marcado reage com desvantagem)" marcado={peca.vantagem === true} onChange={(com) => aoMudar(comVantagem(peca, com))} />
      </Frase>
      <Frase>
        {/* D2: a de antes (sem a chave) aparece como roda hoje, pelo nome; só o clique grava a escolha. */}
        <Caixa rotulo="Quem tem a marca desvia com desvantagem" marcado={desvia} onChange={(desvDesv) => aoMudar({ ...peca, desvDesv })} />
      </Frase>
      {semEfeito && <Nota>Assim a marca não faz nada: o golpe dá o dano normal, sem vantagem, e o marcado desvia como sempre. Ligue uma das opções acima.</Nota>}
      <FiltroDoGolpe rotulo="Só em" frase="Aproveita a marca o golpe" vale={peca.so} tecnicas={[]} aoMudar={(so) => aoMudar(comSo(peca, so))} />
      <Frase>
        <Caixa rotulo="A marca some quando é atingida" marcado={peca.some} onChange={(some) => aoMudar({ ...peca, some })} />
        <Texto>e dura no máximo</Texto>
        <Numero rotulo="Turnos da marca" valor={peca.turnos} minimo={1} maximo={10} onChange={(n) => aoMudar({ ...peca, turnos: n })} />
        <Texto>{turnos(peca.turnos)}</Texto>
      </Frase>
    </>
  )
}
