import type { ReactNode } from 'react'
import { casaPeloNumero, casasAbertas } from '../../regras/cidade/abertas'
import type { Ponto } from '../../regras/cidade/contas'
import { TETO_DO_NOME } from '../../regras/cidade/gestos'
import { muralhaEmVoltaDe } from '../../regras/cidade/gestosDaMuralha'
import { CLASSES } from '../../regras/cidade/imperio/estilos'
import { marDaCosta } from '../../regras/cidade/obstaculos'
import { ilhaDaTela } from '../../regras/cidade/mar/ilhas/noMapa'
import { BAIRRO } from '../../regras/cidade/modelos'
import { moinhoPeloNumero } from '../../regras/cidade/moinho'
import { pecaEscolhida } from '../../regras/cidade/pecasDaPraca'
import { ruaDaCidade } from '../../regras/cidade/ruas'
import { fazerNaCidade, outraSemente } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro, type ModoDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { BairroDoMapa, CasaLeve } from '../../types/mapa/cidade'
import type { ClasseDoBairro } from '../../types/mapa/imperio'
import { ApagarNoFim, Cabeca, contarCasas } from './Cabeca'
import { CartaoDaCasa } from './CartaoDaCasa'
import { CartaoDaCidade } from './CartaoDaCidade'
import { CartaoDaIlha } from './CartaoDaIlha'
import { CartaoDaMuralha, CartaoDaMuralhaNova } from './CartaoDaMuralha'
import { CartaoDaPeca } from './CartaoDaPeca'
import { CartaoDaRua, CartaoDaRuaNova } from './CartaoDaRua'
import { CartaoDaAgua } from './CartaoDaAgua'
import { CartaoDaAguaNaSeta } from './CartaoDaAguaNaSeta'
import { CartaoDoCaisNovo } from './CartaoDoCais'
import { CartaoDoMoinho } from './CartaoDoMoinho'
import { CartaoDoMonumento, CartaoDoMonumentoNovo } from './CartaoDoMonumento'
import { Escolha } from './Escolha'
import { EscolhasDoBairro } from './EscolhasDoBairro'
import { ModosDaCidade } from './ModosDaCidade'
import { QuemMoraNoBairro } from './QuemMoraNoBairro'
import './cidade.css'

/**
 * O CARTÃO DA CIDADE (P30, P31): no alto, o que a mão faz no mapa; embaixo, o cartão do que está escolhido ou do que o
 * próximo gesto vai criar. Cada mudança refaz a cidade na hora, e o arrasto de uma régua é um passo só do desfazer.
 */

const DICAS: Readonly<Record<ModoDoBairro, string>> = {
  mover: 'Escolha o tipo e clique num botão: a cidade nasce pronta. Aqui também se arrasta o mapa e se clica no que já existe, para mexer nele; dois cliques numa casa abrem o telhado.',
  bairro: 'Contorne um lugar e solte: as casas nascem de frente para as ruas. Clicar ponto a ponto também vale.',
  rua: 'Puxe uma rua. As casas do caminho desbotam e abrem espaço; o resto fica no lugar.',
  muralha: 'Puxe a muralha. Cada quina ganha torre e cada rua que cruza ganha portão. Feche a volta para cercar um lugar.',
  apagar: 'Clique numa casa, numa rua ou na muralha. O lote da casa apagada fica vazio.',
  cais: 'Puxe o cais ao longo da margem, ou o píer da terra para o mar. Os barcos encostam sozinhos.',
  agua: 'Pinte mar ou terra por cima do mapa. A praia, as pontes e o cais se acertam sozinhos.',
  monumento: 'Clique onde o monumento vai ficar. Ele vira a frente para a rua mais perto, e as casas do lugar abrem espaço.',
}
/** O que muda na mão onde há mar. */
const DICAS_DO_MAR: Partial<typeof DICAS> = {
  bairro: 'Contorne um lugar e solte: as casas nascem de frente para as ruas. Contornando no mar, nasce uma ilha com casas e píer.',
  rua: 'Puxe uma rua. Onde ela cruza a água vira ponte, ou balsa se a travessia é longa.',
}
const DICA_DO_TRACADO = 'Clique para pôr mais uma quina. Duplo clique ou Enter termina, Backspace tira a última, Esc desiste.'

