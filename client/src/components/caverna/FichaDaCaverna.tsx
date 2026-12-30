import type { ReactNode } from 'react'
import { ROCHAS_DA_CAVERNA } from '../../regras/caverna/aparencia'
import { LARGURAS_DO_TUNEL, LARGURA_DA_FICHA, LARGURA_LIVRE_DO_TUNEL, PINCEL_DA_CAVERNA, ROCHA_EM_VOLTA } from '../../regras/caverna/gestos'
import { aguaTocada, ligacaoTocada, luzTocada } from '../../regras/caverna/luzDaCaverna'
import { cavernaDoPiso, comoNasce } from '../../regras/caverna/noMapa'
import { useFerramentaDaCaverna, type ModoDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import { ApagarNoFim, Cabeca } from '../cidade/Cabeca'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import '../cidade/cidade.css'
import { AparenciaDaCaverna } from './AparenciaDaCaverna'
import { CartaoDaAgua } from './CartaoDaAgua'
import { CartaoDaLuz } from './CartaoDaLuz'
import { CartaoDaPonte } from './CartaoDaPonte'
import { CartaoDaPronta } from './CartaoDaPronta'
import { CartaoDoAbismo, CartaoDosNiveis } from './CartaoDosNiveis'
import './caverna.css'
import { ModosDaCaverna } from './ModosDaCaverna'
import { ReguaDeMedida } from './ReguaDeMedida'

/**
 * O CARTÃO DA CAVERNA: no alto, o que a mão faz no mapa; no meio, o que vale para o próximo gesto; embaixo, a cara da caverna
 * deste andar.
 */

const DICAS: Readonly<Record<ModoDaCaverna, string>> = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto.',
  cavar: 'Arraste na rocha: ela abre na hora. Segure Alt para encher. As teclas [ e ] mudam o pincel.',
  encher: 'Arraste para devolver a rocha. As teclas [ e ] mudam o pincel.',
  salao: 'Contorne o tamanho do salão e solte. Clicar ponto a ponto também vale.',
  tunel: 'Puxe de um lugar a outro: o túnel faz a curva e se alarga sozinho.',
  niveis: 'Pinte um nível mais alto ou mais fundo. Só se passa de um a outro por ponte, escada ou rampa. Alt volta ao chão de sempre.',
  abismo: 'Pinte o buraco: ele desce em degraus até o escuro. Alt volta ao chão de sempre.',
  ponte: 'Arraste de uma ponta à outra, ou clique nas duas. A sombra dourada mostra onde ela fica; vermelha, ela não para em pé.',
  agua: 'Pinte no chão da caverna. Se o traço começa na rocha, ele cava e molha. Alt tira.',
  luz: 'Clique para pôr. Clique numa luz da Caverna para mudar ela.',
  apagar: 'Clique ou passe por cima: sai só a água, a luz e a ponte que a Caverna pôs.',
}
const DICA_DA_OUTRA_PONTA = 'Agora clique na outra ponta. Esc desiste.'
const DICA_DO_TRACADO = 'Clique para pôr mais um ponto. Duplo clique ou Enter termina, Backspace tira o último, Esc desiste.'

const COLUNAS = [{ valor: 'nenhuma', nome: 'Nenhuma' }, { valor: 'poucas', nome: 'Poucas' }, { valor: 'muitas', nome: 'Muitas' }] as const
const EM_VOLTA = [{ valor: 'tudo', nome: 'No mapa todo' }, { valor: 'volta', nome: 'Só em volta' }] as const
const NOMES_DO_TUNEL = ['Aperto', 'Passagem', 'Galeria']
const LARGURAS = LARGURAS_DO_TUNEL.map((valor, i) => ({ valor, nome: NOMES_DO_TUNEL[i] }))

function Pincel() {
  const pincel = useFerramentaDaCaverna((s) => s.pincel)
  const setPincel = useFerramentaDaCaverna((s) => s.setPincel)
  return <ReguaDeMedida id="lb-caverna-pincel" rotulo="Pincel" faixa={PINCEL_DA_CAVERNA} valor={pincel} aoMudar={setPincel} />
}

function BeiraDoTraco() {
  const irregular = useFerramentaDaCaverna((s) => s.irregular)
  const setIrregular = useFerramentaDaCaverna((s) => s.setIrregular)
  return (
    <div>
      <p className="lb-label lb-caverna-rotulo" aria-hidden="true">Beira do traço</p>
      <Regua id="lb-caverna-beira" rotulo="Beira do traço" menos="Reta" mais="Irregular" valor={irregular} aoMudar={setIrregular} />
    </div>
  )
}

