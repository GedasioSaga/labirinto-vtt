import { useMemo, useState } from 'react'
import type { CondicaoDaPeca, PedidoDaCondicaoPosta } from '../../../lib/batalha/mecanica/pecas'
import { FORCA_MAX, FORCA_MIN, pilhasMultiplicamDo, tetoDePilhasDo, type CondicaoMontada } from '../../../lib/condicoes/modelo'
import { condicaoDoPedido } from '../../../lib/condicoes/seloResultante'
import { aplicarAjuste, nomeDaVariacao } from '../../../lib/condicoes/variacao'
import { EditorPuroDaCondicao, type CondicaoAbertaNaHabilidade, type EscolhaDaHabilidade, type GravacaoDoEditor } from '../../condicoes/editor/EditorPuroDaCondicao'
import { condicaoDoSeletor, useCatalogoDoSeletor, useHabilidadeNoEditor, type CatalogoDoSeletor } from '../editor/pecas/condicoesNoSeletor'
import { Caixa, Numero, Texto } from '../editor/pecas/controlesDaPeca'
import { CampoInteiro, Marcar } from './controles'

/**
 * PILHAS E FORÇA (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md D6, E6): o que quem põe a
 * condição pede dela, no Efeito selo e em toda condição de peça (Pergunta, Imbuir, Gatilho, Zona, Mover).
 *  - "Só o nome (sem a regra de X)": a condição posta não traz regra nenhuma (`semRegra`), nem a de fábrica pelo nome.
 *  - "Aplica N pilhas": só na condição que soma uma pilha, de 1 ao teto dela.
 *  - "Força xN": de 1 a 5, só na condição com número que as pilhas multiplicam (`pilhasMultiplicam`); não conta no teto.
 * O igual ao padrão (1 pilha, força 1, com a regra) fica ausente, como o leitor lê. Sem condição (o nome livre), nada
 * aparece: não há regra para tirar nem número para multiplicar.
 *
 * Duas caras com a mesma regra: `PilhasEForca` (os blocos do selo, da Zona e do Mover) e `PilhasEForcaNaFrase` (as
 * peças em frase, depois do seletor da condição).
 */

/** O que faz sentido pedir desta condição. */
interface OQueDaPraPedir {
  /** O teto das pilhas; `null` = a condição não soma pilha. */
  tetoDasPilhas: number | null
  /** A condição tem número que a força multiplica. */
  forca: boolean
}

function oQueDaPraPedir(condicao: CondicaoMontada): OQueDaPraPedir {
  const multiplicadas = pilhasMultiplicamDo(condicao.prazo)
  return {
    tetoDasPilhas: condicao.prazo.deNovo === 'pilha' ? tetoDePilhasDo(condicao.prazo) : null,
    forca: condicao.pecas.some((peca) => multiplicadas.some((familia) => familia === peca.tipo)),
  }
}

/** O pedido de agora, só com o que vale nesta condição (o "só o nome" vence: sem pilhas nem força). */
function pedidoDe(pedido: PedidoDaCondicaoPosta): PedidoDaCondicaoPosta {
  if (pedido.semRegra === true) return { semRegra: true }
  return { ...(pedido.pilhas === undefined ? {} : { pilhas: pedido.pilhas }), ...(pedido.forca === undefined ? {} : { forca: pedido.forca }) }
}

/** O pedido com um campo novo; o igual ao padrão sai. */
function comPilhas(pedido: PedidoDaCondicaoPosta, pilhas: number): PedidoDaCondicaoPosta {
  const { pilhas: _antes, ...sem } = pedidoDe(pedido)
  return pilhas <= 1 ? sem : { ...sem, pilhas }
}

function comForca(pedido: PedidoDaCondicaoPosta, forca: number): PedidoDaCondicaoPosta {
  const { forca: _antes, ...sem } = pedidoDe(pedido)
  return forca <= FORCA_MIN ? sem : { ...sem, forca }
}

