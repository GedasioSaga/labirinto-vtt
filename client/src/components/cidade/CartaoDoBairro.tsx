import { useEffect, useRef, useState } from 'react'
import { TETO_DO_NOME } from '../../regras/cidade/gestos'
import { BAIRRO, MODELO, MODELOS, N, PALETAS } from '../../regras/cidade/modelos'
import { fazerNaCidade, outraSemente } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { BairroDoMapa, EscolhasDoBairro, PaletaDoBairro } from '../../types/mapa/cidade'
import { Toggle } from '../Toggle'
import './cidade.css'

/**
 * O CARTÃO DO BAIRRO (P30): sem nada escolhido, o que o próximo bairro vai ter; com um bairro, as escolhas dele; com uma
 * casa, só a casa. Cada mudança refaz o bairro na hora, e o arrasto de uma régua é um passo só do desfazer.
 */

/** A conta de 300 casas leva mais que um quadro: o arrasto pede uma a cada pausa da mão, e não a cada pixel. */
const ENSAIO_MS = 70
/** Setas seguidas do teclado contam como um arrasto até esta pausa. */
const PAUSA_DO_TECLADO_MS = 800

interface ReguaDaEscolha {
  readonly id: string
  readonly rotulo: string
  readonly menos: string
  readonly mais: string
  readonly valor: number
  readonly aoMudar: (valor: number, juntar: string) => void
}

let arrastos = 0

function Regua({ id, rotulo, menos, mais, valor, aoMudar }: ReguaDaEscolha) {
  /** O valor da mão, enquanto o bairro refeito não chega. */
  const [daMao, setDaMao] = useState<number | null>(null)
  const segurando = useRef(false)
  const ultima = useRef(0)
  const espera = useRef<{ readonly relogio: ReturnType<typeof setTimeout>; readonly mandar: () => void } | null>(null)
  useEffect(() => {
    if (!segurando.current) setDaMao(null)
  }, [valor])
  useEffect(() => () => {
    if (espera.current !== null) clearTimeout(espera.current.relogio)
  }, [])

  function mudar(novo: number): void {
    const agora = performance.now()
    if (!segurando.current && agora - ultima.current > PAUSA_DO_TECLADO_MS) arrastos += 1
    ultima.current = agora
    setDaMao(novo)
    if (espera.current !== null) clearTimeout(espera.current.relogio)
    const juntar = `${id}-${arrastos}`
    const mandar = (): void => {
      espera.current = null
      aoMudar(novo, juntar)
    }
    espera.current = { relogio: setTimeout(mandar, ENSAIO_MS), mandar }
  }

  /** Soltou: o último valor vale já, sem a espera. */
  function soltar(): void {
    segurando.current = false
    if (espera.current === null) return
    clearTimeout(espera.current.relogio)
    espera.current.mandar()
  }

  const mostra = daMao ?? valor
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={mostra}
        aria-valuetext={`${Math.round(mostra * 100)}% ${mais.toLowerCase()}`}
        onPointerDown={() => {
          segurando.current = true
          arrastos += 1
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onChange={(evento) => mudar(evento.target.valueAsNumber)}
      />
      <div className="lb-cidade-pontas" aria-hidden="true">
        <span>{menos}</span>
        <span>{mais}</span>
      </div>
    </div>
  )
}

function CorDosTelhados({ valor, aoMudar }: { readonly valor: PaletaDoBairro; readonly aoMudar: (paleta: PaletaDoBairro) => void }) {
  return (
    <div className="lb-field">
      <span className="lb-label" id="lb-cidade-cor">Cor dos telhados</span>
      <div className="lb-seg lb-cidade-cores" role="radiogroup" aria-labelledby="lb-cidade-cor">
        {PALETAS.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={valor === p.id} className="lb-seg__option lb-cidade-cor" onClick={() => aoMudar(p.id)}>
            <span className="lb-cidade-cor__tons" aria-hidden="true">
              {p.tons.slice(0, 4).map(([, cor], i) => <span key={i} style={{ background: cor }} />)}
            </span>
            {p.nome}
          </button>
        ))}
      </div>
    </div>
  )
}

