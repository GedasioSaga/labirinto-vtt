import { useId, type ReactNode } from 'react'
import { AURAS, type TipoDeAura } from '../../../../lib/auras'
import { NOME_DO_SELO_MAX } from '../../../../lib/batalha/combate'
import type { Limite } from '../../../../lib/batalha/mecanica/modelo'
import { CHAVE_DO_ALCANCE_DA_FORMA, CHAVE_DO_DANO_DA_FORMA } from '../../../../lib/ajusteDaFicha'
import { ATRIBUTO_DA_VELOCIDADE, CASAS_DA_FORMA_MAX, DANO_DA_FORMA_MAX, ESCUDO_DA_FORMA_MAX, FADIGA_PORCENTO_MAX, FADIGA_PORCENTO_MIN, FADIGA_PORCENTO_PADRAO, MODS_DA_FORMA_MAX, MULTIPLICA_DA_FORMA_MAX, MULTIPLICA_DA_FORMA_MIN, NOME_CURTO_MAX, NOME_DA_FADIGA, PECA_DE_PARTIDA, QUEM_NA_AREA_DA_FORMA, type EfeitoDaForma, type FimDaForma, type LigaSozinha, type MarcaDaForma, type ModDaForma, type PecaTransformacao, type QuandoOGatilhoDispara, type SaidaDaForma } from '../../../../lib/batalha/mecanica/pecas'
import { fraseDoCustoEDaAcao, frasesDosOutrosCustos } from '../../../../lib/batalha/mecanica/resumo'
import { NOMES_DOS_TIPOS_DE_DANO, TIPOS_DE_DANO } from '../../../../lib/condicoes/modelo'
import { SoSe } from '../../blocos/SoSe'
import type { ValeEmDoGolpe } from '../../../../lib/batalha/requisitos/modelo'
import { condicaoDaFabrica, desviaComDesvantagem } from '../../../../lib/condicoes/fabrica'
import { fraseCurta } from '../../../../lib/condicoes/frasesDaCondicao'
import { legadoDaFadiga } from '../../../../lib/condicoes/legado'
import { chaveDaCondicao } from '../../../../lib/condicoes/modelo'
import { SeletorDeCondicao } from '../../blocos/SeletorDeCondicao'
import { condicaoDoSeletor, useCatalogoDoSeletor } from './condicoesNoSeletor'
import { Caixa, Campo, Escolher, EscolherCondicao, Frase, Mais, Nota, Numero, PorDaLista, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import { FiltroDoGolpe } from './ValeEmDoMedidor'
import { RegraDeAntes } from './RegraDeAntes'
import { Glifo } from './glifos'
import { LinhaParaLigar } from './LinhaParaLigar'
import { comATecnicaNaForma, comATecnicaNoGrupo, comATecnicaTrancada, partesDoGrupo, pedeAForma, tecnicasDaFicha, trancaAForma, valeNoGrupo } from './ligacoes'
import type { ArredoresDaPeca, PropsDaPeca } from './registro'
import { formaDoTipo, formaNoJeito, fraseDaForma, jeitoDaForma, tipoDaFormaAgora, TIPOS_DA_FORMA, type FormaNoEditor, type JeitoDaForma, type TipoDaForma } from './tiposDaForma'
import { ATRIBUTOS_DAS_PECAS, STATUS_DAS_PECAS, semOItem, trocado, turnos, vezes } from './vocabulario'

/** Os turnos de partida quando "alguns turnos" volta a valer (o `dura` do `pecaNova`). */
const DURA_DE_PARTIDA = 3
/** Os usos por batalha quando a caixa liga (o `usos` do protótipo). */
const USOS_DE_PARTIDA = 1
const USOS_MAX = 10
/** Quanto o atributo novo do "+ Atributo" muda. */
const MOD_DE_PARTIDA = 10

/** O limite com os usos por batalha (`null` = sem limite). A espera em rodadas sai: o motor guarda um tempo só. */
function limiteComUsos(limite: Limite, usos: number | null): Limite {
  const { recarga: _espera, usosPorBatalha: _antes, ...resto } = limite
  return usos === null ? resto : { ...resto, usosPorBatalha: usos }
}

/** M1 (D2): o "multiplica" novo nasce em x1,2 (a Ignição). */
const MULTIPLICA_DE_PARTIDA = 120
const COMO_MUDA: readonly { valor: 'soma' | 'multiplica'; rotulo: string }[] = [
  { valor: 'soma', rotulo: 'Soma' },
  { valor: 'multiplica', rotulo: 'Multiplica' },
]

/** M1 (D2): a linha do atributo troca entre somar e multiplicar (o número volta ao de partida de cada um). */
function modComOModo(mod: ModDaForma, modo: 'soma' | 'multiplica', sinal: 1 | -1): ModDaForma {
  return modo === 'multiplica' ? { atributo: mod.atributo, valor: MULTIPLICA_DE_PARTIDA, modo } : { atributo: mod.atributo, valor: sinal * MOD_DE_PARTIDA }
}

/**
 * Rodada 2 (pendência 33): o que a linha "Muda" da forma aplica de verdade no cartão (`atributoComposto` e `maximoComposto`):
 * os 8 atributos, a Velocidade (a Agilidade), o SP e a Vida. Escudo (a forma tem a linha dela) e CA o cartão não aplica:
 * saíram da lista; a linha já gravada com um deles continua com o nome, para trocar ou tirar. Item 35 (07/12): Dano e
 * Alcance voltam, aplicados no golpe (`partesDoDanoDaForma`, `alcanceDaForma`); a CA ficou fora por ordem do dono.
 */
const STATUS_DA_FORMA = new Set<string>([...ATRIBUTOS_DAS_PECAS.map((opcao) => opcao.valor), ATRIBUTO_DA_VELOCIDADE, 'sp', 'vida', CHAVE_DO_DANO_DA_FORMA, CHAVE_DO_ALCANCE_DA_FORMA])

/** Item 35 (D35-4): o Alcance só soma; o "multiplica" fica no atributo, no recurso e no Dano. */
const SO_SOMA = new Set<string>([CHAVE_DO_ALCANCE_DA_FORMA])

/** A linha com o atributo trocado; para um que só soma, o "multiplica" volta a "soma" (o número de partida). */
function modComOAtributo(mod: ModDaForma, atributo: string, sinal: 1 | -1): ModDaForma {
  return SO_SOMA.has(atributo) && mod.modo === 'multiplica' ? modComOModo({ ...mod, atributo }, 'soma', sinal) : { ...mod, atributo }
}

function ListaDeMods({ rotulo, mods, sinal, aoMudar, comMultiplica = false }: { rotulo: string; mods: readonly ModDaForma[]; sinal: 1 | -1; aoMudar: (mods: ModDaForma[]) => void; comMultiplica?: boolean }) {
  const livre = STATUS_DAS_PECAS.find((opcao) => STATUS_DA_FORMA.has(opcao.valor) && !mods.some((mod) => mod.atributo === opcao.valor))
  const nomeDe = (atributo: string) => STATUS_DAS_PECAS.find((opcao) => opcao.valor === atributo)?.rotulo ?? atributo
  return (
    <>
      {mods.length > 0 && (
        <ul className="lb-pc__lista">
          {mods.map((mod, indice) => (
            // A posição é a identidade: trocar o atributo pela lista não pode remontar a linha (o foco sumiria).
            <li key={indice} className="lb-pc__item">
              <Escolher
                rotulo={`${rotulo}: atributo`}
                valor={mod.atributo}
                // O mesmo atributo duas vezes o leitor recusa: os já usados (menos o desta linha) saem da lista.
                opcoes={STATUS_DAS_PECAS.filter((opcao) => opcao.valor === mod.atributo || (STATUS_DA_FORMA.has(opcao.valor) && !mods.some((outro) => outro.atributo === opcao.valor)))}
                onChange={(atributo) => aoMudar(trocado(mods, indice, modComOAtributo(mod, atributo, sinal)))}
              />
              {/* O "multiplica" já gravado no Alcance mostra a escolha, para voltar a "soma". */}
              {comMultiplica && (!SO_SOMA.has(mod.atributo) || mod.modo === 'multiplica') && (
                <Escolher rotulo={`${rotulo}: como muda`} valor={mod.modo ?? 'soma'} opcoes={COMO_MUDA} onChange={(modo) => aoMudar(trocado(mods, indice, modComOModo(mod, modo, sinal)))} />
              )}
              {mod.modo === 'multiplica' ? (
                <>
                  <Numero rotulo={`${rotulo}: quantos %`} valor={mod.valor} minimo={MULTIPLICA_DA_FORMA_MIN} maximo={MULTIPLICA_DA_FORMA_MAX} onChange={(valor) => aoMudar(trocado(mods, indice, { ...mod, valor }))} />
                  <Texto>{`% (x${(mod.valor / 100).toLocaleString('pt-BR')})`}</Texto>
                </>
              ) : (
                <Numero rotulo={`${rotulo}: quanto`} valor={mod.valor} minimo={-200} maximo={200} semZero onChange={(valor) => aoMudar(trocado(mods, indice, { ...mod, valor }))} />
              )}
              <Tirar rotulo={`Tirar ${nomeDe(mod.atributo)}`} onClick={() => aoMudar(semOItem(mods, indice))} />
            </li>
          ))}
        </ul>
      )}
      {livre !== undefined && mods.length < MODS_DA_FORMA_MAX && (
        <div>
          <Mais onClick={() => aoMudar([...mods, { atributo: livre.valor, valor: sinal * MOD_DE_PARTIDA }])}>Atributo</Mais>
        </div>
      )}
    </>
  )
}

/**
 * As técnicas da forma (D8): as que pedem "Numa forma <esta>" nos Requisitos delas. A lista mora lá;
 * aqui ela aparece e, com a ficha em volta, liga e desliga pelo requisito da técnica.
 */
function TecnicasDaForma({ arredores, grupo }: { arredores: ArredoresDaPeca | undefined; grupo: string }) {
  if (arredores === undefined) return <Nota>Cada técnica da forma pede «Numa forma» nos Requisitos dela: só dá para usar enquanto a forma durar.</Nota>
  const forma = arredores.cartao
  const partes = partesDoGrupo(arredores.personagem, forma, grupo)
  const tecnicas = tecnicasDaFicha(arredores.personagem, forma.id)
  const daForma = tecnicas.filter((cartao) => pedeAForma(cartao, forma))
  const outras = tecnicas.filter((cartao) => !daForma.includes(cartao))
  const mudar = arredores.aoMudarOutroCartao
  return (
    <Frase>
      <Texto>Técnicas da forma (só dá para usar enquanto durar):</Texto>
      {daForma.length === 0 && <Texto>nenhuma ainda</Texto>}
      {daForma.map((cartao) => (
        <span key={cartao.id} className="lb-pc__etq lb-pc__etq--selo">
          {cartao.nome.trim()}
          {mudar !== undefined && (
            <button type="button" className="lb-pc__etq-x" aria-label={`Tirar ${cartao.nome.trim()} da forma`} title="Tira o «Numa forma» dos Requisitos dela" onClick={() => mudar(comATecnicaNaForma(cartao, forma, false))}>
              <Glifo nome="x" />
            </button>
          )}
        </span>
      ))}
      {mudar !== undefined && outras.length > 0 && (
        <PorDaLista
          rotulo="Técnica"
          opcoes={outras.map((cartao) => ({ valor: cartao.id, rotulo: cartao.nome.trim() }))}
          onPor={(id) => {
            const cartao = outras.find((candidato) => candidato.id === id)
            if (cartao !== undefined) mudar(comATecnicaNaForma(cartao, forma, true))
          }}
        />
      )}
      <span className="lb-pc__nota-curta">grava «Numa forma {forma.nome || 'esta'}» nos Requisitos de cada uma</span>
      {/* Transformações (M2, D5): a cópia única vale em todas as Partes do grupo ("Um destes" com o B3 de cada Parte). */}
      {mudar !== undefined && partes.length >= 2 && daForma.length > 0 && (
        <Caixa
          rotulo="As mesmas técnicas valem em todos os níveis do grupo"
          marcado={daForma.every((cartao) => valeNoGrupo(cartao, partes))}
          onChange={(marcado) => daForma.forEach((cartao) => mudar(comATecnicaNoGrupo(cartao, forma, partes, marcado)))}
        />
      )}
    </Frase>
  )
}

/**
 * Transformações (M2): as técnicas que a forma TRANCA enquanto dura. Um lugar só: o requisito da técnica (B3 "Numa forma
 * <esta>" com "não"); o menu do mestre e do jogador a apaga com o motivo, e o host recusa, pelos requisitos de sempre.
 */
function TrancaEnquantoDura({ arredores }: { arredores: ArredoresDaPeca | undefined }) {
  if (arredores?.aoMudarOutroCartao === undefined) return null
  const mudar = arredores.aoMudarOutroCartao
  const forma = arredores.cartao
  const tecnicas = tecnicasDaFicha(arredores.personagem, forma.id).filter((cartao) => !pedeAForma(cartao, forma))
  const trancadas = tecnicas.filter((cartao) => trancaAForma(cartao, forma))
  const outras = tecnicas.filter((cartao) => !trancadas.includes(cartao))
  return (
    <Frase>
      <Texto>Tranca enquanto dura (não dá para usar com a forma ligada):</Texto>
      {trancadas.length === 0 && <Texto>nenhuma</Texto>}
      {trancadas.map((cartao) => (
        <span key={cartao.id} className="lb-pc__etq lb-pc__etq--selo">
          {cartao.nome.trim()}
          <button type="button" className="lb-pc__etq-x" aria-label={`Destrancar ${cartao.nome.trim()}`} title="Tira o «fora da forma» dos Requisitos dela" onClick={() => mudar(comATecnicaTrancada(cartao, forma, false))}>
            <Glifo nome="x" />
          </button>
        </span>
      ))}
      {outras.length > 0 && (
        <PorDaLista
          rotulo="Técnica trancada"
          opcoes={outras.map((cartao) => ({ valor: cartao.id, rotulo: cartao.nome.trim() }))}
          onPor={(id) => {
            const cartao = outras.find((candidato) => candidato.id === id)
            if (cartao !== undefined) mudar(comATecnicaTrancada(cartao, forma, true))
          }}
        />
      )}
      <span className="lb-pc__nota-curta">grava «fora da forma {forma.nome || 'esta'}» nos Requisitos de cada uma</span>
    </Frase>
  )
}

/** T2: as cinco partes do editor da forma: os 3 eixos que o dono citou, mais Como acaba e Depois (prototipo.html, bloco 3). */
const PARTES_DA_FORMA = [
  { chave: 'liga', n: 1, titulo: 'Condições para ativar', curto: 'Ativar' },
  { chave: 'status', n: 2, titulo: 'Status temporário', curto: 'Status' },
  { chave: 'libera', n: 3, titulo: 'Libera habilidades', curto: 'Habilidades' },
  { chave: 'acaba', n: 4, titulo: 'Como acaba', curto: 'Acaba' },
  { chave: 'depois', n: 5, titulo: 'Depois', curto: 'Depois' },
] as const
type ChaveDaParte = (typeof PARTES_DA_FORMA)[number]['chave']

/** T2: o Jeito de ligar (a Overload é a mesma da linha Ação: um lugar só, o limite da mecânica). */
const JEITOS: readonly { valor: JeitoDaForma; rotulo: string }[] = [
  { valor: 'quando', rotulo: 'Quando eu quiser' },
  { valor: 'overload', rotulo: 'Overload' },
  { valor: 'gatilho', rotulo: 'Sozinha, por gatilho' },
]

/**
 * TRANSFORMAÇÃO (mecânica 5 a 15; T2 de docs/design/transformacoes/PLANO.md): o editor da forma em 5 partes, na ordem do
 * protótipo aprovado. No topo, a frase do que o app vai fazer (a mesma do quadro MECÂNICA) e os 8 tipos como pontos de
 * partida (`formaDoTipo`: o clique preenche os campos, nenhum modo escondido). Os controles são os de sempre, cada um
 * gravando o mesmo campo de antes; só mudaram de lugar.
 */
export function PecaTransformacao({ peca, mecanica, aoMudar, aoMudarAMecanica, arredores }: PropsDaPeca<'transformacao'>) {
  const overload = mecanica.limite.overload === true
  const usos = mecanica.limite.usosPorBatalha
  const prefixo = useId()
  const idDa = (chave: ChaveDaParte) => `${prefixo}-${chave}`
  const requisitos = arredores?.requisitosDoCartao
  const atual: FormaNoEditor = requisitos === undefined ? { peca, mecanica } : { peca, mecanica, requisitos }
  const mudarAForma = (nova: FormaNoEditor) => aoMudarAMecanica(nova.mecanica)
  // M3b: o tipo Carregada põe (e os outros tiram) a Concentração do "Para ligar": a mecânica e os requisitos num passo só.
  const mudarOTipo = (nova: FormaNoEditor) => {
    const gravar = arredores?.aoMudarOsRequisitos
    if (gravar !== undefined && nova.requisitos !== requisitos) gravar(nova.requisitos, nova.mecanica)
    else mudarAForma(nova)
  }
  const ficha = arredores?.fichaAberta
  const invocaNaForma = (mecanica.pecas ?? []).some((outra) => outra.tipo === 'invocacao' && outra.dura === 'forma')
  const dePe = (mecanica.pecas ?? []).find((outra) => outra.tipo === 'dePe')
  return (
    <>
      <ResumoDaForma frases={fraseDaForma(peca, mecanica, arredores, ficha)} />
      <TiposDaForma agora={tipoDaFormaAgora(atual)} onEscolher={(tipo) => mudarOTipo(formaDoTipo(tipo, atual, arredores?.cartao.nome ?? ''))} />
      <IrParaAParte idDa={idDa} />

      <ParteDaForma id={idDa('liga')} n={1} titulo="Condições para ativar">
        <Frase>
          <Texto forte>Jeito</Texto>
          <Segmentos rotulo="Jeito" valor={jeitoDaForma(atual)} opcoes={JEITOS} onChange={(jeito) => mudarAForma(formaNoJeito(jeito, atual))} />
        </Frase>
        {overload && (
          <p className="lb-pc__frase lb-pc__frase--sub">
            <span className="lb-pc__etq lb-pc__etq--selo">
              <Glifo nome="overload" />
              Overload
            </span>
            <Texto>1 por batalha. Ligar não erra e ninguém desvia: só outra Overload defende.</Texto>
          </p>
        )}
        <GatilhoDaForma peca={peca} aoMudar={aoMudar} />
        {!overload && (
          <Frase>
            <Caixa rotulo="Pode ligar só" marcado={usos !== undefined} onChange={(marcado) => aoMudarAMecanica({ ...mecanica, limite: limiteComUsos(mecanica.limite, marcado ? USOS_DE_PARTIDA : null) })} />
            {usos === undefined ? (
              <Texto>algumas vezes por batalha (sem a caixa, liga sempre que tiver o custo)</Texto>
            ) : (
              <>
                <Numero rotulo="Usos por batalha" valor={usos} minimo={1} maximo={USOS_MAX} onChange={(n) => aoMudarAMecanica({ ...mecanica, limite: limiteComUsos(mecanica.limite, n) })} />
                <Texto>{`${vezes(usos)} por batalha`}</Texto>
              </>
            )}
            {mecanica.limite.recarga !== undefined && <span className="lb-pc__nota-curta">marcar troca a espera de {mecanica.limite.recarga} rodadas da linha Custo</span>}
          </Frase>
        )}
        <p className="lb-pc__lido">
          <span className="lb-pc__lido-rot">Ligar</span>
          <span>
            {[fraseDoCustoEDaAcao(mecanica, ficha), ...frasesDosOutrosCustos(mecanica, ficha)].join(' ')}
            <span className="lb-pc__nota-curta"> (a ação e o custo mudam nas linhas Ação e Custo)</span>
          </span>
        </p>
        <LinhaParaLigar arredores={arredores} />
        <AreaDaForma rotulo="Ao ligar" efeito={peca.aoLigar} aoMudar={(aoLigar) => aoMudar(comParte(peca, 'aoLigar', aoLigar))} />
      </ParteDaForma>

      <ParteDaForma id={idDa('status')} n={2} titulo="Status temporário">
        <Campo rotulo="Atributos enquanto durar (os Modificadores da aba Transformações)">
          <ListaDeMods rotulo="Muda" mods={peca.mods} sinal={1} comMultiplica aoMudar={(mods) => aoMudar({ ...peca, mods })} />
        </Campo>
        <Frase>
          <Texto>Ações a mais em cada vez:</Texto>
          <Numero rotulo="Ações a mais" valor={peca.acoes} minimo={0} maximo={3} onChange={(acoes) => aoMudar({ ...peca, acoes })} />
          <Texto>{peca.acoes > 0 ? `(ataca ${peca.acoes + 1} vezes por vez)` : '(age normal)'}</Texto>
        </Frase>
        <Frase>
          <Texto>Dano recebido</Texto>
          <Numero rotulo="Dano recebido em porcentagem" valor={peca.danoRecebido} minimo={-90} maximo={200} onChange={(danoRecebido) => aoMudar({ ...peca, danoRecebido })} />
          <Texto>% (negativo = leva menos); deslocamento</Texto>
          <Numero rotulo="Deslocamento a mais" valor={peca.deslocamento} minimo={-6} maximo={6} onChange={(deslocamento) => aoMudar({ ...peca, deslocamento })} />
          <Texto>casas, no máximo</Texto>
          <Numero rotulo="Deslocamento máximo" valor={peca.deslocamentoMax} minimo={0} maximo={12} onChange={(deslocamentoMax) => aoMudar({ ...peca, deslocamentoMax })} />
          <Texto>(0 = sem teto)</Texto>
        </Frase>
        <EscudoDaForma peca={peca} aoMudar={aoMudar} />
        <Frase>
          <Caixa rotulo="Cada ataque deixa uma marca no alvo" marcado={peca.marca} onChange={(marca) => aoMudar(comMarca(peca, marca))} />
        </Frase>
        {peca.marca && <MarcaDaFormaNaTela peca={peca} aoMudar={aoMudar} />}
        {overload && (
          <Frase>
            <Caixa rotulo="Os golpes enquanto durar também não erram (só outra Overload defende)" marcado={peca.naoErra} onChange={(naoErra) => aoMudar({ ...peca, naoErra })} />
          </Frase>
        )}
        <AuraEControleNaTela peca={peca} aoMudar={aoMudar} />
      </ParteDaForma>

      <ParteDaForma id={idDa('libera')} n={3} titulo="Libera habilidades">
        <TecnicasDaForma arredores={arredores} grupo={peca.grupo} />
        <TrancaEnquantoDura arredores={arredores} />
        <p className="lb-pc__lido">
          <span className="lb-pc__lido-rot">Invocação da forma</span>
          <span className="lb-pc__nota-curta">
            {invocaNaForma ? 'na peça Invocação desta forma («enquanto a forma estiver ligada»; somem quando ela acaba)' : 'ponha a peça Invocação nesta forma e escolha «enquanto a forma estiver ligada»'}
          </span>
        </p>
      </ParteDaForma>

      <ParteDaForma id={idDa('acaba')} n={4} titulo="Como acaba">
        {/* Com a peça "De pé" na mesma habilidade, a duração é a dela (uma coisa, um lugar). */}
        {dePe !== undefined ? (
          <Nota>{`A duração é a da peça De pé desta habilidade: ${dePe.turnos} ${turnos(dePe.turnos)}.`}</Nota>
        ) : (
          <Frase>
            <Texto forte>Dura</Texto>
            <Segmentos
              rotulo="Quanto dura"
              valor={peca.dura > 0 ? 'turnos' : 'sempre'}
              opcoes={[
                { valor: 'turnos', rotulo: 'alguns turnos' },
                { valor: 'sempre', rotulo: 'até desligar' },
              ]}
              onChange={(como) => aoMudar({ ...peca, dura: como === 'sempre' ? 0 : DURA_DE_PARTIDA })}
            />
            {peca.dura > 0 && (
              <>
                <Numero rotulo="Quantos turnos" valor={peca.dura} minimo={1} maximo={20} onChange={(dura) => aoMudar({ ...peca, dura })} />
                <Texto>{`${turnos(peca.dura)} do dono depois de ligar`}</Texto>
              </>
            )}
          </Frase>
        )}
        <Frase>
          {/* M1 (D12): só o Desfazer fica bloqueado; o "Dura", o "acaba quando", a descida de Parte e o Encerrar desligam. */}
          <Caixa rotulo="Não deixa desligar antes do fim da batalha" marcado={peca.travada === true} onChange={(marcado) => aoMudar(comTravada(peca, marcado))} />
        </Frase>
        <AcabaQuando peca={peca} aoMudar={aoMudar} arredores={arredores} />
        <Frase>
          <Texto>Grupo</Texto>
          <TextoCurto rotulo="Grupo da forma" valor={peca.grupo} maximo={NOME_CURTO_MAX} placeholder="Dragão" vazioVale onChange={(grupo) => aoMudar({ ...peca, grupo })} />
          <span className="lb-pc__nota-curta">formas do mesmo grupo trocam uma pela outra</span>
        </Frase>
        {peca.grupo.trim() !== '' && (
          <Frase sub>
            {/* Transformações (M2, D5): sem recurso para a vez; ausente = desce uma Parte sem cobrar, como antes. */}
            <Texto>Sem recurso para pagar a vez:</Texto>
            <Segmentos
              rotulo="Sem recurso para pagar a vez"
              valor={peca.semRecurso ?? 'desceSemCobrar'}
              opcoes={[
                { valor: 'desceECobra', rotulo: 'desce e cobra a Parte de baixo' },
                { valor: 'desceSemCobrar', rotulo: 'desce sem cobrar' },
              ]}
              onChange={(como) => aoMudar(comSemRecurso(peca, como === 'desceECobra'))}
            />
          </Frase>
        )}
      </ParteDaForma>

      <ParteDaForma id={idDa('depois')} n={5} titulo="Depois">
        <Frase>
          <Caixa rotulo="Quando acaba, vem" marcado={peca.fadiga} onChange={(fadiga) => aoMudar(comFadiga(peca, fadiga))} />
          {peca.fadiga && (
            <>
              <EscolherAFadiga peca={peca} aoMudar={aoMudar} />
              <Texto>por</Texto>
              <Numero rotulo="Turnos da Fadiga" valor={peca.fadigaTurnos} minimo={1} maximo={10} onChange={(fadigaTurnos) => aoMudar({ ...peca, fadigaTurnos })} />
              <Texto>{turnos(peca.fadigaTurnos)}</Texto>
            </>
          )}
        </Frase>
        {peca.fadiga && (
          <Frase sub>
            {/* M1 (D1): a Fadiga que tira X% de todos os atributos, no lugar das peças dela. */}
            <Caixa rotulo="Perde uma parte de todos os atributos" marcado={peca.fadigaPorcento !== undefined} onChange={(marcado) => aoMudar(comFadigaEmPorcento(peca, marcado ? FADIGA_PORCENTO_PADRAO : undefined))} />
            {peca.fadigaPorcento !== undefined && (
              <>
                <Numero rotulo="Quanto a Fadiga tira, em %" valor={peca.fadigaPorcento} minimo={FADIGA_PORCENTO_MIN} maximo={FADIGA_PORCENTO_MAX} onChange={(fadigaPorcento) => aoMudar({ ...peca, fadigaPorcento })} />
                <Texto>{peca.fadigaMaximos === true ? '% de cada atributo e do máximo de HP e SP (o atual acima do máximo novo é cortado)' : '% de cada atributo (HP e SP atuais não mudam)'}</Texto>
                {/* M2b (D1): o máximo de HP e SP cai o mesmo X% pelos turnos da Fadiga; desligada por padrão. */}
                <Caixa rotulo="Também o máximo de HP e SP" marcado={peca.fadigaMaximos === true} onChange={(marcado) => aoMudar(comFadigaNosMaximos(peca, marcado))} />
              </>
            )}
          </Frase>
        )}
        {peca.fadiga && peca.fadigaPorcento === undefined && <FadigaDaForma peca={peca} aoMudar={aoMudar} />}
        <AreaDaForma rotulo="Ao acabar" efeito={peca.aoAcabar} aoMudar={(aoAcabar) => aoMudar(comParte(peca, 'aoAcabar', aoAcabar))} />
      </ParteDaForma>
    </>
  )
}

/** T2: "O que o app vai fazer": a frase da peça (a do quadro MECÂNICA) e o que a forma libera e tranca, ao vivo. */
function ResumoDaForma({ frases }: { frases: readonly string[] }) {
  const id = useId()
  return (
    <section className="lb-pc__resumo" aria-labelledby={id}>
      <h4 className="lb-pc__resumo-tit" id={id}>
        O que o app vai fazer
      </h4>
      <div aria-live="polite">
        {frases.map((frase) => (
          <p key={frase} className="lb-pc__resumo-frase">
            {frase}
          </p>
        ))}
      </div>
    </section>
  )
}

/** T2: os 8 tipos como pontos de partida. O aceso é o que os campos de agora formam; o tipo com `motivo` fica apagado com ele. */
function TiposDaForma({ agora, onEscolher }: { agora: TipoDaForma; onEscolher: (tipo: TipoDaForma) => void }) {
  const id = useId()
  const motivoId = useId()
  const doAgora = TIPOS_DA_FORMA.find((tipo) => tipo.tipo === agora)
  const semPreencher = TIPOS_DA_FORMA.filter((tipo) => tipo.motivo !== undefined)
  return (
    <div className="lb-pc__tipos">
      <p className="lb-pc__tipos-cab">
        <span className="lb-pc__rot" id={id}>
          Começar de um tipo
        </span>
        <span className="lb-pc__nota-curta">o clique preenche os campos abaixo; depois mexa à vontade</span>
      </p>
      <div className="lb-pc__tipos-lista" role="group" aria-labelledby={id}>
        {TIPOS_DA_FORMA.map((tipo) => (
          <button
            key={tipo.tipo}
            type="button"
            className="lb-pc__tipo"
            aria-pressed={tipo.tipo === agora}
            disabled={tipo.motivo !== undefined}
            aria-describedby={tipo.motivo === undefined ? undefined : motivoId}
            onClick={() => onEscolher(tipo.tipo)}
          >
            {tipo.nome}
          </button>
        ))}
      </div>
      {doAgora !== undefined && (
        <p className="lb-pc__nota">
          <b className="lb-pc__forte">{doAgora.nome}:</b> {doAgora.faz}
        </p>
      )}
      {semPreencher.map((tipo) => (
        <p key={tipo.tipo} className="lb-pc__nota-curta" id={motivoId}>
          {tipo.motivo}
        </p>
      ))}
    </div>
  )
}

/** T2: o atalho para cada parte (o selo de navegação dos eixos do protótipo); leva o foco junto, para o teclado seguir. */
function IrParaAParte({ idDa }: { idDa: (chave: ChaveDaParte) => string }) {
  const ir = (chave: ChaveDaParte) => {
    const parte = document.getElementById(idDa(chave))
    parte?.scrollIntoView({ block: 'start' })
    parte?.querySelector<HTMLElement>('[data-titulo-da-parte]')?.focus({ preventScroll: true })
  }
  return (
    <nav className="lb-pc__eixos" aria-label="Partes da forma">
      {PARTES_DA_FORMA.map((parte) => (
        <button key={parte.chave} type="button" className="lb-pc__eixo" title={parte.titulo} onClick={() => ir(parte.chave)}>
          <span className="lb-pc__parte-n" aria-hidden="true">
            {parte.n}
          </span>
          {parte.curto}
        </button>
      ))}
    </nav>
  )
}

/** T2: uma das cinco partes, com o número e o título na borda de cima. */
function ParteDaForma({ id, n, titulo, children }: { id: string; n: number; titulo: string; children: ReactNode }) {
  return (
    <fieldset className="lb-pc__parte" id={id}>
      <legend className="lb-pc__parte-tit">
        <span className="lb-pc__parte-n" aria-hidden="true">
          {n}
        </span>
        <span tabIndex={-1} data-titulo-da-parte="">
          {titulo}
        </span>
      </legend>
      {children}
    </fieldset>
  )
}

/** O Escudo da forma (M3, D3: um número, ou o valor de um atributo da ficha quando a forma liga: a Resistência da Resiliente). */
function EscudoDaForma({ peca, aoMudar }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void }) {
  const ligado = peca.escudo !== undefined || peca.escudoDe !== undefined
  return (
    <Frase>
      <Caixa rotulo="Escudo da forma" marcado={ligado} onChange={(marcado) => aoMudar(comEscudo(peca, marcado ? ESCUDO_DE_PARTIDA : undefined))} />
      {ligado && (
        <>
          <Segmentos rotulo="Quanto de Escudo vem de" valor={peca.escudoDe === undefined ? 'numero' : 'atributo'} opcoes={DE_ONDE_VEM_O_ESCUDO} onChange={(de) => aoMudar(comEscudoDe(peca, de === 'atributo' ? ESCUDO_DE_DE_PARTIDA : undefined))} />
          {peca.escudoDe === undefined ? (
            <Numero rotulo="Quanto de Escudo" valor={peca.escudo ?? ESCUDO_DE_PARTIDA} minimo={1} maximo={ESCUDO_DA_FORMA_MAX} onChange={(escudo) => aoMudar({ ...peca, escudo })} />
          ) : (
            <Escolher rotulo="Escudo igual a" valor={peca.escudoDe} opcoes={ATRIBUTOS_DAS_PECAS} onChange={(escudoDe) => aoMudar({ ...peca, escudoDe })} />
          )}
          <Texto>{peca.escudoDe === undefined ? 'somado ao Escudo de quem liga (o Desfazer tira)' : 'da ficha de quem liga, na hora em que liga, somado ao Escudo dele (o Desfazer tira)'}</Texto>
        </>
      )}
    </Frase>
  )
}

