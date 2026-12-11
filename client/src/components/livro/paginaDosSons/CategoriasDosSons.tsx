import { useEffect, useId, useRef, useState, type KeyboardEvent as EventoDeTecla, type ReactNode } from 'react'
import { NOME_DE_SOM_MAX, PARTES_DOS_SONS, type ParteDosSons, type PastaDeSons } from '../../../lib/sons/biblioteca'
import { useBibliotecaDeSonsStore } from '../../../stores/bibliotecaDeSonsStore'
import { Botao } from '../../grimorio/Botao'
import { classes } from '../../grimorio/comum'
import { IconeDoLivro } from '../icones'
import { BUSCA_A_PARTIR_DE, impedimentoDaLoja, NOME_DA_PARTE, type GrupoDeSons } from './bibliotecaNaPagina'
import { IconeLapis } from './iconesDosSons'

/*
 * As partes e as categorias da página Sons: as abas Músicas e Efeitos
 * sonoros, a busca e o filtro Favoritos, cada categoria que abre e fecha, a
 * Nova categoria e o organizar (renomear, apagar). Saiu do `PaginaSons.tsx`
 * (Fase 3 da arrumação).
 */

/**
 * As duas partes no alto, no topo fixo: um controle segmentado com papel de
 * abas (role tablist), porque troca o painel inteiro de baixo. As setas
 * escolhem a vizinha e já mostram (ativação automática: são só duas, e trocar
 * não custa nada). O número é quantos sons a parte tem.
 */
export function AbasDasPartes({
  parte,
  contagem,
  abaId,
  painelId,
  onParte,
}: {
  parte: ParteDosSons
  contagem: Record<ParteDosSons, { sons: number }>
  abaId: (qual: ParteDosSons) => string
  painelId: string
  onParte: (qual: ParteDosSons) => void
}) {
  const teclar = (evento: EventoDeTecla<HTMLDivElement>) => {
    const indice = PARTES_DOS_SONS.indexOf(parte)
    const passo = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0
    const alvo = evento.key === 'Home' ? PARTES_DOS_SONS[0] : evento.key === 'End' ? PARTES_DOS_SONS[PARTES_DOS_SONS.length - 1] : passo === 0 ? undefined : PARTES_DOS_SONS[(indice + passo + PARTES_DOS_SONS.length) % PARTES_DOS_SONS.length]
    if (alvo === undefined) return
    evento.preventDefault()
    onParte(alvo)
    document.getElementById(abaId(alvo))?.focus()
  }
  return (
    <div className="gr-seg lb-sons__abas" role="tablist" aria-label="Partes da biblioteca de sons" onKeyDown={teclar}>
      {PARTES_DOS_SONS.map((qual) => {
        const escolhida = qual === parte
        const n = contagem[qual].sons
        return (
          <button
            key={qual}
            id={abaId(qual)}
            type="button"
            role="tab"
            className="gr-seg__op lb-sons__aba"
            aria-selected={escolhida}
            aria-controls={escolhida ? painelId : undefined}
            tabIndex={escolhida ? 0 : -1}
            onClick={() => onParte(qual)}
          >
            <span className="lb-sons__aba-nome">{NOME_DA_PARTE[qual]}</span>
            <small aria-label={n === 1 ? '1 som' : `${n} sons`}>{n}</small>
          </button>
        )
      })}
    </div>
  )
}

/** Busca (só com muitos sons) e o filtro Favoritos (só com favorito na parte), logo acima das categorias. */
export function FerramentasDaParte({
  parte,
  sons,
  favoritos,
  busca,
  soFavoritos,
  onBusca,
  onFavoritos,
}: {
  parte: ParteDosSons
  sons: number
  favoritos: number
  busca: string
  soFavoritos: boolean
  onBusca: (busca: string) => void
  onFavoritos: (ligado: boolean) => void
}) {
  const comBusca = sons > BUSCA_A_PARTIR_DE || busca !== ''
  if (!comBusca && favoritos === 0) return null
  return (
    <div className="lb-sons__ferramentas">
      {comBusca && (
        <div className="lb-sons__busca">
          <IconeDoLivro nome="busca" />
          <input
            className="gr-entrada"
            type="search"
            autoComplete="off"
            spellCheck={false}
            aria-label={`Buscar em ${NOME_DA_PARTE[parte]}`}
            placeholder={`Buscar em ${NOME_DA_PARTE[parte]}`}
            maxLength={NOME_DE_SOM_MAX}
            value={busca}
            onChange={(evento) => onBusca(evento.currentTarget.value)}
            onKeyDown={(evento) => {
              if (evento.key !== 'Escape' || busca === '') return
              // O Esc limpa a busca aqui, não a seleção do mapa.
              evento.preventDefault()
              evento.stopPropagation()
              onBusca('')
            }}
          />
        </div>
      )}
      {favoritos > 0 && (
        <button type="button" className="gr-chip lb-sons__chip" aria-pressed={soFavoritos} title="Mostrar só os favoritos" onClick={() => onFavoritos(!soFavoritos)}>
          <IconeDoLivro nome="estrela" />
          <span className="lb-sons__chip-nome">Favoritos</span>
          <small aria-label={favoritos === 1 ? '1 som' : `${favoritos} sons`}>{favoritos}</small>
        </button>
      )}
    </div>
  )
}

