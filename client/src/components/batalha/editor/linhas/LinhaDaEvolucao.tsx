import { useId, useMemo } from 'react'
import { basesDaEvolucao, evolucaoDe, EXTRAS_DA_EVOLUCAO, temExtrasDaEvolucao } from '../../../../lib/batalha/escolhaEEvolucao'
import { normalizar } from '../../../../lib/batalha/formula'
import { lerRequisitos } from '../../../../lib/batalha/requisitos/ler'
import type { ValorJson } from '../../../../lib/batalha/requisitos/modelo'
import type { EvolucaoDaMecanica, MecanicaV1 } from '../../../../lib/batalha/mecanica/modelo'
import type { CartaoDaFicha, Personagem } from '../../../../lib/personagem'
import { BlocoDosRequisitos, type ListasDosRequisitos } from '../../blocos/BlocoDosRequisitos'
import type { OpcoesDasFontes } from '../../blocos/requisitosNaTela'
import { blocoCru, blocoParaLer, comEvoluir, todosCru } from '../requisitosDoCartao'
import { ResumoDosRequisitos } from './ResumoDosRequisitos'

interface LinhaDaEvolucaoProps {
  cartao: CartaoDaFicha
  /** As técnicas da ficha (com esta), para o "Evolui para". */
  tecnicas: readonly CartaoDaFicha[]
  personagem: Personagem
  fontes: OpcoesDasFontes
  listas: ListasDosRequisitos
  custoEmSp: number
  onChange: (cartao: CartaoDaFicha) => void
  /** P12 (migração das habilidades): a mecânica do cartão (o que a Evolução pede e o "volta"); ausente = sem mecânica. */
  mecanica?: MecanicaV1 | null
  aoMudarAMecanica?: (mecanica: MecanicaV1) => void
}

const EH_O_LINK = (nome: string): boolean => /^evolui (?:para|pra)$/.test(normalizar(nome).trim())

/** O cartão com o "Evolui para" trocado; `null` = não evolui mais: saem os extras da evolução e o grupo de evoluir. */
function comLink(cartao: CartaoDaFicha, para: string | null): CartaoDaFicha {
  const indice = cartao.extras.findIndex((extra) => EH_O_LINK(extra.nome))
  if (para === null) {
    const semLink = { ...cartao, extras: cartao.extras.filter((extra) => !temExtrasDaEvolucao({ extras: [extra] })) }
    return comEvoluir(semLink, null)
  }
  const extras = indice < 0 ? [...cartao.extras, { nome: EXTRAS_DA_EVOLUCAO.para, valor: para }] : cartao.extras.map((extra, i) => (i === indice ? { ...extra, valor: para } : extra))
  return { ...cartao, extras }
}

/**
 * LINHA EVOLUÇÃO (EDITOR.md §3.6; protótipo `htmlEvolucao`; REQUISITOS.md I3): para qual versão a
 * técnica evolui (o extra "Evolui para", que a batalha já lê) e o que pede para evoluir (o grupo
 * `requisitos.evoluir`, que liga o botão Evoluir). Evoluída, vale até usar uma vez (`dura: 'umUso'`).
 */
export function LinhaDaEvolucao({ cartao, tecnicas, personagem, fontes, listas, custoEmSp, onChange, mecanica, aoMudarAMecanica }: LinhaDaEvolucaoProps) {
  const seletorId = useId()
  const evolucao = useMemo(() => evolucaoDe(cartao, tecnicas), [cartao, tecnicas])
  const bases = useMemo(() => basesDaEvolucao(cartao, tecnicas), [cartao, tecnicas])
  const todos = useMemo(() => todosCru(blocoCru(cartao), 'evoluir'), [cartao])
  const lidos = useMemo(() => lerRequisitos(blocoParaLer(todos, 'evoluir')), [todos])
  const outras = tecnicas.filter((outra) => outra.id !== cartao.id && outra.nome.trim() !== '')
  const paraEscrito = evolucao?.paraEscrito ?? ''
  const para = evolucao?.para ?? null

  if (bases.length > 0 && evolucao === null) {
    return <p className="lb-ed__vazio">Esta é a versão evoluída de {bases.map((base) => base.nome.trim()).join(', ')}: os requisitos para virar ela ficam na técnica comum.</p>
  }

  if (evolucao === null || (paraEscrito === '' && evolucao.texto === '')) {
    const sugestao = evolucao?.sugestao ?? null
    return (
      <>
        <p className="lb-ed__vazio">Não evolui.</p>
        <div className="lb-ed__linha-acoes">
          <label className="lb-ed__rot" htmlFor={seletorId}>
            Evolui para
          </label>
          <select id={seletorId} className="lb-input lb-ed__sel" value="" onChange={(evento) => evento.target.value !== '' && onChange(comEvoluir(comLink(cartao, evento.target.value), []))}>
            <option value="">escolha a versão evoluída</option>
            {outras.map((outra) => (
              <option key={outra.id} value={outra.nome.trim()}>
                {outra.nome.trim()}
              </option>
            ))}
          </select>
          {sugestao !== null && (
            <button type="button" className="lb-ed__bt lb-ed__bt--latao lb-ed__bt--p" onClick={() => onChange(comEvoluir(comLink(cartao, sugestao.nome.trim()), []))}>
              Evolui para {sugestao.nome.trim()}
            </button>
          )}
        </div>
        <p className="lb-ed__dica">A versão evoluída é outra técnica da ficha (a SUPER, a Overload). Crie o cartão dela antes, se ainda não existe.</p>
      </>
    )
  }

  const nomeDaSuper = para?.nome.trim() ?? paraEscrito
  return (
    <>
      <p className="lb-ed__frase">
        Cumpridos os requisitos, vira{' '}
        <select className="lb-input lb-ed__sel" aria-label="Evolui para" value={para === null ? paraEscrito : para.nome.trim()} onChange={(evento) => onChange(comLink(cartao, evento.target.value))}>
          {para === null && paraEscrito !== '' && <option value={paraEscrito}>{paraEscrito} (não achada na ficha)</option>}
          {outras.map((outra) => (
            <option key={outra.id} value={outra.nome.trim()}>
              {outra.nome.trim()}
            </option>
          ))}
        </select>{' '}
        até usar uma vez; depois volta a esta.
      </p>
      {paraEscrito === '' && evolucao.texto !== '' && <p className="lb-ed__dica">Evolução escrita no cartão, sem link: "{evolucao.texto}". Escolha a versão evoluída para o botão Evoluir trocar de técnica.</p>}
      {evolucao.condicoes !== '' && <p className="lb-ed__dica">Condições escritas antes (só para ler): "{evolucao.condicoes}". O que o app confere são os requisitos abaixo.</p>}
      <BlocoDosRequisitos
        todos={todos}
        lidos={lidos.bloco?.evoluir?.grupo.todos ?? []}
        fontes={fontes}
        listas={listas}
        vazio="Sem requisito: o Evoluir fica livre na batalha (o mestre confere)."
        onChange={(novos: ValorJson[]) => onChange(comEvoluir(cartao, novos))}
      />
      <ResumoDosRequisitos todos={todos} qual="evoluir" nome={nomeDaSuper} personagem={personagem} custoEmSp={custoEmSp} />
      {mecanica !== undefined && mecanica !== null && aoMudarAMecanica !== undefined && <EvolucaoDaMecanicaNaLinha mecanica={mecanica} outras={outras} aoMudar={aoMudarAMecanica} />}
      <div>
        <button type="button" className="lb-ed__bt lb-ed__bt--fantasma lb-ed__bt--p" onClick={() => onChange(comLink(cartao, null))}>
          Não evolui mais
        </button>
      </div>
    </>
  )
}