/** Na primeira vez que se cava no andar, a rocha nasce no mapa todo ou só em volta; depois, sempre em volta do que se cava. */
function RochaEmVolta({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const { emVolta, setEmVolta, casca, setCasca } = useFerramentaDaCaverna()
  const como = comoNasce(map, piso, emVolta)
  return (
    <>
      {caverna === undefined && (
        <div className="lb-field">
          <p className="lb-label lb-cidade-titulo">Rocha em volta</p>
          <GrupoDeEscolha rotulo="Rocha em volta" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={EM_VOLTA} valor={como} aoEscolher={setEmVolta} />
          <p className="lb-field__hint">{como === 'tudo' ? 'O mapa inteiro vira rocha no primeiro gesto, menos onde já há alguma coisa.' : 'A rocha nasce só em volta do que você cavar.'}</p>
        </div>
      )}
      {(caverna !== undefined || como === 'volta') && <ReguaDeMedida id="lb-caverna-casca" rotulo={caverna === undefined ? 'Quanta rocha' : 'Rocha em volta'} faixa={ROCHA_EM_VOLTA} valor={casca} aoMudar={setCasca} />}
    </>
  )
}

function EncherOResto() {
  const encherOResto = useMapStore((s) => s.encherORestoDaCaverna)
  const dizer = useFerramentaDaCaverna((s) => s.dizer)
  return (
    <button type="button" className="lb-btn lb-btn--block" onClick={() => dizer(encherOResto() ? '' : 'Não sobrou lugar livre para a rocha.')}>
      Encher o resto de rocha
    </button>
  )
}

function CartaoDoApagar() {
  return (
    <>
      <Cabeca titulo="Apagar">Só o que a Caverna pôs</Cabeca>
      <p className="lb-field__hint">O contorno dourado mostra o que vai sair, e a água sai inteira. A rocha, os níveis, a água da outra ferramenta e os outros objetos ficam.</p>
      <p className="lb-field__hint">Para tirar só um pedaço da água, use o modo Água com Alt. Ctrl+Z traz de volta tudo o que o gesto levou.</p>
    </>
  )
}

function CartaoDoModo({ modo, caverna }: { readonly modo: Exclude<ModoDaCaverna, 'mover'>; readonly caverna: CavernaDoMapa | undefined }) {
  const { pincel, colunas, setColunas, tunel, setTunel } = useFerramentaDaCaverna()
  if (modo === 'agua') return <CartaoDaAgua />
  if (modo === 'luz') return <CartaoDaLuz />
  if (modo === 'ponte') return <CartaoDaPonte />
  if (modo === 'niveis') return <CartaoDosNiveis caverna={caverna}><Pincel /><BeiraDoTraco /></CartaoDosNiveis>
  if (modo === 'abismo') return <CartaoDoAbismo caverna={caverna}><Pincel /><BeiraDoTraco /></CartaoDoAbismo>
  if (modo === 'apagar') return <CartaoDoApagar />
  if (modo === 'salao') {
    return (
      <>
        <Cabeca titulo="Salão novo">Vale para o próximo que você contornar</Cabeca>
        <div className="lb-field">
          <p className="lb-label lb-cidade-titulo">Colunas de rocha</p>
          <GrupoDeEscolha rotulo="Colunas de rocha" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={COLUNAS} valor={colunas} aoEscolher={setColunas} />
        </div>
        <BeiraDoTraco />
        <RochaEmVolta caverna={caverna} />
        <p className="lb-field__hint">A linha dourada mostra o que vai abrir. Se ele ficar solto, o aviso sai aqui em cima.</p>
      </>
    )
  }
  if (modo === 'tunel') {
    return (
      <>
        <Cabeca titulo="Túnel novo">Vale para o próximo que você puxar</Cabeca>
        <ReguaDeMedida id="lb-caverna-tunel" rotulo="Largura" faixa={LARGURA_LIVRE_DO_TUNEL} valor={tunel} aoMudar={setTunel}>
          <GrupoDeEscolha<number> rotulo="Largura pronta" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={LARGURAS} valor={tunel} aoEscolher={setTunel} />
        </ReguaDeMedida>
        <BeiraDoTraco />
        <RochaEmVolta caverna={caverna} />
      </>
    )
  }
  return (
    <>
      <Cabeca titulo={modo === 'cavar' ? 'Cavar' : 'Encher'}>Vale para a próxima pincelada</Cabeca>
      <Pincel />
      {modo === 'cavar' && pincel < LARGURA_DA_FICHA && <p className="lb-field__hint">Tão fino, sai só uma fresta: a ficha passa, com o corpo por cima da pedra.</p>}
      <BeiraDoTraco />
      {modo === 'cavar' ? <RochaEmVolta caverna={caverna} /> : caverna !== undefined && <EncherOResto />}
      <p className="lb-field__hint">Ctrl+Z desfaz a pincelada inteira de uma vez.</p>
    </>
  )
}

function CabecaDaCaverna({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const largura = useMapStore((s) => s.map.width)
  const altura = useMapStore((s) => s.map.height)
  const rocha = ROCHAS_DA_CAVERNA.find((r) => r.id === caverna?.aparencia.rocha)
  return <Cabeca titulo="A caverna">{rocha === undefined ? 'Nada cavado neste andar ainda' : `Rocha ${rocha.nome.toLowerCase()}, mapa de ${largura} x ${altura} quadrados`}</Cabeca>
}

const useCavernaDoAndar = (): CavernaDoMapa | undefined => useMapStore((s) => cavernaDoPiso(s.map, s.pisoAtivo))

function Tirar({ caverna }: { readonly caverna: CavernaDoMapa }) {
  const apagarACaverna = useMapStore((s) => s.apagarACaverna)
  return (
    <>
      {caverna.pronta !== undefined && <p className="lb-field__hint">Ao tirar, saem junto a água, as luzes e os objetos que nasceram com ela.</p>}
      <ApagarNoFim onClick={() => apagarACaverna()}>Tirar a caverna deste andar</ApagarNoFim>
    </>
  )
}

/** Com a Selecionar na mão: o cartão da caverna que o clique na rocha escolheu, ou o que a ficha mostraria sem isso. */
export function CartaoDaSetaNaCaverna({ senao }: { readonly senao: ReactNode }) {
  const escolhida = useFerramentaDaCaverna((s) => s.escolhida)
  const caverna = useCavernaDoAndar()
  if (!escolhida || caverna === undefined) return <>{senao}</>
  return (
    <section className="lb-section" aria-label="Caverna">
      <CabecaDaCaverna caverna={caverna} />
      <AparenciaDaCaverna caverna={caverna} />
      <Tirar caverna={caverna} />
    </section>
  )
}

export function FichaDaCaverna() {
  const modo = useFerramentaDaCaverna((s) => s.modo)
  const recado = useFerramentaDaCaverna((s) => s.recado)
  const riscando = useFerramentaDaCaverna((s) => s.riscando)
  const tocada = useFerramentaDaCaverna((s) => s.tocada)
  const caverna = useCavernaDoAndar()
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  /** O Mover também escolhe: o cartão dela toma o lugar do da caverna, até ela sair do mapa ou o mestre soltar. */
  const daMao = modo !== 'mover' ? null : aguaTocada(map, tocada) !== null ? <CartaoDaAgua /> : luzTocada(map, tocada) !== null ? <CartaoDaLuz /> : ligacaoTocada(map, piso, tocada) !== null ? <CartaoDaPonte /> : null
  return (
    <section className="lb-section" aria-label="Caverna">
      <ModosDaCaverna />
      <p className="lb-field__hint lb-cidade-recado" role="status">{riscando && (modo !== 'ponte' || recado === '') ? (modo === 'ponte' ? DICA_DA_OUTRA_PONTA : DICA_DO_TRACADO) : recado === '' ? DICAS[modo] : recado}</p>
      {daMao ?? (modo === 'mover' ? (
        <>
          <CabecaDaCaverna caverna={caverna} />
          <CartaoDaPronta caverna={caverna} />
          <AparenciaDaCaverna caverna={caverna} />
          {caverna !== undefined && <Tirar caverna={caverna} />}
        </>
      ) : (
        <>
          <CartaoDoModo modo={modo} caverna={caverna} />
          {modo === 'cavar' && caverna === undefined && (
            <details className="lb-caverna-cara">
              <summary>Cavernas prontas</summary>
              <div className="lb-caverna-cara__dentro">
                <CartaoDaPronta caverna={caverna} />
              </div>
            </details>
          )}
          <details className="lb-caverna-cara">
            <summary>Aparência da caverna</summary>
            <div className="lb-caverna-cara__dentro">
              <AparenciaDaCaverna caverna={caverna} />
            </div>
          </details>
        </>
      ))}
    </section>
  )
}
