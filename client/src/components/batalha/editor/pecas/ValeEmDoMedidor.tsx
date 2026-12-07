import { mesmaReferencia } from '../../../../lib/batalha/requisitos/contexto'
import { subidaComPergunta, subidaDeGolpe } from '../../../../lib/batalha/requisitos/ler'
import { PERGUNTA_DA_SUBIDA_MAX, SUBIDAS_POR_RODADA_MAX, type AcumuladorDaFicha, type PerguntaDaSubida, type Referencia, type SubidaDoAcumulador, type ValeEmDoGolpe } from '../../../../lib/batalha/requisitos/modelo'
import { ETIQUETA_MAX } from '../../../../lib/batalha/etiquetas'
import { Caixa, Campo, Frase, Nota, Numero, PorDaLista, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import type { OpcaoDaPeca } from './vocabulario'

type OndeVale = ValeEmDoGolpe['em']
type OndeDaEtiqueta = 'nenhuma' | 'golpe' | 'alvo' | 'quemUsa'

const ONDE_VALE: readonly OpcaoDaPeca<OndeVale>[] = [
  { valor: 'todo', rotulo: 'Todo golpe' },
  { valor: 'tecnicas', rotulo: 'Só estas técnicas' },
  { valor: 'fisicos', rotulo: 'Só físicos' },
  { valor: 'tiros', rotulo: 'Só tiros' },
  { valor: 'corpo', rotulo: 'Só corpo a corpo' },
  { valor: 'distancia', rotulo: 'Só à distância' },
  { valor: 'dona', rotulo: 'Só a técnica dona' },
]

const ONDE_DA_ETIQUETA: readonly OpcaoDaPeca<OndeDaEtiqueta>[] = [
  { valor: 'nenhuma', rotulo: 'sem etiqueta' },
  { valor: 'golpe', rotulo: 'com a etiqueta na arma ou bala' },
  { valor: 'alvo', rotulo: 'com a etiqueta no alvo' },
  // G2 (PLANO.md §10): só na subida do acumulador (o leitor das peças e das condições recusa).
  { valor: 'quemUsa', rotulo: 'com a etiqueta em quem ataca' },
]

/** As props do filtro de golpe: o valor (ausente = todo golpe), as técnicas da ficha e se "a técnica dona" faz sentido aqui. */
export interface PropsDoFiltroDoGolpe {
  rotulo: string
  frase: string
  vale: ValeEmDoGolpe | undefined
  tecnicas: readonly Referencia[]
  comDona?: boolean
  /** G2: oferece "com a etiqueta em quem ataca" (só a subida do acumulador lê). */
  comQuemUsa?: boolean
  aoMudar: (vale: ValeEmDoGolpe | undefined) => void
}

/** Tira o que não é do jeito novo (a lista de técnicas sai fora do "Só estas técnicas") e mantém a etiqueta. */
function comOJeito(vale: ValeEmDoGolpe, em: OndeVale, tecnicas: readonly Referencia[]): ValeEmDoGolpe | null {
  const etiqueta = vale.etiqueta === undefined ? {} : { etiqueta: vale.etiqueta, ...(vale.etiquetaEm === undefined ? {} : { etiquetaEm: vale.etiquetaEm }) }
  if (em !== 'tecnicas') return { em, ...etiqueta }
  const primeira = tecnicas[0]
  return primeira === undefined ? null : { em, tecnicas: [primeira], ...etiqueta }
}

/** "Todo golpe" sem etiqueta não se grava (é o padrão). */
function gravavel(vale: ValeEmDoGolpe): ValeEmDoGolpe | undefined {
  return vale.em === 'todo' && vale.etiqueta === undefined ? undefined : vale
}

/**
 * O FILTRO DE GOLPE (kit magnético, docs/design/kit-magnetico/PLANO.md D4): a mesma tela para todo "Vale em"
 * (o dano do acumulador, o Imbuir, a Marca), como o motor confere com uma função só (`golpeVale`). Em que
 * golpes vale e, se quiser, a etiqueta que a arma, a bala ou o alvo precisa ter ("com Metálico").
 */
export function FiltroDoGolpe({ rotulo, frase, vale, tecnicas, comDona = false, comQuemUsa = false, aoMudar }: PropsDoFiltroDoGolpe) {
  const atual: ValeEmDoGolpe = vale ?? { em: 'todo' }
  const escolhidas = atual.em === 'tecnicas' ? atual.tecnicas : []
  const livres = tecnicas.filter((tecnica) => !escolhidas.some((ja) => mesmaReferencia(ja, tecnica)))
  const opcoes = ONDE_VALE.filter((opcao) => (opcao.valor !== 'tecnicas' || tecnicas.length > 0 || atual.em === 'tecnicas') && (opcao.valor !== 'dona' || comDona || atual.em === 'dona'))
  const trocar = (em: OndeVale): void => {
    const novo = comOJeito(atual, em, tecnicas)
    if (novo !== null) aoMudar(gravavel(novo))
  }
  // A lista vazia não é gravada (o leitor a recusa): sem técnica nenhuma, volta a valer em todo golpe.
  const comAs = (lista: readonly Referencia[]): void => {
    const semLista = comOJeito(atual, 'todo', tecnicas)
    aoMudar(lista.length === 0 ? (semLista === null ? undefined : gravavel(semLista)) : { ...atual, em: 'tecnicas', tecnicas: lista })
  }
  const ondeDaEtiqueta: OndeDaEtiqueta = atual.etiqueta === undefined ? 'nenhuma' : (atual.etiquetaEm ?? 'golpe')
  const ondesDaEtiqueta = ONDE_DA_ETIQUETA.filter((opcao) => opcao.valor !== 'quemUsa' || comQuemUsa || ondeDaEtiqueta === 'quemUsa')
  const trocarEtiqueta = (onde: OndeDaEtiqueta, texto = atual.etiqueta ?? 'Metálico'): void => {
    const { etiqueta: _etiqueta, etiquetaEm: _em, ...sem } = atual
    if (onde === 'nenhuma' || texto.trim() === '') return aoMudar(gravavel(sem))
    aoMudar({ ...sem, etiqueta: texto, ...(onde === 'golpe' ? {} : { etiquetaEm: onde }) })
  }
  return (
    <Campo rotulo={rotulo}>
      <Frase>
        <Texto>{frase}</Texto>
        <Segmentos rotulo={frase} valor={atual.em} opcoes={opcoes} onChange={trocar} />
      </Frase>
      {atual.em === 'tecnicas' && (
        <Frase>
          {atual.tecnicas.map((tecnica, indice) => (
            <span key={tecnica.id ?? tecnica.nome} className="lb-pc__junto">
              <Texto>{tecnica.nome}</Texto>
              <Tirar rotulo={`Tirar ${tecnica.nome} de ${rotulo}`} onClick={() => comAs(atual.tecnicas.filter((_, outro) => outro !== indice))} />
            </span>
          ))}
          {livres.length > 0 && (
            <PorDaLista
              rotulo={`Mais uma técnica em ${rotulo}`}
              opcoes={livres.map((tecnica) => ({ valor: tecnica.id ?? tecnica.nome, rotulo: tecnica.nome }))}
              onPor={(chave) => {
                const tecnica = livres.find((candidata) => (candidata.id ?? candidata.nome) === chave)
                if (tecnica !== undefined) comAs([...atual.tecnicas, tecnica])
              }}
            />
          )}
        </Frase>
      )}
      <Frase>
        <Segmentos rotulo={`${rotulo}: etiqueta`} valor={ondeDaEtiqueta} opcoes={ondesDaEtiqueta} onChange={(onde) => trocarEtiqueta(onde)} />
        {ondeDaEtiqueta !== 'nenhuma' && <TextoCurto rotulo={`${rotulo}: qual etiqueta`} valor={atual.etiqueta ?? ''} maximo={ETIQUETA_MAX} placeholder="Metálico" onChange={(texto) => trocarEtiqueta(ondeDaEtiqueta, texto)} />}
      </Frase>
    </Campo>
  )
}

/** A regra com o "só em" e o teto trocados (ausente = sem o campo), sem perder o resto do jeito de subir. */
function comOsFiltros(regra: SubidaDoAcumulador, se: ValeEmDoGolpe | undefined, porRodada: number | undefined): SubidaDoAcumulador {
  const nova: SubidaDoAcumulador = { ...regra }
  delete nova.se
  delete nova.porRodada
  if (se !== undefined) nova.se = se
  if (porRodada !== undefined) nova.porRodada = porRodada
  return nova
}

/** L4 (ACU): o texto com que a pergunta nasce (o exemplo do jogador do dono). */
const PERGUNTA_DE_PARTIDA = 'O alvo tem algo magnético?'

const SIM_OU_NAO: readonly OpcaoDaPeca<'sim' | 'nao'>[] = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' },
]