/** "Só o nome": ligado tira as pilhas e a força (o leitor recusa as três juntas). */
function comSoONome(pedido: PedidoDaCondicaoPosta, soONome: boolean): PedidoDaCondicaoPosta {
  if (soONome) return { semRegra: true }
  const { semRegra: _semRegra, ...sem } = pedidoDe(pedido)
  return sem
}

/** A condição da peça com o pedido novo no lugar do de antes (o nome e os turnos ficam). */
export function condicaoComOPedido(condicao: CondicaoDaPeca, pedido: PedidoDaCondicaoPosta): CondicaoDaPeca {
  // LC-2 (nº 5): o ajuste fica, menos com o "só o nome" (que não traz regra; o leitor recusa os dois juntos). LC-3c: a criada também.
  const ajuste = pedido.semRegra === true || condicao.ajuste === undefined ? {} : { ajuste: condicao.ajuste }
  const propria = pedido.semRegra === true || condicao.propria === undefined ? {} : { propria: condicao.propria }
  return { nome: condicao.nome, turnos: condicao.turnos, ...pedidoDe(pedido), ...ajuste, ...propria }
}

interface PilhasEForcaProps {
  pedido: PedidoDaCondicaoPosta
  /** A condição que o nome escolheu; `null` = nome livre (nada aparece). */
  condicao: CondicaoMontada | null
  /** Mostra o "Só o nome" (na variação e na criada na técnica, não: ela já é a escolha). Ausente = mostra. */
  soONomePode?: boolean
  onChange: (pedido: PedidoDaCondicaoPosta) => void
}

/** Os blocos (selo, Zona, Mover): "Só o nome", "Aplica" e "Força x", no visual dos campos do bloco. */
export function PilhasEForca({ pedido, condicao, soONomePode = true, onChange }: PilhasEForcaProps) {
  if (condicao === null) return null
  const pode = oQueDaPraPedir(condicao)
  const soONome = pedido.semRegra === true
  return (
    <div className="lb-mec__linha">
      {soONomePode && <Marcar rotulo={`Só o nome (sem a regra de ${condicao.nome})`} marcado={soONome} onChange={(sim) => onChange(comSoONome(pedido, sim))} />}
      {!soONome && pode.tetoDasPilhas !== null && (
        <CampoInteiro rotulo="Aplica" valor={pedido.pilhas ?? 1} minimo={1} maximo={pode.tetoDasPilhas} depois={(pedido.pilhas ?? 1) === 1 ? 'pilha' : 'pilhas'} onChange={(pilhas) => onChange(comPilhas(pedido, pilhas))} />
      )}
      {!soONome && pode.forca && <CampoInteiro rotulo="Força ×" valor={pedido.forca ?? FORCA_MIN} minimo={FORCA_MIN} maximo={FORCA_MAX} onChange={(forca) => onChange(comForca(pedido, forca))} />}
    </div>
  )
}

/** A condição que um nome posto acende, pelo mesmo caminho da batalha (`condicaoDoSeletor`), com a variação da peça; `null` = nome livre. */
function montadaDoNome(catalogo: CatalogoDoSeletor, condicao: Pick<CondicaoDaPeca, 'nome' | 'ajuste' | 'propria'>): CondicaoMontada | null {
  // LC-3c: a criada na peça pelo mesmo caminho da batalha (`condicaoDoPedido`).
  if (condicao.propria !== undefined) return condicaoDoPedido(condicao, catalogo.criadas)?.montada ?? null
  const limpo = condicao.nome.trim()
  const montada = limpo === '' ? null : (condicaoDoSeletor(catalogo, limpo)?.montada ?? null)
  return montada === null || condicao.ajuste === undefined ? montada : aplicarAjuste(montada, condicao.ajuste)
}

/** A condição de uma peça em frase (Pergunta, Imbuir, Gatilho): o pedido dela logo abaixo do seletor. */
export function PedidoDaCondicaoNaFrase({ condicao, onChange }: { condicao: CondicaoDaPeca | undefined; onChange: (condicao: CondicaoDaPeca) => void }) {
  const catalogo = useCatalogoDoSeletor()
  if (condicao === undefined) return null
  return (
    <>
      <PilhasEForcaNaFrase pedido={condicao} condicao={montadaDoNome(catalogo, condicao)} onChange={(pedido) => onChange(condicaoComOPedido(condicao, pedido))} />
      <AjustarNaPeca condicao={condicao} catalogo={catalogo} onChange={onChange} />
    </>
  )
}

