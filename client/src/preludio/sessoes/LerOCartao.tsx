import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { paraMostrarAParte, partesEmTexto, type ItemParaMostrar, type ParteParaMostrar } from '../../lib/preparo/mostrarOVerbete'
import type { MudancaDeRevelacao, ParaQuem } from '../../lib/preparo/revelado'
import { formaParaRevelar } from '../../lib/preparo/sessoes'
import type { Revelacao, Verbete } from '../../lib/preparo/tipos'
import { LUGAR_INTEIRO } from '../../regras/reveladoNoPino'
import { usePreludio } from '../estado/preludio'
import { useRaizDaMidia } from '../midia'
import type { ContaDoJogo } from '../revelar/contas'
import { aQuem, estadoEmTexto, rotuloDoAjuste } from '../revelar/Revelar'
import { temTexto, TextoDoRoteiro } from '../roteiro/TextoDoRoteiro'
import { OpcaoDeMostrar } from './MostrarOVerbete'
import './lerOCartao.css'

/**
 * LER O CARTÃO (28/12/2026): o texto do verbete no próprio lugar, parte por parte,
 * para o mestre narrar olhando o mapa. Cada parte comum tem o "Mostrar esta
 * parte", com a linha do que vai; a de segredo aparece marcada e não tem botão
 * nenhum. Quem faz a conta é `paraMostrarAParte`. Só na tela do mestre.
 */

const NADA_QUE_LEIAM = 'Nada aqui que eles leiam: só há imagem, segredo ou anotação sua.'

/** As teclas que rolam a leitura: sem isto, com o foco nela, a seta também empurraria a ficha escolhida no mapa. */
const TECLAS_DE_ROLAR: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' '])

function segurarARolagem(evento: KeyboardEvent): void {
  if (TECLAS_DE_ROLAR.has(evento.key) && !evento.ctrlKey && !evento.altKey && !evento.metaKey) evento.stopPropagation()
}

interface ParteProps {
  readonly nome: string
  /** `null` = parte de segredo: não há o que mostrar. */
  readonly parte: ParteParaMostrar | null
  readonly vazia: boolean
  readonly contas: readonly ContaDoJogo[]
  readonly parado: string | null
  readonly outroPublico: boolean
  /** O público que o item pede. */
  readonly publico: ParaQuem
  readonly aoMostrar: (mudancas: readonly MudancaDeRevelacao[]) => void
  readonly children: ReactNode
}

/** "Vai: nome, Descrição", "Vai só a Ana: Descrição". Com o cartão já à vista de outros, "a todos" fica escrito. */
function linhaDaParte({ para, vai }: ParteParaMostrar, contas: readonly ContaDoJogo[], outroPublico: boolean): string {
  const aQuemVai = para !== 'todos' ? ` só ${aQuem(para, contas)}` : outroPublico ? ' a todos' : ''
  return `Vai${aQuemVai}: ${partesEmTexto(vai)}`
}

/** A parte presa: o motivo, e a saída, que é o botão do item logo acima (outros já veem o cartão, então ele está lá). */
function porQuePresa({ para }: ParteParaMostrar, publico: ParaQuem, contas: readonly ContaDoJogo[]): string {
  return `Não dá para mostrar só ${aQuem(para, contas)}: quem já vê este cartão leria isto também. Use antes "${rotuloDoAjuste(publico, contas)}".`
}

