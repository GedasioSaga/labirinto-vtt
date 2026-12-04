import type { TipoQueBate } from '../../../../lib/batalha/mecanica/modelo'
import { CASAS_DO_MOVER_MAX, CUSTO_DA_RESPOSTA_MAX, NOME_CURTO_MAX, PERGUNTAS_MAX, RESPOSTAS_POR_PERGUNTA_MAX, RESPOSTAS_POR_PERGUNTA_MIN, TEXTO_DA_PERGUNTA_MAX, type PerguntaDaPeca, type RecursoDaResposta, type RespostaDaPeca } from '../../../../lib/batalha/mecanica/pecas'
import { PedidoDaCondicaoNaFrase } from '../../blocos/PilhasEForca'
import { Campo, EscolherCondicao, Escolher, Frase, Mais, Nota, Numero, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import { BATIDAS_NA_TELA, nomeLivre, semOItem, trocado, type OpcaoDaPeca } from './vocabulario'

/** "o golpe já bate" = a resposta não troca o tipo (o `bate` fica ausente). */
const BATE_COMO_JA_BATE = 'mesmo'
const OPCOES_DE_BATIDA: readonly OpcaoDaPeca<TipoQueBate | typeof BATE_COMO_JA_BATE>[] = [{ valor: BATE_COMO_JA_BATE, rotulo: 'o golpe já bate' }, ...BATIDAS_NA_TELA]

/** Kit magnético (E3): "não move" = a resposta sem `mover`. */
const NAO_MOVE = 'naoMove'
const OPCOES_DE_MOVER: readonly OpcaoDaPeca<'perto' | 'longe' | typeof NAO_MOVE>[] = [
  { valor: NAO_MOVE, rotulo: 'não move' },
  { valor: 'perto', rotulo: 'puxa' },
  { valor: 'longe', rotulo: 'empurra' },
]

/** L10 (PCU): "de graça" = a resposta sem `custo`; ligar o custo começa em 10. */
const DE_GRACA = 'deGraca'
const CUSTO_DE_PARTIDA = 10
/** L10e: as balas começam em 1 (o tiro já gasta a dele). */
const BALAS_DE_PARTIDA = 1
const OPCOES_DE_CUSTO: readonly OpcaoDaPeca<RecursoDaResposta | typeof DE_GRACA>[] = [
  { valor: DE_GRACA, rotulo: 'de graça' },
  { valor: 'sp', rotulo: 'custa SP a mais' },
  { valor: 'hp', rotulo: 'custa HP a mais' },
  { valor: 'balas', rotulo: 'custa balas a mais' },
]

function respostaNova(usados: readonly string[]): RespostaDaPeca {
  return { nome: nomeLivre('Resposta', usados), dano: 0, perfuracao: 0 }
}

/** O nome não pode repetir na mesma pergunta (o leitor recusa): o repetido fica só na tela. */
function nomeRepetido(respostas: readonly RespostaDaPeca[], indice: number, nome: string): boolean {
  const chave = nome.trim().toLocaleLowerCase('pt-BR')
  return respostas.some((outra, atual) => atual !== indice && outra.nome.trim().toLocaleLowerCase('pt-BR') === chave)
}

function LinhaDaResposta({ resposta, respostas, indice, podeTirar, aoMudar, aoTirar }: { resposta: RespostaDaPeca; respostas: readonly RespostaDaPeca[]; indice: number; podeTirar: boolean; aoMudar: (resposta: RespostaDaPeca) => void; aoTirar: () => void }) {
  const nome = resposta.nome
  return (
    <li className="lb-pc__item">
      <TextoCurto
        rotulo={`Nome da resposta ${indice + 1}`}
        valor={nome}
        maximo={NOME_CURTO_MAX}
        placeholder="Resposta"
        onChange={(novo) => {
          if (!nomeRepetido(respostas, indice, novo)) aoMudar({ ...resposta, nome: novo })
        }}
      />
      <Texto>bate como</Texto>
      <Escolher
        rotulo={`Tipo do golpe na resposta ${nome}`}
        valor={resposta.bate ?? BATE_COMO_JA_BATE}
        opcoes={OPCOES_DE_BATIDA}
        onChange={(bate) => {
          const { bate: _antes, ...sem } = resposta
          aoMudar(bate === BATE_COMO_JA_BATE ? sem : { ...sem, bate })
        }}
      />
      <Texto>dano</Texto>
      <Numero rotulo={`Dano a mais na resposta ${nome}`} valor={resposta.dano} minimo={-200} maximo={200} onChange={(dano) => aoMudar({ ...resposta, dano })} />
      <Texto>deixa</Texto>
      <EscolherCondicao
        rotulo={`Condição na resposta ${nome}`}
        valor={resposta.condicao}
        nenhuma
        onChange={(condicao) => {
          const { condicao: _antes, ...sem } = resposta
          aoMudar(condicao === undefined ? sem : { ...sem, condicao })
        }}
      />
      <PedidoDaCondicaoNaFrase condicao={resposta.condicao} onChange={(condicao) => aoMudar({ ...resposta, condicao })} />
      <Texto>passa do Escudo</Texto>
      <Numero rotulo={`Porcentagem que passa do Escudo na resposta ${nome}`} valor={resposta.perfuracao} minimo={0} maximo={100} onChange={(perfuracao) => aoMudar({ ...resposta, perfuracao })} />
      <Texto>%</Texto>
      {/* Kit magnético (E3): a resposta puxa ou empurra o alvo (a Polaridade); o teste e a colisão vêm do efeito Mover, se houver. */}
      <Escolher
        rotulo={`Move o alvo na resposta ${nome}`}
        valor={resposta.mover?.rumo ?? NAO_MOVE}
        opcoes={OPCOES_DE_MOVER}
        onChange={(rumo) => {
          const { mover: antes, ...sem } = resposta
          aoMudar(rumo === NAO_MOVE ? sem : { ...sem, mover: { rumo, casas: antes?.casas ?? 1 } })
        }}
      />
      {resposta.mover !== undefined && (
        <Numero rotulo={`Casas que a resposta ${nome} move`} valor={resposta.mover.casas} minimo={1} maximo={CASAS_DO_MOVER_MAX} onChange={(casas) => aoMudar({ ...resposta, mover: { rumo: resposta.mover?.rumo ?? 'perto', casas } })} />
      )}
      {resposta.mover !== undefined && <Texto>{resposta.mover.casas === 1 ? 'casa' : 'casas'}</Texto>}
      {/* L10 do laboratório (PCU): a resposta custa +N de SP, HP ou balas (L10e), cobrado com a técnica; a que não cabe fica apagada na mira. */}
      <Escolher
        rotulo={`Custo da resposta ${nome}`}
        valor={resposta.custo?.recurso ?? DE_GRACA}
        opcoes={OPCOES_DE_CUSTO}
        onChange={(recurso) => {
          const { custo: antes, ...sem } = resposta
          aoMudar(recurso === DE_GRACA ? sem : { ...sem, custo: { recurso, valor: antes?.valor ?? (recurso === 'balas' ? BALAS_DE_PARTIDA : CUSTO_DE_PARTIDA) } })
        }}
      />
      {resposta.custo !== undefined && (
        <Numero rotulo={`Quanto a resposta ${nome} custa`} valor={resposta.custo.valor} minimo={1} maximo={CUSTO_DA_RESPOSTA_MAX} onChange={(valor) => aoMudar({ ...resposta, custo: { recurso: resposta.custo?.recurso ?? 'sp', valor } })} />
      )}
      {podeTirar && <Tirar rotulo={`Tirar a resposta ${nome}`} onClick={aoTirar} />}
    </li>
  )
}

function BlocoDaPergunta({ pergunta, indice, sozinha, aoMudar, aoTirar }: { pergunta: PerguntaDaPeca; indice: number; sozinha: boolean; aoMudar: (pergunta: PerguntaDaPeca) => void; aoTirar: () => void }) {
  const { respostas } = pergunta
  return (
    <div className="lb-pc__bloco">
      <Frase>
        <Texto forte>{sozinha ? 'Pergunta' : `Pergunta ${indice + 1}`}</Texto>
        <TextoCurto rotulo={`Texto da pergunta ${indice + 1}`} valor={pergunta.texto} maximo={TEXTO_DA_PERGUNTA_MAX} placeholder="Como o golpe bate?" largo onChange={(texto) => aoMudar({ ...pergunta, texto })} />
        {!sozinha && <Tirar rotulo={`Tirar a pergunta ${indice + 1}`} onClick={aoTirar} />}
      </Frase>
      <ul className="lb-pc__lista">
        {respostas.map((resposta, posicao) => (
          <LinhaDaResposta
            // A posição é a identidade: a resposta não tem id no disco, e a ordem só muda por tirar.
            key={posicao}
            resposta={resposta}
            respostas={respostas}
            indice={posicao}
            podeTirar={respostas.length > RESPOSTAS_POR_PERGUNTA_MIN}
            aoMudar={(nova) => aoMudar({ ...pergunta, respostas: trocado(respostas, posicao, nova) })}
            aoTirar={() => aoMudar({ ...pergunta, respostas: semOItem(respostas, posicao) })}
          />
        ))}
      </ul>
      <div>
        {respostas.length < RESPOSTAS_POR_PERGUNTA_MAX ? (
          <Mais onClick={() => aoMudar({ ...pergunta, respostas: [...respostas, respostaNova(respostas.map((r) => r.nome))] })}>Resposta</Mais>
        ) : (
          <Nota>Até {RESPOSTAS_POR_PERGUNTA_MAX} respostas por pergunta.</Nota>
        )}
      </div>
    </div>
  )
}

/**
 * PERGUNTA NA HORA (mecânica 1; `corpoPergunta` do protótipo): até 3 perguntas, de 2 a 6 respostas cada;
 * cada resposta troca como o golpe bate, soma dano, deixa uma condição e diz quanto passa do Escudo.
 * O NPC responde a primeira, ou o mestre responde (decisão 8).
 */
export function PecaPergunta({ peca, aoMudar }: PropsDaPeca<'pergunta'>) {
  const { perguntas } = peca
  return (
    <>
      {perguntas.map((pergunta, indice) => (
        <BlocoDaPergunta
          key={indice}
          pergunta={pergunta}
          indice={indice}
          sozinha={perguntas.length === 1}
          aoMudar={(nova) => aoMudar({ ...peca, perguntas: trocado(perguntas, indice, nova) })}
          aoTirar={() => aoMudar({ ...peca, perguntas: semOItem(perguntas, indice) })}
        />
      ))}
      {perguntas.length < PERGUNTAS_MAX && (
        <Frase>
          <Mais fantasma onClick={() => aoMudar({ ...peca, perguntas: [...perguntas, { texto: 'Qual?', respostas: [respostaNova([]), respostaNova(['Resposta 1'])] }] })}>
            Outra pergunta
          </Mais>
        </Frase>
      )}
      <Campo rotulo="Quando um NPC usa">
        <Segmentos
          rotulo="Quando um NPC usa"
          valor={peca.npc}
          opcoes={[
            { valor: 'mestre', rotulo: 'o mestre responde' },
            { valor: 'primeira', rotulo: 'vale a primeira resposta' },
          ]}
          onChange={(npc) => aoMudar({ ...peca, npc })}
        />
      </Campo>
    </>
  )
}
