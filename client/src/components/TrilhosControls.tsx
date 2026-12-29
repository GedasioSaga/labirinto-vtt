import { useState } from 'react'
import { mapaDoPiso } from '../lib/pisos'
import { linhaDoTrilho, curvasFechadas, raioPedido } from '../regras/ferrovia/linha'
import { linhasLigadas } from '../regras/ferrovia/malha'
import { raioPedidoNaLinha } from '../regras/ferrovia/raio'
import { BITOLA, BITOLA_DE_FABRICA, comprimentoDoDormente, TIPOS_DE_TRILHO } from '../regras/ferrovia/tabelas'
import { useFerramentaDosTrilhos, type ModoDosTrilhos, type TracoDosTrilhos } from '../stores/ferramentaDosTrilhos'
import { useMapStore } from '../stores/mapStore'
import { abrirAsCurvas, mudarTipoEBitola, type LinhaSemEspaco } from '../stores/mudarOsTrilhos'
import type { TipoDoTrilho, Trilho } from '../types/map'
import { EstacoesDaLinha } from './ferrovia/EstacoesDaLinha'
import { TremDaLinha } from './ferrovia/TremDaLinha'
import { Toggle } from './Toggle'
import './trilhos.css'

/**
 * Painel da ferramenta TRILHOS (28/12/2026): o que o arrasto faz, como nasce a próxima linha e a linha escolhida. O Tipo e a Bitola
 * aparecem num lugar só: com uma linha escolhida mudam ela, e a próxima nasce igual. A mesma ficha da linha aparece com o Selecionar.
 */

const MODOS: readonly { id: ModoDosTrilhos; nome: string }[] = [
  { id: 'desenhar', nome: 'Desenhar' },
  { id: 'ajustar', nome: 'Ajustar' },
  { id: 'apagar', nome: 'Apagar trecho' },
  { id: 'ponte', nome: 'Ponte' },
  { id: 'tunel', nome: 'Túnel' },
  { id: 'chao', nome: 'No chão' },
]

const TRACOS: readonly { id: TracoDosTrilhos; nome: string }[] = [
  { id: 'mao', nome: 'À mão' },
  { id: 'pontos', nome: 'Ponto a ponto' },
]

const NOME_DO_TIPO: Readonly<Record<TipoDoTrilho, string>> = { carga: 'Trem de carga', metro: 'Metrô', mina: 'Mina' }

function dicaDoModo(modo: ModoDosTrilhos, traco: TracoDosTrilhos, temEscolhida: boolean): string {
  switch (modo) {
    case 'desenhar':
      return traco === 'pontos'
        ? 'Clique cada ponto da linha. Numa linha que já existe, o primeiro clique a escolhe e o seguinte puxa um ramal dela. Duplo clique ou Enter termina; Backspace tira o último; Esc cancela.'
        : 'Arraste para traçar. Com Ctrl, o pedaço sai reto. Comece perto de uma linha para continuar dela ou abrir um desvio.'
    case 'ajustar':
      return temEscolhida
        ? 'Arraste uma bolinha para mudar a curva. Arraste o meio da linha para criar outra. Alt+clique tira. Pegue pela brita para mover tudo.'
        : 'Clique na linha que você quer ajustar.'
    case 'apagar':
      return 'Arraste ao longo da linha: o pedaço marcado sai. No meio, ela vira duas.'
    case 'ponte':
      return 'Arraste ao longo da linha: o pedaço marcado vira ponte.'
    case 'tunel':
      return 'Arraste ao longo da linha: o pedaço marcado entra no túnel e some para os jogadores.'
    case 'chao':
      return 'Arraste ao longo da linha: a ponte ou o túnel do pedaço marcado volta a ser trilho comum.'
  }
}

const numero = (v: number, casas = 1): string => v.toLocaleString('pt-BR', { maximumFractionDigits: casas })
const emCasas = (v: number): string => `${numero(v)} ${v <= 1 ? 'casa' : 'casas'}`

interface EscolhaProps<T extends string> {
  id: string
  rotulo: string
  opcoes: readonly { id: T; nome: string }[]
  valor: T
  emGrade?: boolean
  onChange: (valor: T) => void
}

function Escolha<T extends string>({ id, rotulo, opcoes, valor, emGrade, onChange }: EscolhaProps<T>) {
  return (
    <>
      <span className="lb-label" id={id}>
        {rotulo}
      </span>
      <div className={emGrade === true ? 'lb-seg lb-seg--grid' : 'lb-seg'} role="radiogroup" aria-labelledby={id}>
        {opcoes.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className="lb-seg__option" onClick={() => onChange(o.id)}>
            {o.nome}
          </button>
        ))}
      </div>
    </>
  )
}

export function Regua(props: { id: string; rotulo: string; valor: number; min: number; max: number; passo: number; texto: string; onChange: (valor: number) => void }) {
  const { id, rotulo, texto } = props
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num lb-trilhos-medida">{texto}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={props.min}
        max={props.max}
        step={props.passo}
        value={props.valor}
        aria-valuetext={texto}
        onChange={(event) => props.onChange(Number(event.target.value))}
      />
    </div>
  )
}

