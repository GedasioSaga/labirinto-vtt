import { useId, useMemo } from 'react'
import type { CondicaoDoCatalogo } from '../../../lib/condicoes/catalogo'
import { SeletorDeCondicao } from '../../batalha/blocos/SeletorDeCondicao'
import { seletorDaLista } from '../../batalha/editor/pecas/condicoesNoSeletor'
import './editor.css'

/**
 * COMEÇAR DE (rework das condições, PLANO.md E6; `blocoComecar` do protótipo, prototipo.html:1309): só na
 * condição nova. Copia o tipo, as peças, o prazo e as saídas de uma pronta (de fábrica ou criada); o nome
 * e a pastilha continuam os do mestre. "Do zero" volta à condição vazia. O editor guarda o passo no Ctrl+Z.
 * A de fábrica que uma criada de mesmo nome encobre aparece como "(de fábrica)": é o único lugar dela.
 * Pedido de 29/11: a escolha é pelo seletor com as pastilhas (o do selo da técnica), no lugar do `<select>`.
 */

export interface ComecarDeProps {
  /** As de fábrica (com as sombreadas) e as criadas, na ordem do catálogo. */
  opcoes: readonly CondicaoDoCatalogo[]
  /** O id da escolhida; '' = do zero. */
  valor: string
  aoEscolher: (base: CondicaoDoCatalogo | null) => void
}

/** A linha do alto do seletor: começar sem nada. */
const DO_ZERO = { nome: 'Do zero', frase: 'Começa vazia: sem peças, sem prazo e sem saídas.' }

function rotuloDaOpcao(condicao: CondicaoDoCatalogo): string {
  return condicao.sombreada === true ? `${condicao.nome} (de fábrica)` : condicao.nome
}

export function ComecarDe({ opcoes, valor, aoEscolher }: ComecarDeProps) {
  const id = useId()
  // O nome da linha leva o "(de fábrica)" da encoberta; a condição da opção segue a da lista (é ela que volta).
  const catalogo = useMemo(() => {
    const daLista = seletorDaLista(opcoes)
    return { ...daLista, opcoes: daLista.opcoes.map((opcao) => ({ ...opcao, nome: rotuloDaOpcao(opcao.condicao) })) }
  }, [opcoes])
  const escolhida = valor === '' ? undefined : catalogo.opcoes.find((opcao) => opcao.condicao.id === valor)
  return (
    <div className="lb-cde-frase">
      <label className="lb-cde-rot" htmlFor={id} id={`${id}-rotulo`}>
        Começar de
      </label>
      <SeletorDeCondicao
        id={id}
        rotuloId={`${id}-rotulo`}
        catalogo={catalogo}
        escolhida={escolhida}
        propria={undefined}
        classeDoCampo="lb-pc__sel"
        nenhuma={{ escolhida: valor === '', onEscolher: () => aoEscolher(null), ...DO_ZERO }}
        onEscolher={(opcao) => aoEscolher(opcao.condicao)}
      />
    </div>
  )
}