/** M1 (D12): a caixa "não deixa desligar"; desligada, a chave sai (a forma de antes regrava igual). */
/** M2 (D5): a peça com ou sem o "desce e cobra a Parte de baixo" (sem = a chave sai, como antes). */
function comSemRecurso(peca: PecaTransformacao, desceECobra: boolean): PecaTransformacao {
  const { semRecurso: _antes, ...sem } = peca
  return desceECobra ? { ...sem, semRecurso: 'desceECobra' } : sem
}

function comTravada(peca: PecaTransformacao, travada: boolean): PecaTransformacao {
  const { travada: _antes, ...sem } = peca
  return travada ? { ...sem, travada: true } : sem
}

/** M1 (D1): a Fadiga em %; sem ela (ou sem a Fadiga), o "também o máximo" sai junto (o leitor recusa um sem o outro). */
function comFadigaEmPorcento(peca: PecaTransformacao, porcento: number | undefined): PecaTransformacao {
  const { fadigaPorcento: _porcento, fadigaMaximos: _maximos, ...sem } = peca
  return porcento === undefined ? sem : { ...sem, fadigaPorcento: porcento }
}

/** M2b (D1): a caixa "Também o máximo de HP e SP"; desmarcada, a chave sai (ausente = só os atributos, como antes). */
function comFadigaNosMaximos(peca: PecaTransformacao, ligado: boolean): PecaTransformacao {
  const { fadigaMaximos: _maximos, ...sem } = peca
  return ligado ? { ...sem, fadigaMaximos: true } : sem
}

