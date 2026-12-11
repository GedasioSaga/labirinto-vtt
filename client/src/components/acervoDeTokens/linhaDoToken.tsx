/** A linha de um token da estante: foto, nome, ações, menu e as perguntas dela (Fase 3: saiu do TokenLibraryPanel.tsx). */
import type { Dispatch, KeyboardEvent as ReactKeyboardEvent, SetStateAction } from 'react'
import { resumoDosExtras, type ItemDoAcervoNaTela, type PastaDoAcervo } from '../../lib/tokenLibrary'
import { CloseIcon, MoveIntoIcon } from '../icons'
import { MenuDeAcoes, SeloTemFicha, type ItemDoMenu } from '../LinhaDaFichaNoAcervo'
import { IconeDoLivro } from '../livro/icones'
import { comecarAperto, type ContextoDoArrasto } from './arrastoDoToken'
import { MANTER_NO_ACERVO, SEM_PASTA } from './constantes'
import { fonteDaFoto, rotuloApagar, rotuloDoNomeComFicha, rotuloMover, type Pergunta } from './ajudantes'
import type { FichasDoAcervo, TokenLibraryPanelProps } from './tipos'

/** O "⋯" aberto numa linha de token do app (com aventura e sistema). */
export interface MenuDoToken {
  id: string
  ancora: HTMLElement
  pelaTecla: boolean
}

/** O que a linha do token lê do painel: o estado das perguntas e do menu, e as ações que o painel monta. */
export interface ContextoDaLinhaDoToken extends Pick<TokenLibraryPanelProps, 'onPlace' | 'onDelete' | 'onMover'> {
  pastas: readonly PastaDoAcervo[]
  fichas: FichasDoAcervo | undefined
  organizado: boolean
  pergunta: Pergunta
  setPergunta: Dispatch<SetStateAction<Pergunta>>
  menuDoToken: MenuDoToken | null
  setMenuDoToken: Dispatch<SetStateAction<MenuDoToken | null>>
  contextoDoArrasto: ContextoDoArrasto
  teclaNaLinha: (event: ReactKeyboardEvent<HTMLLIElement>, item: ItemDoAcervoNaTela) => void
  pecaTemFicha: (item: ItemDoAcervoNaTela) => boolean
  clicarNaPeca: (item: ItemDoAcervoNaTela) => void
  itensDoMenuDaPeca: (item: ItemDoAcervoNaTela) => ItemDoMenu[]
  focarDepois: (dentro: Element | null, nome: string) => void
}

