import { formulaDoNumero } from '../../../../lib/batalha/mecanica/leitura'
import { FORMULA_MAX, type MecanicaV1, type TipoQueBate } from '../../../../lib/batalha/mecanica/modelo'
import type { CartaoDaFicha } from '../../../../lib/personagem'
import { CASAS_DO_MOVER_MAX, CUSTO_DA_RESPOSTA_MAX, NOME_CURTO_MAX, PERGUNTAS_MAX, RESPOSTAS_POR_PERGUNTA_MAX, RESPOSTAS_POR_PERGUNTA_MIN, TEXTO_DA_PERGUNTA_MAX, respostasVetadas, type PerguntaDaPeca, type RecursoDaResposta, type RespostaDaPeca } from '../../../../lib/batalha/mecanica/pecas'
import { PedidoDaCondicaoNaFrase } from '../../blocos/PilhasEForca'
import { Caixa, Campo, EscolherCondicao, Escolher, Frase, Mais, Nota, Numero, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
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

/** Migração das habilidades (P1): "a fórmula da técnica" = a resposta sem `formula`; ligar começa na fórmula do dano dela. */
const FORMULA_DA_TECNICA = 'daTecnica'
const FORMULA_PROPRIA = 'propria'
const FORMULA_DE_PARTIDA = '10'
function formulaDePartida(mecanica: MecanicaV1): string {
  return mecanica.dano === undefined ? FORMULA_DE_PARTIDA : formulaDoNumero(mecanica.dano.base)
}
/** P1: "vale sempre" = a resposta sem `naoValeCom`; as outras opções são as formas da ficha. */
const VALE_SEMPRE = 'valeSempre'
function opcoesDoVeto(formas: readonly Pick<CartaoDaFicha, 'id' | 'nome'>[], atual: string | undefined): readonly OpcaoDaPeca<string>[] {
  const daFicha = formas.map((forma) => ({ valor: forma.id, rotulo: `não vale com ${forma.nome.trim() === '' ? 'a forma sem nome' : forma.nome.trim()} ligada` }))
  // A forma guardada que saiu da ficha continua na lista (o mestre a troca ou tira; nada some em silêncio).
  const fora = atual !== undefined && !formas.some((forma) => forma.id === atual) ? [{ valor: atual, rotulo: 'não vale com a forma guardada (fora desta ficha)' }] : []
  return [{ valor: VALE_SEMPRE, rotulo: 'vale sempre' }, ...daFicha, ...fora]
}

function respostaNova(usados: readonly string[]): RespostaDaPeca {
  return { nome: nomeLivre('Resposta', usados), dano: 0, perfuracao: 0 }
}

/** O nome não pode repetir na mesma pergunta (o leitor recusa): o repetido fica só na tela. */
function nomeRepetido(respostas: readonly RespostaDaPeca[], indice: number, nome: string): boolean {
  const chave = nome.trim().toLocaleLowerCase('pt-BR')
  return respostas.some((outra, atual) => atual !== indice && outra.nome.trim().toLocaleLowerCase('pt-BR') === chave)
}

interface ExtrasDaResposta {
  mecanica: MecanicaV1
  formas: readonly Pick<CartaoDaFicha, 'id' | 'nome'>[]
  /** P1: outra resposta da técnica já é a vetada (uma por técnica): esta não oferece o veto. */
  vetoEmOutra: boolean
}

function LinhaDaResposta({ resposta, respostas, indice, podeTirar, extras, aoMudar, aoTirar }: { resposta: RespostaDaPeca; respostas: readonly RespostaDaPeca[]; indice: number; podeTirar: boolean; extras: ExtrasDaResposta; aoMudar: (resposta: RespostaDaPeca) => void; aoTirar: () => void }) {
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
      {/* Migração das habilidades (P1): a fórmula do dano no lugar da da técnica (o "+N" de cima soma por cima). */}
      <Escolher
        rotulo={`Fórmula do dano na resposta ${nome}`}
        valor={resposta.formula === undefined ? FORMULA_DA_TECNICA : FORMULA_PROPRIA}
        opcoes={[
          { valor: FORMULA_DA_TECNICA, rotulo: 'a fórmula da técnica' },
          { valor: FORMULA_PROPRIA, rotulo: 'troca a fórmula do dano' },
        ]}
        onChange={(como) => {
          const { formula: _antes, ...sem } = resposta
          aoMudar(como === FORMULA_DA_TECNICA ? sem : { ...sem, formula: formulaDePartida(extras.mecanica) })
        }}
      />
      {resposta.formula !== undefined && <TextoCurto rotulo={`Fórmula nova do dano na resposta ${nome}`} valor={resposta.formula} maximo={FORMULA_MAX} placeholder="Espírito + 30" largo onChange={(formula) => aoMudar({ ...resposta, formula })} />}
      {/* P1: a forma da ficha com que esta resposta não vale (a mira a tira e o host a recusa); uma por técnica. */}
      {(resposta.naoValeCom !== undefined || (!extras.vetoEmOutra && extras.formas.length > 0)) && (
        <Escolher
          rotulo={`Forma que veta a resposta ${nome}`}
          valor={resposta.naoValeCom ?? VALE_SEMPRE}
          opcoes={opcoesDoVeto(extras.formas, resposta.naoValeCom)}
          onChange={(formaId) => {
            const { naoValeCom: _antes, ...sem } = resposta
            aoMudar(formaId === VALE_SEMPRE ? sem : { ...sem, naoValeCom: formaId })
          }}
        />
      )}
      {podeTirar && <Tirar rotulo={`Tirar a resposta ${nome}`} onClick={aoTirar} />}
    </li>
  )
}