/** L10b (FRM): o que cada opção nova põe quando a caixa liga (a área de 2 casas nos inimigos, 20 de dano, 50 de Escudo). */
const AREA_DE_PARTIDA: EfeitoDaForma = { casas: 2, quem: 'inimigos', dano: 20 }
const DANO_DE_PARTIDA = 20
const CONDICAO_DE_PARTIDA = { nome: 'Amedrontado', turnos: 2 }
const ESCUDO_DE_PARTIDA = 50
const QUEM_DA_AREA = QUEM_NA_AREA_DA_FORMA.map((valor) => ({ valor, rotulo: valor }))
const TIPOS_DA_SAIDA = TIPOS_DE_DANO.map((valor) => ({ valor, rotulo: NOMES_DOS_TIPOS_DE_DANO[valor] }))

/** A peça com a parte opcional trocada; `undefined` tira a chave (a forma de antes não ganha chave vazia). */
function comParte<K extends 'aoLigar' | 'aoAcabar' | 'acabaQuando'>(peca: PecaTransformacao, chave: K, valor: PecaTransformacao[K]): PecaTransformacao {
  const copia: PecaTransformacao = { ...peca }
  if (valor === undefined) delete copia[chave]
  else copia[chave] = valor
  return copia
}

/** O Escudo da forma liga e desliga; desligado, o "Escudo zerou" do "acaba quando" sai junto (o leitor o recusa sem o Escudo). */
/** M3 (D6): os gatilhos que a forma oferece para ligar sozinha (os da peça Gatilho que fazem sentido para ligar a forma). */
const QUANDO_LIGA_SOZINHA = [
  { valor: 'vidaAbaixo', rotulo: 'a vida cai abaixo de N%' },
  { valor: 'aoSerAtingido', rotulo: 'é atingido (antes do dano)' },
  { valor: 'aoReceber', rotulo: 'recebe dano' },
  { valor: 'comeco', rotulo: 'começa a vez dele' },
  { valor: 'rodada', rotulo: 'chega a rodada N' },
] as const satisfies readonly { valor: QuandoOGatilhoDispara; rotulo: string }[]
const VEZES_DO_LIGA_SOZINHA = [
  { valor: 'umaPorBatalha', rotulo: '1 vez por batalha' },
  { valor: 'umaPorRodada', rotulo: '1 vez por rodada' },
  { valor: 'sempre', rotulo: 'sempre' },
] as const
/**
 * M3 (D6), T2: o gatilho da forma que liga sozinha (o Jeito "Sozinha, por gatilho"). Um lugar só: o app cria e mantém a
 * Passiva por baixo no Salvar. O "Ao ser atingido" dispara sempre e sem pergunta (a regra da peça Gatilho). O Despertar
 * virou o tipo "Despertar" do topo (o gatilho, até desligar e a trava de "Como acaba").
 */
