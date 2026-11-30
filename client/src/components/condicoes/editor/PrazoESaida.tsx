import type { ContextoDasFrases } from '../../../lib/condicoes/frasesDaCondicao'
import { quemApaga } from '../../../lib/condicoes/frasesDaCondicao'
import {
  CD_MAX,
  CD_MIN,
  FAMILIAS_QUE_AS_PILHAS_MULTIPLICAM,
  PAGA_MAX,
  PILHAS_MAX,
  PILHAS_MIN,
  PILHAS_MULTIPLICAM_PADRAO,
  pilhasMultiplicamDo,
  SAIDAS_DA_CONDICAO_MAX,
  TETO_DE_PILHAS_PADRAO,
  TURNOS_DO_PRAZO_MAX,
  TURNOS_PADRAO_DA_CONDICAO,
  type CondicaoMontada,
  type FamiliaDaPecaDaCondicao,
  type FamiliaQueAsPilhasMultiplicam,
  type PrazoDaCondicao,
  type SaidaDaCondicao,
  type TipoDaSaida,
} from '../../../lib/condicoes/modelo'
import { Caixa, Campo, Escolher, Frase, Nota, Numero, PorDaLista, Segmentos, Texto, Tirar } from '../../batalha/editor/pecas/controlesDaPeca'
import { PastilhaDeCondicao } from '../../PastilhaDeCondicao'
import { REGISTRO_DAS_PECAS_DA_CONDICAO, type AtributoDaPeca } from './registro'
import './pecas/estilo'
import {
  ATRIBUTO_DO_PAGAR_DE_PARTIDA,
  ATRIBUTOS_DA_FICHA,
  CD_DE_PARTIDA,
  COMO_SE_PAGA_NA_TELA,
  DE_NOVO_NA_TELA,
  MODOS_NA_TELA,
  O_QUE_SE_PAGA_NA_TELA,
  opcoesDosAtributos,
  PAGA_DE_PARTIDA,
  SAIDAS_NA_TELA,
  saidaNova,
  simboloDaFabricaPeloId,
  tiposDeDanoNaTela,
  turnos,
  type OpcaoDaCondicao,
} from './pecas/vocabulario'

type SaidaPagando = Extract<SaidaDaCondicao, { tipo: 'pagar' }>

/** O tamanho da pastilha na linha de quem apaga (o `pastilha(o, 22)` do protótipo). */
const PASTILHA_NA_LINHA = 20
/** As saídas que não têm o que mudar entre uma e outra: uma basta, a segunda seria a mesma regra duas vezes. */
const SAIDAS_UNICAS: readonly TipoDaSaida[] = ['cura', 'agir']
const TIPOS_DA_SAIDA_POR_DANO = tiposDeDanoNaTela('de')

/** O nome curto da saída, para o rótulo do "×" ("Tirar a saída Ao receber cura"). */
function nomeDaSaida(tipo: TipoDaSaida): string {
  return SAIDAS_NA_TELA.find((opcao) => opcao.valor === tipo)?.rotulo ?? tipo
}

/**
 * O "pagar e/ou teste" com outro jeito: o que o jeito novo usa e não estava gravado volta ao de partida
 * (o leitor recusa um "pagar" sem o quanto, ou um "teste" sem atributo e CD); o resto fica como estava,
 * para o número voltar quando o mestre volta ao jeito de antes.
 */
function comComo(saida: SaidaPagando, como: SaidaPagando['como']): SaidaPagando {
  return {
    ...saida,
    como,
    v: saida.v ?? PAGA_DE_PARTIDA,
    atr: saida.atr ?? ATRIBUTO_DO_PAGAR_DE_PARTIDA,
    cd: saida.cd ?? CD_DE_PARTIDA,
  }
}

/** Kit magnético (lacuna 7): liga ou tira o "conta na vez de quem pôs" (desligado = sem o campo, a condição de antes). */
function comContaNaVez(prazo: PrazoDaCondicao, liga: boolean): PrazoDaCondicao {
  const { contaNaVez: _contaNaVez, ...sem } = prazo
  return liga ? { ...sem, contaNaVez: 'quemPos' } : sem
}

