import { useId, type MouseEvent } from 'react'
import { mudancasDeTudo, mudancasDoNomeERetrato, oQueChega, partesEmTexto, temRetrato } from '../../lib/preparo/mostrarOVerbete'
import { revelacoesPorAlvo, type MudancaDeRevelacao, type ParaQuem } from '../../lib/preparo/revelado'
import type { ParaRevelar, Revelacao, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import './mostrar.css'

/**
 * MOSTRAR UM VERBETE (28/12/2026): "Mostrar nome e retrato" e "Mostrar tudo",
 * cada um com a linha do que vai do lado. Antes havia um "Revelar" só, que levava
 * o resumo e toda seção que não era segredo, sem dizer. Quem faz a conta da linha
 * é `lib/preparo/mostrarOVerbete.ts`.
 */

type FormaDoItem = Pick<ParaRevelar, 'formaId'>
type PorAlvo = ReadonlyMap<string, Revelacao>

/**
 * O segundo clique de um duplo clique cai no botão que acabou de aparecer no lugar ("Revelar o resto"), ou no do item
 * de baixo: ele não revela nada.
 */
export function umClique(acao: () => void) {
  return (evento: MouseEvent) => {
    if (evento.detail <= 1) acao()
  }
}

interface OpcaoDeMostrarProps {
  readonly rotulo: string
  /** O que vai com o clique; vazio = nada a dizer. */
  readonly vai: string
  readonly destaque?: boolean
  /** Por que o botão está parado; `null` = pode. */
  readonly parado: string | null
  readonly dica?: string
  /** Na lista da busca o foco fica no campo: o botão é só do mouse, e quem usa o teclado põe na lista antes. */
  readonly foraDoTab?: boolean
  readonly aoMostrar: () => void
}

/** Um botão que revela e, ao lado (embaixo, na coluna estreita), o que vai com ele. */
export function OpcaoDeMostrar({ rotulo, vai, destaque = false, parado, dica, foraDoTab = false, aoMostrar }: OpcaoDeMostrarProps) {
  const linha = useId()
  return (
    <div className="pr-mostrar__opcao">
      <button
        type="button"
        tabIndex={foraDoTab ? -1 : undefined}
        className={`gr-bt gr-bt--p ${destaque ? 'gr-bt--latao' : 'gr-bt--fantasma'} pr-hoje__revelar`}
        aria-describedby={vai === '' ? undefined : linha}
        disabled={parado !== null}
        title={parado ?? dica}
        onClick={umClique(aoMostrar)}
      >
        {rotulo}
      </button>
      <span id={linha} className="pr-mostrar__vai">
        {vai}
      </span>
    </div>
  )
}

/** "Vai: nome, retrato". Sem retrato, avisa: o que o mestre puser depois aparece para eles sem outro clique. */
function linhaDoRapido(verbete: Verbete, item: FormaDoItem, porAlvo: PorAlvo, para: ParaQuem): string {
  const partes = oQueChega(verbete, porAlvo, mudancasDoNomeERetrato(verbete, item, porAlvo, para))
  if (partes.length === 0) return ''
  const semRetrato = verbete.tipo !== 'pagina' && !temRetrato(partes)
  return `Vai: ${partesEmTexto(partes)}${semRetrato ? ' (ainda sem retrato: o que você puser depois vai junto)' : ''}`
}

interface MostrarOVerbeteProps {
  readonly verbete: Verbete
  readonly item: FormaDoItem
  readonly porAlvo: PorAlvo
  readonly para: ParaQuem
  readonly parado: string | null
  readonly aoMostrar: (mudancas: readonly MudancaDeRevelacao[]) => void
}

/** Os dois jeitos de mostrar quem ainda está oculto. */
export function MostrarOVerbete({ verbete, item, porAlvo, para, parado, aoMostrar }: MostrarOVerbeteProps) {
  const tudo = mudancasDeTudo(verbete, item, porAlvo, para)
  const partes = oQueChega(verbete, porAlvo, tudo)
  return (
    <>
      <OpcaoDeMostrar
        rotulo={verbete.tipo === 'pagina' ? 'Mostrar só o título' : 'Mostrar nome e retrato'}
        vai={linhaDoRapido(verbete, item, porAlvo, para)}
        destaque
        parado={parado}
        aoMostrar={() => aoMostrar(mudancasDoNomeERetrato(verbete, item, porAlvo, para))}
      />
      <OpcaoDeMostrar rotulo="Mostrar tudo" vai={partes.length === 0 ? '' : `Vai: ${partesEmTexto(partes)}`} parado={parado} aoMostrar={() => aoMostrar(tudo)} />
    </>
  )
}

// ─── Quem está fora da campanha ──────────────────────────────────────────────

interface MarcarERevelarProps {
  readonly verbete: Verbete
  readonly item: FormaDoItem
  readonly campanhaId: string
  readonly porAlvo: PorAlvo
  readonly para: ParaQuem
  /** O motivo de fora do verbete (campanha travada, ninguém escolhido); o de só leitura é visto aqui. */
  readonly parado: string | null
  readonly foraDoTab?: boolean
  /** O que mais acontece com o clique (a busca põe o verbete na lista). */
  readonly aoMostrar?: () => void
}

/**
 * O verbete de outra campanha: um clique o marca nesta e mostra só o nome e o retrato. A marca é conferida na loja
 * antes de revelar: sem ela nada chegaria aos jogadores, e a tela diria que chegou.
 */
export function MarcarERevelar({ verbete, item, campanhaId, porAlvo, para, parado, foraDoTab, aoMostrar }: MarcarERevelarProps) {
  const avisoDeLeitura = usePreludio((estado) => estado.soLeitura.get(verbete.id) ?? null)
  const marcarERevelar = () => {
    const { mudarVerbete } = usePreludio.getState()
    mudarVerbete(verbete.id, (atual) => (atual.campanhas.includes(campanhaId) ? atual : { ...atual, campanhas: [...atual.campanhas, campanhaId] }))
    const { verbetes, revelados, revelar } = usePreludio.getState()
    const marcado = verbetes.get(verbete.id)
    if (marcado?.campanhas.includes(campanhaId) !== true) return
    aoMostrar?.()
    void revelar(campanhaId, mudancasDoNomeERetrato(marcado, item, revelacoesPorAlvo(revelados.get(campanhaId)?.revelado ?? null), para))
  }
  return <OpcaoDeMostrar rotulo="Marcar e revelar" vai={linhaDoRapido(verbete, item, porAlvo, para)} destaque parado={parado ?? avisoDeLeitura} dica="Põe o verbete nesta campanha e mostra o nome e o retrato" foraDoTab={foraDoTab} aoMostrar={marcarERevelar} />
}
