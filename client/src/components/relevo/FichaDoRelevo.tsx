import type { ReactNode } from 'react'
import { mudarForma, outraSemente, apagarForma, type MudancaDaForma, type QuePassagem } from '../../regras/relevo/gestos'
import { ANDARES_MAX, dizerAltura, ESTREITA, FUNDO_DO_PENHASCO, LARGA, metrosDe, PONTES, RAIO_DA_MONTANHA, TETO } from '../../regras/relevo/medidas'
import { degrausDaMontanha } from '../../regras/relevo/montanha'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo } from '../../regras/relevo/noMapa'
import { PINCEL_DO_RELEVO, useFerramentaDoRelevo, type ModoDoRelevo, type MontanhaNova, type PenhascoNovo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import type { FormaDoRelevo, MaterialDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo } from '../../types/mapa/relevo'
import { BarrancoControls } from '../BarrancoControls'
import { ApagarNoFim, Cabeca } from '../cidade/Cabeca'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import '../cidade/cidade.css'
import { AparenciaDoRelevo } from './AparenciaDoRelevo'
import { CartaoDaAguaEscolhida, CartaoDaAguaNova } from './CartaoDaAguaNoRelevo'
import { CartaoDoVulcao, CartaoDoVulcaoNovo } from './CartaoDoVulcao'
import { Beira, Chave, Material, Opcoes } from './EscolhasDoRelevo'
import { ModosDoRelevo } from './ModosDoRelevo'
import { ChaveDasArvores } from './PlantasDoRelevo'
import './relevo.css'

/**
 * O CARTÃO DO RELEVO: no alto, o que a mão faz no mapa; no meio, a forma escolhida ou o que vale para a próxima; embaixo, a cara
 * do relevo deste andar. Mudar um número com uma forma escolhida muda ela e também a próxima, como a altura do Barranco faz.
 */

const DICAS: Readonly<Record<ModoDoRelevo, string>> = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto. Clique numa montanha, penhasco, escada ou ponte para escolher; arraste a montanha ou o penhasco já escolhido para mudar de lugar.',
  montanha: 'Aperte no meio e puxe até o tamanho que quiser. Um clique põe a montanha do cartão.',
  altura: 'Pinte para subir um andar por passada. Segure Alt para descer.',
  penhasco: 'Puxe a beira. O lado de cima nasce alto; F troca o lado.',
  passagem: 'Puxe de um andar até o outro. É só por aqui que a ficha muda de andar.',
  material: 'Pinte o chão. A parede de baixo pega a cor da rocha do material.',
  apagar: 'Clique numa montanha, penhasco, passagem, ponte, rio, lago ou pincelada.',
  agua: 'Puxe o rio pelo caminho dele: ele corta a garganta e cai em cachoeira em cada degrau. Clique num rio que já existe para escolher.',
  vulcao: 'Clique para pôr, ou aperte no meio e puxe até o tamanho. A lava e a cinza dão a volta no que já está no mapa.',
}
const DICA_DO_AUTOMATICO = 'O chão fica com o que o mapa já tem, e o relevo só ganha a pedra em volta.'
const CONTORNOS = { menos: 'Redondo', mais: 'Irregular' }
const LADOS = [{ valor: 'sobe', nome: 'Subir' }, { valor: 'desce', nome: 'Descer' }] as const
const PASSAGENS: readonly { readonly valor: QuePassagem; readonly nome: string }[] = [{ valor: 'escada', nome: 'Escada' }, { valor: 'rampa', nome: 'Rampa' }, { valor: 'pedra', nome: 'Ponte de pedra' }, { valor: 'corda', nome: 'Ponte de corda' }]