export function montarLinhaDoToken(contexto: ContextoDaLinhaDoToken, item: ItemDoAcervoNaTela) {
  const { pastas, fichas, organizado, pergunta, setPergunta, menuDoToken, setMenuDoToken, contextoDoArrasto, teclaNaLinha, pecaTemFicha, clicarNaPeca, itensDoMenuDaPeca, focarDepois, onPlace, onDelete, onMover } =
    contexto
  const { engolirCliqueRef } = contextoDoArrasto
  const destinos = [
    ...(item.pasta !== null ? [{ id: null, nome: SEM_PASTA }] : []),
    ...pastas.filter((pasta) => pasta.id !== item.pasta),
  ]
  const movendo = pergunta?.tipo === 'mover-token' && pergunta.id === item.id
  const confirmando = pergunta?.tipo === 'apagar-token' && pergunta.id === item.id
  const criandoFicha = pergunta?.tipo === 'criar-ficha' && pergunta.id === item.id
  // O que a peça leva além da foto ("ficha · 3 itens · luz"): a linha de
  // baixo diz, antes do clique, que o goblin vem com a ficha e a mochila.
  const leva = resumoDosExtras(item)
  const comFichas = fichas !== undefined
  const temFicha = pecaTemFicha(item)
  // Com aventura e sistema (pedido de 21/11/2026), o clique é da FICHA; pôr no mapa fica no "+" e no arrasto.
  const rotuloDoNome = comFichas ? rotuloDoNomeComFicha(item, temFicha) : leva === '' ? `Colocar ${item.nome} no mapa` : `Colocar ${item.nome} no mapa, com ${leva.split(' · ').join(', ')}`
  const dicaDoNome = comFichas
    ? `${leva === '' ? '' : `Leva ${leva}. `}${temFicha ? 'Clique para abrir a ficha' : 'Clique para criar a ficha'}; o + põe no centro da vista, ou arraste até o mapa${organizado ? ' ou até uma pasta' : ''}. Shift+F10: mais ações.`
    : `${leva === '' ? '' : `Leva ${leva}. `}${organizado ? 'Clique para pôr no centro da vista, ou arraste até o mapa ou até uma pasta' : 'Clique para pôr no centro da vista, ou arraste até o mapa'}`
  const menuAberto = menuDoToken !== null && menuDoToken.id === item.id
  return (
    <li
      key={item.id}
      className={movendo ? 'lb-acervo__item lb-acervo__item--movendo' : 'lb-acervo__item'}
      onKeyDown={(event) => teclaNaLinha(event, item)}
    >
      {item.imagemNoDisco && fonteDaFoto(item.caminho) !== null ? (
        <img className="lb-acervo__foto" src={fonteDaFoto(item.caminho) ?? ''} alt={`Foto de ${item.nome}`} />
      ) : (
        // Imagem sumida do disco não apaga o item: o nome que a pessoa
        // deu vale mais que o arquivo, e ela ainda pode colocar o token
        // no mapa (sem foto) ou apagar a linha.
        <span className="lb-acervo__foto lb-acervo__foto--vazia" aria-hidden="true" />
      )}
      <button
        type="button"
        className={leva === '' && !temFicha ? 'lb-acervo__nome' : 'lb-acervo__nome lb-acervo__nome--leva'}
        aria-label={rotuloDoNome}
        aria-keyshortcuts={comFichas ? 'Shift+F10' : undefined}
        title={dicaDoNome}
        onPointerDown={(event) => comecarAperto(contextoDoArrasto, event, item)}
        onKeyDown={(event) => {
          // Shift+F10 e a tecla de menu abrem o "⋯" da linha (o mesmo das fichas).
          if (!comFichas || !((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu')) return
          const mais = event.currentTarget.closest('li')?.querySelector<HTMLElement>('.lb-acervo__mais-do-token') ?? null
          if (mais === null) return
          event.preventDefault()
          event.stopPropagation()
          setMenuDoToken({ id: item.id, ancora: mais, pelaTecla: true })
        }}
        onClick={() => {
          if (engolirCliqueRef.current) return
          clicarNaPeca(item)
        }}
      >
        {/* O nome quebra em até duas linhas antes das reticências; o nome inteiro na dica do texto. */}
        <span className="lb-acervo__nome-linha" title={item.nome}>
          <span className="lb-acervo__nome-texto">{item.nome}</span>
          {temFicha && <SeloTemFicha />}
        </span>
        {leva !== '' && <span className="lb-acervo__leva">{leva}</span>}
      </button>
      {criandoFicha && (
        <span className="lb-acervo__confirma" role="group" aria-label={`${item.nome} não tem ficha`}>
          <span className="lb-acervo__vazio">
            {fichas?.criarFichaDaPeca !== undefined ? `${item.nome} não tem ficha nesta aventura.` : `${item.nome} não tem ficha, e o sistema desta aventura não está neste computador.`}
          </span>
          <button
            type="button"
            className="lb-btn lb-btn--ghost"
            onClick={(event) => {
              focarDepois(event.currentTarget.closest('li'), rotuloDoNomeComFicha(item, false))
              setPergunta(null)
            }}
          >
            Cancelar
          </button>
          {fichas?.criarFichaDaPeca !== undefined && (
            <button
              type="button"
              className="lb-btn"
              autoFocus
              onClick={() => {
                setPergunta(null)
                fichas.criarFichaDaPeca?.(item)
              }}
            >
              Criar ficha
            </button>
          )}
        </span>
      )}
      {menuAberto && menuDoToken !== null && (
        <MenuDeAcoes
          ancora={menuDoToken.ancora}
          pelaTecla={menuDoToken.pelaTecla}
          nome={item.nome}
          itens={itensDoMenuDaPeca(item)}
          onFechar={(devolverFoco) => {
            const ancora = menuDoToken.ancora
            setMenuDoToken(null)
            if (devolverFoco) ancora.focus()
          }}
        />
      )}
      {confirmando ? (
        <span className="lb-acervo__confirma">
          <button
            type="button"
            className="lb-btn lb-btn--ghost"
            onClick={(event) => {
              focarDepois(event.currentTarget.closest('li'), rotuloApagar(item))
              setPergunta(null)
            }}
          >
            {MANTER_NO_ACERVO}
          </button>
          <button
            type="button"
            className="lb-btn lb-btn--danger"
            onClick={() => {
              setPergunta(null)
              onDelete(item)
            }}
          >
            {`Apagar ${item.nome} para sempre`}
          </button>
        </span>
      ) : (
        // A ponta da linha: as ações e o "+", por cima do fim do nome no
        // pairar (ver `.lb-acervo__ponta`), para o nome ter a largura toda.
        <span className="lb-acervo__ponta">
          {/* As ações da linha, juntas para aparecerem juntas (ver
              `.lb-acervo__acoes`). A seta que entra é a mesma do "Mover para…"
              de Cenas: o ícone de pasta repetido em cada linha parecia mais
              uma pasta. */}
          {!criandoFicha && (
            <span className="lb-acervo__acoes">
              {comFichas && (
                // O "⋯" das fichas também na peça: abrir ou criar a ficha, pôr no centro.
                <button
                  type="button"
                  className="lb-acervo__mover lb-acervo__mais-do-token"
                  aria-label={`Mais ações de ${item.nome}`}
                  title="Mais ações"
                  aria-haspopup="menu"
                  aria-expanded={menuAberto}
                  onClick={(event) => setMenuDoToken(menuAberto ? null : { id: item.id, ancora: event.currentTarget, pelaTecla: false })}
                >
                  <span aria-hidden="true">⋯</span>
                </button>
              )}
              {organizado && destinos.length > 0 && (
                <button
                  type="button"
                  className="lb-acervo__mover"
                  aria-label={rotuloMover(item)}
                  aria-expanded={movendo}
                  title="Mover para outra pasta"
                  onClick={() => setPergunta(movendo ? null : { tipo: 'mover-token', id: item.id })}
                >
                  <MoveIntoIcon size={14} />
                </button>
              )}
              <button
                type="button"
                className="lb-acervo__apagar"
                aria-label={rotuloApagar(item)}
                title="Apagar do acervo"
                onClick={(event) => {
                  // O Apagar sai da tela quando a pergunta abre: o foco vai para o lado seguro.
                  focarDepois(event.currentTarget.closest('li'), MANTER_NO_ACERVO)
                  setPergunta({ tipo: 'apagar-token', id: item.id })
                }}
              >
                <CloseIcon size={14} />
              </button>
            </span>
          )}
          {/* O "+" do protótipo: pôr no centro da vista. Fora do Tab, como o
              "Mandar ficha" de Objetos do mapa: pelo teclado, o nome é a parada
              (Enter põe no centro; com aventura, abre a ficha, e o "Pôr no
              centro" mora no "⋯"). */}
          <button
            type="button"
            className="lb-acervo__por"
            aria-label={`Pôr ${item.nome} no centro do mapa`}
            title="Pôr no centro da vista"
            tabIndex={-1}
            onClick={() => onPlace(item)}
          >
            <IconeDoLivro nome="mais" />
          </button>
        </span>
      )}
      {movendo && (
        <span className="lb-acervo__destinos" role="group" aria-label={`Mover ${item.nome} para`}>
          {destinos.map((destino) => (
            <button
              key={destino.id ?? ''}
              type="button"
              className="lb-acervo__destino"
              onClick={() => {
                setPergunta(null)
                onMover(item, destino.id)
              }}
            >
              {destino.nome}
            </button>
          ))}
          <button
            type="button"
            className="lb-btn lb-btn--ghost"
            onClick={(event) => {
              focarDepois(event.currentTarget.closest('li'), rotuloMover(item))
              setPergunta(null)
            }}
          >
            Cancelar
          </button>
        </span>
      )}
    </li>
  )
}
