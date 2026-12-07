import { CD_DO_ANULA_MAX, CD_DO_ANULA_MIN, SP_DO_ANULA_MAX, VEZES_DO_ANULA_MAX, type PorDoAnula } from '../../../../lib/batalha/anulaODano'
import { pedidoDaMarca } from '../../../../lib/batalha/comoMarca'
import { NOME_DO_GOLPE_MAX } from '../../../../lib/batalha/combate'
import { AVISO_DO_GATILHO_MAX, CASAS_DO_DE_QUEM_MAX, CASAS_DO_PERTO_MAX, EFEITOS_DO_GATILHO_MAX, GATILHO_ANTES_DO_DANO, GATILHOS_COM_DE_QUEM, GATILHOS_DE_GOLPE, GATILHOS_DE_PERTO, ligaAFormaAntesDoDano, PECA_DE_PARTIDA, TURNOS_DA_PECA_MAX, type DeQuemDoGatilho, type EfeitoDoGatilho, type PecaGatilho as Gatilho } from '../../../../lib/batalha/mecanica/pecas'
import type { ValeEmDoGolpe } from '../../../../lib/batalha/requisitos/modelo'
import { PedidoDaCondicaoNaFrase } from '../../blocos/PilhasEForca'
import { Caixa, Campo, EscolherCondicao, Escolher, Frase, Nota, Numero, PorDaLista, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import { EscolherCorteDoAnula } from './CorteDoAnula'
import { EscolherExcecao, NotaDaExcecao } from './ExcecaoDoGolpe'
import { PagaETesta } from './PagaETesta'
import type { PropsDaPeca } from './registro'
import { FiltroDoGolpe } from './ValeEmDoMedidor'
import { EFEITOS_DO_MAIS_NA_TELA, GATILHOS_NA_TELA, ROTULO_DO_ANULA, STATUS_DAS_PECAS, efeitoDoGatilhoNovo, semOItem, tecnicasDaFicha, trocado, turnos, vezes, type OpcaoDaPeca } from './vocabulario'

/** A vida que fica no "em vez de cair" quando a caixa liga. */
const FICA_COM_DE_PARTIDA = 1

type EfeitoDoAnula = Extract<EfeitoDoGatilho, { tipo: 'anula' }>

/** L5 (GAT): o que o "Age fora da vez" do gatilho deixa (as mesmas opções do efeito da técnica, L3). */
type PodeForaDaVez = 'qualquer' | 'atacar' | 'tecnica'
const PODE_FORA_DA_VEZ: readonly OpcaoDaPeca<PodeForaDaVez>[] = [
  { valor: 'atacar', rotulo: 'só Atacar (golpe grátis)' },
  { valor: 'tecnica', rotulo: 'só uma técnica (a forma, a invocação)' },
  { valor: 'qualquer', rotulo: 'qualquer (Atacar, Habilidade ou Mover)' },
]

/** L5c (a Pele de Pedra): o que o "Ao ser atingido (antes do dano)" faz: anula o dano, ou liga uma forma do dono. */
type AntesDoDanoNaTela = 'anula' | 'forma'
const ANTES_DO_DANO_NA_TELA: readonly OpcaoDaPeca<AntesDoDanoNaTela>[] = [
  { valor: 'anula', rotulo: 'Anula o dano' },
  { valor: 'forma', rotulo: 'Liga uma forma' },
]
/** O "Liga a forma" de partida: o nome em branco (o mestre digita) e de graça (o gatilho não cobra a forma). */
const LIGA_A_FORMA_DE_PARTIDA: EfeitoDoGatilho = { tipo: 'foraDaVez', acao: { tecnica: '' }, deGraca: true }

/** L5 (GAT): de quem é o acontecimento: do dono (o de antes), das criaturas dele, de um aliado perto. */
type DeQuemNaTela = 'dono' | DeQuemDoGatilho['tipo']
const DE_QUEM_NA_TELA: readonly OpcaoDaPeca<DeQuemNaTela>[] = [
  { valor: 'dono', rotulo: 'do próprio dono' },
  { valor: 'criaturas', rotulo: 'das minhas criaturas (invocados e companions)' },
  { valor: 'aliado', rotulo: 'de um aliado a até' },
]
const CASAS_DO_ALIADO_DE_PARTIDA = 3

/** O gatilho com o "de quem" trocado ("do próprio dono" tira o campo, como a peça de antes). */
function comDeQuem(peca: Gatilho, quem: DeQuemNaTela, casas: number): Gatilho {
  const { deQuem: _antes, ...sem } = peca
  if (quem === 'dono') return sem
  return { ...sem, deQuem: quem === 'criaturas' ? { tipo: 'criaturas' } : { tipo: 'aliado', casas } }
}

const LIMITES_DO_ANULA: readonly OpcaoDaPeca<PorDoAnula>[] = [
  { valor: 'sempre', rotulo: 'toda vez' },
  { valor: 'rodada', rotulo: 'por rodada' },
  { valor: 'batalha', rotulo: 'por batalha' },
]
const ROTULOS_DO_ANULA = { paga: 'SP para anular', como: 'Paga e/ou testa para anular', teste: 'Teste para anular' }

/**
 * ANULA O DANO (pedido de 27/11/2026, "Intangível"): toma 0 do golpe, sozinho, a não ser que o golpe tenha a
 * exceção; com limite por rodada ou por batalha e o mesmo "paga e/ou testa" da Marca (aqui com CD, porque a
 * batalha rola o teste sozinha). A regra é a do motor (`lib/batalha/anulacaoNoGolpe.ts`).
 */
function CorpoDoAnula({ efeito, aoMudar }: { efeito: EfeitoDoAnula; aoMudar: (efeito: EfeitoDoGatilho) => void }) {
  const { exceto, ...semExcecao } = efeito
  const { corte: _corte, ...semCorte } = efeito
  const pedido = pedidoDaMarca(efeito.paga, efeito.teste, efeito.como)
  return (
    <>
      <Frase>
        <Texto forte>{ROTULO_DO_ANULA}</Texto>
        <EscolherExcecao exceto={exceto} aoMudar={(nova) => aoMudar(nova === undefined ? semExcecao : { ...semExcecao, exceto: nova })} />
      </Frase>
      <NotaDaExcecao exceto={exceto} />
      {/* Pedido de 28/11/2026: anular tudo ou só uma parte (−N de dano ou −X%). */}
      <EscolherCorteDoAnula corte={efeito.corte} aoMudar={(corte) => aoMudar(corte === undefined ? semCorte : { ...semCorte, corte })} />
      <Frase sub>
        <Texto>Limite:</Texto>
        <Segmentos rotulo="Limite do anula" valor={efeito.por} opcoes={LIMITES_DO_ANULA} onChange={(por) => aoMudar({ ...efeito, por })} />
        {efeito.por !== 'sempre' && (
          <>
            <Texto>até</Texto>
            <Numero rotulo="Quantas vezes anula" valor={efeito.vezes} minimo={1} maximo={VEZES_DO_ANULA_MAX} onChange={(n) => aoMudar({ ...efeito, vezes: n })} />
            <Texto>{vezes(efeito.vezes)}</Texto>
          </>
        )}
      </Frase>
      <PagaETesta
        comeco="Para anular, paga"
        rotulos={ROTULOS_DO_ANULA}
        paga={efeito.paga}
        pagaMax={SP_DO_ANULA_MAX}
        teste={efeito.teste}
        como={efeito.como}
        cd={{ valor: efeito.cd, minimo: CD_DO_ANULA_MIN, maximo: CD_DO_ANULA_MAX, rotulo: 'CD para anular', aoMudar: (cd) => aoMudar({ ...efeito, cd }) }}
        aoPagar={(paga) => aoMudar({ ...efeito, paga })}
        aoTestar={(teste) => aoMudar({ ...efeito, teste })}
        aoEscolherComo={(como) => aoMudar({ ...efeito, como })}
      />
      {pedido === 'ou' && <Nota>Na hora, quem tem o SP paga; quem não tem rola o teste.</Nota>}
      {pedido !== 'nada' && <Nota>O SP só sai quando anula; se não passa, o golpe entra normal e o registro diz por quê.</Nota>}
    </>
  )
}

function CorpoDoEfeito({ efeito, aoMudar }: { efeito: EfeitoDoGatilho; aoMudar: (efeito: EfeitoDoGatilho) => void }) {
  switch (efeito.tipo) {
    case 'atributo':
      return (
        <>
          <Texto>Sobe</Texto>
          <Escolher rotulo="Atributo" valor={efeito.atributo} opcoes={STATUS_DAS_PECAS} onChange={(atributo) => aoMudar({ ...efeito, atributo })} />
          <Numero rotulo="Quanto sobe" valor={efeito.valor} minimo={-200} maximo={200} semZero onChange={(valor) => aoMudar({ ...efeito, valor })} />
          <Texto>por</Texto>
          <Numero rotulo="Por quantos turnos" valor={efeito.turnos} minimo={1} maximo={TURNOS_DA_PECA_MAX} onChange={(n) => aoMudar({ ...efeito, turnos: n })} />
          <Texto>{turnos(efeito.turnos)}</Texto>
        </>
      )
    case 'recuperar':
      return (
        <>
          <Texto>Recupera</Texto>
          <Numero rotulo="Quanto recupera" valor={efeito.valor} minimo={1} maximo={500} onChange={(valor) => aoMudar({ ...efeito, valor })} />
          <Texto>de</Texto>
          <Escolher
            rotulo="Vida ou SP"
            valor={efeito.recurso}
            opcoes={[
              { valor: 'hp', rotulo: 'Vida' },
              { valor: 'sp', rotulo: 'SP' },
            ]}
            onChange={(recurso) => aoMudar({ ...efeito, recurso })}
          />
          <Texto>por turno, durante</Texto>
          <Numero rotulo="Durante quantos turnos" valor={efeito.turnos} minimo={1} maximo={TURNOS_DA_PECA_MAX} onChange={(n) => aoMudar({ ...efeito, turnos: n })} />
          <Texto>{turnos(efeito.turnos)}</Texto>
        </>
      )
    case 'escudo':
      return (
        <>
          <Texto>Ganha</Texto>
          <Numero rotulo="Quanto de Escudo" valor={efeito.valor} minimo={1} maximo={500} onChange={(valor) => aoMudar({ ...efeito, valor })} />
          <Texto>de Escudo</Texto>
        </>
      )
    case 'condSi':
    case 'condAlvo':
      return (
        <>
          <Texto>{efeito.tipo === 'condSi' ? 'O dono fica' : 'O alvo fica'}</Texto>
          <EscolherCondicao
            rotulo={efeito.tipo === 'condSi' ? 'Condição no dono' : 'Condição no alvo'}
            valor={efeito.condicao}
            nenhuma={false}
            // Mecânica 16: com o "até tirarem", os turnos saem da tela (o motor não os conta); o número fica na peça.
            semTurnos={efeito.ateTirar === true}
            onChange={(condicao) => {
              if (condicao !== undefined) aoMudar({ ...efeito, condicao })
            }}
          />
          <PedidoDaCondicaoNaFrase condicao={efeito.condicao} onChange={(condicao) => aoMudar({ ...efeito, condicao })} />
          <Caixa rotulo="até tirarem (no lugar dos turnos)" marcado={efeito.ateTirar === true} onChange={(liga) => aoMudar(comAteTirar(efeito, liga))} />
        </>
      )
    case 'aviso':
      return (
        <>
          <Texto>Avisa o mestre:</Texto>
          <TextoCurto rotulo="Texto do aviso" valor={efeito.texto} maximo={AVISO_DO_GATILHO_MAX} placeholder="O que o mestre precisa saber" largo onChange={(texto) => aoMudar({ ...efeito, texto })} />
        </>
      )
    case 'anula':
      return <CorpoDoAnula efeito={efeito} aoMudar={aoMudar} />
    case 'foraDaVez': {
      const pode: PodeForaDaVez = typeof efeito.acao === 'object' ? 'tecnica' : efeito.acao
      return (
        <>
          <Texto>Age fora da vez na hora:</Texto>
          <Escolher rotulo="O que pode fazer fora da vez" valor={pode} opcoes={PODE_FORA_DA_VEZ} onChange={(nova) => aoMudar({ ...efeito, acao: nova === 'tecnica' ? { tecnica: '' } : nova })} />
          {typeof efeito.acao === 'object' && (
            <TextoCurto rotulo="Nome da técnica (na ficha do dono)" valor={efeito.acao.tecnica} maximo={NOME_DO_GOLPE_MAX} placeholder="Ex.: Forma de Pedra" onChange={(tecnica) => aoMudar({ ...efeito, acao: { tecnica } })} />
          )}
          <Caixa rotulo="de graça (sem pagar o custo)" marcado={efeito.deGraca} onChange={(deGraca) => aoMudar({ ...efeito, deGraca })} />
        </>
      )
    }
  }
}

/**
 * O gatilho com o "quando" novo: o "fica com N de vida" só existe no "Ao cair", e o "Ao ser atingido (antes do
 * dano)" leva só o "Anula o dano", sem pergunta e sem o "uma vez por batalha" do gatilho (o limite é do efeito);
 * ao sair dele, o "Anula o dano" sai também (o leitor recusa os dois fora do lugar).
 */
function comQuando(peca: Gatilho, quando: Gatilho['quando']): Gatilho {
  // Kit magnético (E2): o "só em" só existe nos gatilhos de golpe (o leitor o recusa nos outros).
  // L5 (GAT): o "de quem" só nos gatilhos de um acontecimento com alguém.
  const { ficaCom: _antes, se: _se, deQuem: _deQuem, ...semNada } = peca
  const comSoEm: Gatilho = GATILHOS_DE_GOLPE.includes(quando) && peca.se !== undefined ? { ...semNada, se: peca.se } : semNada
  const sem: Gatilho = GATILHOS_COM_DE_QUEM.includes(quando) && peca.deQuem !== undefined ? { ...comSoEm, deQuem: peca.deQuem } : comSoEm
  if (quando === GATILHO_ANTES_DO_DANO) {
    // L5c: o "Liga a forma" (o "Age fora da vez" com "só a técnica X") também mora aqui; o "Anula o dano" é o de partida.
    const antes = peca.efeitos.find((efeito) => efeito.tipo === 'anula' || ligaAFormaAntesDoDano(efeito)) ?? efeitoDoGatilhoNovo('anula')
    return { ...sem, quando, vezes: 'sempre', pergunta: false, efeitos: [antes] }
  }
  const outros = peca.efeitos.filter((efeito) => efeito.tipo !== 'anula')
  const efeitos = outros.length > 0 ? outros : PECA_DE_PARTIDA.gatilho.efeitos
  // L7 (PER): ao entrar no "perto", o N vira casas (1, a casa colada); a rodada ou a % de antes não cabem.
  if (GATILHOS_DE_PERTO.includes(quando)) return { ...sem, quando, efeitos, n: GATILHOS_DE_PERTO.includes(peca.quando) ? peca.n : 1 }
  return quando === 'aoCair' && peca.ficaCom !== undefined ? { ...sem, ficaCom: peca.ficaCom, quando, efeitos } : { ...sem, quando, efeitos }
}

/** O gatilho com o "só em" trocado (ausente = todo golpe). */
function comSe(peca: Gatilho, se: ValeEmDoGolpe | undefined): Gatilho {
  const { se: _antes, ...sem } = peca
  return se === undefined ? sem : { ...sem, se }
}

/**
 * DISPARA SOZINHA (mecânica 3; `corpoGatilho` do protótipo; só na passiva): quando algo acontece, faz até
 * 5 efeitos sem gastar ação. Sem "Pergunta antes de disparar", aplica na hora com Desfazer (D6); com ela,
 * é o "Ativar / Agora não" de hoje.
 */
/**
 * Mecânica 16 (pedido de 07/12/2026): liga ou tira o "até tirarem" da condição que o gatilho põe (a condição fica até
 * alguém a tirar, no lugar dos turnos da peça). Desligado = sem o campo, a peça de antes.
 */
function comAteTirar(efeito: Extract<EfeitoDoGatilho, { tipo: 'condSi' | 'condAlvo' }>, liga: boolean): EfeitoDoGatilho {
  return liga ? { tipo: efeito.tipo, condicao: efeito.condicao, ateTirar: true } : { tipo: efeito.tipo, condicao: efeito.condicao }
}

export function PecaGatilho({ peca, aoMudar, arredores }: PropsDaPeca<'gatilho'>) {
  const { efeitos } = peca
  const antesDoDano = peca.quando === GATILHO_ANTES_DO_DANO
  const mudarEfeito = (indice: number, novo: EfeitoDoGatilho): void => aoMudar({ ...peca, efeitos: trocado(efeitos, indice, novo) })
  // M3 (D6; uma coisa, um lugar): a Passiva que a forma mantém por baixo só se lê aqui; quem edita é a forma.
  if (peca.daForma !== undefined) {
    return (
      <Frase>
        <Texto>Editada na forma {peca.daForma.nome}: mude o "Liga sozinha" lá (o Salvar da forma refaz esta Passiva).</Texto>
      </Frase>
    )
  }
  return (
    <>
      <Frase>
        <Texto forte>Quando</Texto>
        <Escolher rotulo="Quando dispara" valor={peca.quando} opcoes={GATILHOS_NA_TELA} onChange={(quando) => aoMudar(comQuando(peca, quando))} />
        {peca.quando === 'rodada' && <Numero rotulo="Qual rodada" valor={peca.n} minimo={1} maximo={30} onChange={(n) => aoMudar({ ...peca, n })} />}
        {peca.quando === 'vidaAbaixo' && (
          <>
            <Numero rotulo="Porcentagem da vida" valor={peca.n} minimo={1} maximo={99} onChange={(n) => aoMudar({ ...peca, n })} />
            <Texto>%</Texto>
          </>
        )}
        {/* L7 (PER): o "perto" é a até N casas do dono (o inimigo que, andando, entra nelas ou sai delas). */}
        {GATILHOS_DE_PERTO.includes(peca.quando) && (
          <>
            <Texto>a até</Texto>
            <Numero rotulo="Casas do perto" valor={peca.n} minimo={1} maximo={CASAS_DO_PERTO_MAX} onChange={(n) => aoMudar({ ...peca, n })} />
            <Texto>{peca.n === 1 ? 'casa' : 'casas'}</Texto>
          </>
        )}
        {peca.quando !== 'rodada' && !antesDoDano && (
          <Segmentos
            rotulo="Quantas vezes"
            valor={peca.vezes}
            opcoes={[
              { valor: 'sempre', rotulo: 'toda vez' },
              { valor: 'umaPorRodada', rotulo: 'uma vez por rodada' },
              { valor: 'umaPorBatalha', rotulo: 'uma vez por batalha' },
            ]}
            onChange={(vezes) => aoMudar({ ...peca, vezes })}
          />
        )}
      </Frase>
      {/* Kit magnético (E2): o filtro de golpe de todos (o Alvo Polarizado: "só corpo a corpo"), só nos gatilhos de golpe. */}
      {GATILHOS_DE_GOLPE.includes(peca.quando) && <FiltroDoGolpe rotulo="Só em" frase="Só dispara no golpe" vale={peca.se} tecnicas={tecnicasDaFicha(arredores)} aoMudar={(se) => aoMudar(comSe(peca, se))} />}
      {/* L5 (GAT): de quem é o acontecimento (o dono, as criaturas dele, um aliado perto; sem mapa, o aliado vale a qualquer distância). */}
      {GATILHOS_COM_DE_QUEM.includes(peca.quando) && (
        <Frase sub>
          <Texto>Vale para o que acontece</Texto>
          <Escolher rotulo="De quem" valor={peca.deQuem?.tipo ?? 'dono'} opcoes={DE_QUEM_NA_TELA} onChange={(quem) => aoMudar(comDeQuem(peca, quem, CASAS_DO_ALIADO_DE_PARTIDA))} />
          {peca.deQuem?.tipo === 'aliado' && (
            <>
              <Numero rotulo="Até quantas casas" valor={peca.deQuem.casas} minimo={1} maximo={CASAS_DO_DE_QUEM_MAX} onChange={(casas) => aoMudar(comDeQuem(peca, 'aliado', casas))} />
              <Texto>{peca.deQuem.casas === 1 ? 'casa' : 'casas'}</Texto>
            </>
          )}
        </Frase>
      )}
      {peca.quando === 'aoCair' && (
        <Frase sub>
          <Caixa
            rotulo="em vez de cair, fica com"
            marcado={peca.ficaCom !== undefined}
            onChange={(marcado) => {
              const { ficaCom: _antes, ...sem } = peca
              aoMudar(marcado ? { ...sem, ficaCom: FICA_COM_DE_PARTIDA } : sem)
            }}
          />
          {peca.ficaCom !== undefined && (
            <>
              <Numero rotulo="Vida que fica" valor={peca.ficaCom} minimo={1} maximo={9999} onChange={(ficaCom) => aoMudar({ ...peca, ficaCom })} />
              <Texto>de vida</Texto>
            </>
          )}
        </Frase>
      )}
      {antesDoDano ? (
        <>
          <Nota>Automático: dispara sozinho dentro do golpe, antes do dano entrar na ficha (não pergunta).</Nota>
          <Frase sub>
            <Segmentos
              rotulo="O que faz antes do dano"
              valor={efeitos.some(ligaAFormaAntesDoDano) ? 'forma' : 'anula'}
              opcoes={ANTES_DO_DANO_NA_TELA}
              onChange={(faz) => aoMudar({ ...peca, efeitos: [faz === 'forma' ? LIGA_A_FORMA_DE_PARTIDA : efeitoDoGatilhoNovo('anula')] })}
            />
          </Frase>
          <div className="lb-pc__bloco">
            {efeitos.map((efeito, indice) =>
              ligaAFormaAntesDoDano(efeito) ? (
                <Frase key={`${indice}-forma`}>
                  <Texto>Liga a forma</Texto>
                  <TextoCurto rotulo="Nome da forma (na ficha do dono)" valor={efeito.acao.tecnica} maximo={NOME_DO_GOLPE_MAX} placeholder="Ex.: Pedra" onChange={(tecnica) => mudarEfeito(indice, { ...efeito, acao: { tecnica } })} />
                  <Texto>e o mesmo golpe já pega o corte dela</Texto>
                  <Caixa rotulo="de graça (sem pagar o custo da forma)" marcado={efeito.deGraca} onChange={(deGraca) => mudarEfeito(indice, { ...efeito, deGraca })} />
                </Frase>
              ) : (
                <CorpoDoEfeito key={`${indice}-${efeito.tipo}`} efeito={efeito} aoMudar={(novo) => mudarEfeito(indice, novo)} />
              ),
            )}
          </div>
        </>
      ) : (
        <>
          <Frase>
            <Caixa rotulo="Pergunta antes de disparar (Ativar ou Agora não), como as passivas da batalha hoje" marcado={peca.pergunta} onChange={(pergunta) => aoMudar({ ...peca, pergunta })} />
          </Frase>
          <Campo rotulo="Faz">
            <ul className="lb-pc__lista">
              {efeitos.map((efeito, indice) => (
                <li key={`${indice}-${efeito.tipo}`} className="lb-pc__item">
                  <CorpoDoEfeito efeito={efeito} aoMudar={(novo) => mudarEfeito(indice, novo)} />
                  {efeitos.length > 1 && <Tirar rotulo="Tirar este efeito" onClick={() => aoMudar({ ...peca, efeitos: semOItem(efeitos, indice) })} />}
                </li>
              ))}
            </ul>
          </Campo>
          {efeitos.length < EFEITOS_DO_GATILHO_MAX && (
            <Frase>
              <PorDaLista rotulo="Efeito" opcoes={EFEITOS_DO_MAIS_NA_TELA} onPor={(tipo) => aoMudar({ ...peca, efeitos: [...efeitos, efeitoDoGatilhoNovo(tipo)] })} />
            </Frase>
          )}
        </>
      )}
    </>
  )
}
