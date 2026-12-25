import { useMemo, type DragEvent, type ReactNode } from 'react'
import { compararTitulos, ROTULO_DO_TIPO, semAcento } from '../../lib/preparo/enciclopedia'
import { TIPOS_QUE_SE_LIGAM } from '../../lib/preparo/ligacoes'
import { chaveDoTipo, DENTRO, estiloDoTipo, type EstiloDoFio, type FioNaParede } from '../../lib/preparo/teia'
import type { Verbete } from '../../lib/preparo/tipos'
import { Retrato } from '../enciclopedia/Imagens'
import { retratoDe } from '../enciclopedia/pastas/CartaoDoVerbete'

/** O que se arrasta da lista para a parede: o id do verbete. */
export const MIME_DO_ROSTO = 'application/x-labirinto-rosto'
/** A lista mostra até aqui; o resto aparece procurando. */
const NA_LISTA = 80

/** Um pedaço do fio, para a legenda. */
function Amostra({ estilo, secreto = false }: { estilo: EstiloDoFio; secreto?: boolean }) {
  const classe = `tp-fio tp-cor--${estilo.cor} tp-fio--${estilo.traco}${secreto ? ' tp-fio--secreto' : ''}`
  return (
    <svg className="tp-amostra" viewBox="0 0 44 12" aria-hidden="true" focusable="false">
      <path className={classe} d="M2 4Q22 11 42 4" />
      {estilo.traco === 'duplo' && <path className="tp-fio tp-fio--miolo" d="M2 4Q22 11 42 4" />}
    </svg>
  )
}

interface LegendaProps {
  /** Os da parede de agora, com os apagados. */
  fios: readonly FioNaParede[]
  apagados: ReadonlySet<string>
  aoTrocar: (chave: string) => void
  comDentro: boolean
  /** `undefined` = não há lugar dentro de lugar na parede. */
  aoTrocarDentro: (() => void) | undefined
}

/** A LEGENDA É O FILTRO: cada tipo com o fio dele e quantos há; um clique apaga ou acende. */
export function Legenda({ fios, apagados, aoTrocar, comDentro, aoTrocarDentro }: LegendaProps) {
  const tipos = useMemo(() => {
    const porChave = new Map<string, { nome: string; quantos: number }>()
    for (const { tipo, dentro } of fios) {
      if (dentro) continue
      const chave = chaveDoTipo(tipo)
      porChave.set(chave, { nome: porChave.get(chave)?.nome ?? tipo, quantos: (porChave.get(chave)?.quantos ?? 0) + 1 })
    }
    return [...porChave].sort(([, a], [, b]) => b.quantos - a.quantos || a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [fios])
  const temSecreta = fios.some((fio) => fio.segredo)
  if (tipos.length === 0 && aoTrocarDentro === undefined) return null
  return (
    <section className="tp-lado__bloco" aria-labelledby="tp-fios-titulo">
      <h3 id="tp-fios-titulo" className="pr-trilho__titulo">
        Fios
      </h3>
      <ul className="tp-legenda">
        {tipos.map(([chave, { nome, quantos }]) => (
          <li key={chave}>
            <button type="button" className="tp-legenda__item" aria-pressed={!apagados.has(chave)} title={apagados.has(chave) ? `Mostrar "${nome}"` : `Esconder "${nome}"`} onClick={() => aoTrocar(chave)}>
              <Amostra estilo={estiloDoTipo(chave)} />
              <span className="tp-legenda__nome">{nome}</span>
              <span className="pr-nav__conta">{quantos}</span>
            </button>
          </li>
        ))}
        {aoTrocarDentro !== undefined && (
          <li>
            <button type="button" className="tp-legenda__item" aria-pressed={comDentro} title="A hierarquia dos lugares: não é uma ligação" onClick={aoTrocarDentro}>
              <Amostra estilo={{ cor: 'agua', traco: 'pontilhado' }} />
              <span className="tp-legenda__nome">{DENTRO} (lugares)</span>
            </button>
          </li>
        )}
      </ul>
      {temSecreta && (
        <p className="tp-legenda__secreta">
          <Amostra estilo={{ cor: 'cru', traco: 'firme' }} secreto />
          Tracejado: secreta, só para você
        </p>
      )}
    </section>
  )
}

interface ForaDaParedeProps {
  verbetes: ReadonlyMap<string, Verbete>
  naParede: ReadonlySet<string>
  busca: string
  editavel: boolean
  aoPor: (verbete: Verbete) => void
}

/** QUEM AINDA NÃO ESTÁ NA PAREDE: arrasta para lá (ou para cima de um rosto, e já liga), ou um clique põe no meio. */
export function ForaDaParede({ verbetes, naParede, busca, editavel, aoPor }: ForaDaParedeProps) {
  const fora = useMemo(
    () =>
      [...verbetes.values()]
        .filter((verbete) => !naParede.has(verbete.id))
        .sort((a, b) => TIPOS_QUE_SE_LIGAM.indexOf(a.tipo) - TIPOS_QUE_SE_LIGAM.indexOf(b.tipo) || compararTitulos(a.titulo, b.titulo)),
    [verbetes, naParede],
  )
  const procurado = semAcento(busca.trim()).toLowerCase()
  const achados = procurado === '' ? fora : fora.filter((verbete) => [verbete.titulo, ...verbete.apelidos].some((nome) => semAcento(nome).toLowerCase().includes(procurado)))
  if (fora.length === 0) return null
  const comecar = (evento: DragEvent<HTMLButtonElement>, id: string) => {
    evento.dataTransfer.setData(MIME_DO_ROSTO, id)
    evento.dataTransfer.effectAllowed = 'move'
  }
  return (
    <section className="tp-lado__bloco tp-lado__bloco--fora" aria-labelledby="tp-fora-titulo">
      <h3 id="tp-fora-titulo" className="pr-trilho__titulo">
        Fora da parede <span className="pr-nav__conta">{fora.length}</span>
      </h3>
      {editavel && <p className="pr-quieto tp-lado__dica">Arraste para a parede, ou para cima de um rosto e ligue os dois.</p>}
      <ul className="tp-fora">
        {achados.slice(0, NA_LISTA).map((verbete) => (
          <li key={verbete.id}>
            <button type="button" className="tp-fora__item" draggable={editavel} disabled={!editavel} title={editavel ? 'Arraste, ou clique para pôr no meio da parede' : undefined} onDragStart={(evento) => comecar(evento, verbete.id)} onClick={() => aoPor(verbete)}>
              <Retrato nome={verbete.titulo} midia={retratoDe(verbete)} tamanho="p" />
              <span className="tp-fora__nome">{verbete.titulo || 'Sem nome'}</span>
              <span className="pr-ligacoes__tipo">{ROTULO_DO_TIPO[verbete.tipo].um}</span>
            </button>
          </li>
        ))}
        {achados.length === 0 && <li className="pr-quieto">Ninguém fora da parede com "{busca.trim()}".</li>}
        {achados.length > NA_LISTA && <li className="pr-quieto">Mais {achados.length - NA_LISTA}: procure pelo nome.</li>}
      </ul>
    </section>
  )
}

interface PainelProps {
  titulo: string
  aoFechar: () => void
  children: ReactNode
}

/** O que está escolhido na parede (um rosto ou um fio), no lugar da legenda e da lista. */
export function Painel({ titulo, aoFechar, children }: PainelProps) {
  return (
    <section className="tp-painel" aria-label={titulo}>
      <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma tp-painel__voltar" onClick={aoFechar}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M12.5 4.5 7 10l5.5 5.5" />
        </svg>
        Ver a parede inteira
      </button>
      {children}
    </section>
  )
}