/** Kit magnético (lacuna 8): liga ou tira o "um alvo por vez". */
function comUmAlvo(prazo: PrazoDaCondicao, liga: boolean): PrazoDaCondicao {
  const { umAlvo: _umAlvo, ...sem } = prazo
  return liga ? { ...sem, umAlvo: true } : sem
}

/** Condições personalizáveis (§1 linha 16): liga ou tira o "sai também com golpe de ajuda" do "até o próximo golpe". */
function comTiraComAjuda(prazo: PrazoDaCondicao, liga: boolean): PrazoDaCondicao {
  const { tiraComAjuda: _tiraComAjuda, ...sem } = prazo
  return liga ? { ...sem, tiraComAjuda: true } : sem
}

/**
 * Condições personalizáveis (§1 linha 15, D6): uma família a mais ou a menos no que as pilhas e a força multiplicam.
 * A lista fica na ordem da tela; igual ao padrão (a vez e o atributo) = sem o campo, como a condição de antes; vazia vale.
 */
function comMultiplicada(prazo: PrazoDaCondicao, familia: FamiliaQueAsPilhasMultiplicam, liga: boolean): PrazoDaCondicao {
  const atuais = pilhasMultiplicamDo(prazo)
  const lista = FAMILIAS_QUE_AS_PILHAS_MULTIPLICAM.filter((cada) => (cada === familia ? liga : atuais.includes(cada)))
  const { pilhasMultiplicam: _pilhasMultiplicam, ...sem } = prazo
  const comoOPadrao = lista.length === PILHAS_MULTIPLICAM_PADRAO.length && PILHAS_MULTIPLICAM_PADRAO.every((cada) => lista.includes(cada))
  return comoOPadrao ? sem : { ...sem, pilhasMultiplicam: lista }
}

/** A peça é de uma família que as pilhas e a força podem multiplicar. */
function ehMultiplicavel(tipo: FamiliaDaPecaDaCondicao): tipo is FamiliaQueAsPilhasMultiplicam {
  return FAMILIAS_QUE_AS_PILHAS_MULTIPLICAM.some((familia) => familia === tipo)
}

interface LinhaDaSaidaProps {
  saida: SaidaDaCondicao
  atributos: readonly OpcaoDaCondicao<string>[]
  aoMudar: (saida: SaidaDaCondicao) => void
}

/** O corpo de uma saída, na frase do protótipo (`linhaSaida`). */
function CorpoDaSaida({ saida, atributos, aoMudar }: LinhaDaSaidaProps) {
  switch (saida.tipo) {
    case 'teste':
      return (
        <>
          <Texto forte>Teste por turno</Texto>
          <Texto>no fim da vez:</Texto>
          <Escolher rotulo="Atributo do teste" valor={saida.atr} opcoes={atributos} onChange={(atr) => aoMudar({ ...saida, atr })} />
          <ContraDoTeste saida={saida} atributos={atributos} aoMudar={aoMudar} />
        </>
      )
    case 'pagar':
      return <CorpoDoPagar saida={saida} atributos={atributos} aoMudar={aoMudar} />
    case 'cura':
      return (
        <>
          <Texto forte>Ao receber cura</Texto>
          <Texto>qualquer cura tira a condição</Texto>
        </>
      )
    case 'dano':
      return (
        <>
          <Texto forte>Ao tomar dano</Texto>
          <Escolher rotulo="De que tipo" valor={saida.dano} opcoes={TIPOS_DA_SAIDA_POR_DANO} onChange={(dano) => aoMudar({ ...saida, dano })} />
        </>
      )
    case 'agir':
      return <Texto forte>Ao atacar ou usar técnica</Texto>
  }
}