function Parte({ nome, parte, vazia, contas, parado, outroPublico, publico, aoMostrar, children }: ParteProps) {
  const secao = useRef<HTMLElement>(null)
  const titulo = useId()
  const presa = parte?.presa === true ? porQuePresa(parte, publico, contas) : null
  return (
    <section ref={secao} className="pr-ler__parte" data-segredo={parte === null ? '' : undefined} aria-labelledby={titulo} tabIndex={-1}>
      <div className="pr-ler__cabeca">
        <div className="pr-ler__linha">
          <h4 id={titulo} className="pr-ler__nome">
            {nome}
          </h4>
          {parte === null ? <span className="pr-ler__marca">Segredo: só você lê</span> : <span className="pr-ler__estado">{estadoEmTexto(parte.quemLe, contas, true)}</span>}
        </div>
        {parte?.leva === true && (
          <div className="pr-mostrar">
            <OpcaoDeMostrar
              rotulo="Mostrar esta parte"
              vai={presa ?? linhaDaParte(parte, contas, outroPublico)}
              parado={parado ?? presa}
              aoMostrar={() => {
                aoMostrar(parte.mudancas)
                // O botão clicado some: o foco fica na parte, e a leitura não sai do lugar.
                secao.current?.focus({ preventScroll: true })
              }}
            />
          </div>
        )}
      </div>
      {vazia ? <p className="pr-quieto">Nada escrito aqui ainda.</p> : children}
      {!vazia && parado === null && parte !== null && !parte.leva && parte.quemLe === null && <p className="pr-quieto">{NADA_QUE_LEIAM}</p>}
    </section>
  )
}

interface LerOCartaoProps {
  /** O id da região, para o botão "Ler" que a abre. */
  readonly id: string
  readonly verbete: Verbete
  readonly item: ItemParaMostrar
  readonly porAlvo: ReadonlyMap<string, Revelacao>
  readonly contas: readonly ContaDoJogo[]
  /** Por que os botões das partes estão parados; `null` = pode. Ler, pode sempre. */
  readonly parado: string | null
  /** O cartão já está à vista de um público que não é o do item. */
  readonly outroPublico: boolean
  readonly aoMostrar: (mudancas: readonly MudancaDeRevelacao[]) => void
}

export function LerOCartao({ id, verbete, item, porAlvo, contas, parado, outroPublico, aoMostrar }: LerOCartaoProps) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const raiz = useRaizDaMidia()
  const caixa = useRef<HTMLDivElement>(null)
  // A leitura abre embaixo dos botões, e no fim da lista ela ficaria fora da vista. Entre chaves: no navegador novo o
  // `scrollIntoView` devolve uma promessa, e o React a chamaria ao fechar, como se fosse a limpeza do efeito.
  useEffect(() => {
    caixa.current?.closest('li')?.scrollIntoView({ block: 'nearest' })
  }, [])
  const forma = formaParaRevelar(verbete, item)
  const contexto = { raiz, tituloDe: (verbeteId: string) => verbetes.get(verbeteId)?.titulo }
  const resumo = forma?.resumo.trim() ?? ''
  const secoes = forma?.secoes.filter(({ titulo, texto }) => titulo.trim() !== '' || temTexto(texto)) ?? []
  const daParte = { contas, parado, outroPublico, publico: item.para, aoMostrar }
  return (
    <div ref={caixa} id={id} className="pr-ler" role="region" aria-label={`Texto de ${verbete.titulo || 'Sem nome'}`} tabIndex={0} onKeyDown={segurarARolagem}>
      {verbete.formas.length > 1 && forma !== undefined && <p className="pr-ler__forma">Forma {forma.nome.trim() || 'sem nome'}</p>}
      {resumo === '' && secoes.length === 0 && <p className="pr-ler__nada">Nada escrito neste cartão ainda.</p>}
      {resumo !== '' && (
        <Parte {...daParte} nome="Resumo" parte={paraMostrarAParte(verbete, item, LUGAR_INTEIRO, porAlvo)} vazia={false}>
          <p className="pr-ler__resumo">{resumo}</p>
        </Parte>
      )}
      {secoes.map((secao) => (
        <Parte key={secao.id} {...daParte} nome={secao.titulo.trim() || 'Texto sem título'} parte={paraMostrarAParte(verbete, item, secao.id, porAlvo)} vazia={!temTexto(secao.texto)}>
          <TextoDoRoteiro texto={secao.texto} contexto={contexto} />
        </Parte>
      ))}
    </div>
  )
}
