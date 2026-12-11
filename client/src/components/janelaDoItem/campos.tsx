import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { ALVOS_MAX } from '../../lib/batalha/combate'
import { FURTIVO_MAX, FURTIVO_MIN, ROTULO_DO_TIPO, TIPOS_DO_ITEM, USOS_POR_COMBATE_MAX, type AtaqueDoItem, type ConfiraDoItem, type TipoDoItem } from '../../lib/itens/modelo'
import { ACOES_DA_RECARGA, ACOES_DO_ITEM, alcanceGuardado, alcanceLido, EXEMPLO_DO_TIPO, NUMERO_DO_ITEM_MAX, TEMPOS_DA_RECARGA } from '../../lib/itens/editorDoItem'
import { CampoDoAlcance } from '../batalha/alcance/CampoDoAlcance'
import { CampoInteiro, Marcar } from '../batalha/blocos/controles'
import { comoOpcoes } from './ajudantes'

/** Etapa Armas: o número com que cada regra nasce ao ligar (o Boomerang do texto: 3 usos; a adaga: ×3 no furtivo). */
const USOS_DE_PARTIDA = 3
const FURTIVO_DE_PARTIDA = 3

/** Uma seção do editor: título, frase curta e os campos. */
export function Secao({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="lb-edi-secao" aria-labelledby={id}>
      <div className="lb-edi-secao__cab">
        <h3 id={id} className="lb-edi-secao__tit">
          {titulo}
        </h3>
        {sub !== undefined && <p className="lb-edi-secao__sub">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

/** Um seletor com as opções e, se o valor guardado for outro ("Ação Padrão"), ele também (nada some). */
export function CampoEscolha({ rotulo, valor, opcoes, onMudar, ajuda }: { rotulo: string; valor: string; opcoes: readonly { valor: string; rotulo: string }[]; onMudar: (valor: string) => void; ajuda?: string }) {
  const id = useId()
  const todas = opcoes.some((opcao) => opcao.valor === valor) ? opcoes : [{ valor, rotulo: valor === '' ? 'Nenhuma' : valor }, ...opcoes]
  return (
    <label className="lb-field" htmlFor={id}>
      <span className="lb-label">{rotulo}</span>
      <select id={id} className="lb-input" value={valor} onChange={(event) => onMudar(event.target.value)}>
        {todas.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      {ajuda !== undefined && <span className="lb-field__hint">{ajuda}</span>}
    </label>
  )
}

/** "O que é este item?": os 8 tipos, um grupo de rádio (setas andam, Espaço escolhe). */
export function EscolhaDoTipo({ tipo, onEscolher }: { tipo: TipoDoItem | undefined; onEscolher: (tipo: TipoDoItem) => void }) {
  const grupoRef = useRef<HTMLDivElement>(null)
  const tecla = (event: KeyboardEvent<HTMLDivElement>) => {
    const passo = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (passo === 0) return
    event.preventDefault()
    const atual = tipo === undefined ? -1 : TIPOS_DO_ITEM.indexOf(tipo)
    const proximo = TIPOS_DO_ITEM[(atual + passo + TIPOS_DO_ITEM.length) % TIPOS_DO_ITEM.length]
    onEscolher(proximo)
    requestAnimationFrame(() => grupoRef.current?.querySelector<HTMLElement>(`[data-tipo="${proximo}"]`)?.focus())
  }
  return (
    <Secao titulo="O que é este item?" sub={tipo === undefined ? 'Escolha um tipo para ver os campos.' : 'O tipo decide os campos. Trocar de tipo esconde o que não serve, sem apagar.'}>
      <div ref={grupoRef} className="lb-edi-tipos" role="radiogroup" aria-label="Tipo do item" onKeyDown={tecla}>
        {TIPOS_DO_ITEM.map((opcao) => (
          <button
            key={opcao}
            type="button"
            role="radio"
            data-tipo={opcao}
            className="lb-edi-tipo"
            aria-checked={tipo === opcao}
            tabIndex={tipo === opcao || (tipo === undefined && opcao === 'corpo') ? 0 : -1}
            onClick={() => onEscolher(opcao)}
          >
            <span className="lb-edi-tipo__nome">{ROTULO_DO_TIPO[opcao]}</span>
            <span className="lb-edi-tipo__ex">{EXEMPLO_DO_TIPO[opcao]}</span>
          </button>
        ))}
      </div>
    </Secao>
  )
}

/** O ataque (Corpo a corpo, De fogo, o tiro da Híbrida, Arremesso): dano, soma, ação, alvos e alcance, uma vez. */
export function CamposDoAtaque({ tipo, ataque, atributos, onMudar }: { tipo: TipoDoItem; ataque: AtaqueDoItem; atributos: readonly { valor: string; rotulo: string }[]; onMudar: (ataque: AtaqueDoItem) => void }) {
  const titulo = tipo === 'arremesso' ? 'Como é jogado' : tipo === 'hibrida' ? 'Como atira' : tipo === 'fogo' ? 'Como atira' : 'Como ataca'
  const sub = tipo === 'hibrida' ? 'O tiro da híbrida. O golpe fica à parte, logo abaixo.' : 'Dano, ação, alvos e alcance ficam só aqui, uma vez.'
  const forma = alcanceLido(ataque.alcance)
  return (
    <Secao titulo={titulo} sub={sub}>
      <div className="lb-edi-grade">
        <CampoInteiro rotulo="Dano" valor={ataque.dano} minimo={0} maximo={NUMERO_DO_ITEM_MAX} onChange={(dano) => onMudar({ ...ataque, dano })} />
        <CampoEscolha rotulo="Soma no ataque" valor={ataque.soma} opcoes={[{ valor: '', rotulo: 'Nada' }, ...atributos]} onMudar={(soma) => onMudar({ ...ataque, soma })} />
        <CampoEscolha rotulo="Ação" valor={ataque.acao} opcoes={comoOpcoes(ACOES_DO_ITEM)} onMudar={(acao) => onMudar({ ...ataque, acao })} />
        <CampoInteiro rotulo="Alvos" valor={ataque.alvos} minimo={1} maximo={ALVOS_MAX} onChange={(alvos) => onMudar({ ...ataque, alvos })} />
      </div>
      {/* Migração das habilidades, etapa Armas: as duas regras que liga e desliga, cada uma com o seu número. */}
      <div className="lb-edi-grade">
        <Marcar
          rotulo="Usos por combate: acabou, a arma não ataca até a próxima batalha"
          marcado={ataque.usosPorCombate !== undefined}
          onChange={(liga) => {
            const { usosPorCombate: _antes, ...sem } = ataque
            onMudar(liga ? { ...sem, usosPorCombate: USOS_DE_PARTIDA } : sem)
          }}
        />
        {ataque.usosPorCombate !== undefined && <CampoInteiro rotulo="Usos" valor={ataque.usosPorCombate} minimo={1} maximo={USOS_POR_COMBATE_MAX} onChange={(usosPorCombate) => onMudar({ ...ataque, usosPorCombate })} />}
        <Marcar
          rotulo="Golpe furtivo: com Surpresa, o dano multiplica (depois do ×1,5 da Surpresa)"
          marcado={ataque.furtivo !== undefined}
          onChange={(liga) => {
            const { furtivo: _antes, ...sem } = ataque
            onMudar(liga ? { ...sem, furtivo: FURTIVO_DE_PARTIDA } : sem)
          }}
        />
        {ataque.furtivo !== undefined && <CampoInteiro rotulo="Multiplica por" valor={ataque.furtivo} minimo={FURTIVO_MIN} maximo={FURTIVO_MAX} onChange={(furtivo) => onMudar({ ...ataque, furtivo })} />}
        {/* Migração das habilidades (rodada 3): o golpe sem dano deixa o alvo reagir (a esquiva evita o "Ao acertar"). */}
        <Marcar
          rotulo="O alvo reage mesmo sem dano: quem se esquiva não leva o Ao acertar"
          marcado={ataque.reageSemDano === true}
          onChange={(liga) => {
            const { reageSemDano: _antes, ...sem } = ataque
            onMudar(liga ? { ...sem, reageSemDano: true } : sem)
          }}
        />
      </div>
      <CampoDoAlcance
        valor={forma}
        torto={forma === null && ataque.alcance !== undefined}
        cor="azul"
        onChange={(nova) => {
          const { alcance: _antes, ...sem } = ataque
          onMudar(nova === null ? sem : { ...sem, alcance: alcanceGuardado(nova) })
        }}
      />
    </Secao>
  )
}

const OPCOES_DO_TEMPO = TEMPOS_DA_RECARGA.map((tempo) => ({ valor: String(tempo.rodadas), rotulo: tempo.rotulo }))

function rodadasDoTexto(texto: string): 0 | 1 | 2 {
  return texto === '1' ? 1 : texto === '2' ? 2 : 0
}

/** Quanto custa ter o próximo na mão: a ação da recarga e o tempo. */
export function CamposDaRecarga({ recarga, ajudaDoTempo, onMudar }: { recarga: { acao: string; rodadas: 0 | 1 | 2 } | undefined; ajudaDoTempo: string; onMudar: (recarga: { acao: string; rodadas: 0 | 1 | 2 }) => void }) {
  const atual = recarga ?? { acao: 'Ação Simples', rodadas: 0 }
  return (
    <>
      <CampoEscolha rotulo="Tipo de recarga" valor={atual.acao} opcoes={comoOpcoes(ACOES_DA_RECARGA)} onMudar={(acao) => onMudar({ ...atual, acao })} ajuda="A ação que a recarga gasta na batalha." />
      <CampoEscolha rotulo="Tempo de recarga" valor={String(atual.rodadas)} opcoes={OPCOES_DO_TEMPO} onMudar={(texto) => onMudar({ ...atual, rodadas: rodadasDoTexto(texto) })} ajuda={ajudaDoTempo} />
    </>
  )
}

/** Os "Confira" da conversão: o que não virou campo com certeza, com os números lado a lado. O mestre apaga ao conferir. */
export function PainelConfira({ lista, onConferido }: { lista: readonly ConfiraDoItem[]; onConferido: (indice: number) => void }) {
  return (
    <section className="lb-edi-confira" aria-label="Confira">
      <h3 className="lb-edi-confira__tit">Confira</h3>
      <ul>
        {lista.map((aviso, indice) => (
          <li key={`${aviso.texto}-${indice}`}>
            <span>
              {aviso.texto}
              {(aviso.antes !== undefined || aviso.depois !== undefined) && (
                <span className="lb-edi-confira__nums">
                  {aviso.antes !== undefined && <span>Antes: {aviso.antes}</span>}
                  {aviso.depois !== undefined && <span>Agora: {aviso.depois}</span>}
                </span>
              )}
            </span>
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => onConferido(indice)}>
              Conferido
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