/**
 * L4 (ACU, pedido do dono de 27-28/11): "[ ] pergunta na batalha: [texto] (o NPC responde [Sim/Não])". Só nas regras do
 * golpe de quem usa (acertar, derrubar, a técnica "se acertar"): a regra só sobe quando quem usa responde Sim na mira.
 */
function PerguntaDaSubidaNaPeca({ regra, aoMudar }: { regra: SubidaDoAcumulador; aoMudar: (regra: SubidaDoAcumulador) => void }) {
  const comPergunta = (pergunta: PerguntaDaSubida | undefined): SubidaDoAcumulador => {
    const { pergunta: _antes, ...sem } = regra
    return pergunta === undefined ? sem : { ...sem, pergunta }
  }
  const pergunta = regra.pergunta
  return (
    <Frase>
      <Caixa rotulo="pergunta na batalha" marcado={pergunta !== undefined} onChange={(marcado) => aoMudar(comPergunta(marcado ? { texto: PERGUNTA_DE_PARTIDA, padrao: false } : undefined))} />
      {pergunta !== undefined && (
        <>
          <TextoCurto rotulo="O que a batalha pergunta" valor={pergunta.texto} maximo={PERGUNTA_DA_SUBIDA_MAX} placeholder={PERGUNTA_DE_PARTIDA} largo onChange={(texto) => aoMudar(comPergunta({ ...pergunta, texto }))} />
          <Texto>o NPC responde</Texto>
          <Segmentos rotulo="O NPC responde" valor={pergunta.padrao ? 'sim' : 'nao'} opcoes={SIM_OU_NAO} onChange={(valor) => aoMudar(comPergunta({ ...pergunta, padrao: valor === 'sim' }))} />
        </>
      )}
    </Frase>
  )
}

