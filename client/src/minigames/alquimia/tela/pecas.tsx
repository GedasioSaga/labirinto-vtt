import { Fragment, useEffect, useMemo, useRef, type JSX, type PointerEvent as PointerDoReact, type ReactNode } from 'react'
import { quantidadeDe } from '../../../lib/items'
import { AGUA, GESTOS_DA_PLANTA, type CadernoNaTela, type GestoDaPlanta, type MisturaFeitaNaTela } from '../../../regras/alquimia/bancadaLivre'
import { itemDaFraca, listaEscrita, qualidadeDe, rendimentoDe } from '../../../regras/alquimia/preparo'
import { ingredienteDe, type GestoDoPreparo, type IngredienteDaAlquimia, type ReceitaDaAlquimia } from '../../../regras/alquimia/tabela'
import type { CarriedItem } from '../../../types/map'
import { corDaMistura, corPura, H, W, type LugaresDaBancada } from '../arte'
import { ehIconeDaAlquimia, urlDoIcone } from '../icones'
import { GESTOS, O_QUE_SAIU, PALAVRA } from '../textos'
import { efeitoDoFrasco, nomeDoIngrediente, type PainelDaBancada, type ResultadoDaBancada, type VistaDaBancada } from './motor'

/** AS PEÇAS da tela da alquimia: só mostram. Quem decide é o motor; quem ouve o gesto é o `AlquimiaOverlay.tsx`. */

/** O desenho é uma constante do código (`icones.ts`), nunca texto de fora. */
export function Icone({ nome, cor, direto = false }: { nome: string; cor?: string; direto?: boolean }): JSX.Element | null {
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
  /** Na mesa Livre: a planta embaixo do cursor (ou do foco) diz para que serve em cima da mesa. */
  aoOlhar(id: string | null): void
}

