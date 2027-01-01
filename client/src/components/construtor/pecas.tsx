/** AS PEÇAS DO CONSTRUTOR que o programa ainda não tinha: o ícone, o quadro com a miniatura pintada, o contador, a paleta. O resto (régua, chave, escolha) é o de sempre. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { Ponto } from '../../regras/cidade/contas'
import { AREAS, ESTILOS, ZONAS, type Opcao } from '../../regras/construtor/catalogo'
import type { EstiloDaCasa, TipoDeZona } from '../../regras/construtor/tipos'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import type { OQueNasce } from '../../stores/construtor/maoDoConstrutor'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'

export const TRACOS = {
  selecionar: 'M5 3l13 9-6 1.2L9.4 19z',
  ruas: 'M8 21 10.5 3M16 21 13.5 3M12 5v2M12 11v2M12 17v2',
  zonas: 'M4 9l8-5 8 5v11H4zM4 9h16M12 9v11',
  predios: 'M4 20V11l5-4 5 4v9M14 20V5h6v15M3 20h18M8 20v-4h2v4M17 9v.1M17 13v.1',
  agua: 'M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0',
  torre: 'M7 21V9M17 21V9M5 9V4h3v2h2.5V4h3v2H16V4h3v5zM10.5 21v-5h3v5',
  portao: 'M4 21V7l8-4 8 4v14M8 21v-7a4 4 0 0 1 8 0v7M12 10v11',
  canhao: 'M4 15 16 7.5l2.5 4L7 18.5zM8 21a2.8 2.8 0 1 0 0-5.6A2.8 2.8 0 0 0 8 21zM19.5 6.5l1.5-1',
  alarga: 'M12 4v16M8 12H3M5.5 9.5 3 12l2.5 2.5M16 12h5M18.5 9.5 21 12l-2.5 2.5',
  estreita: 'M12 4v16M3 12h5M5.5 9.5 8 12l-2.5 2.5M21 12h-5M18.5 9.5 16 12l2.5 2.5',
  verde: 'M12 21v-7M12 14c-4 0-6.5-2.2-6.5-5.3S8 3 12 3s6.5 2.6 6.5 5.7S16 14 12 14zM12 11l2.5-2.5',
  chao: 'M3 15.5 12 11l9 4.5-9 4.5zM7.5 8.5 12 3.5l4.5 5M12 3.5V11M9.5 15.5h.1M13.5 16.5h.1',
  apagar: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5',
  gente: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 11a2.7 2.7 0 1 0-1.2-5.1M17 14.2c2.4.4 4 2.5 4 5.8',
  vistas: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
  mais: 'M5 12h14M12 5v14',
  menos: 'M5 12h14',
  fechar: 'M6 6l12 12M18 6 6 18',
  certo: 'M5 12.5 10 17.5 19.5 7',
  tranca: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  destranca: 'M6 11h12v9H6zM8.5 11V7.5A3.5 3.5 0 0 1 15 6',
  girar: 'M19 12a7 7 0 1 1-2.2-5.1M19.5 3.5V8H15',
  copiar: 'M8 8h11v12H8zM5 16V4h11',
  mover: 'M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5',
  refaz: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
  mao: 'M4 16c3-9 6 3 9-4s4-7 7-7',
  curva: 'M4 18C5 9 12 6 20 6M4 18v.1M20 6v.1M10.5 9v.1',
  reta: 'M5 19 19 5',
  grade: 'M4 4h16v16H4zM4 12h16M12 4v16',
  circulo: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  pincel: 'M14.5 4.5 19.5 9.5 11 18c-2 2-6 2.5-7 2.5 0-1 .5-5 2.5-7z',
  quarteirao: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM15 15h5v5h-5z',
  retangulo: 'M4 6h16v12H4z',
  poligono: 'M12 3.5 20.5 10 17 20H7L3.5 10z',
  laco: 'M12 5c5 0 8 2 8 5s-3 5-8 5c-2.5 0-4.5-.5-6-1.5M12 5c-5 0-8 2-8 5 0 1.5.7 2.7 2 3.5M6 13.5c-1.5 1-1.5 4 .5 6',
  dividir: 'M12 3v18M4 12h5M15 12h5M7 9l-3 3 3 3M17 9l3 3-3 3',
  juntar: 'M4 12h6M14 12h6M8 9l3 3-3 3M16 9l-3 3 3 3',
  desce: 'm5 9 7 7 7-7',
  cidade: 'M3 20h18M5 20V9l4-3 4 3v11M13 20v-8h6v8M8 20v-4h2v4M16 15v.1M9 11v.1',
} as const // as const: cada nome é um ícone que existe
export type NomeDoIcone = keyof typeof TRACOS
export const Icone = ({ nome }: { readonly nome: NomeDoIcone }) => (
  <svg className="lb-ctr-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={TRACOS[nome]} /></svg>
)

// ---------------------------------------------------------------- as miniaturas

/** Pintadas com os desenhos do próprio mapa: o quadro mostra a casa que vai nascer. */
const ARQUIVOS = import.meta.glob<string>('../../assets/construtor/*.webp', { eager: true, query: '?url', import: 'default' })
const MINIATURAS = new Map(Object.entries(ARQUIVOS).map(([caminho, url]) => [caminho.slice(caminho.lastIndexOf('/') + 1, -'.webp'.length), url]))
export const miniatura = (nome: string): string | null => MINIATURAS.get(nome) ?? null
/** O chão que fica vazio: capim com a beira tracejada. */
const CHAO_VAZIO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 116"><path fill="#7f8b5c" d="M0 0h184v116H0z"/><path fill="#76824f" d="M0 74q46-18 92 0t92 0v42H0z"/><path fill="none" stroke="#fff3da" stroke-width="4" stroke-dasharray="13 10" stroke-linejoin="round" d="M32 24h120v68H32z"/></svg>')}`