/**
 * A condição de um bloco (a pega da Zona, o "ao chegar colado" do Mover; LC-3c: a peça Condição do item): o pedido dela
 * no visual do bloco. `noItem` tira o "Só o nome" e o "+ Criar condição nova" (o item guarda só pilhas, força e ajuste)
 * e diz "Ajustar só neste item".
 */
export function PedidoDaCondicaoNoBloco({ condicao, noItem = false, onChange }: { condicao: CondicaoDaPeca; noItem?: boolean; onChange: (condicao: CondicaoDaPeca) => void }) {
  const catalogo = useCatalogoDoSeletor()
  return (
    <>
      <PilhasEForca pedido={condicao} condicao={montadaDoNome(catalogo, condicao)} soONomePode={!noItem} onChange={(pedido) => onChange(condicaoComOPedido(condicao, pedido))} />
      <div className="lb-mec__linha">
        <AjustarNaPeca condicao={condicao} catalogo={catalogo} noItem={noItem} onChange={onChange} />
      </div>
    </>
  )
}

/** A condição sem a variação ("Voltar à original") e sem a criada ("Tirar a criada": o nome fica, livre). */
function semOAjuste(condicao: CondicaoDaPeca): CondicaoDaPeca {
  const { ajuste: _ajuste, propria: _propria, ...sem } = condicao
  return sem
}

/** LC-3c: a peça com a condição criada nela (o nome dela; as pilhas só ficam se ela soma pilha, como o leitor pede). */
function comACriada(condicao: CondicaoDaPeca, propria: NonNullable<CondicaoDaPeca['propria']>): CondicaoDaPeca {
  const { pilhas, ...sem } = semOAjuste(condicao)
  return { ...sem, nome: propria.nome, propria, ...(pilhas !== undefined && propria.prazo.deNovo === 'pilha' ? { pilhas } : {}) }
}

/**
 * LC-2 (PENDENCIAS das condições personalizáveis, nº 5): o "Ajustar só nesta habilidade" da condição de uma peça
 * (Pergunta, Imbuir, Gatilho, Zona, Mover), com o mesmo editor puro e a mesma gravação do selo dos Efeitos
 * (`PecasDoSelo`): a variação mora na peça, com o rótulo = o nome da habilidade. Sem condição do catálogo (nome livre)
 * ou com "só o nome", o Ajustar não aparece: não há regra para ajustar. LC-3c (parte 5): o "+ Criar condição nova" (a
 * criada mora na peça, `propria`) aparece também no nome livre, menos com "só o nome" e onde não se grava (`noItem`:
 * a peça Condição do item, que guarda só pilhas, força e ajuste, e diz "neste item").
 */
