import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ItemDoCatalogo } from '../../../lib/acervoDeItens'
import { CASTIGO_A_CADA_MAX, CASTIGO_A_CADA_MIN, CASTIGO_A_CADA_PADRAO, type Puzzle } from '../../../puzzles/tipos'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { abrirNoAcervo, type AoClicar } from '../../livro/irPara'
import { LinkDoLivro } from '../../livro/LinkDoLivro'
import { useAcervoDeItensStore } from '../../../stores/acervoDeItensStore'
import type { PecaDoEditor, PecasDoEditor } from '../pecasDoEditor'

/** O que toda seção da ficha do editor recebe: o puzzle do editor e o caminho de mudar (um passo do Desfazer). */
/**
 * A `chave` de uma mudança que não é do mestre e não vira passo do Desfazer
 * (30/11): o selo que a conferência longa do xadrez grava quando responde. Sem
 * isso, o Desfazer tirava o selo, a conferência gravava de novo e o Desfazer
 * nunca passava dali.
 */
export const SEM_PASSO_NO_DESFAZER = '\u0000sem-passo'

export interface PropsDaSecao {
  puzzle: Puzzle
  /**
   * `chave` junta passos seguidos do mesmo campo (cada letra não vira um passo).
   * A função recebe o puzzle de AGORA: serve a quem muda depois de esperar (a
   * peça desenhada que entra no acervo antes de virar a peça certa).
   */
  mudar: (proximo: Puzzle | ((atual: Puzzle) => Puzzle), chave?: string) => void
}

/** A peça escolhida pronta para o encaixe: a desenhada entra no acervo antes. `null` = não deu (o aviso já saiu). */
export type UsarPeca = (peca: PecaDoEditor) => Promise<string | null>

/** A seção da ficha (`.ficha` do protótipo): título, contagem opcional e o corpo. */
export function Secao({ titulo, conta, children }: { titulo: string; conta?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section className="pze-ficha" aria-labelledby={id}>
      <h3 id={id}>
        {titulo}
        {conta !== undefined && <small>{conta}</small>}
      </h3>
      {children}
    </section>
  )
}

/** O valor da opção "nenhuma peça" dos seletores de peça. */
export const SEM_PECA = ''

/**
 * O seletor da peça certa (o `opcoesPeca` do v2): a biblioteca primeiro (as
 * desenhadas que faltam no acervo entram nele ao escolher), depois os outros
 * itens do acervo. A peça que sumiu do acervo continua escolhida, com o aviso.
 */
export function SeletorDePeca({
  pecas,
  valor,
  vazio,
  rotulo,
  onEscolher,
}: {
  pecas: PecasDoEditor
  valor: string | null
  vazio: string
  rotulo: string
  onEscolher: (peca: PecaDoEditor | null) => void
}) {
  const sumiu = valor !== null && pecas.porId(valor) === null
  const opcao = (peca: PecaDoEditor) => (
    <option key={peca.itemId} value={peca.itemId}>
      {peca.noAcervo ? peca.nome : `${peca.nome} (desenhada)`}
    </option>
  )
  return (
    <select
      className="gr-entrada"
      aria-label={rotulo}
      value={valor ?? SEM_PECA}
      onChange={(evento) => {
        const id = evento.currentTarget.value
        onEscolher(id === SEM_PECA ? null : pecas.porId(id))
      }}
    >
      <option value={SEM_PECA}>{vazio}</option>
      {sumiu && <option value={valor}>Item apagado do acervo</option>}
      {pecas.grupos.map((grupo) => (
        <optgroup key={grupo.grupo} label={`Peças de puzzle: ${grupo.rotulo.toLocaleLowerCase('pt-BR')}`}>
          {grupo.pecas.map(opcao)}
        </optgroup>
      ))}
      {pecas.outras.length > 0 && <optgroup label="Outros itens do acervo">{pecas.outras.map(opcao)}</optgroup>}
    </select>
  )
}

/**
 * Número inteiro curto (peso, PV, quantidade, moedas). O texto do campo é
 * dele enquanto se digita (apagar para trocar "3" por "5" passa por vazio);
 * só um número dentro da faixa chega a `onChange`, e sair do campo volta ao valor.
 */
export function NumeroDoCampo({ valor, min, max, rotulo, onChange }: { valor: number; min: number; max: number; rotulo: string; onChange: (valor: number) => void }) {
  const [texto, setTexto] = useState(String(valor))
  const [visto, setVisto] = useState(valor)
  if (valor !== visto) {
    setVisto(valor)
    setTexto(String(valor))
  }
  return (
    <input
      className="gr-entrada pze-numero"
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={1}
      aria-label={rotulo}
      value={texto}
      onChange={(evento) => {
        const bruto = evento.currentTarget.value
        setTexto(bruto)
        const n = Number(bruto)
        if (bruto.trim() !== '' && Number.isInteger(n) && n >= min && n <= max) onChange(n)
      }}
      onBlur={() => setTexto(String(valor))}
    />
  )
}