export function Mochila({ plantas, tem, vista, aoEscolher, aoPegar, aoOlhar }: MochilaProps): JSX.Element {
  return (
    <section className="alq-mochila" aria-label="Mochila">
      <h2>Mochila</h2>
      {plantas.length === 0 && <p className="alq-nada">Nada que se misture. As plantas e a água que você pegar no mapa aparecem aqui.</p>}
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
              onPointerEnter={() => aoOlhar(id)}
              onPointerLeave={() => aoOlhar(null)}
              onFocus={() => aoOlhar(id)}
              onBlur={() => aoOlhar(null)}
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

/** O caderno é do grupo: a mesa conta a qualquer um deles o que esta mistura já deu, e só o que ela já deu. */
function oQueJaDeu(feita: MisturaFeitaNaTela | null): [titulo: string, texto: string] {
  if (feita === null) return ['Ninguém do grupo fez isto ainda', 'Prepare para descobrir o que sai.']
  if (feita.mudou === true) return [feita.falhou === undefined ? 'O grupo já fez isto, mas as regras mudaram' : 'Já deu em nada, mas as regras mudaram', `Da última vez saiu ${feita.nome}. Agora pode sair diferente.`]
  if (feita.falhou === 'nada') return ['Já tentaram isto, e deu em nada', `Saiu ${feita.nome}. Mude um gesto ou troque uma planta.`]
  if (feita.falhou === 'mao') return ['Já tentaram isto, e passou do ponto', `Saiu ${feita.nome}: foi a mão que pesou. Vale tentar de novo.`]
  return ['O grupo já fez isto', `Saiu ${feita.nome}.`]
}

/** Na mesa Livre: o que falta escolher, ou o que o grupo já sabe desta mistura. Nunca o que ela faria. */
function leituraLivre({ pratos, gestos, plano }: VistaDaBancada, { conhecida, feita, olhada }: Pick<NonNullable<BancadaProps['livre']>, 'conhecida' | 'feita' | 'olhada'>): [titulo: string, texto: string] {
  const planta = olhada === null || pratos.includes(olhada) ? null : ingredienteDe(olhada)
  if (planta !== null) return [planta.nome, `${planta.tema}. ${planta.textura}`]
  if (conhecida !== null) return [conhecida.nome, conhecida.faz]
  const postos = pratos.filter((id) => id !== null)
  if (postos.length === 0) return ['Ponha até três coisas na mesa', 'Qualquer mistura dá em alguma coisa, e o que sair vai para o caderno do grupo.']
  if (plano !== null) return oQueJaDeu(feita)
  const semGesto = [...postos].reverse().find((id) => id !== AGUA && gestos[id] === undefined)
  if (semGesto === undefined) return ['Só água', 'Falta uma planta.']
  return [nomeDoIngrediente(semGesto), `${ingredienteDe(semGesto)?.textura ?? ''} Como trabalhar isto?`]
}

interface BancadaProps {
  vista: VistaDaBancada
  lugares: LugaresDaBancada
  receitas: readonly ReceitaDaAlquimia[]
  /** Presente = mesa Livre: a página que vale para esta mistura e o que ela deu da última vez, ou `null`. */
  livre?: { conhecida: CadernoNaTela['paginas'][number] | null; feita: MisturaFeitaNaTela | null; olhada: string | null; aoGesto(id: string, gesto: GestoDaPlanta): void }
  /** O prato embaixo do que está sendo arrastado. */
  alvo: number | null
  /** O prato que acabou de receber o que ela soltou: a planta já está ali, sem cair de novo. */
  solto: number | null
  aoTirar(id: string): void
  aoPegar(e: PointerDoReact<HTMLElement>, id: string, doPrato: number): void
}

export function Bancada({ vista, lugares, receitas, livre, alvo, solto, aoTirar, aoPegar }: BancadaProps): JSX.Element {
  const { pratos, plano, gestos } = vista
  const receita = plano?.receita ?? null
  const [titulo, texto] = livre === undefined ? leituraDos(pratos.filter((id) => id !== null), receita, receitas) : leituraLivre(vista, livre)
  return (
    <div className={livre === undefined ? 'alq-bancada' : 'alq-bancada livre'}>
      <div className="alq-leitura">
        <strong>{titulo}</strong>
        <span>{texto}</span>
      </div>
      {pratos.map((id, i) => (
        <Fragment key={lugares.pires[i]}>
          <button
            type="button"
            className={`alq-lugar${id === null ? ' vazio' : ''}${alvo === i ? ' alvo' : ''}`}
            style={noPalco(lugares.pires[i], lugares.y)}
            aria-label={id === null ? `Prato ${i + 1}, vazio` : `Tirar ${nomeDoIngrediente(id)} da bancada`}
            onClick={() => id !== null && aoTirar(id)}
            onPointerDown={(e) => id !== null && aoPegar(e, id, i)}
          >
            {id !== null && <IconeDaPlanta key={id} id={id} direto={solto === i} />}
          </button>
          <span className="alq-rotulo" style={noPalco(lugares.pires[i], lugares.y + 82)}>{id === null ? '' : nomeDoIngrediente(id)}</span>
          {livre !== undefined && id !== null && (
            <div className="alq-gestos" role="group" aria-label={`Como trabalhar ${nomeDoIngrediente(id)}`} style={noPalco(lugares.pires[i], lugares.y + 122)}>
              {id === AGUA
                ? <span>A água entra como está</span>
                : GESTOS_DA_PLANTA.map((gesto) => (
                    <button key={gesto} type="button" aria-pressed={gestos[id] === gesto} onClick={() => livre.aoGesto(id, gesto)}>{GESTOS[gesto].nome}</button>
                  ))}
            </div>
          )}
        </Fragment>
      ))}
      <div className="alq-lugar alq-saida" aria-hidden="true" style={noPalco(lugares.saida, lugares.y)}>
        {receita !== null && <IconeDoFrasco key={receita.id} receita={receita} pureza={1} />}
        {livre !== undefined && plano !== null && (livre.conhecida === null
          ? <span key="novo" className="alq-misterio"><Icone nome="Frasco vazio" /></span>
          : <Icone key={livre.conhecida.nome} nome={livre.conhecida.forma} cor={livre.conhecida.cor} />)}
      </div>
    </div>
  )
}

/** As etapas do preparo, com a palavra de cada uma que passou. */
export function Etapas({ vista }: { vista: VistaDaBancada }): JSX.Element {
  const { plano, etapa, notas, fase } = vista
  return (
    <ol className="alq-etapas" aria-label="Etapas do preparo">
      {plano?.preparo.map(([gesto], i) => {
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

/** O que o quadro do resultado diz, na mesa de receitas e na Livre. */
function lerResultado({ receita, livre, qualidade }: ResultadoDaBancada): { titulo: string; tom: string; nome: string; efeito: string } {
  const [, tom] = PALAVRA[qualidade]
  if (livre !== null) {
    if (livre.tipo === 'ruim') return { titulo: 'Não deu poção', tom: 'ruim', nome: livre.nome, efeito: livre.faz }
    return { titulo: livre.tipo === 'estranho' ? 'Saiu uma coisa estranha' : O_QUE_SAIU[qualidade], tom, nome: livre.nome, efeito: livre.faz }
  }
  if (receita === null || qualidade === 'borra') return { titulo: O_QUE_SAIU.borra, tom, nome: 'Nada que se beba', efeito: 'Tente de novo com calma.' }
  return { titulo: O_QUE_SAIU[qualidade], tom, nome: qualidade === 'fraca' ? receita.nomeDaFraca : receita.nome, efeito: efeitoDoFrasco(receita, qualidade === 'fraca') }
}

export function Resultado({ resultado, tem, aoVoltar, aoRepetir }: ResultadoProps): JSX.Element {
  const ref = useFocoNoPrimeiro()
  const { receita, livre, ingredientes, qualidade, pureza, frascos } = resultado
  const { titulo, tom, nome, efeito } = lerResultado(resultado)
  const falta = ingredientes.find((id) => (tem[id] ?? 0) === 0)
  const deu = Math.max(1, frascos)
  const soCoubeUm = livre?.tipo !== 'ruim' && frascos < rendimentoDe(qualidade)
  return (
    <section ref={ref} className={livre === null ? 'alq-resultado' : 'alq-resultado livre'} aria-labelledby="alq-r-nome">
      {/* Na mesa Livre o frasco está no desenho da mesa, onde acabou de encher (`arte/nascimento.ts`). */}
      {receita !== null && livre === null && (
        <div className="alq-frascos">
          {Array.from({ length: deu }, (_, i) => <IconeDoFrasco key={i} receita={receita} pureza={frascos === 0 ? 0 : Math.max(0.3, pureza)} />)}
        </div>
      )}
      <div className={livre?.nova === true ? 'texto nova' : 'texto'}>
        <p className="quali" data-tom={tom}>{soCoubeUm ? 'Obra-prima: só coube um frasco' : titulo}</p>
        <h3 id="alq-r-nome">{nome}</h3>
        <p className="efeito">{efeito}</p>
        {livre?.nova === true && <p className="pagina-nova">Página nova no caderno do grupo</p>}
        <p className="gasto">
          {frascos === 0 ? 'Nada foi gasto.' : `Gasto: ${listaEscrita(ingredientes.map(nomeDoIngrediente))}. ${frascos === 1 ? 'O frasco está' : 'Os frascos estão'} na mochila.`}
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