function meioDoContorno(contorno: readonly Ponto[]): { readonly x: number; readonly y: number } {
  const [xs, ys] = [contorno.map(([x]) => x), contorno.map(([, y]) => y)]
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

function BairroEscolhido({ bairro, casas }: { readonly bairro: BairroDoMapa; readonly casas: number }) {
  const nomearBairro = useMapStore((s) => s.nomearBairro)
  const muralha = useMapStore((s) => muralhaEmVoltaDe(bairro.contorno, s.map.cidade?.muralhas ?? []))
  const naCapital = useMapStore((s) => s.map.cidade?.imperio !== undefined)
  const { muralhaNova, escolher } = useFerramentaDoBairro.getState()
  const vazios = bairro.vazios.length
  const onda = meioDoContorno(bairro.contorno)
  return (
    <>
      <Cabeca titulo="Bairro">{contarCasas(casas)}</Cabeca>
      <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={() => fazerNaCidade({ tipo: 'sortear', bairro: bairro.id, semente: outraSemente() }, { onda })}>Sorteio novo</button>
      {naCapital && <Escolha<ClasseDoBairro> rotulo="Classe" opcoes={CLASSES} valor={bairro.classe ?? null} aoEscolher={(classe) => fazerNaCidade({ tipo: 'classe', bairro: bairro.id, classe }, { onda })} />}
      <EscolhasDoBairro
        chave={`${bairro.id}-${bairro.classe ?? ''}`}
        valor={bairro.escolhas}
        paleta={bairro.paleta}
        aoMudar={(muda, juntar) => fazerNaCidade({ tipo: 'escolhas', bairro: bairro.id, muda }, juntar === undefined ? undefined : { juntar })}
        aoTrocarACor={(paleta) => fazerNaCidade({ tipo: 'paleta', bairro: bairro.id, paleta })}
      />
      <button type="button" className="lb-btn lb-btn--block" disabled={vazios === 0} onClick={() => fazerNaCidade({ tipo: 'encher', bairro: bairro.id }, { onda })}>
        {vazios === 0 ? 'Nenhum lote vazio' : `Encher os vazios (${vazios})`}
      </button>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => (muralha === undefined ? fazerNaCidade({ tipo: 'muralhaEmVolta', bairro: bairro.id, medidas: muralhaNova }, { onda }) : escolher({ tipo: 'muralha', id: muralha.id }))}>
        {muralha === undefined ? 'Muralha em volta' : 'Mexer na muralha'}
      </button>
      <QuemMoraNoBairro bairro={bairro} />
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-cidade-nome">Nome (só você vê)</label>
        <input id="lb-cidade-nome" className="lb-input" type="text" maxLength={TETO_DO_NOME} value={bairro.nome ?? ''} placeholder="Bairro do porto" onChange={(evento) => nomearBairro(bairro.id, evento.target.value, `nome-do-bairro-${bairro.id}`)} />
      </div>
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarBairro', bairro: bairro.id })}>Apagar o bairro</ApagarNoFim>
    </>
  )
}

function BairroNovo() {
  const f = useFerramentaDoBairro()
  const naCapital = useMapStore((s) => s.map.cidade?.imperio !== undefined)
  return (
    <>
      <Cabeca titulo="Bairro novo">Vale para o próximo que você contornar</Cabeca>
      {naCapital && <Escolha<ClasseDoBairro> rotulo="Classe" opcoes={CLASSES} valor={f.classeNova} aoEscolher={f.setClasseNova} />}
      <EscolhasDoBairro novo semCor={naCapital} chave={`novo-${f.classeNova}`} valor={f.escolhas} paleta={f.paleta} aoMudar={f.setEscolhas} aoTrocarACor={f.setPaleta} />
    </>
  )
}