/** Sair do editor por um "Ir para…": ele fecha junto com a página, então a mudança por salvar pergunta antes, como no Fechar. */
export const SairDoEditorPara = createContext<(levar: AoClicar) => AoClicar>((levar) => levar)

/** O "Ir para…" de uma frase do editor (`levar` é um dos gestos de `livro/irPara.ts`). */
export function LinkParaForaDoEditor({ rotulo, levar }: { rotulo: string; levar: AoClicar }) {
  return <LinkDoLivro rotulo={rotulo} aoClicar={useContext(SairDoEditorPara)(levar)} />
}

const LIMITE_DA_BUSCA = 8

/**
 * "+ Item do acervo": a mesma busca do conteúdo do baú (`ConteudoDoObjetoFicha`,
 * com as classes dela), para o desfecho e as pedras da troca. Enter escolhe o
 * primeiro, Esc fecha.
 */
export function EscolhaDeItem({ aoEscolher, aoFechar, verbo }: { aoEscolher: (item: ItemDoCatalogo) => void; aoFechar: () => void; verbo: string }) {
  const itens = useAcervoDeItensStore((estado) => estado.itens)
  const [busca, setBusca] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const listaId = useId()
  useEffect(() => {
    campo.current?.focus()
  }, [])
  const achados = useMemo(() => {
    const chave = busca.trim().toLocaleLowerCase('pt-BR')
    const lista = chave === '' ? itens : itens.filter((item) => item.nome.toLocaleLowerCase('pt-BR').includes(chave) || item.categoria.toLocaleLowerCase('pt-BR').includes(chave))
    return lista.slice(0, LIMITE_DA_BUSCA)
  }, [busca, itens])
  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key === 'Escape') {
      evento.preventDefault()
      evento.stopPropagation()
      aoFechar()
    } else if (evento.key === 'Enter' && achados.length > 0) {
      evento.preventDefault()
      aoEscolher(achados[0])
    }
  }
  return (
    <div className="lb-conteudo__acervo" role="dialog" aria-label="Itens do acervo">
      <input
        ref={campo}
        className="lb-conteudo__busca"
        type="search"
        placeholder="Procurar no acervo"
        aria-label="Procurar no acervo"
        aria-controls={listaId}
        value={busca}
        onChange={(evento) => setBusca(evento.target.value)}
        onKeyDown={aoTeclar}
      />
      {itens.length === 0 ? (
        <>
          <p className="lb-field__hint">O acervo de itens está vazio. Crie itens na aba Acervo do livro.</p>
          <LinkParaForaDoEditor rotulo="Abrir os Itens" levar={abrirNoAcervo('itens')} />
        </>
      ) : achados.length === 0 ? (
        <p className="lb-field__hint">Nada com esse nome no acervo.</p>
      ) : (
        <ul id={listaId} className="lb-conteudo__achados">
          {achados.map((item) => (
            <li key={item.id}>
              <button type="button" className="lb-conteudo__achado" onClick={() => aoEscolher(item)}>
                <span>{item.nome}</span>
                {item.categoria !== '' && <small>{item.categoria}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="lb-field__hint">Enter {verbo} · Esc fecha</p>
    </div>
  )
}

/**
 * O "castigo a cada N" das mecânicas sem erro (29/11; o grilling de 19/11: o
 * mestre escolhe o castigo de cada puzzle, padrão nada): liga e desliga, e o N.
 * O castigo em si (dano, armadilha ou barulho) se escolhe em "Se errar", que
 * aparece quando liga. O movimento que resolve não castiga.
 */
export function CampoDoCastigoACada({ aCada, movimentos, onChange }: { aCada: number; movimentos: string; onChange: (aCada: number) => void }) {
  // "tantas puxadas", "tantos giros" (29/11: o rótulo dizia "tantos puxadas").
  const feminino = movimentos.endsWith('as')
  const tantos = feminino ? 'tantas' : 'tantos'
  const quantos = feminino ? 'quantas' : 'quantos'
  return (
    <>
      <CampoLiga
        rotulo={`Castigo a cada ${tantos} ${movimentos}`}
        ajuda={aCada > 0 ? `A cada ${aCada} ${movimentos}, quem mexeu leva o castigo de "Se errar", logo abaixo.` : `Desligado, mexer nunca castiga.`}
        ligado={aCada > 0}
        onChange={(ligado) => onChange(ligado ? CASTIGO_A_CADA_PADRAO : 0)}
      />
      {aCada > 0 && (
        <label className="gr-campo">
          <span className="gr-campo__rot">{`Castigar a cada ${quantos} ${movimentos} (mínimo ${CASTIGO_A_CADA_MIN})`}</span>
          <NumeroDoCampo valor={aCada} min={CASTIGO_A_CADA_MIN} max={CASTIGO_A_CADA_MAX} rotulo={`Castigar a cada ${quantos} ${movimentos}`} onChange={onChange} />
        </label>
      )}
    </>
  )
}