const DORMENTES_DA_AMOSTRA: Readonly<Record<TipoDoTrilho, readonly number[]>> = { carga: [5, 13, 21, 29, 37], metro: [5, 13, 21, 29, 37], mina: [7, 19, 31] }
/** Altura da amostra por casa: a bitola de fábrica da carga enche os 26 px. */
const PX_POR_CASA_NA_AMOSTRA = 11

/** Um palmo da linha vista de cima, na bitola de fábrica do tipo. */
function Amostra({ tipo, bitola }: { tipo: TipoDoTrilho; bitola: number }) {
  const meio = 13
  const aco = (bitola / 2) * PX_POR_CASA_NA_AMOSTRA
  const dormente = Math.min(24, comprimentoDoDormente(bitola) * PX_POR_CASA_NA_AMOSTRA)
  return (
    <svg className="lb-trilhos-amostra" data-tipo={tipo} viewBox="0 0 44 26" aria-hidden="true">
      {tipo !== 'mina' && <rect className="lb-trilhos-amostra__leito" x="0" y="0" width="44" height="26" rx="3" />}
      {DORMENTES_DA_AMOSTRA[tipo].map((x) => (
        <rect key={x} className="lb-trilhos-amostra__dormente" x={x - 1.7} y={meio - dormente / 2} width="3.4" height={dormente} rx="0.8" />
      ))}
      <rect className="lb-trilhos-amostra__aco" x="0" y={meio - aco - 0.9} width="44" height="1.8" />
      <rect className="lb-trilhos-amostra__aco" x="0" y={meio + aco - 0.9} width="44" height="1.8" />
    </svg>
  )
}

function TipoEBitola({ tipo, bitola, aoTrocarTipo, aoTrocarBitola }: { tipo: TipoDoTrilho; bitola: number; aoTrocarTipo: (tipo: TipoDoTrilho) => void; aoTrocarBitola: (bitola: number) => void }) {
  return (
    <>
      <div className="lb-field">
        <span className="lb-label" id="lb-trilhos-tipo">
          Tipo
        </span>
        <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby="lb-trilhos-tipo">
          {TIPOS_DE_TRILHO.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={tipo === t} className="lb-seg__option lb-trilhos-tipo" onClick={() => aoTrocarTipo(t)}>
              <Amostra tipo={t} bitola={BITOLA_DE_FABRICA[t]} />
              {NOME_DO_TIPO[t]}
            </button>
          ))}
        </div>
      </div>
      <Regua id="lb-trilhos-bitola" rotulo="Bitola (entre os dois trilhos)" valor={bitola} min={BITOLA.minima} max={BITOLA.maxima} passo={BITOLA.passo} texto={emCasas(bitola)} onChange={aoTrocarBitola} />
    </>
  )
}

/** A curva que o trem não faz: diz quanto falta e conserta num clique. */
function AvisoDaCurva({ trilho }: { trilho: Trilho }) {
  const map = useMapStore((s) => s.map)
  const [semEspaco, setSemEspaco] = useState<LinhaSemEspaco | null>(null)
  const pedido = raioPedidoNaLinha(map, trilho)
  const fechadas = curvasFechadas(linhaDoTrilho(trilho, map.grid), pedido, map.grid)
  if (fechadas.length === 0) return null
  const menor = Math.min(...fechadas.map((c) => c.raio))
  const temTrem = pedido !== raioPedido(trilho.bitola)
  const naoAbre = semEspaco !== null && semEspaco.pontos === trilho.pontos && semEspaco.raio === pedido
  return (
    <div className="lb-field" role="status">
      <p className="lb-trilhos-aviso">
        {fechadas.length === 1 ? 'Uma curva fechada demais' : `${fechadas.length} curvas fechadas demais`} para {temTrem ? 'o trem desta linha' : 'esta bitola'}, em vermelho no mapa. O raio é de {emCasas(menor)}; o{' '}
        {temTrem ? 'maior vagão' : 'trem'} pede {numero(pedido)}.
      </p>
      {naoAbre ? (
        <p className="lb-field__hint">
          {fechadas.length === 1 ? 'Esta curva não abre' : 'Estas curvas não abrem'} sem desmanchar a linha. Puxe as bolinhas para dar espaço, ou diminua a bitola.
        </p>
      ) : (
        <button type="button" className="lb-btn" onClick={() => setSemEspaco(abrirAsCurvas(trilho))}>
          Abrir as curvas
        </button>
      )}
    </div>
  )
}

/** Só linhas do mesmo tipo e da mesma bitola se ligam: aqui o mestre diz se as ligadas a esta mudam com ela. */
function LinhasLigadas({ quantas }: { quantas: number }) {
  const { mudarAsLigadas, setMudarAsLigadas } = useFerramentaDosTrilhos()
  const aoMudar = quantas === 1 ? 'a linha ligada se solta' : `as ${quantas} linhas ligadas se soltam`
  return (
    <div className="lb-field">
      <Toggle label={quantas === 1 ? 'Mudar também a linha ligada' : `Mudar também as ${quantas} linhas ligadas`} checked={mudarAsLigadas} describedBy="lb-trilhos-ligadas-dica" onChange={setMudarAsLigadas} />
      <p className="lb-field__hint" id="lb-trilhos-ligadas-dica">
        {mudarAsLigadas ? 'O tipo e a bitola mudam em todas de uma vez, e elas seguem ligadas.' : `Ao mudar o tipo ou a bitola, ${aoMudar} desta.`}
      </p>
    </div>
  )
}

