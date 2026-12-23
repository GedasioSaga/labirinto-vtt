import { Fragment, useEffect, useMemo, useRef, type JSX, type PointerEvent as PointerDoReact, type ReactNode } from 'react'
import { quantidadeDe } from '../../../lib/items'
import { itemDaFraca, listaEscrita, qualidadeDe, rendimentoDe } from '../../../regras/alquimia/preparo'
import type { GestoDoPreparo, IngredienteDaAlquimia, ReceitaDaAlquimia } from '../../../regras/alquimia/tabela'
import type { CarriedItem } from '../../../types/map'
import { corDaMistura, corPura, H, PIRES, PIRES_Y, SAIDA, W } from '../arte'
import { ehIconeDaAlquimia, urlDoIcone } from '../icones'
import { GESTOS, O_QUE_SAIU, PALAVRA } from '../textos'
import { efeitoDoFrasco, nomeDoIngrediente, type PainelDaBancada, type ResultadoDaBancada, type VistaDaBancada } from './motor'

/** AS PEÇAS da tela da alquimia: só mostram. Quem decide é o motor; quem ouve o gesto é o `AlquimiaOverlay.tsx`. */

/** O desenho é uma constante do código (`icones.ts`), nunca texto de fora. */
function Icone({ nome, cor, direto = false }: { nome: string; cor?: string; direto?: boolean }): JSX.Element | null {
  const url = useMemo(() => (ehIconeDaAlquimia(nome) ? urlDoIcone(nome, cor) : null), [nome, cor])
  return url === null ? null : <span className={direto ? 'alq-icone direto' : 'alq-icone'} aria-hidden="true"><img src={url} alt="" decoding="sync" draggable={false} /></span>
}

export const IconeDaPlanta = ({ id, direto }: { id: string; direto?: boolean }): JSX.Element | null => <Icone nome={nomeDoIngrediente(id)} direto={direto} />

const IconeDoFrasco = ({ receita, pureza }: { receita: ReceitaDaAlquimia; pureza: number }): JSX.Element | null => (
  <Icone nome={receita.forma} cor={corPura(corDaMistura(receita.ingredientes), pureza)} />
)

const noPalco = (x: number, y: number): { left: string; top: string } => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

// ─── A mochila ──────────────────────────────────────────────────────────────

interface MochilaProps {
  plantas: readonly IngredienteDaAlquimia[]
  tem: Readonly<Record<string, number>>
  vista: VistaDaBancada
  aoEscolher(id: string): void
  aoPegar(e: PointerDoReact<HTMLElement>, id: string): void
}

