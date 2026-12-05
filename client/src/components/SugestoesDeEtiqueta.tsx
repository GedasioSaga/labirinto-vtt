import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { conjuntoDeEtiquetas, textoDeQuemLe, type EtiquetaNoConjunto } from '../lib/batalha/conjuntoDeEtiquetas'
import { ETIQUETA_MAX, ETIQUETAS_MAX, etiquetaLida, temEtiqueta } from '../lib/batalha/etiquetas'
import { chaveDaCondicao } from '../lib/condicoes/modelo'
import { useConjuntoDeEtiquetasStore } from '../stores/conjuntoDeEtiquetasStore'

/**
 * AS ETIQUETAS PARA ESCOLHER (kit magnético, docs/design/kit-magnetico/PLANO.md D5 e "Etiquetas para escolher",
 * pedido de 04/12/2026): UM seletor para todo campo de etiqueta — a ficha, o item do Acervo e o "ou a etiqueta" do
 * alvo da técnica. Mostra o conjunto inteiro para marcar (as que as técnicas e condições leem, a embutida Metálico, as
 * já usadas em fichas e itens e as criadas pelo mestre), cada uma com quem a lê, e o "+ Nova etiqueta" para criar.
 *
 * O conjunto vem de `stores/conjuntoDeEtiquetasStore.ts`, puro: no app do mestre ele é preenchido com o livro, as
 * condições, as fichas, o Acervo e o catálogo de etiquetas; no site do Lobby e no jogador fica vazio, e o seletor
 * mostra só a embutida e as da própria ficha (criar ali só põe na ficha).
 */

const NENHUMA: readonly string[] = []

/** O conjunto para um campo: as fontes do app e as etiquetas já postas nele. */
export function useConjuntoDeEtiquetas(postas: readonly string[] = NENHUMA): EtiquetaNoConjunto[] {
  const leitores = useConjuntoDeEtiquetasStore((estado) => estado.leitores)
  const usadas = useConjuntoDeEtiquetasStore((estado) => estado.usadas)
  const criadas = useConjuntoDeEtiquetasStore((estado) => estado.criadas)
  return useMemo(() => conjuntoDeEtiquetas({ leitores, usadas, criadas, postas }), [leitores, usadas, criadas, postas])
}

interface CampoDeEtiquetasProps {
  idBase: string
  etiquetas: readonly string[]
  dica: string
  onMudar: (etiquetas: string[]) => void
  /** O rótulo do campo; ausente = "Etiquetas". */
  rotulo?: string
  /** Quantas cabem; 1 = uma só (o "ou a etiqueta" do alvo): marcar outra troca. Ausente = `ETIQUETAS_MAX`. */
  maximo?: number
}

function IconeDeMarca() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 12 12">
      <path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

function IconeDeTirar() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 12 12">
      <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  )
}

/**
 * O campo das etiquetas: em cima, as postas (cada uma com ×); embaixo, o conjunto para marcar e desmarcar (setas
 * andam na lista) e o "+ Nova etiqueta", que filtra enquanto se digita e oferece "Criar etiqueta «X»" quando o nome
 * não existe. Até `maximo` etiquetas, cada uma até `ETIQUETA_MAX` letras; a repetida (sem acento nem caixa) não entra.
 */