/** A ficha de uma linha: com a ferramenta Trilhos ou com o Selecionar. */
export function TrilhoEscolhido({ trilho }: { trilho: Trilho }) {
  const { grid, scale, trilhos = [] } = useMapStore((s) => s.map)
  const mudarTrilho = useMapStore((s) => s.mudarTrilho)
  const ferramentaNaMao = useMapStore((s) => s.activeTool === 'trilhos')
  const setActiveTool = useMapStore((s) => s.setActiveTool)
  const f = useFerramentaDosTrilhos()
  const casas = linhaDoTrilho(trilho, grid).total / grid
  const ligadas = linhasLigadas(trilhos, trilho.id, grid).size
  return (
    <section className="lb-section" aria-label="Trilho escolhido">
      <h2 className="lb-eyebrow">Linha escolhida</h2>
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-trilhos-nome">
          Nome (só você vê)
        </label>
        <input id="lb-trilhos-nome" className="lb-input" type="text" maxLength={60} value={trilho.nome ?? ''} placeholder="Linha do porto" onChange={(event) => mudarTrilho(trilho.id, { nome: event.target.value }, 'nome')} />
      </div>
      <TipoEBitola
        tipo={trilho.tipo}
        bitola={trilho.bitola}
        aoTrocarTipo={(tipo) => mudarTipoEBitola(trilho, { tipo })}
        aoTrocarBitola={(bitola) => mudarTipoEBitola(trilho, { bitola }, 'bitola')}
      />
      {ligadas > 0 && <LinhasLigadas quantas={ligadas} />}
      <div className="lb-section__row">
        <span className="lb-label">Comprimento</span>
        <span className="lb-num">
          {numero(casas, 0)} casas ({numero(casas * scale.unitsPerCell, 0)} {scale.unit})
        </span>
      </div>
      <AvisoDaCurva trilho={trilho} />
      <TremDaLinha trilho={trilho} />
      <EstacoesDaLinha trilho={trilho} />
      <Toggle label="Oculto para jogadores" checked={trilho.secret === true} onChange={(oculto) => mudarTrilho(trilho.id, { secret: oculto ? true : undefined })} />
      {ferramentaNaMao ? (
        <button type="button" className="lb-btn" onClick={() => f.escolher(null)}>
          Soltar a linha
        </button>
      ) : (
        <button
          type="button"
          className="lb-btn"
          onClick={() => {
            setActiveTool('trilhos')
            f.setModo('ajustar')
            f.escolher(trilho)
          }}
        >
          Ajustar os pontos
        </button>
      )}
    </section>
  )
}

/** O painel inteiro da ferramenta. */
export function TrilhosControls() {
  const f = useFerramentaDosTrilhos()
  const escolhido = useMapStore((s) => (f.escolhido === null ? undefined : mapaDoPiso(s.map, s.pisoAtivo).trilhos?.find((t) => t.id === f.escolhido)))
  return (
    <>
      <section className="lb-section" aria-label="Trilhos">
        <div className="lb-field">
          <Escolha id="lb-trilhos-modo" rotulo="O que o arrasto faz" opcoes={MODOS} valor={f.modo} emGrade onChange={f.setModo} />
          <p className="lb-field__hint">{dicaDoModo(f.modo, f.traco, escolhido !== undefined)}</p>
        </div>
        {f.modo === 'desenhar' && (
          <>
            <div className="lb-field">
              <Escolha id="lb-trilhos-traco" rotulo="Traço" opcoes={TRACOS} valor={f.traco} onChange={f.setTraco} />
            </div>
            {f.traco === 'mao' && <Regua id="lb-trilhos-suave" rotulo="Curva suave" valor={f.suavidade} min={0} max={100} passo={5} texto={`${f.suavidade}%`} onChange={f.setSuavidade} />}
            {escolhido === undefined && <TipoEBitola tipo={f.tipo} bitola={f.bitola} aoTrocarTipo={f.setTipo} aoTrocarBitola={f.setBitola} />}
            <div className="lb-field">
              <Toggle label="Ponte sozinha" checked={f.ponteSozinha} describedBy="lb-trilhos-ponte-dica" onChange={f.setPonteSozinha} />
              <p className="lb-field__hint" id="lb-trilhos-ponte-dica">
                {f.ponteSozinha
                  ? 'Sobre água e abismo a linha nasce em ponte. Sobre os que estão ocultos, não: a ponte entregaria o segredo.'
                  : 'A linha nasce toda no chão. Use Ponte para marcar onde ela sobe.'}
              </p>
            </div>
          </>
        )}
      </section>
      {escolhido !== undefined && <TrilhoEscolhido trilho={escolhido} />}
    </>
  )
}