/** "Na vez dele, tenta sair": só pagar, só o teste, pagar E o teste, ou pagar OU o teste. */
function CorpoDoPagar({ saida, atributos, aoMudar }: { saida: SaidaPagando; atributos: readonly OpcaoDaCondicao<string>[]; aoMudar: (saida: SaidaDaCondicao) => void }) {
  const paga = saida.como !== 'teste'
  const testa = saida.como !== 'pagar'
  return (
    <>
      <Texto forte>Na vez dele, tenta sair</Texto>
      <Segmentos rotulo="Pagar e ou teste" valor={saida.como} opcoes={COMO_SE_PAGA_NA_TELA} onChange={(como) => aoMudar(comComo(saida, como))} />
      <span className="lb-cd-quebra" aria-hidden="true" />
      {paga && (
        <>
          <Texto>paga</Texto>
          {saida.paga !== 'acao' && (
            <Numero rotulo="Quanto paga" valor={saida.v ?? PAGA_DE_PARTIDA} minimo={1} maximo={PAGA_MAX} onChange={(v) => aoMudar({ ...saida, v })} />
          )}
          <Escolher rotulo="Com o quê" valor={saida.paga} opcoes={O_QUE_SE_PAGA_NA_TELA} onChange={(com) => aoMudar({ ...saida, paga: com, v: saida.v ?? PAGA_DE_PARTIDA })} />
        </>
      )}
      {paga && testa && <Texto>{saida.como === 'e' ? 'e passa num' : 'ou passa num'}</Texto>}
      {testa && (
        <>
          <Texto>teste de</Texto>
          <Escolher rotulo="Atributo do teste" valor={saida.atr ?? ATRIBUTO_DO_PAGAR_DE_PARTIDA} opcoes={atributos} onChange={(atr) => aoMudar({ ...saida, atr })} />
          <ContraDoTeste saida={{ ...saida, cd: saida.cd ?? CD_DE_PARTIDA }} atributos={atributos} aoMudar={aoMudar} />
        </>
      )}
    </>
  )
}

type SaidaComTeste = Extract<SaidaDaCondicao, { tipo: 'teste' | 'pagar' }>

/** O valor do "contra" que quer dizer a CD fixa (o atributo de quem pôs é o id do atributo). */
const CONTRA_A_CD = '__cd'

/**
 * Agarrão completo (pedido de 30/11/2026, parte 3): o teste é contra a CD fixa ou resistido contra um atributo de QUEM PÔS
 * (a Força contra a Força). A CD fica gravada para quando o mestre volta a ela.
 */
function ContraDoTeste({ saida, atributos, aoMudar }: { saida: SaidaComTeste & { cd: number }; atributos: readonly OpcaoDaCondicao<string>[]; aoMudar: (saida: SaidaDaCondicao) => void }) {
  const opcoes: OpcaoDaCondicao<string>[] = [{ valor: CONTRA_A_CD, rotulo: 'CD fixa' }, ...atributos.map((opcao) => ({ ...opcao, rotulo: `${opcao.rotulo} de quem pôs` }))]
  const semContra: SaidaComTeste = { ...saida }
  delete semContra.contra
  return (
    <>
      <Texto>contra</Texto>
      <Escolher rotulo="Contra o quê" valor={saida.contra ?? CONTRA_A_CD} opcoes={opcoes} onChange={(contra) => aoMudar(contra === CONTRA_A_CD ? semContra : { ...semContra, contra })} />
      {saida.contra === undefined && <Numero rotulo="CD" valor={saida.cd} minimo={CD_MIN} maximo={CD_MAX} onChange={(cd) => aoMudar({ ...saida, cd })} />}
    </>
  )
}

export interface PrazoESaidaProps {
  /** A condição montada (com os padrões): o prazo e as saídas que se editam, e o id para achar quem a apaga. */
  condicao: CondicaoMontada
  aoMudarPrazo: (prazo: PrazoDaCondicao) => void
  aoMudarSaidas: (saidas: SaidaDaCondicao[]) => void
  /** O catálogo em volta: quem apaga esta (as linhas tracejadas, só de leitura). */
  contexto: ContextoDasFrases
  /** Os atributos dos testes de saída (o sistema da mesa); sem eles, os 8 da ficha. */
  atributos?: readonly AtributoDaPeca[]
  /** A pastilha das que apagam esta; sem ela, só as de fábrica têm pastilha. */
  pastilhaDe?: typeof simboloDaFabricaPeloId
  /** O "Ver X" da linha de quem apaga: abre aquela condição. Sem ele, a linha não tem o botão. */
  aoVerCondicao?: (id: string) => void
}