export function CampoDeEtiquetas({ idBase, etiquetas, dica, onMudar, rotulo = 'Etiquetas', maximo = ETIQUETAS_MAX }: CampoDeEtiquetasProps) {
  const conjunto = useConjuntoDeEtiquetas(etiquetas)
  const catalogo = useConjuntoDeEtiquetasStore((estado) => estado.catalogo)
  const [criando, setCriando] = useState(false)
  const [texto, setTexto] = useState('')
  const [ativa, setAtiva] = useState(0)
  const [aviso, setAviso] = useState<string | null>(null)
  const [focar, setFocar] = useState<string | null>(null)
  const listaRef = useRef<HTMLUListElement>(null)
  const novaRef = useRef<HTMLButtonElement>(null)
  const rotuloId = `${idBase}-rotulo`
  const campoId = `${idBase}-etiqueta-nova`
  const uma = maximo === 1
  const cheio = !uma && etiquetas.length >= maximo
  const nova = etiquetaLida(texto)
  const chaveNova = nova === null ? null : chaveDaCondicao(nova)
  const visiveis = chaveNova === null ? conjunto : conjunto.filter((etiqueta) => chaveDaCondicao(etiqueta.nome).includes(chaveNova))
  const existente = chaveNova === null ? undefined : conjunto.find((etiqueta) => chaveDaCondicao(etiqueta.nome) === chaveNova)
  const indiceAtivo = Math.min(ativa, Math.max(visiveis.length - 1, 0))

  // Depois de criar ou de marcar pelo Enter, o foco vai para a linha dela (e a lista rola até ela).
  useEffect(() => {
    if (focar === null) return
    const linha = Array.from(listaRef.current?.querySelectorAll<HTMLButtonElement>('button[data-chave]') ?? []).find((botao) => botao.dataset.chave === focar)
    linha?.focus()
    linha?.scrollIntoView({ block: 'nearest' })
    setFocar(null)
  }, [focar])

  const posta = (nome: string) => temEtiqueta(etiquetas, nome)
  const marcar = (nome: string) => {
    if (posta(nome)) return
    if (uma) onMudar([nome])
    else if (!cheio) onMudar([...etiquetas, nome])
  }
  const alternar = (nome: string) => {
    setAviso(null)
    if (posta(nome)) onMudar(etiquetas.filter((outra) => chaveDaCondicao(outra) !== chaveDaCondicao(nome)))
    else marcar(nome)
  }
  const fecharCriacao = (devolverFoco: boolean) => {
    setCriando(false)
    setTexto('')
    if (devolverFoco) requestAnimationFrame(() => novaRef.current?.focus())
  }
  const criar = () => {
    if (nova === null) return
    if (existente !== undefined) {
      marcar(existente.nome)
      setAviso(null)
      fecharCriacao(false)
      setFocar(chaveDaCondicao(existente.nome))
      return
    }
    // Sem o catálogo (o Lobby, o jogador), a nova só vai para este campo.
    const guardou = catalogo === null ? true : catalogo.criar(nova)
    setAviso(guardou ? null : `«${nova}» ficou só aqui: o catálogo de etiquetas não a guardou.`)
    marcar(nova)
    fecharCriacao(false)
    setFocar(chaveDaCondicao(nova))
  }
  const andar = (evento: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    const ultimo = visiveis.length - 1
    const destino = evento.key === 'ArrowDown' ? Math.min(indice + 1, ultimo) : evento.key === 'ArrowUp' ? Math.max(indice - 1, 0) : evento.key === 'Home' ? 0 : evento.key === 'End' ? ultimo : null
    if (destino === null) return
    evento.preventDefault()
    setAtiva(destino)
    listaRef.current?.querySelectorAll<HTMLButtonElement>('button[data-chave]')[destino]?.focus()
  }

  const dicaDeBaixo = aviso ?? (cheio ? `No máximo ${maximo} etiquetas: tire uma para pôr outra.` : dica)
  return (
    <div className="lb-field lb-etq">
      <span className="lb-label" id={rotuloId}>
        {rotulo}
      </span>
      {!uma && etiquetas.length > 0 && (
        <ul className="lb-etq__lista" aria-label="Etiquetas postas">
          {etiquetas.map((etiqueta) => (
            <li key={etiqueta} className="lb-chip">
              <span className="lb-chip__label">{etiqueta}</span>
              <button type="button" className="lb-chip__remove" aria-label={`Tirar a etiqueta ${etiqueta}`} title={`Tirar a etiqueta ${etiqueta}`} onClick={() => alternar(etiqueta)}>
                <IconeDeTirar />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="lb-etq__caixa">
        <ul className="lb-etq__conjunto" ref={listaRef} aria-labelledby={rotuloId}>
          {visiveis.map((etiqueta, indice) => {
            const marcada = posta(etiqueta.nome)
            const faz = etiqueta.lidaPor.length > 0
            const apagavel = catalogo !== null && etiqueta.criada && !etiqueta.emUso
            return (
              <li key={chaveDaCondicao(etiqueta.nome)} className="lb-etq__linha">
                <button
                  type="button"
                  className="lb-etq__opcao"
                  data-chave={chaveDaCondicao(etiqueta.nome)}
                  aria-pressed={marcada}
                  tabIndex={indice === indiceAtivo ? 0 : -1}
                  disabled={!marcada && cheio}
                  title={faz ? `Lida por: ${etiqueta.lidaPor.join(', ')}` : undefined}
                  onFocus={() => setAtiva(indice)}
                  onKeyDown={(evento) => andar(evento, indice)}
                  onClick={() => alternar(etiqueta.nome)}
                >
                  <span className={uma ? 'lb-etq__marca lb-etq__marca--uma' : 'lb-etq__marca'} aria-hidden="true">
                    {marcada && !uma && <IconeDeMarca />}
                  </span>
                  <span className="lb-etq__texto">
                    <span className="lb-etq__nome">
                      {etiqueta.nome}
                      {etiqueta.criada && <span className="lb-etq__selo">criada</span>}
                    </span>
                    <span className={faz ? 'lb-etq__quem lb-etq__quem--faz' : 'lb-etq__quem'}>{textoDeQuemLe(etiqueta)}</span>
                  </span>
                </button>
                {apagavel && (
                  <button type="button" className="lb-etq__apagar" aria-label={`Apagar a etiqueta ${etiqueta.nome} do catálogo`} title="Apagar do catálogo (nenhuma ficha, item ou técnica a usa)" onClick={() => catalogo.apagar(etiqueta.nome)}>
                    <IconeDeTirar />
                  </button>
                )}
              </li>
            )
          })}
          {visiveis.length === 0 && <li className="lb-etq__vazio">Nenhuma etiqueta com «{texto.trim()}».</li>}
        </ul>
        {criando ? (
          <div className="lb-etq__criar">
            <label className="lb-sr-only" htmlFor={campoId}>
              Nome da etiqueta nova
            </label>
            <input
              id={campoId}
              className="lb-input lb-etq__campo"
              value={texto}
              maxLength={ETIQUETA_MAX}
              placeholder="Nome (ex.: Voador)"
              spellCheck={false}
              autoFocus
              onChange={(evento) => {
                setTexto(evento.target.value)
                setAtiva(0)
              }}
              onKeyDown={(evento) => {
                if (evento.key === 'Enter') {
                  evento.preventDefault()
                  criar()
                } else if (evento.key === 'Escape') {
                  evento.preventDefault()
                  evento.stopPropagation()
                  if (texto !== '') setTexto('')
                  else fecharCriacao(true)
                }
              }}
            />
            {nova !== null && existente === undefined && (
              <button type="button" className="lb-etq__acao" disabled={cheio} onClick={criar}>
                + {catalogo === null ? `Pôr «${nova}»` : `Criar etiqueta «${nova}»`}
              </button>
            )}
            {existente !== undefined && <span className="lb-etq__ja">Já existe: {existente.nome}. Enter {posta(existente.nome) ? 'mantém marcada' : 'marca'}.</span>}
          </div>
        ) : (
          <button type="button" ref={novaRef} className="lb-etq__acao" disabled={cheio} onClick={() => setCriando(true)}>
            + Nova etiqueta
          </button>
        )}
      </div>
      <span className="lb-field__hint" role={aviso === null ? undefined : 'status'}>
        {dicaDeBaixo}
      </span>
    </div>
  )
}