/**
 * Kit magnético (docs/design/kit-magnetico/PLANO.md E2, lacuna 3): os filtros de UMA regra de subir. O "só em" é o
 * filtro de golpe de todos (só nas subidas de golpe: acertar, receber dano, esquivar, derrubar e o "se acertar" da
 * técnica); o "no máximo N por rodada" vale em toda regra. O motor confere com as mesmas funções (`golpeVale`).
 */
export function FiltrosDaSubida({ regra, tecnicas, aoMudar }: { regra: SubidaDoAcumulador; tecnicas: readonly Referencia[]; aoMudar: (regra: SubidaDoAcumulador) => void }) {
  return (
    <>
      {subidaComPergunta(regra) && <PerguntaDaSubidaNaPeca regra={regra} aoMudar={aoMudar} />}
      {subidaDeGolpe(regra) && <FiltroDoGolpe rotulo="Só em" frase="Só sobe em" vale={regra.se} tecnicas={tecnicas} comDona comQuemUsa aoMudar={(se) => aoMudar(comOsFiltros(regra, se, regra.porRodada))} />}
      <Frase>
        <Caixa rotulo="no máximo por rodada" marcado={regra.porRodada !== undefined} onChange={(marcado) => aoMudar(comOsFiltros(regra, regra.se, marcado ? 1 : undefined))} />
        {regra.porRodada !== undefined && (
          <>
            <Numero rotulo="Quanto sobe por rodada, no máximo" valor={regra.porRodada} minimo={1} maximo={SUBIDAS_POR_RODADA_MAX} onChange={(porRodada) => aoMudar(comOsFiltros(regra, regra.se, porRodada))} />
            <Texto>{regra.porRodada === 1 ? 'nível por rodada' : 'níveis por rodada'}</Texto>
          </>
        )}
      </Frase>
    </>
  )
}

/**
 * G1 (docs/design/kit-magnetico/PLANO.md §10): o teto da rodada do medidor inteiro, somando todas as regras de subir ("1
 * por rodada no total": acertar e apanhar na mesma rodada dão 1). Um lugar só para a peça Acumulador da técnica e o
 * editor dos Acumuladores da ficha; o motor confere em `eventoNosAcumuladores`.
 */