function Escolhas({ chave, valor, paleta, aoMudar, aoTrocarACor }: {
  /** Outro bairro escolhido: as réguas começam de novo, com os valores dele. */
  readonly chave: string
  readonly valor: EscolhasDoBairro
  readonly paleta: PaletaDoBairro
  readonly aoMudar: (muda: Partial<EscolhasDoBairro>, juntar?: string) => void
  readonly aoTrocarACor: (paleta: PaletaDoBairro) => void
}) {
  return (
    <>
      <CorDosTelhados valor={paleta} aoMudar={aoTrocarACor} />
      <Regua key={`aperto-${chave}`} id="lb-cidade-distancia" rotulo="Distância" menos="Espaçado" mais="Apertado" valor={valor.aperto} aoMudar={(aperto, juntar) => aoMudar({ aperto }, juntar)} />
      <Regua key={`torto-${chave}`} id="lb-cidade-tracado" rotulo="Traçado" menos="Reto" mais="Torto" valor={valor.torto} aoMudar={(torto, juntar) => aoMudar({ torto }, juntar)} />
      <Regua key={`tamanho-${chave}`} id="lb-cidade-tamanho" rotulo="Tamanho das casas" menos="Pequenas" mais="Grandes" valor={valor.tamanho} aoMudar={(tamanho, juntar) => aoMudar({ tamanho }, juntar)} />
      <div className="lb-field">
        <Toggle label="Becos" checked={valor.becos} describedBy="lb-cidade-becos-dica" onChange={(becos) => aoMudar({ becos })} />
        <p className="lb-field__hint" id="lb-cidade-becos-dica">Caminhos de terra pelo meio do quarteirão</p>
      </div>
      <div className="lb-field">
        <Toggle label="Pátio" checked={valor.patio} describedBy="lb-cidade-patio-dica" onChange={(patio) => aoMudar({ patio })} />
        <p className="lb-field__hint" id="lb-cidade-patio-dica">Largo calçado onde sobra espaço; sem ele, vira pomar</p>
      </div>
    </>
  )
}

function BairroEscolhido({ bairro, casas }: { readonly bairro: BairroDoMapa; readonly casas: number }) {
  const nomearBairro = useMapStore((s) => s.nomearBairro)
  const vazios = bairro.vazios.length
  return (
    <>
      <h2 className="lb-eyebrow">Bairro escolhido</h2>
      <p className="lb-field__hint">{casas === 1 ? '1 casa' : `${casas.toLocaleString('pt-BR')} casas`}</p>
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-cidade-nome">Nome (só você vê)</label>
        <input id="lb-cidade-nome" className="lb-input" type="text" maxLength={TETO_DO_NOME} value={bairro.nome ?? ''} placeholder="Bairro do porto" onChange={(evento) => nomearBairro(bairro.id, evento.target.value, `nome-do-bairro-${bairro.id}`)} />
      </div>
      <Escolhas
        chave={String(bairro.id)}
        valor={bairro.escolhas}
        paleta={bairro.paleta}
        aoMudar={(muda, juntar) => fazerNaCidade({ tipo: 'escolhas', bairro: bairro.id, muda }, juntar === undefined ? undefined : { juntar })}
        aoTrocarACor={(paleta) => fazerNaCidade({ tipo: 'paleta', bairro: bairro.id, paleta })}
      />
      <div className="lb-cidade-acoes">
        <button type="button" className="lb-btn lb-btn--primary" onClick={() => fazerNaCidade({ tipo: 'sortear', bairro: bairro.id, semente: outraSemente() })}>Sorteio novo</button>
        <button type="button" className="lb-btn" disabled={vazios === 0} onClick={() => fazerNaCidade({ tipo: 'encher', bairro: bairro.id })}>
          {vazios === 0 ? 'Nenhum lote vazio' : `Encher os vazios (${vazios})`}
        </button>
        <button type="button" className="lb-btn lb-btn--danger" onClick={() => fazerNaCidade({ tipo: 'apagarBairro', bairro: bairro.id })}>Apagar o bairro</button>
      </div>
    </>
  )
}

export function CartaoDoBairro() {
  const cidade = useMapStore((s) => s.map.cidade)
  const f = useFerramentaDoBairro()
  const { escolhido } = f
  const casa = escolhido?.tipo === 'casa' ? cidade?.casas.find((c) => c[N] === escolhido.n) : undefined
  const bairro = escolhido?.tipo === 'bairro' ? cidade?.bairros.find((b) => b.id === escolhido.id) : undefined
  return (
    <section className="lb-section" aria-label="Bairro" aria-busy={f.fazendo}>
      {casa !== undefined ? (
        <>
          <h2 className="lb-eyebrow">Casa</h2>
          <p className="lb-field__hint">{`${MODELOS[casa[MODELO]].join(' x ')} quadrados`}</p>
          <div className="lb-cidade-acoes">
            <button type="button" className="lb-btn" onClick={() => f.escolher({ tipo: 'bairro', id: casa[BAIRRO] })}>Mexer no bairro dela</button>
            <button type="button" className="lb-btn lb-btn--danger" onClick={() => fazerNaCidade({ tipo: 'apagarCasas', casas: [casa[N]] })}>Apagar a casa</button>
          </div>
        </>
      ) : bairro !== undefined ? (
        <BairroEscolhido bairro={bairro} casas={cidade?.casas.filter((c) => c[BAIRRO] === bairro.id).length ?? 0} />
      ) : (
        <>
          <h2 className="lb-eyebrow">Bairro novo</h2>
          <p className="lb-field__hint">Vale para o próximo que você contornar</p>
          <Escolhas chave="novo" valor={f.escolhas} paleta={f.paleta} aoMudar={f.setEscolhas} aoTrocarACor={f.setPaleta} />
        </>
      )}
      <p className="lb-field__hint lb-cidade-recado" role="status">{f.fazendo ? 'Fazendo as casas...' : f.recado}</p>
    </section>
  )
}