/**
 * Uma categoria: o cabeçalho abre e fecha (sem animar a altura: só a seta
 * gira, e a lista aparece inteira), o lápis do cabeçalho organiza (renomear,
 * apagar). Com busca ou Favoritos a categoria fica aberta e não fecha: o
 * filtro já escolheu o que mostrar.
 */
export function CategoriaDeSons({
  grupo,
  aberta,
  onAlternar,
  organizando,
  onOrganizar,
  children,
}: {
  grupo: GrupoDeSons
  aberta: boolean
  /** Ausente = não fecha (filtrando). */
  onAlternar?: () => void
  organizando: boolean
  onOrganizar: () => void
  children: ReactNode
}) {
  const ids = useId()
  const nome = grupo.pasta?.nome ?? 'Sem categoria'
  const n = grupo.efeitos.length
  return (
    <section className={classes('lb-cat', !aberta && 'lb-cat--fechada')} aria-labelledby={`${ids}-titulo`}>
      <h3 className="lb-cat__titulo">
        <button type="button" id={`${ids}-titulo`} className="lb-cat__abrir" aria-expanded={aberta} aria-controls={`${ids}-lista`} disabled={onAlternar === undefined} onClick={onAlternar}>
          <IconeDoLivro nome="baixo" />
          <span className={classes('lb-cat__nome', grupo.pasta === null && 'lb-cat__nome--sem')} dir="auto">
            {nome}
          </span>
          <small className="lb-cat__conta" aria-label={n === 1 ? '1 som' : `${n} sons`}>
            {n}
          </small>
        </button>
        {grupo.pasta !== null && (
          <button type="button" className="lb-cat__organizar" aria-label={`Organizar a categoria ${nome}`} aria-expanded={organizando} title="Renomear ou apagar" onClick={onOrganizar}>
            <IconeLapis />
          </button>
        )}
      </h3>
      {organizando && grupo.pasta !== null && <AcoesDaPasta key={grupo.pasta.id} pasta={grupo.pasta} sons={n} onFechar={onOrganizar} />}
      <div id={`${ids}-lista`} hidden={!aberta}>
        {n > 0 ? (
          <ul className="lb-sons__lista" aria-label={`Sons de ${nome}`}>
            {children}
          </ul>
        ) : (
          <p className="lb-cat__vazia">Nenhum som aqui. No lápis de um som, escolha esta categoria.</p>
        )}
      </div>
    </section>
  )
}

