/** AS PEÇAS PEQUENAS das telas de pinos: os traços, o pino pintado em miniatura e os botões que o cartão, Mais escolhas e a lista dividem. */
import { memo, useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { imagemDoPino, nitidez, quandoFotoChegar, type CaraDoPino } from '../../pixi/pinos/imagens'
import { FORMAS } from '../../regras/pinos/formas'
import { ICONES } from '../../regras/pinos/icones'
import { corDaPeca, fotoDaCabeca } from '../../regras/pinos/vista'
import type { Pin } from '../../types/map'
import { TRACOS, type NomeDoTraco } from './tracos'
import './pinos.css'

export const Traco = ({ nome }: { nome: NomeDoTraco }) => (
  <svg className="pn-ic" viewBox="0 0 24 24" aria-hidden="true">
    <path d={TRACOS[nome]} />
  </svg>
)

/** Um dos ícones que vão na cabeça do pino, na cor do texto. */
export function Glifo({ id }: { id: string }) {
  const icone = ICONES[id]
  if (icone === undefined) return null
  return (
    <svg className="pn-glifo" viewBox="0 0 24 24" aria-hidden="true">
      {icone.t?.map(([d, grossura]) => <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth={grossura} strokeLinecap="round" strokeLinejoin="round" />)}
      {icone.c?.map((d) => <path key={d} d={d} fill="currentColor" />)}
      {icone.v?.map((d) => <path key={d} d={d} className="pn-glifo__vao" />)}
      {icone.c2?.map((d) => <path key={d} d={d} fill="currentColor" />)}
    </svg>
  )
}

/** A cara do pino para a miniatura; `null` = pino de antes. */
export function caraDe(pin: Pick<Pin, 'estilo' | 'cor' | 'image'>): CaraDoPino | null {
  if (pin.estilo === undefined) return null
  const { forma, material, icone } = pin.estilo
  return { forma, material, icone, cor: corDaPeca(pin), foto: fotoDaCabeca(pin) }
}

/** O pino pintado, do mesmo desenho do mapa. */
export const MiniDoPino = memo(function MiniDoPino({ forma, material, icone, cor, foto, lado, margem = 2, className = '' }: CaraDoPino & { lado: number; margem?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const pintar = (): void => {
      const tela = ref.current
      const ctx = tela?.getContext('2d') ?? null
      if (tela === null || ctx === null) return
      const [dpr, [x, y, w, h]] = [nitidez(), FORMAS[forma].cabe]
      const e = (lado - margem * 2) / Math.max(w, h)
      const pintura = imagemDoPino({ forma, material, icone, cor, foto }, e)
      ctx.clearRect(0, 0, tela.width, tela.height)
      ctx.drawImage(pintura.tela, (lado / 2 + (pintura.x - x - w / 2) * e) * dpr, (lado / 2 + (pintura.y - y - h / 2) * e) * dpr, pintura.w * e * dpr, pintura.h * e * dpr)
    }
    pintar()
    return foto === null ? undefined : quandoFotoChegar(pintar)
  }, [forma, material, icone, cor, foto, lado, margem])
  const px = Math.round(lado * nitidez())
  return <canvas ref={ref} width={px} height={px} className={`pn-mini ${className}`} style={{ width: lado, height: lado }} aria-hidden="true" />
})

type Botao = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'>

export const BotaoDeTraco = ({ nome, traco, mini = false, tinta = false, className = '', ...resto }: Botao & { nome: string; traco: NomeDoTraco; mini?: boolean; tinta?: boolean }) => (
  <button type="button" className={`pn-bt-ic${mini ? ' pn-bt-ic--mini' : ''}${tinta ? ' pn-bt-ic--tinta' : ''} ${className}`} aria-label={nome} title={nome} {...resto}>
    <Traco nome={traco} />
  </button>
)

export const BotaoDePino = ({ traco, mini = false, children, ...resto }: Botao & { traco?: NomeDoTraco; mini?: boolean }) => (
  <button type="button" className={`pn-gr-bt${mini ? ' pn-gr-bt--mini' : ''}`} {...resto}>
    {traco !== undefined && <Traco nome={traco} />}
    {children}
  </button>
)

export function Liga({ rotulo, ligada, aoMudar, ajuda }: { rotulo: string; ligada: boolean; aoMudar: (ligada: boolean) => void; ajuda?: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligada} className="pn-gr-liga" onClick={() => aoMudar(!ligada)}>
      <span>{rotulo}</span>
      <span className="pn-gr-liga__trilho" />
      {ajuda !== undefined && <span className="pn-gr-liga__ajuda">{ajuda}</span>}
    </button>
  )
}

export function Escolha<T extends string>({ nome, opcoes, valor, aoMudar }: { nome: string; opcoes: readonly (readonly [T, string])[]; valor: T; aoMudar: (valor: T) => void }) {
  return (
    <div className="pn-gr-seg" role="radiogroup" aria-label={nome}>
      {opcoes.map(([id, rotulo]) => (
        <button key={id} type="button" role="radio" aria-checked={valor === id} className="pn-gr-seg__op" onClick={() => aoMudar(id)}>
          {rotulo}
        </button>
      ))}
    </div>
  )
}

/** Uma palavra que se troca: parece texto sublinhado, abre como lista. */
export function Palavra({ nome, opcoes, valor, aoMudar }: { nome: string; opcoes: readonly (readonly [string, string])[]; valor: string; aoMudar: (valor: string) => void }) {
  return (
    <select className="pn-palavra" aria-label={nome} value={valor} onChange={(e) => aoMudar(e.target.value)}>
      {opcoes.map(([id, rotulo]) => (
        <option key={id} value={id}>
          {rotulo}
        </option>
      ))}
    </select>
  )
}

export function Bloco({ nome, children }: { nome?: string; children: ReactNode }) {
  return (
    <section className="pn-bloco">
      {nome !== undefined && <h3 className="pn-bloco__nome">{nome}</h3>}
      {children}
    </section>
  )
}
