import { useEffect, useId, useRef, useState } from 'react'
import { BLOCOS_DO_INVOCADO_MAX, DANO_MAX, NOME_DO_INVOCADO_MAX, type NumerosDoInvocado } from '../../lib/batalha/combate'
import { fotoDoCartao } from '../../lib/batalha/fotoDoCartao'
import { numerosValidos } from '../../lib/batalha/invocacao'
import { isTokenPhotoData } from '../../lib/tokenPhoto'
import { ImagemOuIniciais } from '../FichaPecas'
import { useColocacaoDoMestre } from './colocacaoDoMestre'
import { pluralDoNome, textoDosNumeros } from './dadosDaInvocacao'
import { formatarNumero, lerInteiro } from './dadosDoMenu'
import './batalha.css'
import './combate.css'

/**
 * INVOCAÇÃO F3, o lado do MESTRE (docs/planos/batalha-invocacao-plano.md):
 *
 * - `InvocacoesPendentes`: "Ryoko invocou 1 Lobo · Colocar · Cancelar". O
 *   Colocar abre os números (editáveis; os sugeridos do Ultra vêm marcados)
 *   e arma o clique no mapa (`colocacaoDoMestre.ts`): a casa clicada é onde
 *   ele nasce. Cancelar é o Desfazer do pedido (o SP volta), com confirmação.
 * - `PainelDoBando`: a vez da carta do bando. Cada invocado com a vida e a
 *   economia dele ("Simples 0/1 · Mov 0/3"); o escolhido ataca pela mira de
 *   sempre (`agirComInvocado`); andar é arrastar o token no mapa.
 */

/** A pendência como a lista mostra. */
export interface PendenciaNaTela {
  id: string
  /** O nome do dono na mesa ("Ryoko"). */
  dono: string
  /** "Lobo", "Ultra Lobo". */
  nome: string
  rotulo: string
  ultra: boolean
  numeros: NumerosDoInvocado | null
  sugeridos: boolean
  imagem: string | null
  /** Ultra: quantos comuns do mesmo dono saem quando ele entra. */
  saem: number
  /** O nome dos comuns que saem ("Lobo"). */
  nomeDosQueSaem: string | null
}

type Foto = { estado: 'lendo' } | { estado: 'pronta'; imageData: string | null }

function useFotoDoCartao(imagem: string | null): Foto {
  const [foto, setFoto] = useState<Foto>(() => (imagem === null ? { estado: 'pronta', imageData: null } : isTokenPhotoData(imagem) ? { estado: 'pronta', imageData: imagem } : { estado: 'lendo' }))
  useEffect(() => {
    let vivo = true
    if (imagem === null || isTokenPhotoData(imagem)) return
    void fotoDoCartao(imagem).then((imageData) => {
      if (vivo) setFoto({ estado: 'pronta', imageData })
    })
    return () => {
      vivo = false
    }
  }, [imagem])
  return foto
}

export interface InvocacoesPendentesProps {
  sceneKey: string
  itens: readonly PendenciaNaTela[]
  onCancelar: (invocacaoId: string) => boolean
}

/** A lista Invocações (aba Batalha do mestre), no alto: nada de invocado fica esquecido. */
export function InvocacoesPendentes({ sceneKey, itens, onCancelar }: InvocacoesPendentesProps) {
  const [aberta, setAberta] = useState<string | null>(null)
  const armada = useColocacaoDoMestre((state) => state.armada)
  // A pendência saiu (posta, cancelada, desfeita): a colocação armada para ela desarma.
  useEffect(() => {
    if (armada !== null && !itens.some((item) => item.id === armada.invocacaoId)) useColocacaoDoMestre.getState().desarmar()
  }, [armada, itens])
  useEffect(() => () => useColocacaoDoMestre.getState().desarmar(), [])
  if (itens.length === 0) return null
  return (
    <section className="bt-secao" aria-label="Invocações esperando o mestre">
      <h3 className="bt-secao__titulo">Invocações · ponha no mapa</h3>
      <ul className="bt-pendentes">
        {itens.map((item) => (
          <PendenciaDaInvocacao
            key={item.id}
            sceneKey={sceneKey}
            item={item}
            aberta={aberta === item.id}
            onAbrir={() => setAberta(aberta === item.id ? null : item.id)}
            onCancelar={() => {
              if (onCancelar(item.id) && aberta === item.id) setAberta(null)
            }}
          />
        ))}
      </ul>
    </section>
  )
}