/** "+ Nova categoria" no fim da parte: vira o campo do nome, Enter cria, Esc desiste. */
export function NovaCategoria({ parte }: { parte: ParteDosSons }) {
  const [nome, setNome] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const campo = useRef<HTMLInputElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const voltar = useRef(false)

  useEffect(() => {
    if (nome !== null) campo.current?.focus()
    else if (voltar.current) {
      voltar.current = false
      botao.current?.focus()
    }
  }, [nome !== null])

  const desistir = () => {
    setErro(null)
    voltar.current = true
    setNome(null)
  }

  const criar = () => {
    const pasta = useBibliotecaDeSonsStore.getState().criarPasta(nome ?? '', parte)
    if (pasta === null) {
      setErro(impedimentoDaLoja() ?? `Use um nome de 1 a ${NOME_DE_SOM_MAX} caracteres (no máximo 50 categorias nas duas partes).`)
      return
    }
    desistir()
  }

  if (nome === null)
    return (
      <button ref={botao} type="button" className="lb-sons__nova-cat" onClick={() => setNome('')}>
        <IconeDoLivro nome="mais" />
        Nova categoria em {NOME_DA_PARTE[parte]}
      </button>
    )
  return (
    <div className="lb-sons__pasta-acoes">
      <div className="lb-sons__pasta-form">
        <input
          ref={campo}
          className="gr-entrada"
          type="text"
          autoComplete="off"
          aria-label={`Nome da nova categoria em ${NOME_DA_PARTE[parte]}`}
          placeholder="Nome da categoria"
          maxLength={NOME_DE_SOM_MAX}
          value={nome}
          onChange={(evento) => setNome(evento.currentTarget.value)}
          onKeyDown={(evento) => {
            if (evento.key === 'Enter') {
              evento.preventDefault()
              criar()
            } else if (evento.key === 'Escape') {
              evento.preventDefault()
              evento.stopPropagation()
              desistir()
            }
          }}
        />
        <div className="gr-acoes">
          <Botao tamanho="p" onClick={desistir}>
            Cancelar
          </Botao>
          <Botao tamanho="p" variante="primario" onClick={criar}>
            Criar categoria
          </Botao>
        </div>
      </div>
      {erro !== null && (
        <p className="lb-sons__nota lb-sons__nota--erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

/**
 * Renomear e apagar a categoria, aberto pelo lápis do cabeçalho dela (sem
 * isto, o nome errado ficava para sempre, contra o teto de 50 pastas). Só a
 * biblioteca muda: nada no disco além do `sons.json`. Apagada, os sons dela
 * ficam em Sem categoria, na mesma parte. Esc fecha.
 */
function AcoesDaPasta({ pasta, sons, onFechar }: { pasta: PastaDeSons; sons: number; onFechar: () => void }) {
  const [modo, setModo] = useState<'nada' | 'renomear' | 'apagar'>('nada')
  const [nome, setNome] = useState(pasta.nome)
  const [erro, setErro] = useState<string | null>(null)
  const campo = useRef<HTMLInputElement>(null)
  const cancelar = useRef<HTMLButtonElement>(null)
  const renomear = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (modo === 'renomear') {
      campo.current?.focus()
      campo.current?.select()
    } else if (modo === 'apagar') cancelar.current?.focus()
    // Aberto pelo lápis da categoria, e de volta do Renomear ou do Apagar: o foco na primeira ação.
    else renomear.current?.focus()
  }, [modo])

  const desistir = () => {
    setErro(null)
    setNome(pasta.nome)
    setModo('nada')
  }

  const gravar = () => {
    if (nome.trim() === pasta.nome || useBibliotecaDeSonsStore.getState().renomearPasta(pasta.id, nome)) {
      desistir()
      return
    }
    setErro(impedimentoDaLoja() ?? `Use um nome de 1 a ${NOME_DE_SOM_MAX} caracteres.`)
  }

  const apagar = (botao: HTMLElement) => {
    const pagina = botao.closest('.lb-sons')
    if (!useBibliotecaDeSonsStore.getState().apagarPasta(pasta.id)) {
      setErro(`A categoria não foi apagada. ${impedimentoDaLoja() ?? 'Ela já não existe.'}`)
      return
    }
    // Este bloco some com a categoria: o foco vai para a aba da parte, depois de o React desenhar.
    setTimeout(() => pagina?.querySelector<HTMLElement>('.lb-sons__aba[aria-selected="true"]')?.focus(), 0)
  }

  const sobreOsSons = sons === 0 ? 'Ela está vazia.' : sons === 1 ? 'O som dela vai para Sem categoria.' : `Os ${sons} sons dela vão para Sem categoria.`

  return (
    <div
      className="lb-sons__pasta-acoes"
      onKeyDown={(evento) => {
        if (evento.key !== 'Escape' || modo !== 'nada') return
        evento.preventDefault()
        evento.stopPropagation()
        onFechar()
      }}
    >
      {modo === 'renomear' ? (
        <div className="lb-sons__pasta-form">
          <input
            ref={campo}
            className="gr-entrada"
            type="text"
            autoComplete="off"
            aria-label="Novo nome da categoria"
            maxLength={NOME_DE_SOM_MAX}
            value={nome}
            onChange={(evento) => setNome(evento.currentTarget.value)}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter') {
                evento.preventDefault()
                gravar()
              } else if (evento.key === 'Escape') {
                // O Esc é da pasta aqui, não da seleção do mapa.
                evento.preventDefault()
                evento.stopPropagation()
                desistir()
              }
            }}
          />
          <div className="gr-acoes">
            <Botao tamanho="p" onClick={desistir}>
              Cancelar
            </Botao>
            <Botao tamanho="p" variante="primario" onClick={gravar}>
              Gravar nome
            </Botao>
          </div>
        </div>
      ) : modo === 'apagar' ? (
        <div className="lb-sons__pasta-form" role="group" aria-label="Confirmar apagar categoria">
          <p className="lb-sons__nota">
            Apagar a categoria {pasta.nome}? {sobreOsSons}
          </p>
          <div className="gr-acoes">
            <Botao ref={cancelar} tamanho="p" onClick={desistir}>
              Cancelar
            </Botao>
            <Botao tamanho="p" variante="perigo" onClick={(evento) => apagar(evento.currentTarget)}>
              Apagar categoria
            </Botao>
          </div>
        </div>
      ) : (
        <div className="lb-sons__pasta-botoes">
          <Botao ref={renomear} tamanho="p" aria-label="Renomear categoria" onClick={() => setModo('renomear')}>
            <IconeLapis />
            Renomear
          </Botao>
          <Botao tamanho="p" aria-label="Apagar categoria…" onClick={() => setModo('apagar')}>
            <IconeDoLivro nome="lixo" />
            Apagar…
          </Botao>
          <Botao tamanho="p" className="gr-empurra" onClick={onFechar}>
            Fechar
          </Botao>
        </div>
      )}
      {erro !== null && (
        <p className="lb-sons__nota lb-sons__nota--erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}