function AjustarNaPeca({ condicao, catalogo, noItem = false, onChange }: { condicao: CondicaoDaPeca; catalogo: CatalogoDoSeletor; noItem?: boolean; onChange: (condicao: CondicaoDaPeca) => void }) {
  const habilidade = useHabilidadeNoEditor()
  const [aberta, setAberta] = useState<CondicaoAbertaNaHabilidade | null>(null)
  const catalogoDoEditor = useMemo(() => catalogo.opcoes.map((opcao) => opcao.condicao), [catalogo])
  const limpo = condicao.nome.trim()
  const propria = condicao.propria
  const original = propria !== undefined || limpo === '' || condicao.semRegra === true ? null : condicaoDoSeletor(catalogo, limpo)
  // "Só o nome" não traz regra: nem ajuste nem criada.
  if (condicao.semRegra === true) return null
  const textoDoGravado = habilidade.quemEdita === 'dono' ? 'Vai ao mestre junto da técnica, quando você salvar a ficha.' : noItem ? 'Salvo só neste item.' : 'Salvo só nesta habilidade.'
  const gravar = (escolha: EscolhaDaHabilidade): GravacaoDoEditor => {
    // LC-3c (parte 5): o "+ Criar condição nova" também na peça, como no selo dos Efeitos (a criada mora nela).
    if (escolha.tipo === 'propria') {
      onChange(comACriada(condicao, escolha.propria))
      return { tipo: 'gravou', texto: textoDoGravado }
    }
    if (escolha.ajuste === null) {
      onChange(semOAjuste(condicao))
      return { tipo: 'gravou', texto: 'Igual à original: a peça usa a condição como ela é.' }
    }
    onChange({ ...condicao, ajuste: escolha.ajuste })
    return { tipo: 'gravou', texto: textoDoGravado }
  }
  const ajuste = condicao.ajuste
  return (
    <>
      {propria !== undefined ? (
        <>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => setAberta({ tipo: 'propria', propria })}>
            {`Criada nesta habilidade: ${propria.nome}`}
          </button>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => onChange(semOAjuste(condicao))}>
            Tirar a criada
          </button>
        </>
      ) : (
        <>
          {original !== null && (
            <button
              type="button"
              className="lb-btn lb-btn--ghost lb-btn--compact"
              onClick={() => setAberta({ tipo: 'variacao', base: original, ...(ajuste === undefined ? {} : { ajuste }) })}
              title={ajuste === undefined ? undefined : `Na carta: ${nomeDaVariacao(original.nome, ajuste.rotulo)}`}
            >
              {ajuste === undefined ? (noItem ? 'Ajustar só neste item' : 'Ajustar só nesta habilidade') : `Ajustada: ${nomeDaVariacao(original.nome, ajuste.rotulo)}`}
            </button>
          )}
          {original !== null && ajuste !== undefined && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => onChange(semOAjuste(condicao))}>
              Voltar à original
            </button>
          )}
          {ajuste === undefined && !noItem && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => setAberta({ tipo: 'propria' })}>
              + Criar condição nova
            </button>
          )}
        </>
      )}
      {aberta !== null && (
        <EditorPuroDaCondicao
          modo={{ tipo: habilidade.quemEdita === 'dono' ? 'mestre' : 'habilidade', rotulo: habilidade.nome, condicao: aberta, gravar, ...(noItem ? { noItem: true } : {}) }}
          catalogo={catalogoDoEditor}
          onFechar={() => setAberta(null)}
        />
      )}
    </>
  )
}

/** As peças em frase (Pergunta, Imbuir, Gatilho): o mesmo, no visual da frase da peça. */
export function PilhasEForcaNaFrase({ pedido, condicao, onChange }: Omit<PilhasEForcaProps, 'soONomePode'>) {
  if (condicao === null) return null
  const pode = oQueDaPraPedir(condicao)
  const soONome = pedido.semRegra === true
  // Na mesma linha do seletor, como o "por N turnos" dele: a frase continua ("deixa Envenenado por 3 turnos, aplica 2 pilhas").
  return (
    <>
      <Caixa rotulo={`Só o nome (sem a regra de ${condicao.nome})`} marcado={soONome} onChange={(sim) => onChange(comSoONome(pedido, sim))} />
      {!soONome && pode.tetoDasPilhas !== null && (
        <>
          <Texto>aplica</Texto>
          <Numero rotulo={`Pilhas de ${condicao.nome}`} valor={pedido.pilhas ?? 1} minimo={1} maximo={pode.tetoDasPilhas} onChange={(pilhas) => onChange(comPilhas(pedido, pilhas))} />
          <Texto>{(pedido.pilhas ?? 1) === 1 ? 'pilha' : 'pilhas'}</Texto>
        </>
      )}
      {!soONome && pode.forca && (
        <>
          <Texto>força ×</Texto>
          <Numero rotulo={`Força de ${condicao.nome}`} valor={pedido.forca ?? FORCA_MIN} minimo={FORCA_MIN} maximo={FORCA_MAX} onChange={(forca) => onChange(comForca(pedido, forca))} />
        </>
      )}
    </>
  )
}