function GatilhoDaForma({ peca, aoMudar }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void }) {
  const { ligaSozinha } = peca
  if (ligaSozinha === undefined) return null
  const mudar = (parte: Partial<LigaSozinha>) => {
    const nova: LigaSozinha = { ...ligaSozinha, ...parte }
    aoMudar({ ...peca, ligaSozinha: nova.quando === 'aoSerAtingido' ? { ...nova, vezes: 'sempre', pergunta: false } : nova })
  }
  return (
    <Frase sub>
      <Texto>Liga sozinha quando</Texto>
      <Escolher rotulo="Liga sozinha quando" valor={ligaSozinha.quando} opcoes={QUANDO_LIGA_SOZINHA} onChange={(quando) => mudar({ quando })} />
      {(ligaSozinha.quando === 'vidaAbaixo' || ligaSozinha.quando === 'rodada') && (
        <Numero rotulo={ligaSozinha.quando === 'vidaAbaixo' ? 'Vida abaixo de (%)' : 'Na rodada'} valor={ligaSozinha.n} minimo={1} maximo={99} onChange={(n) => mudar({ n })} />
      )}
      {ligaSozinha.quando !== 'aoSerAtingido' && <Segmentos rotulo="Quantas vezes liga sozinha" valor={ligaSozinha.vezes} opcoes={VEZES_DO_LIGA_SOZINHA} onChange={(vezes) => mudar({ vezes })} />}
      <span className="lb-pc__nota-curta">sem gastar ação; o app mantém a Passiva por baixo (edite só aqui)</span>
    </Frase>
  )
}