export function TetoDaRodadaDoMedidor({ a, gravar }: { a: AcumuladorDaFicha; gravar: (a: AcumuladorDaFicha) => void }) {
  if (a.sobe.length === 0 && a.sobePorRodada === undefined) return null
  const comTeto = (teto: number | undefined): AcumuladorDaFicha => {
    const { sobePorRodada: _antes, ...sem } = a
    return teto === undefined ? sem : { ...sem, sobePorRodada: teto }
  }
  return (
    <Frase>
      <Caixa rotulo="no máximo por rodada, somando todas as regras" marcado={a.sobePorRodada !== undefined} onChange={(marcado) => gravar(comTeto(marcado ? 1 : undefined))} />
      {a.sobePorRodada !== undefined && (
        <>
          <Numero rotulo="Quanto sobe por rodada no total, no máximo" valor={a.sobePorRodada} minimo={1} maximo={SUBIDAS_POR_RODADA_MAX} onChange={(teto) => gravar(comTeto(teto))} />
          <Texto>{a.sobePorRodada === 1 ? 'nível por rodada, somando tudo' : 'níveis por rodada, somando tudo'}</Texto>
        </>
      )}
    </Frase>
  )
}

/**
 * Kit magnético (docs/design/kit-magnetico/PLANO.md E2, lacuna 2): o dano do medidor (o "Igual em todo nível" e o dos
 * marcos) vale pelo nível de agora, em todo golpe do "Vale em", ou só no golpe que gasta, pelo que gastou. Um lugar só
 * para a peça Acumulador da técnica e o editor dos Acumuladores da ficha.
 */
export function DanoPeloGasto({ a, gravar }: { a: AcumuladorDaFicha; gravar: (a: AcumuladorDaFicha) => void }) {
  const temDano = a.ganho.ganho === 'dano' || (a.marcos ?? []).some((marco) => marco.dano !== undefined)
  if (!temDano && a.bonusPor === undefined) return null
  const trocar = (como: 'nivel' | 'gasto'): void => {
    const { bonusPor: _antes, ...sem } = a
    gravar(como === 'gasto' ? { ...sem, bonusPor: 'gasto' } : sem)
  }
  return (
    <>
      <Frase>
        <Texto forte>O dano vale</Texto>
        <Segmentos
          rotulo="O dano vale"
          valor={a.bonusPor === 'gasto' ? 'gasto' : 'nivel'}
          opcoes={[
            { valor: 'nivel', rotulo: 'pelo nível' },
            { valor: 'gasto', rotulo: 'pelo que gastou' },
          ]}
          onChange={trocar}
        />
      </Frase>
      {a.bonusPor === 'gasto' && <Nota>Só no golpe que gasta (o requisito «gasta»), pelo que gastou: gastou 2 = o valor do nível 2. Os atributos seguem pelo nível.</Nota>}
    </>
  )
}

/**
 * O "VALE EM" do dano do medidor (pedido do dono de 28/11/2026): em que golpes o dano a mais ("Igual em
 * todo nível" e o dos marcos) soma. Padrão: todo golpe (sem `valeEm` gravado). Os atributos valem sempre,
 * porque são da ficha e não do golpe (decisão do Claude). "Só a técnica dona" = o cartão deste medidor.
 */
export function ValeEmDoMedidor({ a, tecnicas, gravar }: { a: AcumuladorDaFicha; tecnicas: readonly Referencia[]; gravar: (a: AcumuladorDaFicha) => void }) {
  const comVale = (novo: ValeEmDoGolpe | undefined): AcumuladorDaFicha => {
    const { valeEm: _vale, ...sem } = a
    return novo === undefined ? sem : { ...sem, valeEm: novo }
  }
  return (
    <>
      <FiltroDoGolpe rotulo="Vale em" frase="O dano a mais soma em" vale={a.valeEm} tecnicas={tecnicas} comDona aoMudar={(novo) => gravar(comVale(novo))} />
      {a.valeEm !== undefined && <Nota>Os atributos dos marcos valem sempre: são da ficha, não do golpe.</Nota>}
    </>
  )
}