/** O cartão da casa, da rua, da muralha, da peça da praça ou do bairro escolhido; sem nenhum, o `senao`. */
function CartaoDoEscolhido({ senao }: { readonly senao: ReactNode }) {
  const map = useMapStore((s) => s.map)
  const escolhido = useFerramentaDoBairro((s) => s.escolhido)
  const { cidade } = map
  if (escolhido?.tipo === 'casa') {
    const casa = casaPeloNumero(map, escolhido.n)
    if (casa !== undefined) return <CartaoDaCasa casa={casa} />
  }
  if (escolhido?.tipo === 'rua') {
    const rua = ruaDaCidade(map, escolhido.id)
    const peca = map.floor.find((p) => p.id === escolhido.id)
    if (rua !== undefined && peca !== undefined) return <CartaoDaRua rua={rua} peca={peca} />
  }
  if (escolhido?.tipo === 'muralha') {
    const muralha = cidade?.muralhas?.find((m) => m.id === escolhido.id)
    if (muralha !== undefined) return <CartaoDaMuralha muralha={muralha} />
  }
  if (escolhido?.tipo === 'agua') {
    const agua = map.aguas?.find((a) => a.id === escolhido.id)
    if (agua !== undefined) return <CartaoDaAguaNaSeta agua={agua} />
  }
  if (escolhido?.tipo === 'monumento') {
    const monumento = cidade?.monumentos?.find((m) => m.id === escolhido.id)
    if (monumento !== undefined) return <CartaoDoMonumento monumento={monumento} />
  }
  if (escolhido?.tipo === 'moinho') {
    const moinho = moinhoPeloNumero(cidade, escolhido.id)
    if (moinho !== null) return <CartaoDoMoinho moinho={moinho} />
  }
  if (escolhido?.tipo === 'peca') {
    const peca = pecaEscolhida(map, escolhido.bairro, escolhido.qual)
    if (peca !== null) return <CartaoDaPeca escolhida={peca} />
  }
  if (escolhido?.tipo === 'ilha') {
    const ilha = ilhaDaTela(map, [escolhido.x, escolhido.y])
    if (ilha !== null) return <CartaoDaIlha ilha={ilha} doClique={escolhido.bairro} />
  }
  if (escolhido?.tipo === 'bairro') {
    const bairro = cidade?.bairros.find((b) => b.id === escolhido.id)
    const doBairro = (c: CasaLeve): boolean => c[BAIRRO] === escolhido.id
    if (cidade !== undefined && bairro !== undefined) return <BairroEscolhido bairro={bairro} casas={cidade.casas.filter(doBairro).length + casasAbertas(map).filter((a) => doBairro(a.c)).length} />
  }
  return <>{senao}</>
}

function CartaoDoModo() {
  const modo = useFerramentaDoBairro((s) => s.modo)
  if (modo === 'bairro') return <BairroNovo />
  if (modo === 'rua') return <CartaoDaRuaNova />
  if (modo === 'muralha') return <CartaoDaMuralhaNova />
  if (modo === 'cais') return <CartaoDoCaisNovo />
  if (modo === 'agua') return <CartaoDaAgua />
  if (modo === 'monumento') return <CartaoDoMonumentoNovo />
  return <CartaoDaCidade />
}

/** Com a Selecionar na mão (P45): o cartão do que ela pegou na cidade, ou o que a ficha mostraria sem isso. */
export function CartaoDaSeta({ senao }: { readonly senao: ReactNode }) {
  const tem = useFerramentaDoBairro((s) => s.escolhido !== null)
  if (!tem) return <>{senao}</>
  return (
    <section className="lb-section" aria-label="Cidade">
      <CartaoDoEscolhido senao={senao} />
    </section>
  )
}

export function CartaoDoBairro() {
  const modo = useFerramentaDoBairro((s) => s.modo)
  const recado = useFerramentaDoBairro((s) => s.recado)
  const fazendo = useFerramentaDoBairro((s) => s.fazendo)
  const riscando = useFerramentaDoBairro((s) => s.riscando)
  const setModo = useFerramentaDoBairro((s) => s.setModo)
  const temMar = useMapStore((s) => marDaCosta(s.map) !== undefined)
  const dica = (temMar ? DICAS_DO_MAR[modo] : undefined) ?? DICAS[modo]
  return (
    <section className="lb-section" aria-label="Cidade" aria-busy={fazendo}>
      <ModosDaCidade />
      {/* Quem caiu noutro modo não adivinha onde se faz a cidade inteira. */}
      {modo !== 'mover' && <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact lb-cidade-voltar" onClick={() => setModo('mover')}>Fazer uma cidade pronta</button>}
      <p className="lb-field__hint lb-cidade-recado" role="status">{fazendo ? 'Fazendo a cidade...' : riscando ? DICA_DO_TRACADO : recado === '' ? dica : recado}</p>
      <CartaoDoEscolhido senao={<CartaoDoModo />} />
    </section>
  )
}