function PendenciaDaInvocacao({ sceneKey, item, aberta, onAbrir, onCancelar }: { sceneKey: string; item: PendenciaNaTela; aberta: boolean; onAbrir: () => void; onCancelar: () => void }) {
  const [confirmando, setConfirmando] = useState(false)
  const manter = useRef<HTMLButtonElement>(null)
  const erro = useColocacaoDoMestre((state) => (state.erro?.invocacaoId === item.id ? state.erro.texto : null))
  const armada = useColocacaoDoMestre((state) => state.armada?.invocacaoId === item.id)
  useEffect(() => {
    if (confirmando) manter.current?.focus()
  }, [confirmando])
  return (
    <li className="bt-pendente bt-invocacao" data-armada={armada ? 'sim' : undefined}>
      <div className="bt-invocacao__linha">
        <span className="bt-invocacao__rosto" aria-hidden="true">
          <ImagemOuIniciais imagem={item.imagem} nome={item.nome} />
        </span>
        <span className="bt-invocacao__texto">
          <span>
            <b>{item.dono}</b> invocou 1 <b>{item.nome}</b>
          </span>
          <small>{[item.rotulo, item.numeros === null ? 'números à mão' : textoDosNumeros(item.numeros), item.sugeridos ? 'sugeridos' : null].filter(Boolean).join(' · ')}</small>
        </span>
      </div>
      {confirmando ? (
        <div className="bt-pendente__acoes" role="group" aria-label={`Cancelar a invocação de ${item.dono}`}>
          <span className="bt-invocacao__pergunta">Tirar o pedido? O SP, a recarga e a carga voltam para {item.dono}.</span>
          <button type="button" className="bt-botao bt-botao--p" onClick={onCancelar}>
            Tirar o pedido
          </button>
          <button ref={manter} type="button" className="bt-botao bt-botao--p" onClick={() => setConfirmando(false)}>
            Manter
          </button>
        </div>
      ) : (
        <div className="bt-pendente__acoes">
          {/* Aberto, o Colocar vira o botão ligado de sempre (o latão claro do `aria-expanded`), não o primário. */}
          <button type="button" className={aberta ? 'bt-botao' : 'bt-botao bt-botao--primario'} aria-expanded={aberta} onClick={onAbrir}>
            Colocar
          </button>
          <button type="button" className="bt-botao" onClick={() => setConfirmando(true)}>
            Cancelar
          </button>
        </div>
      )}
      {erro !== null && (
        <p className="bt-npc__erro" role="alert">
          {erro}
        </p>
      )}
      {aberta && <EditorDaColocacao sceneKey={sceneKey} item={item} armada={armada} />}
    </li>
  )
}