/**
 * PRAZO, PILHAS E SAÍDA (`blocoPrazo` do protótipo), a seção fixa de toda condição: quanto dura, o que
 * acontece se ganhar de novo (o prazo recomeça, soma uma pilha até o teto, ou nada muda) e os jeitos de
 * sair antes (basta um). Quem apaga esta pela Contra-condição aparece aqui como linha tracejada: a regra
 * mora na outra (D: uma coisa, um lugar), e o "Ver" leva até ela.
 *
 * Os turnos e o teto ficam gravados mesmo fora do modo deles (`PrazoDaCondicao`): o número volta quando
 * o mestre volta ao modo.
 *
 * Condições personalizáveis (§1 linhas 15 e 16, E5): o que vinha embutido virou caixa. O que as pilhas e a força da
 * habilidade multiplicam (`pilhasMultiplicam`; padrão o Efeito na vez e o Muda atributo) e, no "até o próximo golpe",
 * o "sai também com golpe de ajuda" (`tiraComAjuda`; padrão não, a Redoma das fichas sim). O "sai com ajuda" também
 * fica gravado fora do modo dele.
 */
export function PrazoESaida({ condicao, aoMudarPrazo, aoMudarSaidas, contexto, atributos = ATRIBUTOS_DA_FICHA, pastilhaDe = simboloDaFabricaPeloId, aoVerCondicao }: PrazoESaidaProps) {
  const { prazo, saidas } = condicao
  const opcoesDoTeste = opcoesDosAtributos(atributos)
  const derivadas = quemApaga(condicao, contexto)
  const nTurnos = prazo.n ?? TURNOS_PADRAO_DA_CONDICAO
  const teto = prazo.teto ?? TETO_DE_PILHAS_PADRAO
  const podePor = SAIDAS_NA_TELA.filter((opcao) => !SAIDAS_UNICAS.includes(opcao.valor) || !saidas.some((saida) => saida.tipo === opcao.valor))
  const multiplicadas = pilhasMultiplicamDo(prazo)
  // O "multiplicam" só aparece quando conta: com pilha, ou com peça de número que a força da habilidade multiplicaria.
  const mostraMultiplica = prazo.deNovo === 'pilha' || condicao.pecas.some((peca) => ehMultiplicavel(peca.tipo))

  const mudarSaida = (indice: number, saida: SaidaDaCondicao) => aoMudarSaidas(saidas.map((outra, i) => (i === indice ? saida : outra)))
  const tirarSaida = (indice: number) => aoMudarSaidas(saidas.filter((_, i) => i !== indice))

  return (
    <div className="lb-cd-prazo">
      <Frase>
        <Texto forte>Dura</Texto>
        <Segmentos rotulo="Quanto dura" valor={prazo.modo} opcoes={MODOS_NA_TELA} onChange={(modo) => aoMudarPrazo({ ...prazo, modo })} />
        {prazo.modo === 'turnos' && (
          <>
            <Numero rotulo="Turnos" valor={nTurnos} minimo={1} maximo={TURNOS_DO_PRAZO_MAX} onChange={(n) => aoMudarPrazo({ ...prazo, n })} />
            <Texto>{turnos(nTurnos)}</Texto>
            <Caixa rotulo="contados na vez de quem pôs" marcado={prazo.contaNaVez === 'quemPos'} onChange={(liga) => aoMudarPrazo(comContaNaVez(prazo, liga))} />
          </>
        )}
      </Frase>
      {prazo.modo === 'proximoGolpe' && (
        <Frase sub>
          <Caixa rotulo="Sai também com golpe de ajuda (cura ou reforço nele)" marcado={prazo.tiraComAjuda === true} onChange={(liga) => aoMudarPrazo(comTiraComAjuda(prazo, liga))} />
        </Frase>
      )}
      {prazo.modo === 'turnos' && prazo.contaNaVez === 'quemPos' && (
        <Nota>{`Desconta no fim da vez de quem pôs, e a vez em que pôs não conta: ${nTurnos} ${nTurnos === 1 ? 'turno' : 'turnos'} = até o fim da ${nTurnos === 1 ? 'próxima vez' : `${nTurnos}ª vez seguinte`} dele. Posta pelo mestre, conta na vez de quem tem.`}</Nota>
      )}
      <Frase>
        <Caixa rotulo="Um alvo por vez: pôr em outro tira do anterior" marcado={prazo.umAlvo === true} onChange={(liga) => aoMudarPrazo(comUmAlvo(prazo, liga))} />
      </Frase>
      {prazo.umAlvo === true && <Nota>Vale para quem pôs: cada personagem mantém a condição em uma ficha só. A posta pelo mestre não troca de alvo.</Nota>}

      <Frase>
        <Texto forte>Se ganhar de novo</Texto>
        <Segmentos rotulo="Se ganhar de novo" valor={prazo.deNovo} opcoes={DE_NOVO_NA_TELA} onChange={(deNovo) => aoMudarPrazo({ ...prazo, deNovo })} />
        {prazo.deNovo === 'pilha' && (
          <>
            <Texto>até</Texto>
            <Numero rotulo="Teto de pilhas" valor={teto} minimo={PILHAS_MIN} maximo={PILHAS_MAX} onChange={(n) => aoMudarPrazo({ ...prazo, teto: n })} />
            <Texto>pilhas</Texto>
          </>
        )}
      </Frase>
      {mostraMultiplica && (
        <Frase sub>
          <Texto>{prazo.deNovo === 'pilha' ? 'As pilhas e a força da habilidade multiplicam' : 'A força da habilidade multiplica'}</Texto>
          {FAMILIAS_QUE_AS_PILHAS_MULTIPLICAM.map((familia) => (
            <Caixa key={familia} rotulo={REGISTRO_DAS_PECAS_DA_CONDICAO[familia].nome} marcado={multiplicadas.includes(familia)} onChange={(liga) => aoMudarPrazo(comMultiplicada(prazo, familia, liga))} />
          ))}
        </Frase>
      )}
      {mostraMultiplica && (
        <Nota>
          {multiplicadas.length === 0
            ? 'Nada multiplica: as pilhas só contam, e a força da habilidade não muda os números.'
            : prazo.deNovo === 'pilha'
              ? 'Cada pilha soma de novo os números das peças marcadas; a força ×N da habilidade que a põe multiplica as mesmas.'
              : 'A habilidade que a põe pode dar força ×N: ela multiplica os números das peças marcadas.'}
        </Nota>
      )}

      <Campo rotulo="Sai antes, se (basta uma)">
        {saidas.length > 0 || derivadas.length > 0 ? (
          <ul className="lb-pc__lista">
            {saidas.map((saida, indice) => (
              // A posição é a identidade da saída: duas do mesmo tipo (dano de Fogo e de Gelo) são linhas diferentes.
              <li key={indice} className="lb-pc__item">
                <CorpoDaSaida saida={saida} atributos={opcoesDoTeste} aoMudar={(nova) => mudarSaida(indice, nova)} />
                <Tirar rotulo={`Tirar a saída ${nomeDaSaida(saida.tipo)}`} onClick={() => tirarSaida(indice)} />
              </li>
            ))}
            {derivadas.map((outra) => {
              const simbolo = pastilhaDe(outra.id)
              return (
                <li key={outra.id} className="lb-pc__item lb-cd-lido">
                  {simbolo === null ? <span className="lb-cd-chip__sem" aria-hidden="true" /> : <PastilhaDeCondicao symbol={simbolo} tamanho={PASTILHA_NA_LINHA} />}
                  <Texto>
                    {/* "de", não "da": serve a todo nome (o Molhado, a Bênção), como a frase do cartão (`quemApaga`). */}
                    Sai se ganhar <b>{outra.nome}</b>: está na Contra-condição de {outra.nome}.
                  </Texto>
                  {aoVerCondicao !== undefined && (
                    <button type="button" className="lb-ed__bt lb-ed__bt--p" onClick={() => aoVerCondicao(outra.id)}>
                      Ver {outra.nome}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <Nota>Nenhuma: sai só pelo prazo.</Nota>
        )}
        {saidas.length < SAIDAS_DA_CONDICAO_MAX ? (
          <PorDaLista rotulo="Saída" opcoes={podePor} onPor={(tipo) => aoMudarSaidas([...saidas, saidaNova(tipo)])} />
        ) : (
          <Nota>{`No máximo ${SAIDAS_DA_CONDICAO_MAX} jeitos de sair.`}</Nota>
        )}
      </Campo>
    </div>
  )
}