/** M4 (D8): as auras da lista, com o nome que o mestre lê no menu do token. */
const AURAS_DA_FORMA = AURAS.map((aura) => ({ valor: aura.tipo, rotulo: aura.nome }))
/** M4 (D8): a aura que a caixa liga de partida. */
const AURA_DE_PARTIDA: TipoDeAura = 'fogo'
/** M4 (D7): quem decide as ações com a forma ligada; "o dono" = o campo ausente (como antes). */
const QUEM_CONTROLA = [
  { valor: 'dono', rotulo: 'o dono' },
  { valor: 'mestre', rotulo: 'o mestre' },
  { valor: 'robo', rotulo: 'o robô' },
] as const

/**
 * M4 (D8, D7): a aura que a forma acende (volta a de antes quando ela acaba) e quem decide as ações dela. O "pode atacar
 * aliados" só aparece com o mestre ou o robô no controle (sem eles, o leitor recusa).
 */
function AuraEControleNaTela({ peca, aoMudar }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void }) {
  const { aura: _aura, ...semAura } = peca
  const { controle: _controle, atacaAliados: _aliados, ...semControle } = peca
  const { atacaAliados: _soAliados, ...semAliados } = peca
  return (
    <>
      <Frase>
        <Caixa rotulo="Acende uma aura" marcado={peca.aura !== undefined} onChange={(marcado) => aoMudar(marcado ? { ...peca, aura: AURA_DE_PARTIDA } : semAura)} />
        {peca.aura !== undefined && (
          <>
            <Escolher rotulo="Aura da forma" valor={peca.aura} opcoes={AURAS_DA_FORMA} onChange={(aura) => aoMudar({ ...peca, aura })} />
            <Texto>(quando a forma acaba, volta a aura de antes)</Texto>
          </>
        )}
      </Frase>
      <Frase>
        <Texto>Quem decide as ações</Texto>
        <Segmentos rotulo="Quem controla" valor={peca.controle ?? 'dono'} opcoes={QUEM_CONTROLA} onChange={(quem) => aoMudar(quem === 'dono' ? semControle : { ...peca, controle: quem })} />
        {peca.controle !== undefined && <Caixa rotulo="Pode atacar aliados" marcado={peca.atacaAliados === true} onChange={(marcado) => aoMudar(marcado ? { ...peca, atacaAliados: true } : semAliados)} />}
      </Frase>
    </>
  )
}