const PINTAS = [[24, 30, 7], [70, 18, 4], [118, 34, 6], [158, 22, 5], [44, 66, 5], [92, 60, 8], [140, 72, 6], [20, 98, 5], [76, 96, 6], [124, 102, 4], [166, 94, 7]]
/** Um pedaço de chão na cor do material, com umas pintas: no mapa quem o pinta é a textura dele. */
export const quadroDeChao = (cor: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 184 116"><path fill="${cor}" d="M0 0h184v116H0z"/><g fill="#1c130a" opacity=".16">${PINTAS.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.5}" ry="${r}"/>`).join('')}</g><path fill="#fff3da" opacity=".12" d="M0 40q46-20 92 0t92 0v26q-46 20-92 0t-92 0z"/></svg>`)}`

export interface OpcaoComQuadro<T extends string> {
  readonly id: T
  readonly nome: string
  readonly img: string | null
}
const TIPOS: readonly TipoDeZona[] = ['simples', 'densas', 'nobre', 'comercio', 'oficina', 'porto', 'templo', 'vazio']
/** O que pode nascer num bairro ou num quarteirão. */
export const oQueNasce = (estilo: EstiloDaCasa, comVazio = true): readonly OpcaoComQuadro<TipoDeZona>[] =>
  TIPOS.filter((id) => comVazio || id !== 'vazio').map((id) => ({ id, nome: ZONAS[id].nome, img: id === 'vazio' ? CHAO_VAZIO : miniatura(`zona-${id}-${estilo}`) }))
export const oQueSeDesenha = (estilo: EstiloDaCasa): readonly OpcaoComQuadro<OQueNasce>[] =>
  [...oQueNasce(estilo), { id: 'praca', nome: AREAS.praca.nome, img: miniatura('zona-praca') }, { id: 'plantacao', nome: AREAS.plantacao.nome, img: miniatura('zona-plantacao') }]

/** Botões com a miniatura pintada. */
export function Quadros<T extends string>({ rotulo, opcoes, valor, aoEscolher, pequenos = false }: {
  readonly rotulo: string
  readonly opcoes: readonly OpcaoComQuadro<T>[]
  readonly valor: T | null
  readonly aoEscolher: (valor: T) => void
  readonly pequenos?: boolean
}) {
  return (
    <GrupoDeEscolha
      rotulo={rotulo}
      className={`lb-ctr-quadros${pequenos ? ' lb-ctr-quadros--pequenos' : ''}`}
      opcaoClassName="lb-ctr-quadro"
      opcoes={opcoes.map(({ id, nome }) => ({ valor: id, nome }))}
      valor={valor}
      aoEscolher={aoEscolher}
      desenhar={(id) => {
        const opcao = opcoes.find((o) => o.id === id)
        return (
          <>
            {opcao?.img == null ? <span className="lb-ctr-quadro__nada" /> : <img src={opcao.img} alt="" draggable={false} width={98} height={62} />}
            <span>{opcao?.nome}</span>
          </>
        )
      }}
    />
  )
}

// ---------------------------------------------------------------- botões e campos

export function Botao({ ic, texto, titulo, ao, perigo = false, ligado, parado = false }: {
  readonly ic?: NomeDoIcone
  readonly texto: string
  readonly titulo?: string
  readonly ao: () => void
  readonly perigo?: boolean
  readonly ligado?: boolean
  readonly parado?: boolean
}) {
  return (
    <button type="button" className={`lb-ctr-bt${perigo ? ' lb-ctr-bt--perigo' : ''}`} title={titulo} aria-pressed={ligado} disabled={parado} onClick={ao}>
      {ic !== undefined && <Icone nome={ic} />}
      <span>{texto}</span>
    </button>
  )
}

export function Lista<T extends string>({ rotulo, opcoes, valor, aoEscolher, parado = false }: {
  readonly rotulo: string
  readonly opcoes: readonly Opcao<T>[]
  readonly valor: T
  readonly aoEscolher: (valor: T) => void
  readonly parado?: boolean
}) {
  const id = useId()
  return (
    <div className="lb-ctr-linha-de-campo">
      <label className="lb-label" htmlFor={id}>{rotulo}</label>
      <select id={id} className="lb-ctr-campo" value={valor} disabled={parado} onChange={(e) => {
        const nova = opcoes.find(([v]) => v === e.target.value)
        if (nova !== undefined) aoEscolher(nova[0])
      }}>
        {opcoes.map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
      </select>
    </div>
  )
}

const MAIOR_NOME = 40
/** O nome de qualquer coisa do mapa começa vazio, e só o que ele escrever aparece. Vale ao sair do campo ou no Enter. */
export function Nome({ rotulo, valor, aoMudar, maior = MAIOR_NOME, dica = 'Escreva, se quiser' }: { readonly rotulo: string; readonly valor: string; readonly aoMudar: (nome: string) => void; readonly maior?: number; readonly dica?: string }) {
  const id = useId()
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>{rotulo}</label>
      <input
        key={valor}
        id={id}
        type="text"
        className="lb-ctr-campo"
        defaultValue={valor}
        placeholder={dica}
        maxLength={maior}
        spellCheck={false}
        autoComplete="off"
        onBlur={(e) => {
          const novo = e.target.value.trim()
          if (novo !== valor) aoMudar(novo)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </div>
  )
}

export function Contador({ rotulo, valor, limites: [min, max], aoMudar, parado = false, dizer = String }: { readonly rotulo: string; readonly valor: number; readonly limites: Ponto; readonly aoMudar: (valor: number) => void; readonly parado?: boolean; readonly dizer?: (valor: number) => string }) {
  return (
    <div className="lb-ctr-linha-de-campo">
      <span className="lb-label">{rotulo}</span>
      <div className="lb-ctr-contador" role="group" aria-label={rotulo}>
        <button type="button" aria-label={`${rotulo}: menos`} disabled={parado || valor <= min} onClick={() => aoMudar(valor - 1)}><Icone nome="menos" /></button>
        <output>{dizer(valor)}</output>
        <button type="button" aria-label={`${rotulo}: mais`} disabled={parado || valor >= max} onClick={() => aoMudar(valor + 1)}><Icone nome="mais" /></button>
      </div>
    </div>
  )
}

/** As cores do estilo, cada paleta com os tons dela. */
export function Paletas({ estilo, valor, aoEscolher }: { readonly estilo: EstiloDaCasa; readonly valor: string; readonly aoEscolher: (cores: string) => void }) {
  const cores = Object.entries(ESTILOS[estilo].cores).flatMap(([id, paleta]) => (paleta === undefined ? [] : [{ id, paleta }]))
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">Cores dos telhados</p>
      <GrupoDeEscolha
        rotulo="Cores dos telhados"
        className="lb-ctr-chapas"
        opcaoClassName="lb-ctr-chapa"
        opcoes={cores.map(({ id, paleta }) => ({ valor: id, nome: paleta.nome }))}
        valor={valor}
        aoEscolher={aoEscolher}
        desenhar={(id) => {
          const paleta = cores.find((c) => c.id === id)?.paleta
          return (
            <>
              <span className="lb-ctr-tons" aria-hidden="true">{paleta?.tons.slice(0, 4).map(([, cor], k) => <i key={`${cor}-${k}`} style={{ background: cor }} />)}</span>
              <span>{paleta?.nome}</span>
            </>
          )
        }}
      />
    </div>
  )
}

export function Cores({ rotulo, opcoes, valor, aoEscolher, parado = false }: { readonly rotulo: string; readonly opcoes: readonly string[]; readonly valor: string | null; readonly aoEscolher: (cor: string) => void; readonly parado?: boolean }) {
  return (
    <div className="lb-field">
      <p className="lb-label">{rotulo}</p>
      <div className="lb-ctr-cores" role="group" aria-label={rotulo}>
        {opcoes.map((cor) => <button key={cor} type="button" className="lb-ctr-cor" style={{ background: cor }} aria-label={`Cor ${cor}`} aria-pressed={cor === valor} disabled={parado} onClick={() => aoEscolher(cor)} />)}
        <OutraCor rotulo={rotulo} valor={valor ?? opcoes[0]} aoEscolher={aoEscolher} parado={parado} />
      </div>
    </div>
  )
}
/** O seletor do sistema manda a cor a cada pixel; o `change` de verdade só vem ao fechar, e é ele que vira um passo do desfazer. */
function OutraCor({ rotulo, valor, aoEscolher, parado }: { readonly rotulo: string; readonly valor: string; readonly aoEscolher: (cor: string) => void; readonly parado: boolean }) {
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const { current } = campo
    if (current === null) return undefined
    const fechou = (): void => aoEscolher(current.value)
    current.addEventListener('change', fechou)
    return () => current.removeEventListener('change', fechou)
  }, [aoEscolher])
  return (
    <label className="lb-ctr-cor lb-ctr-cor--outra" title="Escolher outra cor">
      <Icone nome="mais" />
      <input key={valor} ref={campo} type="color" defaultValue={valor} aria-label={`${rotulo}: outra cor`} disabled={parado} />
    </label>
  )
}