/** Os números e o nome antes de nascer; "Escolher no mapa" arma o clique. */
function EditorDaColocacao({ sceneKey, item, armada }: { sceneKey: string; item: PendenciaNaTela; armada: boolean }) {
  const idBase = useId()
  const [nome, setNome] = useState(item.nome)
  const [hp, setHp] = useState(item.numeros === null ? '' : String(item.numeros.hp))
  const [dano, setDano] = useState(item.numeros === null ? '' : String(item.numeros.dano))
  const [blocos, setBlocos] = useState(item.numeros === null ? '' : String(item.numeros.blocos))
  const [erro, setErro] = useState<string | null>(null)
  const foto = useFotoDoCartao(item.imagem)
  const primeiro = useRef<HTMLInputElement>(null)
  useEffect(() => {
    primeiro.current?.focus()
  }, [])

  const numeros = (): NumerosDoInvocado | null => {
    const lidos = { hp: lerInteiro(hp, DANO_MAX), dano: lerInteiro(dano, DANO_MAX), blocos: lerInteiro(blocos, BLOCOS_DO_INVOCADO_MAX) }
    if (lidos.hp === null || lidos.dano === null || lidos.blocos === null) return null
    return numerosValidos({ hp: lidos.hp, dano: lidos.dano, blocos: lidos.blocos })
  }

  const armar = () => {
    if (armada) {
      useColocacaoDoMestre.getState().desarmar()
      return
    }
    const lidos = numeros()
    if (lidos === null) {
      setErro(`HP de 1 a ${formatarNumero(DANO_MAX)}, dano de 0 a ${formatarNumero(DANO_MAX)} e blocos de 0 a ${BLOCOS_DO_INVOCADO_MAX}.`)
      return
    }
    setErro(null)
    const nomeLimpo = nome.trim() || item.nome
    const imageData = foto.estado === 'pronta' ? foto.imageData : null
    useColocacaoDoMestre.getState().armar({ sceneKey, invocacaoId: item.id, nome: nomeLimpo, ajuste: { nome: nomeLimpo, numeros: lidos, imageData } })
  }

  const campo = (rotulo: string, valor: string, mudar: (texto: string) => void, ref?: typeof primeiro) => (
    <label className="bt-linha-campo">
      <span>{rotulo}</span>
      <input
        ref={ref}
        className="bt-num"
        inputMode="numeric"
        value={valor}
        data-sugerido={item.sugeridos ? 'sim' : undefined}
        aria-invalid={erro !== null && lerInteiro(valor, DANO_MAX) === null ? true : undefined}
        aria-describedby={item.sugeridos ? `${idBase}-sugeridos` : undefined}
        onChange={(evento) => {
          setErro(null)
          mudar(evento.target.value)
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') {
            evento.preventDefault()
            armar()
          }
        }}
      />
    </label>
  )

  return (
    <div className="bt-invocacao__editor">
      {item.sugeridos && (
        <p className="bt-invocacao__sugeridos" id={`${idBase}-sugeridos`}>
          Números sugeridos (os comuns juntos + 1). Ajuste antes de colocar.
        </p>
      )}
      {item.numeros === null && <p className="bt-invocacao__sugeridos">O texto da técnica não diz HP e dano: digite antes de colocar.</p>}
      <div className="bt-invocacao__campos">
        {campo('HP', hp, setHp, primeiro)}
        {campo('Dano', dano, setDano)}
        {campo('Blocos', blocos, setBlocos)}
        <label className="bt-linha-campo">
          <span>Nome</span>
          <input className="bt-num bt-num--texto" maxLength={NOME_DO_INVOCADO_MAX} value={nome} onChange={(evento) => setNome(evento.target.value)} />
        </label>
      </div>
      {item.saem > 0 && (
        <p className="bt-npc__perfil">
          Ao entrar, {item.saem === 1 ? `1 ${item.nomeDosQueSaem ?? 'comum'} sai` : `${item.saem} ${pluralDoNome(item.nomeDosQueSaem ?? 'comum')} saem`} do mapa.
        </p>
      )}
      <p className="bt-npc__perfil">
        {foto.estado === 'lendo' ? 'Lendo a imagem da técnica…' : foto.imageData === null ? 'Sem imagem na técnica: o token nasce com as iniciais.' : 'O token nasce com a imagem da técnica.'}
      </p>
      {erro !== null && (
        <p className="bt-npc__erro" role="alert">
          {erro}
        </p>
      )}
      <div className="bt-pendente__acoes">
        <button type="button" className="bt-botao bt-botao--batalha" aria-pressed={armada} disabled={foto.estado === 'lendo'} onClick={armar}>
          {armada ? 'Clique na casa no mapa…' : 'Escolher no mapa'}
        </button>
        {armada && <span className="bt-npc__perfil">Esc cancela</span>}
      </div>
    </div>
  )
}

/** O aviso sobre o mapa enquanto o Colocar está armado; Esc desarma (sem mudar nada). */
export function AvisoDaColocacao() {
  const armada = useColocacaoDoMestre((state) => state.armada)
  useEffect(() => {
    if (armada === null) return
    const teclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      useColocacaoDoMestre.getState().desarmar()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [armada])
  if (armada === null) return null
  return (
    <div className="bt-aviso-colocacao" role="status">
      <span className="bt-vez__espera-ponto" aria-hidden="true" />
      Clique na casa onde <b>{armada.nome}</b> nasce
      <button type="button" className="bt-botao bt-botao--p" onClick={() => useColocacaoDoMestre.getState().desarmar()}>
        Cancelar <kbd>Esc</kbd>
      </button>
    </div>
  )
}

// A vez do bando mora em `PainelDoBando.tsx` (G1: a tela do jogador dono também o usa, sem as stores do mestre).
export { PainelDoBando, type MembroNaVez, type PainelDoBandoProps } from './PainelDoBando'