export function Mochila({ plantas, tem, vista, aoEscolher, aoPegar }: MochilaProps): JSX.Element {
  return (
    <section className="alq-mochila" aria-label="Mochila">
      <h2>Mochila</h2>
      <div className="alq-grade">
        {plantas.map(({ id, nome, tema }) => {
          const quantos = tem[id] ?? 0
          const posta = vista.pratos.includes(id)
          return (
            <button
              key={id}
              type="button"
              className="alq-vaga"
              aria-pressed={posta}
              aria-disabled={quantos === 0 || vista.fase !== 'bancada'}
              aria-label={`${nome}, ${tema}, ${quantos} na mochila${posta ? ', na bancada' : ''}`}
              onClick={() => aoEscolher(id)}
              onPointerDown={(e) => aoPegar(e, id)}
            >
              <IconeDaPlanta id={id} />
              <span className="nome">{nome}</span>
              <span className="tema">{tema}</span>
              <span className="conta">{quantos}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ─── A bancada ──────────────────────────────────────────────────────────────

/** O que a bancada diz do que está nos pratos. */
function leituraDos(pratos: readonly string[], receita: ReceitaDaAlquimia | null, receitas: readonly ReceitaDaAlquimia[]): [titulo: string, texto: string] {
  if (receita !== null) return [receita.nome, efeitoDoFrasco(receita, false)]
  if (pratos.length === 0) return ['Escolha o que vai na poção', 'Clique ou arraste da mochila, ou escolha uma receita no livro.']
  if (pratos.length > 1) return ['Não reagem entre si', 'Nada se gasta. O livro mostra o que combina.']
  const [so] = pratos
  const combina = receitas.filter((r) => r.ingredientes.includes(so))
  return [nomeDoIngrediente(so), combina.map((r) => `Com ${listaEscrita(r.ingredientes.filter((id) => id !== so).map(nomeDoIngrediente))}: ${r.nome}.`).join(' ')]
}

interface BancadaProps {
  vista: VistaDaBancada
  receitas: readonly ReceitaDaAlquimia[]
  /** O prato embaixo do que está sendo arrastado. */
  alvo: number | null
  /** O prato que acabou de receber o que ela soltou: a planta já está ali, sem cair de novo. */
  solto: number | null
  aoTirar(id: string): void
  aoPegar(e: PointerDoReact<HTMLElement>, id: string, doPrato: number): void
}

export function Bancada({ vista, receitas, alvo, solto, aoTirar, aoPegar }: BancadaProps): JSX.Element {
  const { pratos, receita } = vista
  const [titulo, texto] = leituraDos(pratos.filter((id) => id !== null), receita, receitas)
  return (
    <div className="alq-bancada">
      <div className="alq-leitura">
        <strong>{titulo}</strong>
        <span>{texto}</span>
      </div>
      {pratos.map((id, i) => (
        <Fragment key={PIRES[i]}>
          <button
            type="button"
            className={`alq-lugar${id === null ? ' vazio' : ''}${alvo === i ? ' alvo' : ''}`}
            style={noPalco(PIRES[i], PIRES_Y)}
            aria-label={id === null ? `Prato ${i + 1}, vazio` : `Tirar ${nomeDoIngrediente(id)} da bancada`}
            onClick={() => id !== null && aoTirar(id)}
            onPointerDown={(e) => id !== null && aoPegar(e, id, i)}
          >
            {id !== null && <IconeDaPlanta key={id} id={id} direto={solto === i} />}
          </button>
          <span className="alq-rotulo" style={noPalco(PIRES[i], PIRES_Y + 82)}>{id === null ? '' : nomeDoIngrediente(id)}</span>
        </Fragment>
      ))}
      <div className="alq-lugar alq-saida" aria-hidden="true" style={noPalco(SAIDA, PIRES_Y)}>
        {receita !== null && <IconeDoFrasco key={receita.id} receita={receita} pureza={1} />}
      </div>
    </div>
  )
}

/** As etapas do preparo, com a palavra de cada uma que passou. */
export function Etapas({ vista }: { vista: VistaDaBancada }): JSX.Element {
  const { receita, etapa, notas, fase } = vista
  return (
    <ol className="alq-etapas" aria-label="Etapas do preparo">
      {receita?.preparo.map(([gesto], i) => {
        const [palavra, tom] = fase !== 'demo' && i < notas.length ? PALAVRA[qualidadeDe(notas[i]).id] : [null, undefined]
        return (
          <li key={`${gesto}${i}`} className={palavra === null ? undefined : 'feita'} aria-current={i === etapa ? 'step' : undefined}>
            {GESTOS[gesto].nome}
            {palavra !== null && <b data-tom={tom}>{palavra}</b>}
          </li>
        )
      })}
    </ol>
  )
}

// ─── Por cima da mesa ───────────────────────────────────────────────────────

/** Ensina o gesto antes de começar: nada corre até o primeiro aperto. */
export function Comeco({ gesto, pede }: { gesto: GestoDoPreparo; pede: string }): JSX.Element {
  return (
    <div className="alq-comeco" data-gesto={gesto}>
      <div className="alq-comeco-cartao">
        <strong>{GESTOS[gesto].nome}</strong>
        <span className="faz">{GESTOS[gesto].faz}</span>
        <em>{pede}</em>
      </div>
    </div>
  )
}

/** O foco vai ao primeiro botão assim que o quadro abre: quem joga pelo teclado segue dali. */
function useFocoNoPrimeiro() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => ref.current?.querySelector('button')?.focus({ preventScroll: true }), [])
  return ref
}

export function Painel({ painel, children }: { painel: PainelDaBancada; children: ReactNode }): JSX.Element {
  const ref = useFocoNoPrimeiro()
  return (
    <section ref={ref} className="alq-painel" role="alertdialog" aria-labelledby="alq-p-titulo" aria-describedby="alq-p-texto">
      <div className="alq-painel-cartao">
        <strong id="alq-p-titulo" data-tom={painel.tom}>{painel.titulo}</strong>
        <p id="alq-p-texto">{painel.texto}</p>
        <div className="pe">{children}</div>
      </div>
    </section>
  )
}

interface ResultadoProps {
  resultado: ResultadoDaBancada
  tem: Readonly<Record<string, number>>
  aoVoltar(): void
  aoRepetir(): void
}

export function Resultado({ resultado: { receita, qualidade, pureza, frascos }, tem, aoVoltar, aoRepetir }: ResultadoProps): JSX.Element {
  const ref = useFocoNoPrimeiro()
  const estragou = qualidade === 'borra'
  const falta = receita.ingredientes.find((id) => (tem[id] ?? 0) === 0)
  const deu = Math.max(1, frascos)
  return (
    <section ref={ref} className="alq-resultado" aria-labelledby="alq-r-nome">
      <div className="alq-frascos">
        {Array.from({ length: deu }, (_, i) => <IconeDoFrasco key={i} receita={receita} pureza={estragou ? 0 : Math.max(0.3, pureza)} />)}
      </div>
      <div className="texto">
        <p className="quali" data-tom={PALAVRA[qualidade][1]}>{frascos < rendimentoDe(qualidade) ? 'Obra-prima: só coube um frasco' : O_QUE_SAIU[qualidade]}</p>
        <h3 id="alq-r-nome">{estragou ? 'Nada que se beba' : qualidade === 'fraca' ? receita.nomeDaFraca : receita.nome}</h3>
        <p className="efeito">{estragou ? 'Tente de novo com calma.' : efeitoDoFrasco(receita, qualidade === 'fraca')}</p>
        <p className="gasto">
          {estragou ? 'Nada foi gasto.' : `Gasto: ${listaEscrita(receita.ingredientes.map(nomeDoIngrediente))}. ${frascos === 1 ? 'O frasco está' : 'Os frascos estão'} na mochila.`}
        </p>
        <div className="pe">
          <button type="button" className="alq-botao forte" onClick={aoVoltar}>Voltar à bancada</button>
          <button type="button" className="alq-botao" disabled={falta !== undefined} onClick={aoRepetir}>
            {falta === undefined ? 'Preparar de novo' : `Falta ${nomeDoIngrediente(falta)}`}
          </button>
        </div>
      </div>
    </section>
  )
}

// ─── O livro ────────────────────────────────────────────────────────────────

/** Um frasco que a ficha já tem, lido da mochila dela. */
export interface FrascoPronto {
  receita: ReceitaDaAlquimia
  fraca: boolean
  quantos: number
}

/** Os frascos destas receitas que já estão na mochila, somando as vagas; a fraca é outro item (`frascoDoPreparo`). */
export function frascosNaMochila(receitas: readonly ReceitaDaAlquimia[], mochila: readonly CarriedItem[]): FrascoPronto[] {
  const conta = (itemId: string): number => mochila.reduce((soma, vaga) => (vaga.itemId === itemId ? soma + quantidadeDe(vaga) : soma), 0)
  return receitas
    .flatMap((receita) => [
      { receita, fraca: false, quantos: conta(receita.itemId) },
      { receita, fraca: true, quantos: conta(itemDaFraca(receita)) },
    ])
    .filter(({ quantos }) => quantos > 0)
}

interface LivroProps {
  receitas: readonly ReceitaDaAlquimia[]
  prontos: readonly FrascoPronto[]
  tem: Readonly<Record<string, number>>
  aoEscolher(receita: ReceitaDaAlquimia): void
}

export function Livro({ receitas, prontos, tem, aoEscolher }: LivroProps): JSX.Element {
  return (
    <section className="alq-livro" aria-label="Livro">
      <h2>Livro</h2>
      <div className="alq-folha" tabIndex={0}>
        <h3>Receitas</h3>
        {receitas.map((receita) => {
          const falta = receita.ingredientes.filter((id) => (tem[id] ?? 0) === 0)
          return (
            <button key={receita.id} type="button" className="alq-linha" data-falta={falta.length > 0} onClick={() => aoEscolher(receita)}>
              <IconeDoFrasco receita={receita} pureza={1} />
              <span>
                <strong>{receita.nome}</strong>
                <span className="com">
                  {listaEscrita(receita.ingredientes.map(nomeDoIngrediente))}
                  {falta.length > 0 && `. Falta ${listaEscrita(falta.map(nomeDoIngrediente))}`}
                </span>
                <span className="ef">{efeitoDoFrasco(receita, false)}</span>
              </span>
            </button>
          )
        })}
        <h3>Frascos prontos</h3>
        {prontos.length === 0 && <p>Nenhum ainda. O que você preparar vai para a mochila e aparece aqui.</p>}
        {prontos.map(({ receita, fraca, quantos }) => (
          <div key={`${receita.id}${fraca}`} className="alq-linha pronto">
            <IconeDoFrasco receita={receita} pureza={fraca ? 0.5 : 0.95} />
            <span>
              <strong>{fraca ? receita.nomeDaFraca : receita.nome}</strong>
              <span className="com">{quantos === 1 ? '1 frasco' : `${quantos} frascos`}</span>
              {fraca && <span className="ef">{efeitoDoFrasco(receita, true)}</span>}
            </span>
          </div>
        ))}
        {prontos.length > 0 && <p>Para usar, abra a mochila da ficha e clique em Usar.</p>}
      </div>
    </section>
  )
}