/** Quantas vezes a store recusou um gesto: a régua volta ao valor de verdade quando o pedido dela não entra. */
function useRecusas(): number {
  const [recusas, setRecusas] = useState(0)
  useEffect(() => useConstrutorStore.subscribe((agora, antes) => {
    if (agora.recado !== null && agora.recado !== antes.recado) setRecusas((n) => n + 1)
  }), [])
  return recusas
}
/** Uma régua que mede e diz em palavras. `aoMudar` recebe o nome do arrasto: ele inteiro é um Ctrl+Z. */
export function Medida({ rotulo, valor, limites, passo, dizer, aoMudar }: {
  readonly rotulo: string
  readonly valor: number
  readonly limites: Ponto
  readonly passo: number
  readonly dizer: (valor: number) => string
  readonly aoMudar: (valor: number, juntar: string) => void
}) {
  return <Regua id={useId()} rotulo={rotulo} valor={valor} limites={limites} passo={passo} dizer={dizer} recusas={useRecusas()} aoMudar={aoMudar} />
}
export const emPalavras = (pouco: string, meio: string, muito: string, [de, ate]: Ponto = [0.35, 0.65]) => (v: number): string => (v < de ? pouco : v > ate ? muito : meio)
export const porCento = (v: number): string => `${Math.round(v * 100)}%`
export const emCasas = (v: number): string => `${(Math.round(v * 10) / 10).toLocaleString('pt-BR')} quadrados`

export const Secao = ({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) => (
  <section className="lb-ctr-secao">
    <h3>{titulo}</h3>
    {children}
  </section>
)
