/** O "PÔR AQUI" (22/12/2026, item 45): o caminho sem arrasto, e o do teclado. Procura em tudo que cabe numa casa. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { ItemDaBarra } from '../../lib/barraDoMestre/arrasto'
import { opcoesAVista } from '../../lib/barraDoMestre/opcoes'
import { useAdventureStore } from '../../stores/adventureStore'
import { IconeDoLivro } from '../livro/icones'
import { IconeDaAcao } from './icones'
import { gruposDoPorAqui } from './mundoDaBarra'

export function PorAqui({ onEscolher }: { onEscolher: (item: ItemDaBarra) => void }) {
  const id = useId()
  const lista = useRef<HTMLDivElement>(null)
  const [texto, setTexto] = useState('')
  const [daVez, setDaVez] = useState(0)
  // As listas são as de quando abriu: elas não mudam debaixo da mão.
  const [grupos] = useState(() => gruposDoPorAqui(useAdventureStore.getState().activeSceneId ?? ''))
  const aVista = useMemo(() => opcoesAVista(grupos, texto), [grupos, texto])
  const opcoes = useMemo(() => aVista.flatMap((grupo) => grupo.opcoes), [aVista])
  const idDa = (indice: number) => `${id}-opcao-${indice}`

  useEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [daVez])

  const teclar = (evento: KeyboardEvent<HTMLInputElement>) => {
    const passo = evento.key === 'ArrowDown' ? 1 : evento.key === 'ArrowUp' ? -1 : 0
    if (passo !== 0 && opcoes.length > 0) {
      evento.preventDefault()
      setDaVez((antes) => (antes + passo + opcoes.length) % opcoes.length)
    }
    const escolhida = opcoes[daVez]
    if (evento.key === 'Enter' && escolhida !== undefined) {
      evento.preventDefault()
      onEscolher(escolhida)
    }
  }

  let indice = -1
  return (
    <div className="bm-por">
      <label className="bm-por__busca">
        <IconeDoLivro nome="busca" />
        <input
          type="text"
          role="combobox"
          className="bm-por__campo"
          aria-label="O que pôr nesta casa"
          aria-expanded
          aria-controls={`${id}-lista`}
          aria-activedescendant={opcoes[daVez] === undefined ? undefined : idDa(daVez)}
          autoComplete="off"
          spellCheck={false}
          placeholder="Procure, ou escreva 2d6+3"
          value={texto}
          onChange={(evento) => {
            setTexto(evento.currentTarget.value)
            setDaVez(0)
          }}
          onKeyDown={teclar}
        />
      </label>
      <div ref={lista} className="bm-por__lista" id={`${id}-lista`} role="listbox" aria-label="O que cabe na casa">
        {aVista.length === 0 && <p className="bm-por__nada">{texto.trim() === '' ? 'Ainda não há sons, cenas nem fichas nesta aventura. Escreva uma rolagem, como 2d6+3.' : `Nada com “${texto.trim()}”. Uma rolagem se escreve assim: 2d6+3.`}</p>}
        {aVista.map((grupo) => (
          <div key={grupo.titulo} role="group" aria-label={grupo.titulo}>
            <div className="gr-menu__rot">{grupo.titulo}</div>
            {grupo.opcoes.map((opcao) => {
              indice += 1
              const minha = indice
              return (
                <div
                  key={minha}
                  id={idDa(minha)}
                  role="option"
                  aria-selected={minha === daVez}
                  className="bm-por__opcao"
                  onPointerMove={() => setDaVez(minha)}
                  // O campo fica com o foco: clicar não pode tirá-lo antes de escolher.
                  onPointerDown={(evento) => evento.preventDefault()}
                  onClick={() => onEscolher(opcao)}
                >
                  <IconeDaAcao acao={opcao.acao} musica={opcao.detalhe === 'Música'} />
                  <span className="bm-por__nome" dir="auto">
                    {opcao.nome}
                  </span>
                  <small>{opcao.detalhe}</small>
                </div>
              )
            })}
            {grupo.resto > 0 && <p className="bm-por__resto">e mais {grupo.resto}: escreva parte do nome</p>}
          </div>
        ))}
      </div>
    </div>
  )
}