const quadrados = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'quadrado' : 'quadrados'}`
const altura = (n: number): string => `${dizerAltura(n)} (${metrosDe(n)})`
const andares = (n: number): string => `${n} ${n === 1 ? 'andar' : 'andares'}`

/** Muda a forma escolhida; a mesma régua, arrastada, é um passo só do desfazer. */
function useMudarForma(): (id: string, muda: MudancaDaForma, juntar?: string) => void {
  const noRelevo = useMapStore((s) => s.noRelevo)
  const dizer = useFerramentaDoRelevo((s) => s.dizer)
  return (id, muda, juntar) => dizer(noRelevo((map, piso) => comOGestoNoRelevo(map, piso, mudarForma(cenaDoRelevo(map, piso), id, muda)), juntar)?.avisos.join(' ') ?? '')
}

function ApagarAForma({ id, children }: { readonly id: string; readonly children: string }) {
  const noRelevo = useMapStore((s) => s.noRelevo)
  const escolher = useFerramentaDoRelevo((s) => s.escolher)
  const apagar = (): void => {
    if (noRelevo((map, piso) => comOGestoNoRelevo(map, piso, apagarForma(cenaDoRelevo(map, piso), id))) !== null) escolher(null)
  }
  return <ApagarNoFim onClick={apagar}>{children}</ApagarNoFim>
}

const Largura = ({ valor, aoMudar }: { readonly valor: number; readonly aoMudar: (v: number, juntar: string) => void }) => <Regua id="lb-relevo-largura" rotulo="Largura" limites={[ESTREITA, LARGA]} passo={0.5} dizer={quadrados} valor={valor} aoMudar={aoMudar} />

/** "2 de 3 andares, 9 m de altura": o que coube no tamanho dela, e não só o que foi pedido. */
function tituloDaMontanha(forma: MontanhaDoRelevo): string {
  const { meios } = degrausDaMontanha(forma)
  const pedidos = andares(forma.andares)
  return `${meios.length < forma.andares ? `${meios.length} de ${pedidos}` : pedidos}, ${metrosDe(meios.at(-1)?.altura ?? 0)} de altura`
}

function CartaoDaMontanha({ forma }: { readonly forma?: MontanhaDoRelevo }) {
  const nova = useFerramentaDoRelevo((s) => s.novo.montanha)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  const mudarEsta = useMudarForma()
  const valor = forma ?? nova
  const mudar = (muda: Partial<MontanhaNova> & { readonly material?: MaterialDoRelevo }, juntar?: string): void => {
    mudarNovo('montanha', muda)
    if (forma !== undefined) mudarEsta(forma.id, muda, juntar)
  }
  function sortear(): void {
    if (forma === undefined) return
    const { map, pisoAtivo } = useMapStore.getState()
    const { proximo, formas } = cenaDoRelevo(map, pisoAtivo).piso
    mudarEsta(forma.id, { semente: outraSemente({ proximo, formas }, forma.semente + 1) })
  }
  return (
    <>
      {forma === undefined ? <Cabeca titulo="Montanha nova">Vale para a próxima que você puxar</Cabeca> : <Cabeca titulo="Montanha">{tituloDaMontanha(forma)}</Cabeca>}
      <Regua id="lb-relevo-altura" rotulo="Altura" limites={[1, TETO]} passo={1} dizer={altura} valor={valor.altura} aoMudar={(v, juntar) => mudar({ altura: v }, juntar)} />
      <Regua id="lb-relevo-andares" rotulo="Andares" limites={[1, ANDARES_MAX]} passo={1} dizer={String} valor={valor.andares} aoMudar={(v, juntar) => mudar({ andares: v }, juntar)} />
      <Regua id="lb-relevo-raio" rotulo="Tamanho" limites={RAIO_DA_MONTANHA} passo={0.5} dizer={(r) => `${(r * 2).toLocaleString('pt-BR')} de ponta a ponta`} valor={valor.raio} aoMudar={(v, juntar) => mudar({ raio: v }, juntar)} />
      <div>
        <p className="lb-label lb-relevo-rotulo" aria-hidden="true">Contorno</p>
        <Regua id="lb-relevo-contorno" rotulo="Contorno" {...CONTORNOS} valor={valor.irregular} aoMudar={(v, juntar) => mudar({ irregular: v }, juntar)} />
      </div>
      <Beira valor={valor.beira} aoEscolher={(beira) => mudar({ beira })} />
      <Material semNenhum="Automático" valor={valor.material} aoEscolher={(material) => mudar({ material })}>
        {valor.material === undefined && <p className="lb-field__hint">{DICA_DO_AUTOMATICO}</p>}
      </Material>
      <Chave ligada={valor.escadas} aoMudar={(escadas) => mudar({ escadas })} dica="Uma escada talhada em cada andar.">Escadas até o topo</Chave>
      {forma !== undefined && (
        <>
          <div className="lb-field">
            <button type="button" className="lb-btn lb-btn--primary lb-btn--block" onClick={sortear}>Sorteio novo</button>
            <p className="lb-field__hint">Muda só o contorno e as escadas desta montanha. As outras ficam como estão.</p>
          </div>
          <ApagarAForma id={forma.id}>Apagar a montanha</ApagarAForma>
        </>
      )}
    </>
  )
}

function CartaoDoPenhasco({ forma }: { readonly forma?: PenhascoDoRelevo }) {
  const novo = useFerramentaDoRelevo((s) => s.novo.penhasco)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  const mudarEste = useMudarForma()
  const valor = forma ?? novo
  const mudar = (muda: Partial<PenhascoNovo>, juntar?: string): void => {
    mudarNovo('penhasco', muda)
    if (forma !== undefined) mudarEste(forma.id, muda, juntar)
  }
  return (
    <>
      {forma === undefined ? <Cabeca titulo="Penhasco novo">Vale para o próximo que você puxar</Cabeca> : <Cabeca titulo="Penhasco">{`${metrosDe(forma.altura)} de queda`}</Cabeca>}
      <Regua id="lb-relevo-altura" rotulo="Altura" limites={[1, TETO]} passo={1} dizer={altura} valor={valor.altura} aoMudar={(v, juntar) => mudar({ altura: v }, juntar)} />
      <Regua id="lb-relevo-fundo" rotulo="Largura do alto" limites={FUNDO_DO_PENHASCO} passo={1} dizer={quadrados} valor={valor.fundo} aoMudar={(v, juntar) => mudar({ fundo: v }, juntar)} />
      <Beira valor={valor.beira} aoEscolher={(beira) => mudar({ beira })} />
      <Material semNenhum="Automático" valor={valor.material} aoEscolher={(material) => mudar({ material })}>
        {valor.material === undefined && <p className="lb-field__hint">{DICA_DO_AUTOMATICO}</p>}
      </Material>
      {forma !== undefined && (
        <>
          <button type="button" className="lb-btn lb-btn--block" onClick={() => mudarEste(forma.id, { lado: forma.lado === 1 ? -1 : 1 })}>Virar o lado alto (F)</button>
          <ApagarAForma id={forma.id}>Apagar o penhasco</ApagarAForma>
        </>
      )}
    </>
  )
}

function CartaoDaAltura() {
  const { desce, tamanho, degrau } = useFerramentaDoRelevo((s) => s.novo.altura)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  return (
    <>
      <Cabeca titulo="Subir e descer">{desce ? 'O pincel cava' : 'O pincel ergue'}</Cabeca>
      <Opcoes rotulo="Pincel" opcoes={LADOS} valor={desce ? 'desce' : 'sobe'} aoEscolher={(lado) => mudarNovo('altura', { desce: lado === 'desce' })} />
      <Regua id="lb-relevo-pincel" rotulo="Tamanho do pincel" limites={[PINCEL_DO_RELEVO.min, PINCEL_DO_RELEVO.max]} passo={PINCEL_DO_RELEVO.passo} dizer={quadrados} valor={tamanho} aoMudar={(v) => mudarNovo('altura', { tamanho: v })} />
      <Regua id="lb-relevo-degrau" rotulo="Tamanho do andar" limites={[1, 6]} passo={1} dizer={(n) => `${n} (${metrosDe(n)})`} valor={degrau} aoMudar={(v) => mudarNovo('altura', { degrau: v })} />
      <p className="lb-field__hint">Uma passada muda cada lugar uma vez só. O chão vai de -5 a +20.</p>
    </>
  )
}

/** O tipo da próxima. Fica também no cartão da que acabou de nascer: trocar de escada para ponte não pede um clique a mais. */
function TipoDaProxima({ rotulo }: { readonly rotulo: string }) {
  const que = useFerramentaDoRelevo((s) => s.novo.passagem.que)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">{rotulo}</p>
      <GrupoDeEscolha rotulo={rotulo} className="lb-seg lb-relevo-dois" opcaoClassName="lb-seg__option" opcoes={PASSAGENS} valor={que} aoEscolher={(v) => mudarNovo('passagem', { que: v })} />
    </div>
  )
}

function CartaoDaPassagem() {
  const { que, largura } = useFerramentaDoRelevo((s) => s.novo.passagem)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  return (
    <>
      <Cabeca titulo="Passagem nova">Vale para a próxima que você puxar</Cabeca>
      <TipoDaProxima rotulo="O que é" />
      <Largura valor={largura} aoMudar={(v) => mudarNovo('passagem', { largura: v })} />
      <p className="lb-field__hint">
        {que === 'pedra' || que === 'corda'
          ? `Vai até ${PONTES[que].vao} quadrados, com até ${PONTES[que].desnivel} de diferença entre as pontas. A ficha passa por cima e por baixo.`
          : 'Talhada na rocha. Se o traço cruza vários andares, nasce uma em cada um onde couber, e o recado diz qual faltou.'}
      </p>
    </>
  )
}

function CartaoDoMaterial() {
  const { material, tamanho } = useFerramentaDoRelevo((s) => s.novo.material)
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  return (
    <>
      <Cabeca titulo="Material">Pinte o chão de qualquer andar</Cabeca>
      <Material semNenhum="Automático" valor={material} aoEscolher={(m) => mudarNovo('material', { material: m })}>
        {material === undefined && <p className="lb-field__hint">Devolve ao chão o que o mapa já tem ali.</p>}
      </Material>
      <Regua id="lb-relevo-pincel" rotulo="Tamanho do pincel" limites={[PINCEL_DO_RELEVO.min, PINCEL_DO_RELEVO.max]} passo={PINCEL_DO_RELEVO.passo} dizer={quadrados} valor={tamanho} aoMudar={(v) => mudarNovo('material', { tamanho: v })} />
    </>
  )
}

/** O cartão da forma escolhida no mapa. */
function CartaoDaForma({ forma }: { readonly forma: FormaDoRelevo }) {
  const mudar = useMudarForma()
  const noModo = useFerramentaDoRelevo((s) => s.modo === 'passagem')
  const noRelevo = useMapStore((s) => s.activeTool === 'relevo')
  if (forma.tipo === 'montanha') return forma.vulcao === undefined ? <CartaoDaMontanha key={forma.id} forma={forma} /> : <CartaoDoVulcao key={forma.id} forma={forma} vulcao={forma.vulcao} apagar={<ApagarAForma id={forma.id}>Apagar o vulcão</ApagarAForma>} />
  if (forma.tipo === 'penhasco') return <CartaoDoPenhasco key={forma.id} forma={forma} />
  if (forma.tipo === 'rio' || forma.tipo === 'lago') return <CartaoDaAguaEscolhida aguaId={forma.agua} forma={forma} apagar={<ApagarAForma id={forma.id}>{forma.tipo === 'rio' ? 'Apagar o rio' : 'Apagar o lago'}</ApagarAForma>} />
  if (forma.tipo === 'pincel' || forma.tipo === 'tinta') {
    const pintura = forma.tipo === 'tinta'
    return (
      <>
        <Cabeca titulo={pintura ? 'Pintura' : 'Pincelada'}>{pintura ? 'O material de um pedaço do chão' : `${forma.sobe > 0 ? 'Subiu' : 'Desceu'} o chão em ${Math.abs(forma.sobe)}`}</Cabeca>
        <ApagarAForma id={forma.id}>{pintura ? 'Apagar a pintura' : 'Apagar a pincelada'}</ApagarAForma>
      </>
    )
  }
  // A muralha se muda pela peça dela, no Objeto.
  if (forma.tipo === 'muralha') return null
  const largura = <Largura valor={forma.largura} aoMudar={(v, juntar) => mudar(forma.id, { largura: v }, juntar)} />
  const proxima = noModo && noRelevo ? <TipoDaProxima rotulo="A próxima que você puxar" /> : null
  if (forma.tipo === 'ponte') {
    return (
      <>
        <Cabeca titulo={forma.que === 'pedra' ? 'Ponte de pedra' : 'Ponte de corda'}>{`${quadrados(Math.round(Math.hypot(forma.b[0] - forma.a[0], forma.b[1] - forma.a[1])))} de vão`}</Cabeca>
        {largura}
        <p className="lb-field__hint">A ficha passa por cima ou por baixo conforme o andar de onde vem. Solte com Ctrl para ela ficar em cima, e com Ctrl e Shift para ficar embaixo. Os moradores e os personagens com rotina atravessam sozinhos. A gente da rua atravessa quando há rua pintada nas duas pontas.</p>
        {proxima}
        <ApagarAForma id={forma.id}>Apagar a ponte</ApagarAForma>
      </>
    )
  }
  const escada = forma.que === 'escada'
  return (
    <>
      <Cabeca titulo={escada ? 'Escada' : 'Rampa'}>{`Do andar ${dizerAltura(forma.de)} ao ${dizerAltura(forma.para)}`}</Cabeca>
      {largura}
      <p className="lb-field__hint">Se um dos dois andares sair do lugar, ela sai junto e o recado avisa.</p>
      {proxima}
      <ApagarAForma id={forma.id}>{escada ? 'Apagar a escada' : 'Apagar a rampa'}</ApagarAForma>
    </>
  )
}

function CartaoDoModo({ modo }: { readonly modo: ModoDoRelevo }) {
  if (modo === 'montanha') return <CartaoDaMontanha />
  if (modo === 'penhasco') return <CartaoDoPenhasco />
  if (modo === 'altura') return <CartaoDaAltura />
  if (modo === 'passagem') return <CartaoDaPassagem />
  if (modo === 'agua') return <CartaoDaAguaNova />
  if (modo === 'vulcao') return <CartaoDoVulcaoNovo />
  return modo === 'material' ? <CartaoDoMaterial /> : null
}

function useFormaEscolhida(): FormaDoRelevo | undefined {
  const escolhido = useFerramentaDoRelevo((s) => s.escolhido)
  return useMapStore((s) => (escolhido === null ? undefined : alturasDoAndar(s.map, s.pisoAtivo)?.formas.find((f) => f.id === escolhido)))
}

/** Com a Selecionar na mão: o cartão da forma que o clique na pedra escolheu, ou o que a ficha mostraria sem isso. */
export function CartaoDaSetaNoRelevo({ senao }: { readonly senao: ReactNode }) {
  const forma = useFormaEscolhida()
  const recado = useFerramentaDoRelevo((s) => s.recado)
  if (forma === undefined) return <>{senao}</>
  return (
    <section className="lb-section" aria-label="Relevo">
      {recado !== '' && <p className="lb-field__hint lb-cidade-recado" role="status">{recado}</p>}
      <CartaoDaForma forma={forma} />
    </section>
  )
}

/** O Barranco de terra, por dentro do Relevo: os modos por cima e o painel de sempre embaixo. */
export function BarrancoDeTerra() {
  return (
    <>
      <section className="lb-section" aria-label="Relevo">
        <ModosDoRelevo />
      </section>
      <BarrancoControls />
    </>
  )
}

export function FichaDoRelevo() {
  const modo = useFerramentaDoRelevo((s) => s.modo)
  const recado = useFerramentaDoRelevo((s) => s.recado)
  const puxando = useFerramentaDoRelevo((s) => s.puxando)
  const aguaTocada = useFerramentaDoRelevo((s) => s.aguaTocada)
  const forma = useFormaEscolhida()
  return (
    <section className="lb-section" aria-label="Relevo">
      <ModosDoRelevo />
      <p className={`lb-field__hint lb-cidade-recado${puxando?.ruim === true ? ' lb-relevo-recusa' : ''}`} role="status">{puxando?.texto ?? (recado === '' ? DICAS[modo] : recado)}</p>
      <ChaveDasArvores modo={modo} />
      {forma !== undefined ? <CartaoDaForma forma={forma} /> : aguaTocada !== null ? <CartaoDaAguaEscolhida aguaId={aguaTocada} /> : <CartaoDoModo modo={modo} />}
      <details className="lb-relevo-cara" open={modo === 'mover' && forma === undefined}>
        <summary>O relevo deste piso</summary>
        <div className="lb-relevo-cara__dentro">
          <AparenciaDoRelevo />
        </div>
      </details>
    </section>
  )
}