/** M3 (D3): de onde vem o Escudo da forma. */
const DE_ONDE_VEM_O_ESCUDO = [
  { valor: 'numero', rotulo: 'um número' },
  { valor: 'atributo', rotulo: 'um atributo' },
] as const
/** M3 (D3): o atributo de partida do "Escudo igual a" (a Resiliente da mesa). */
const ESCUDO_DE_DE_PARTIDA = 'resistencia'

/** M3 (D3): troca o Escudo fixo pelo do atributo (ou volta ao número de partida); os dois juntos o leitor recusa. */
function comEscudoDe(peca: PecaTransformacao, escudoDe: string | undefined): PecaTransformacao {
  const { escudo: _fixo, escudoDe: _antes, ...sem } = peca
  return escudoDe === undefined ? { ...sem, escudo: ESCUDO_DE_PARTIDA } : { ...sem, escudoDe }
}

function comEscudo(peca: PecaTransformacao, escudo: number | undefined): PecaTransformacao {
  if (escudo !== undefined) return { ...peca, escudo }
  const { escudo: _antes, escudoDe: _doAtributo, ...sem } = peca
  const { escudoZerou: _zerou, ...fim } = peca.acabaQuando ?? {}
  return comParte(sem, 'acabaQuando', fimOuNada(fim))
}

/** O "acaba quando" sem nada ligado some (o leitor recusa o vazio). */
function fimOuNada(fim: FimDaForma): FimDaForma | undefined {
  return fim.escudoZerou === undefined && fim.saidas === undefined && fim.enquanto === undefined ? undefined : fim
}

/**
 * L10b (FRM): o "ao ligar" ou o "ao acabar": a área em volta de quem liga (N casas; inimigos, aliados ou todos) com a
 * condição e o dano, cada um ligando e desligando com o valor. Sem nenhum dos dois, a área sai (o leitor recusa a vazia).
 */