/** P12: a mecânica com a Evolução trocada (vazia = sem o campo, a de antes). */
function comAEvolucao(mecanica: MecanicaV1, evolucao: EvolucaoDaMecanica): MecanicaV1 {
  const { evolucao: _antes, ...sem } = mecanica
  return evolucao.pedeOSeloDe === undefined && evolucao.voltaDepoisDoOverload === undefined ? sem : { ...sem, evolucao }
}

/**
 * P12 (migração das habilidades): o que a Evolução da técnica montada pede e faz (a mecânica, não o cartão): o selo de uma
 * passiva da ficha, posto pelo dono na opção principal, em alguém; e o "volta depois do Overload". Valem como a regra da
 * tabela à mão, com ou sem o grupo "Para evoluir" (M4: com ele, os requisitos acima conferem primeiro; passou, o selo).
 */
function EvolucaoDaMecanicaNaLinha({ mecanica, outras, aoMudar }: { mecanica: MecanicaV1; outras: readonly CartaoDaFicha[]; aoMudar: (mecanica: MecanicaV1) => void }) {
  const evolucao = mecanica.evolucao ?? {}
  const seletorId = useId()
  const [primeira] = outras
  const pedeId = evolucao.pedeOSeloDe
  const semPede = (): EvolucaoDaMecanica => (evolucao.voltaDepoisDoOverload === true ? { voltaDepoisDoOverload: true } : {})
  const comPede = (id: string | undefined): EvolucaoDaMecanica => (id === undefined ? semPede() : { ...semPede(), pedeOSeloDe: id })
  const comVolta = (volta: boolean): EvolucaoDaMecanica => {
    const { voltaDepoisDoOverload: _antes, ...sem } = evolucao
    return volta ? { ...sem, voltaDepoisDoOverload: true } : sem
  }
  return (
    <div className="lb-ed__linha-acoes">
      <label className="lb-ed__rot">
        <input type="checkbox" checked={pedeId !== undefined} disabled={primeira === undefined} onChange={(evento) => aoMudar(comAEvolucao(mecanica, comPede(evento.target.checked ? primeira?.id : undefined)))} /> Para evoluir, pede o selo da passiva
      </label>
      {pedeId !== undefined && (
        <select id={seletorId} className="lb-input lb-ed__sel" aria-label="Passiva cujo selo a evolução pede" value={pedeId} onChange={(evento) => aoMudar(comAEvolucao(mecanica, comPede(evento.target.value)))}>
          {!outras.some((outra) => outra.id === pedeId) && <option value={pedeId}>(passiva não achada na ficha)</option>}
          {outras.map((outra) => (
            <option key={outra.id} value={outra.id}>
              {outra.nome.trim()}
            </option>
          ))}
        </select>
      )}
      <label className="lb-ed__rot">
        <input type="checkbox" checked={evolucao.voltaDepoisDoOverload === true} onChange={(evento) => aoMudar(comAEvolucao(mecanica, comVolta(evento.target.checked)))} /> Depois da evoluída (Overload) usada, esta volta, sem evoluir de novo
      </label>
      <p className="lb-ed__dica">O selo e o "volta" valem também com os requisitos acima: o Evoluir confere os requisitos primeiro e, cumpridos, o selo.</p>
    </div>
  )
}