function BlocoDaPergunta({ pergunta, indice, sozinha, extras, aoMudar, aoTirar }: { pergunta: PerguntaDaPeca; indice: number; sozinha: boolean; extras: Omit<ExtrasDaResposta, 'vetoEmOutra'> & { vetadas: number }; aoMudar: (pergunta: PerguntaDaPeca) => void; aoTirar: () => void }) {
  const { respostas } = pergunta
  return (
    <div className="lb-pc__bloco">
      <Frase>
        <Texto forte>{sozinha ? 'Pergunta' : `Pergunta ${indice + 1}`}</Texto>
        <TextoCurto rotulo={`Texto da pergunta ${indice + 1}`} valor={pergunta.texto} maximo={TEXTO_DA_PERGUNTA_MAX} placeholder="Como o golpe bate?" largo onChange={(texto) => aoMudar({ ...pergunta, texto })} />
        {!sozinha && <Tirar rotulo={`Tirar a pergunta ${indice + 1}`} onClick={aoTirar} />}
      </Frase>
      {/* P1: a resposta é escolha de quem usa (o robô Esperto pesa a fórmula que ela troca); desmarcada = fato do golpe. */}
      <Frase sub>
        <Caixa
          rotulo={`A pergunta ${indice + 1} é escolha de quem usa`}
          marcado={pergunta.escolha === true}
          onChange={(marcado) => {
            const { escolha: _antes, ...sem } = pergunta
            aoMudar(marcado ? { ...sem, escolha: true } : sem)
          }}
        />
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
            extras={{ mecanica: extras.mecanica, formas: extras.formas, vetoEmOutra: resposta.naoValeCom === undefined && extras.vetadas > 0 }}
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
export function PecaPergunta({ peca, mecanica, aoMudar, arredores }: PropsDaPeca<'pergunta'>) {
  const { perguntas } = peca
  // P1: as formas da ficha (o veto da resposta) e quantas respostas já são vetadas (uma por técnica).
  const formas = arredores?.personagem.abas.transformacoes ?? []
  const vetadas = respostasVetadas(perguntas)
  return (
    <>
      {perguntas.map((pergunta, indice) => (
        <BlocoDaPergunta
          key={indice}
          pergunta={pergunta}
          indice={indice}
          sozinha={perguntas.length === 1}
          extras={{ mecanica, formas, vetadas }}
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