function AreaDaForma({ rotulo, efeito, aoMudar }: { rotulo: string; efeito: EfeitoDaForma | undefined; aoMudar: (efeito: EfeitoDaForma | undefined) => void }) {
  const mudarParte = (parte: Pick<EfeitoDaForma, 'condicao' | 'dano'>) => {
    if (efeito === undefined) return
    const { condicao: _c, dano: _d, ...base } = efeito
    const novo: EfeitoDaForma = { ...base, ...(parte.condicao === undefined ? {} : { condicao: parte.condicao }), ...(parte.dano === undefined ? {} : { dano: parte.dano }) }
    aoMudar(novo.condicao === undefined && novo.dano === undefined ? undefined : novo)
  }
  return (
    <>
      <Frase>
        <Caixa rotulo={`${rotulo}, em volta de quem liga`} marcado={efeito !== undefined} onChange={(marcado) => aoMudar(marcado ? AREA_DE_PARTIDA : undefined)} />
        {efeito !== undefined && (
          <>
            <Texto>a até</Texto>
            <Numero rotulo={`${rotulo}: casas`} valor={efeito.casas} minimo={1} maximo={CASAS_DA_FORMA_MAX} onChange={(casas) => aoMudar({ ...efeito, casas })} />
            <Texto>{efeito.casas === 1 ? 'casa, em' : 'casas, em'}</Texto>
            <Segmentos rotulo={`${rotulo}: em quem`} valor={efeito.quem} opcoes={QUEM_DA_AREA} onChange={(quem) => aoMudar({ ...efeito, quem })} />
          </>
        )}
      </Frase>
      {efeito !== undefined && (
        <div className="lb-pc__frase--sub">
          <Frase>
            <Caixa rotulo={`${rotulo}: põe a condição`} marcado={efeito.condicao !== undefined} onChange={(marcado) => mudarParte({ condicao: marcado ? CONDICAO_DE_PARTIDA : undefined, dano: efeito.dano })} />
            {efeito.condicao !== undefined && <EscolherCondicao rotulo={`${rotulo}: condição`} valor={efeito.condicao} nenhuma={false} onChange={(condicao) => mudarParte({ condicao: condicao === undefined ? undefined : { nome: condicao.nome, turnos: condicao.turnos }, dano: efeito.dano })} />}
          </Frase>
          <Frase>
            <Caixa rotulo={`${rotulo}: dá dano`} marcado={efeito.dano !== undefined} onChange={(marcado) => mudarParte({ condicao: efeito.condicao, dano: marcado ? DANO_DE_PARTIDA : undefined })} />
            {efeito.dano !== undefined && (
              <>
                <Numero rotulo={`${rotulo}: quanto de dano`} valor={efeito.dano} minimo={1} maximo={DANO_DA_FORMA_MAX} onChange={(dano) => mudarParte({ condicao: efeito.condicao, dano })} />
                <Texto>de dano (o Escudo primeiro)</Texto>
              </>
            )}
          </Frase>
        </div>
      )}
    </>
  )
}

/**
 * L10b (FRM): "Acaba quando" (além do "Dura" e do Desfazer): o Escudo da forma zerou (só com o Escudo), as saídas da
 * condição que a batalha vê (tomou dano de um tipo, recebeu cura, agiu) e o "Enquanto" (o mesmo componente da passiva).
 */
function AcabaQuando({ peca, aoMudar, arredores }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void; arredores: ArredoresDaPeca | undefined }) {
  const fim: FimDaForma = peca.acabaQuando ?? {}
  const saidas = fim.saidas ?? []
  const mudar = (novo: FimDaForma) => aoMudar(comParte(peca, 'acabaQuando', fimOuNada(novo)))
  const comSaidas = (lista: readonly SaidaDaForma[]): FimDaForma => {
    const { saidas: _antes, ...sem } = fim
    return lista.length === 0 ? sem : { ...sem, saidas: lista }
  }
  const saidaDe = (tipo: SaidaDaForma['tipo']) => saidas.find((saida) => saida.tipo === tipo)
  const ligarSaida = (tipo: SaidaDaForma['tipo'], marcado: boolean) => {
    const sem = saidas.filter((saida) => saida.tipo !== tipo)
    const nova: SaidaDaForma = tipo === 'dano' ? { tipo, dano: 'qualquer' } : { tipo }
    mudar(comSaidas(marcado ? [...sem, nova] : sem))
  }
  const doDano = saidaDe('dano')
  const ficha = arredores?.fichaAberta
  return (
    <>
      <Texto forte>Acaba quando</Texto>
      <div className="lb-pc__frase--sub">
        {/* Rodada 2 (dados-4): com o Escudo fixo ou igual a um atributo (o leitor aceita os dois). */}
        {(peca.escudo !== undefined || peca.escudoDe !== undefined) && (
          <Frase>
            <Caixa
              rotulo="o Escudo da forma zerar"
              marcado={fim.escudoZerou === true}
              onChange={(marcado) => {
                const { escudoZerou: _antes, ...sem } = fim
                mudar(marcado ? { ...sem, escudoZerou: true } : sem)
              }}
            />
          </Frase>
        )}
        <Frase>
          <Caixa rotulo="tomar dano" marcado={doDano !== undefined} onChange={(marcado) => ligarSaida('dano', marcado)} />
          {doDano?.tipo === 'dano' && (
            <>
              <Texto>de</Texto>
              <Escolher rotulo="Acaba com o dano do tipo" valor={doDano.dano} opcoes={TIPOS_DA_SAIDA} onChange={(dano) => mudar(comSaidas(saidas.map((saida) => (saida.tipo === 'dano' ? { tipo: 'dano', dano } : saida))))} />
            </>
          )}
          <Caixa rotulo="receber cura" marcado={saidaDe('cura') !== undefined} onChange={(marcado) => ligarSaida('cura', marcado)} />
          <Caixa rotulo="agir" marcado={saidaDe('agir') !== undefined} onChange={(marcado) => ligarSaida('agir', marcado)} />
        </Frase>
        {ficha === undefined ? (
          fim.enquanto !== undefined && <Nota>Enquanto: abra pela ficha para mudar.</Nota>
        ) : (
          <SoSe
            onde="passiva"
            estados={fim.enquanto}
            ficha={ficha}
            cartaoId={arredores?.cartao.id ?? ''}
            de="Acaba quando"
            onChange={(enquanto) => {
              const { enquanto: _antes, ...sem } = fim
              mudar(enquanto === undefined ? sem : { ...sem, enquanto })
            }}
          />
        )}
      </div>
    </>
  )
}

/** A marca liga e desliga; desligada, as opções dela saem (o leitor recusa `marcaComo` sem a marca). */
function comMarca(peca: PecaTransformacao, marca: boolean): PecaTransformacao {
  const { marcaComo: _marcaComo, ...sem } = peca
  return marca ? { ...peca, marca } : { ...sem, marca }
}

/** A Fadiga liga e desliga; desligada, a condição escolhida sai (o leitor recusa `fadigaCond` sem a Fadiga). */
function comFadiga(peca: PecaTransformacao, fadiga: boolean): PecaTransformacao {
  // M1 (D1): sem a Fadiga, o "perde X%" e o "também o máximo" saem junto (o leitor os recusa sem ela).
  const { fadigaCond: _fadigaCond, fadigaPorcento: _fadigaPorcento, fadigaMaximos: _fadigaMaximos, ...sem } = peca
  return fadiga ? { ...peca, fadiga } : { ...sem, fadiga }
}

/** A marca da forma como roda: a de partida, ou a escolhida por cima dela (o mesmo que a leitura do motor faz). */
function marcaDaFormaDeAgora(peca: PecaTransformacao): MarcaDaForma {
  const { nome, vezes, quem, some, turnos: turnosDaMarca } = PECA_DE_PARTIDA.marca
  return peca.marcaComo ?? { nome, vezes, quem, some, turnos: turnosDaMarca }
}

/** O "Só em" da marca da forma; todo golpe = sem o campo. */
function marcaComSo(marca: MarcaDaForma, so: ValeEmDoGolpe | undefined): MarcaDaForma {
  const { so: _so, ...sem } = marca
  return so === undefined ? sem : { ...sem, so }
}

function marcaComVantagem(marca: MarcaDaForma, com: boolean): MarcaDaForma {
  const { vantagem: _vantagem, ...sem } = marca
  return com ? { ...sem, vantagem: true } : sem
}

/**
 * Condições personalizáveis (§1 linha 5): a marca da forma com as opções da peça Marca. Abrir mostra a de hoje (x2, só
 * do dono, some, 3 turnos, "Marcado", e o "desvia" pelo nome, D2); só a primeira mudança grava `marcaComo`, inteira.
 */
function MarcaDaFormaNaTela({ peca, aoMudar }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void }) {
  const marca = marcaDaFormaDeAgora(peca)
  const desvia = desviaComDesvantagem(marca)
  const mudar = (nova: MarcaDaForma) => aoMudar({ ...peca, marcaComo: nova })
  return (
    <>
      <Frase sub>
        <Texto>com o nome</Texto>
        <TextoCurto rotulo="Nome da marca da forma" valor={marca.nome} maximo={NOME_DO_SELO_MAX} placeholder="Marcado" onChange={(nome) => mudar({ ...marca, nome })} />
        <Texto>; o próximo golpe na marca dá</Texto>
        <Numero rotulo="Vezes o dano da marca da forma" valor={marca.vezes} minimo={1} maximo={5} onChange={(vezes) => mudar({ ...marca, vezes })} />
        <Texto>vezes o dano; aproveita</Texto>
        <Segmentos
          rotulo="Quem aproveita a marca da forma"
          valor={marca.quem}
          opcoes={[
            { valor: 'dono', rotulo: 'só o dono' },
            { valor: 'todos', rotulo: 'qualquer um do grupo' },
          ]}
          onChange={(quem) => mudar({ ...marca, quem })}
        />
      </Frase>
      <Frase sub>
        <Caixa rotulo="E sai com vantagem (o marcado reage com desvantagem)" marcado={marca.vantagem === true} onChange={(com) => mudar(marcaComVantagem(marca, com))} />
      </Frase>
      <Frase sub>
        <Caixa rotulo="Quem tem a marca desvia com desvantagem" marcado={desvia} onChange={(desvDesv) => mudar({ ...marca, desvDesv })} />
      </Frase>
      <FiltroDoGolpe rotulo="Só em" frase="Aproveita a marca da forma o golpe" vale={marca.so} tecnicas={[]} aoMudar={(so) => mudar(marcaComSo(marca, so))} />
      <Frase sub>
        <Caixa rotulo="A marca some quando é atingida" marcado={marca.some} onChange={(some) => mudar({ ...marca, some })} />
        <Texto>e dura no máximo</Texto>
        <Numero rotulo="Turnos da marca da forma" valor={marca.turnos} minimo={1} maximo={10} onChange={(n) => mudar({ ...marca, turnos: n })} />
        <Texto>{turnos(marca.turnos)}</Texto>
      </Frase>
      {marca.vezes === 1 && marca.vantagem !== true && !desvia && <Nota>Assim a marca não faz nada: ligue uma das opções acima.</Nota>}
    </>
  )
}

/**
 * "Quando acaba, vem: [condição]" (§1 linha 6): a Fadiga de partida, ou outra do catálogo; escolher a Fadiga tira a chave.
 * Pedido de 29/11: pelo seletor com as pastilhas (o do selo da técnica), sem o "Outro nome" nem o "Nenhuma": a forma
 * sempre põe uma condição, e o nome guardado fora do catálogo fica no botão até a pessoa escolher outra.
 */
function EscolherAFadiga({ peca, aoMudar }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void }) {
  const catalogo = useCatalogoDoSeletor()
  const id = useId()
  const atual = peca.fadigaCond ?? NOME_DA_FADIGA
  const naLista = catalogo.opcoes.find((opcao) => opcao.nome === atual)
  return (
    <>
      <span className="lb-sr-only" id={`${id}-rotulo`}>
        Condição do fim da forma
      </span>
      <SeletorDeCondicao
        id={id}
        rotuloId={`${id}-rotulo`}
        catalogo={catalogo}
        escolhida={naLista}
        propria={undefined}
        foraDaLista={atual}
        classeDoCampo="lb-pc__sel"
        onEscolher={(opcao) => {
          const { fadigaCond: _antes, ...sem } = peca
          aoMudar(chaveDaCondicao(opcao.nome) === chaveDaCondicao(NOME_DA_FADIGA) ? sem : { ...sem, fadigaCond: opcao.nome })
        }}
      />
    </>
  )
}

/** Os números da Fadiga de fábrica no formato da forma (`fadigaMods`): o que a peça guarda quando vale só a condição. */
function modsDaFadigaDeFabrica(): ModDaForma[] {
  const deFabrica = condicaoDaFabrica('fadiga')
  if (deFabrica === null) return []
  return deFabrica.pecas.flatMap((condicao) => (condicao.tipo === 'atributo' && condicao.conta === 'fixo' && condicao.ritmo === 'umaVez' && (condicao.faz === 'tira' || condicao.faz === 'soma') ? [{ atributo: condicao.atr, valor: condicao.faz === 'tira' ? -condicao.v : condicao.v }] : []))
}

/**
 * A Fadiga do fim da forma (rework das condições, E7; "Peça Transformação" no "onde fica" do protótipo):
 * é a Fadiga de fábrica, e a forma escolhe só os turnos. Os números próprios de antes (`fadigaMods`
 * diferentes dos da de fábrica) continuam valendo e ficam à vista, com "Usar só a condição".
 */
function FadigaDaForma({ peca, aoMudar }: { peca: PecaTransformacao; aoMudar: (peca: PecaTransformacao) => void }) {
  const catalogo = useCatalogoDoSeletor()
  if (peca.fadigaCond !== undefined) {
    // Condições personalizáveis (§1 linha 6): outra condição no fim da forma; a regra é a dela, à vista.
    const outra = condicaoDoSeletor(catalogo, peca.fadigaCond)
    const fraseDela = outra === null ? '' : fraseCurta(outra.montada, catalogo.contexto)
    return (
      <div className="lb-pc__frase--sub">
        <Nota>{outra === null ? `${peca.fadigaCond}: nome fora do catálogo, só o nome na carta.` : fraseDela === '' ? `${outra.nome}: sem peça, o mestre narra.` : `${outra.nome}: ${fraseDela}.`}</Nota>
      </div>
    )
  }
  const legado = legadoDaFadiga(peca)
  const deFabrica = condicaoDaFabrica('fadiga')
  const frase = deFabrica === null ? '' : fraseCurta(deFabrica, catalogo.contexto)
  return (
    <div className="lb-pc__frase--sub">
      {legado === null ? (
        // T2: a frase curta já pode vir com o ponto final (o print da T2 mostrou "durar..").
        <Nota>{frase === '' ? `A ${NOME_DA_FADIGA} de fábrica.` : `A ${NOME_DA_FADIGA} de fábrica: ${frase.replace(/\.+$/, '')}.`}</Nota>
      ) : (
        // Sem "Virar condição nova": a forma põe a Fadiga pelo nome, e não guarda outro.
        <RegraDeAntes legado={legado} nome={NOME_DA_FADIGA} catalogo={catalogo} onUsarSoACondicao={() => aoMudar({ ...peca, fadigaMods: modsDaFadigaDeFabrica() })} />
      )}
    </div>
  )
}
