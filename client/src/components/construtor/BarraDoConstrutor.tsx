/** A BARRA DO CONSTRUTOR: o que ele faz (selecionar, bairro, rua, prédio, gente, verde, chão, apagar, vistas) e, em cima, a gaveta de quem está na mão. */
import { useShallow } from 'zustand/react/shallow'
import { marDaCosta } from '../../regras/cidade/obstaculos'
import { ESTILOS, LOJAS, PLANTAS, PONTES, PREDIOS, RUAS, SOLTAS, TRACADOS, ZONAS, tipoDeRua, tituloDaZona, type Opcao } from '../../regras/construtor/catalogo'
import { MATERIAIS_DA_MAO } from '../../regras/construtor/chaoNaMao'
import type { EstiloDaCasa, GrupoDePlanta, TipoDeLote } from '../../regras/construtor/tipos'
import { ehArea, useMaoDoConstrutor, type FormaDoTraco, type GavetaDoConstrutor, type GavetaQuePoe, type OQueSai } from '../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../stores/mapStore'
import { pegarACidade } from '../../stores/pegarACidade'
import { Escolha } from '../cidade/Escolha'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { EscolhaDaForma } from '../formaDoTraco/EscolhaDaForma'
import { Toggle } from '../Toggle'
import { ControlesDaGente, FRASE_DA_GENTE } from './gente/NaTela'
import { Botao, Contador, Icone, Lista, Medida, Paletas, Quadros, TRACOS, emCasas, emPalavras, miniatura, oQueSeDesenha, quadroDeChao } from './pecas'
import { useOlhar } from './useOlhar'
import { GavetaDasVistas } from './vistas/Vistas'
import './construtor.css'

export const GAVETAS: readonly { readonly id: GavetaDoConstrutor; readonly nome: string; readonly frase: string }[] = [
  { id: 'selecionar', nome: 'Selecionar', frase: 'Clique numa coisa do mapa para abrir a ficha dela; clique de novo no bairro para pegar só o quarteirão. Arraste no vazio para escolher várias; Shift junta mais uma.' },
  { id: 'zonas', nome: 'Bairros', frase: 'Desenhe a forma do bairro: ruas e casas nascem dentro dela na hora.' },
  { id: 'ruas', nome: 'Ruas', frase: 'A rua cria lotes dos dois lados. Dentro de um bairro, o que nasce na beira dela é do bairro.' },
  { id: 'predios', nome: 'Prédios', frase: 'Um clique põe. Perto de uma rua a casa vira de frente para ela; R gira, Alt solta da rua.' },
  { id: 'gente', nome: 'Gente', frase: 'Quem mora em cada casa, e quem anda solto na rua.' },
  { id: 'verde', nome: 'Verde', frase: 'Planta, e tira o que há: o que você plantou e o que nasceu sozinho.' },
  { id: 'chao', nome: 'Chão', frase: 'Põe terra, areia, pedra ou grama onde você quiser, por baixo das ruas e das casas.' },
  { id: 'apagar', nome: 'Apagar', frase: 'Pinte por cima do que deve sair. O que está trancado fica.' },
  { id: 'vistas', nome: 'Vistas', frase: 'Cores no mapa para enxergar a cidade por gente, ofício, tipo de casa, riqueza ou perigo.' },
]
const FORMAS: Readonly<Record<FormaDoTraco, { readonly nome: string; readonly dica: string }>> = {
  mao: { nome: 'À mão', dica: 'Arraste e solte. Com Shift, sai reto.' },
  curva: { nome: 'Curva', dica: 'Clique em cada ponto. Dois cliques ou Enter termina; Backspace tira o último.' },
  reta: { nome: 'Reta', dica: 'Arraste do começo ao fim. Com Shift, encaixa no ângulo.' },
  grade: { nome: 'Grade', dica: 'Arraste um retângulo: ele se enche de ruas.' },
  circulo: { nome: 'Círculo', dica: 'Arraste do meio para fora.' },
  pincel: { nome: 'Pincel', dica: 'Pinte arrastando.' },
  quarteirao: { nome: 'Quarteirão', dica: 'Clique dentro de um quarteirão.' },
  retangulo: { nome: 'Retângulo', dica: 'Arraste de um canto ao outro.' },
  poligono: { nome: 'Polígono', dica: 'Clique em cada canto. Dois cliques ou Enter fecha; Backspace tira o último.' },
  laco: { nome: 'À mão', dica: 'Desenhe a volta e solte.' },
}
const DA_RUA: readonly FormaDoTraco[] = ['mao', 'curva', 'reta', 'grade', 'circulo']
const DO_BAIRRO: readonly FormaDoTraco[] = ['laco', 'retangulo', 'circulo', 'poligono', 'pincel', 'quarteirao']
const DE_MANCHA: readonly FormaDoTraco[] = ['pincel', 'quarteirao', 'retangulo', 'circulo', 'poligono', 'laco']
const DA_BEIRA: readonly FormaDoTraco[] = ['pincel', 'laco', 'retangulo', 'circulo', 'poligono']

const LADO_DO_QUARTEIRAO = [12, 90] as const // as const: o menor e o maior, não uma lista
const DOS_LOTES: readonly (TipoDeLote | 'nada')[] = ['nada', 'simples', 'densas', 'nobre', 'comercio', 'oficina', 'porto', 'templo']
export const LOJAS_NA_LISTA: readonly Opcao<string>[] = [
  ['costume', 'A de costume'],
  ['nada', 'Nada'],
  ...Object.entries(LOJAS).flatMap(([id, loja]): Opcao<string>[] => (loja === undefined ? [] : [[id, loja.nome]])).sort((a, b) => a[1].localeCompare(b[1], 'pt')),
]
export const ESTILOS_NA_TELA: readonly { readonly id: EstiloDaCasa; readonly nome: string }[] = [
  { id: 'medieval', nome: ESTILOS.medieval.nome }, { id: 'costeiro', nome: ESTILOS.costeiro.nome }, { id: 'imperio', nome: ESTILOS.imperio.nome }, { id: 'moderno', nome: ESTILOS.moderno.nome },
]
export const TRACADOS_NA_TELA = TRACADOS.map(([id, nome]) => ({ id, nome }))
const GRUPOS_DE_PLANTA: readonly GrupoDePlanta[] = ['arvore', 'palmeira', 'oliveira', 'moita', 'flor', 'pedra']
export const PLANTAS_NA_TELA = GRUPOS_DE_PLANTA.map((id) => ({ id, nome: PLANTAS[id].nome, img: miniatura(`planta-${id}`) }))
export const RUAS_NA_TELA = RUAS.map(({ id, nome }) => ({ id, nome, img: miniatura(`rua-${id}`) }))

export default function BarraDoConstrutor() {
  const { gaveta, fechada, abrir, recolher } = useMaoDoConstrutor(useShallow((s) => ({ gaveta: s.gaveta, fechada: s.fechada, abrir: s.abrir, recolher: s.recolher })))
  return (
    <div className="lb-ctr-pe">
      {!fechada && (
        <div className="lb-ctr-gaveta" data-gaveta={gaveta} id="lb-ctr-gaveta">
          <Gaveta gaveta={gaveta} />
        </div>
      )}
      <div className="lb-ctr-categorias" role="toolbar" aria-label="Construtor de cidade">
        {GAVETAS.map(({ id, nome, frase }, k) => (
          <button key={id} type="button" className="lb-ctr-categoria" aria-pressed={id === gaveta} title={`${frase} Tecla ${k + 1}.`} onClick={() => (id === gaveta ? recolher() : abrir(id))}>
            <Icone nome={id} />
            <span>{nome}</span>
          </button>
        ))}
        <span className="lb-ctr-risco" aria-hidden="true" />
        <button type="button" className="lb-ctr-categoria lb-ctr-categoria--pronta" title="Faz uma cidade inteira num clique: murada, costeira, arquipélago, império e outros formatos." onClick={pegarACidade}>
          <Icone nome="cidade" />
          <span>Cidade pronta</span>
        </button>
      </div>
    </div>
  )
}

function Gaveta({ gaveta }: { readonly gaveta: GavetaDoConstrutor }) {
  if (gaveta === 'zonas') return <DosBairros />
  if (gaveta === 'ruas') return <DasRuas />
  if (gaveta === 'predios') return <DosPredios />
  if (gaveta === 'gente') return <DaGente />
  if (gaveta === 'vistas') return <GavetaDasVistas />
  if (gaveta === 'verde') return <DoVerde />
  if (gaveta === 'chao') return <DoChao />
  if (gaveta === 'apagar') return <DeApagar />
  return <p className="lb-ctr-dica">{GAVETAS[0].frase}</p>
}

function DicaEFica({ gaveta, dica }: { readonly gaveta: GavetaQuePoe; readonly dica: string }) {
  const fica = useMaoDoConstrutor((s) => s.fica[gaveta])
  const ficar = useMaoDoConstrutor((s) => s.ficar)
  return (
    <div className="lb-ctr-alto">
      <p className="lb-ctr-dica">{dica}</p>
      <Toggle label="Ficar na mão" checked={fica} onChange={(v) => ficar(gaveta, v)} />
    </div>
  )
}

/** O seletor de formas do programa. A dica da escolhida já está na frase do alto da gaveta. */
const Formas = ({ formas, valor, aoEscolher }: { readonly formas: readonly FormaDoTraco[]; readonly valor: FormaDoTraco; readonly aoEscolher: (forma: FormaDoTraco) => void }) => (
  <div className="lb-ctr-formas">
    <EscolhaDaForma<FormaDoTraco> formas={[]} extras={formas.map((f) => ({ valor: f, nome: FORMAS[f].nome, traco: TRACOS[f], dica: FORMAS[f].dica }))} valor={valor} aoEscolher={aoEscolher} />
  </div>
)

function EstiloECores() {
  const { estilo, cores, vestir } = useMaoDoConstrutor(useShallow((s) => ({ estilo: s.estilo, cores: s.cores, vestir: s.vestir })))
  return (
    <>
      <Escolha rotulo="Estilo do que nascer" opcoes={ESTILOS_NA_TELA} valor={estilo} aoEscolher={(e) => vestir(e)} />
      <Paletas estilo={estilo} valor={cores} aoEscolher={(c) => vestir(estilo, c)} />
    </>
  )
}

/** Trocar de modo troca a forma quando a de antes não serve nele. */
const queServe = (formas: readonly FormaDoTraco[], forma: FormaDoTraco): FormaDoTraco => (formas.includes(forma) ? forma : formas[0])

function DosBairros() {
  const o = useMaoDoConstrutor((s) => s.zonas)
  const estilo = useMaoDoConstrutor((s) => s.estilo)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  if (o.zona !== 0) return <NaBeira />
  const area = ehArea(o.tipo)
  const nome = (area ? (o.tipo === 'praca' ? 'a praça' : 'a plantação') : ZONAS[o.tipo].nome.toLowerCase())
  const formas = o.modo === 'por' ? (area ? DO_BAIRRO.filter((f) => f !== 'quarteirao') : DO_BAIRRO) : DE_MANCHA
  const frase = o.modo === 'tirar' ? 'As casas que nasceram sozinhas saem e o lugar fica vazio. As suas ficam.'
    : o.modo === 'refazer' ? 'Outras casas no pedaço. O que você mexeu à mão fica.'
    : o.modo === 'pintar' ? 'Pinta a beira das ruas que já existem. Num bairro, muda só aquele pedaço.'
    : area ? `Desenhe onde fica ${nome}. Dentro de um bairro, as ruas dele abrem lugar.`
    : o.forma === 'quarteirao' ? 'Só as casas daquele quarteirão viram este tipo.' : GAVETAS[1].frase
  const modos = [{ id: 'por' as const, nome: area ? 'Faz o lugar' : 'Faz o bairro' }, ...(area ? [] : [{ id: 'pintar' as const, nome: 'Só pinta' }]), { id: 'tirar' as const, nome: 'Esvazia' }, { id: 'refazer' as const, nome: 'Refaz as casas' }] // as const: cada id é um modo do traço
  return (
    <>
      <DicaEFica gaveta="zonas" dica={`${frase} ${FORMAS[o.forma].dica}`} />
      <div className="lb-ctr-pecas">
        <Quadros rotulo="O que nasce no bairro" opcoes={oQueSeDesenha(estilo)} valor={o.tipo} aoEscolher={(tipo) => {
          const modo = o.modo === 'pintar' && ehArea(tipo) ? 'por' : o.modo
          mexer('zonas', { tipo, modo, forma: ehArea(tipo) && o.forma === 'quarteirao' ? 'laco' : o.forma })
        }} />
      </div>
      <div className="lb-ctr-controles">
        <Formas formas={formas} valor={o.forma} aoEscolher={(forma) => mexer('zonas', { forma })} />
        <Escolha rotulo="O que o traço faz" opcoes={modos} valor={o.modo === 'aumentar' || o.modo === 'diminuir' ? null : o.modo} aoEscolher={(modo) => mexer('zonas', { modo, forma: queServe(modo === 'por' ? DO_BAIRRO : DE_MANCHA, o.forma) })} />
        {o.forma === 'pincel' && <TamanhoDoPincel valor={o.raio} aoMudar={(raio) => mexer('zonas', { raio })} />}
        {o.modo === 'por' && !area && o.forma !== 'quarteirao' && (
          <>
            <Escolha rotulo="Como as ruas nascem" opcoes={TRACADOS_NA_TELA} valor={o.tracado} aoEscolher={(tracado) => mexer('zonas', { tracado })} />
            {o.forma !== 'retangulo' && o.forma !== 'circulo' && <Toggle label="Beira arredondada" checked={o.curva} onChange={(curva) => mexer('zonas', { curva })} />}
            <Medida rotulo="Casas tortas" limites={[0, 1]} passo={0.05} valor={o.torto} dizer={TORTAS} aoMudar={(torto) => mexer('zonas', { torto })} />
          </>
        )}
        {!area && o.modo !== 'tirar' && o.modo !== 'refazer' && o.tipo !== 'vazio' && <EstiloECores />}
      </div>
    </>
  )
}
export const TORTAS = emPalavras('em linha', 'um pouco', 'bem tortas', [0.1, 0.6])

const TamanhoDoPincel = ({ valor, aoMudar }: { readonly valor: number; readonly aoMudar: (raio: number) => void }) => (
  <div className="lb-ctr-pincel">
    <Medida rotulo="Tamanho do pincel" limites={[1.5, 40]} passo={0.5} valor={valor} dizer={(v) => emCasas(v * 2)} aoMudar={aoMudar} />
  </div>
)

/** O pincel que aumenta ou diminui um bairro: até dizer Pronto, a gaveta é só dele. */
function NaBeira() {
  const o = useMaoDoConstrutor((s) => s.zonas)
  const { mexer, mexerNaBeira, largarABeira } = useMaoDoConstrutor.getState()
  const zona = useOlhar()?.pega('zonas', o.zona) ?? null
  const aumenta = o.modo === 'aumentar'
  return (
    <>
      <div className="lb-ctr-alto">
        <p className="lb-ctr-dica"><b>{`Mexendo em: ${zona === null ? 'o bairro' : tituloDaZona(zona)}.`}</b>{aumenta ? ' Pinte para fora da beira: o bairro cresce até ali.' : ' Pinte por cima da beira: o que você pintar sai do bairro.'} {FORMAS[o.forma].dica}</p>
        <Botao ic="certo" texto="Pronto" ao={() => { largarABeira() }} />
      </div>
      <div className="lb-ctr-controles">
        <Escolha rotulo="O pincel" opcoes={[{ id: 'aumentar', nome: 'Aumenta' }, { id: 'diminuir', nome: 'Diminui' }]} valor={aumenta ? 'aumentar' : 'diminuir'} aoEscolher={(id) => mexerNaBeira(o.zona, id === 'aumentar')} />
        <Formas formas={DA_BEIRA} valor={o.forma} aoEscolher={(forma) => mexer('zonas', { forma })} />
        {o.forma === 'pincel' && <TamanhoDoPincel valor={o.raio} aoMudar={(raio) => mexer('zonas', { raio })} />}
      </div>
    </>
  )
}

function DasRuas() {
  const o = useMaoDoConstrutor((s) => s.ruas)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  const [w, d] = o.quarteirao
  return (
    <>
      <DicaEFica gaveta="ruas" dica={`${GAVETAS[2].frase} ${FORMAS[o.forma].dica}`} />
      <div className="lb-ctr-pecas">
        <Quadros rotulo="Tipo de rua" opcoes={RUAS_NA_TELA} valor={o.tipo} aoEscolher={(tipo) => mexer('ruas', { tipo, largura: 0 })} />
      </div>
      <div className="lb-ctr-controles">
        <Formas formas={DA_RUA} valor={o.forma} aoEscolher={(forma) => mexer('ruas', { forma })} />
        {o.forma === 'grade' && (
          <div className="lb-ctr-coluna">
            <Contador rotulo="Quarteirão, de lado" valor={w} limites={LADO_DO_QUARTEIRAO} aoMudar={(v) => mexer('ruas', { quarteirao: [v, d] })} />
            <Contador rotulo="Quarteirão, de fundo" valor={d} limites={LADO_DO_QUARTEIRAO} aoMudar={(v) => mexer('ruas', { quarteirao: [w, v] })} />
          </div>
        )}
        <Medida rotulo="Largura" limites={[1.2, 10]} passo={0.2} valor={o.largura || tipoDeRua(o.tipo).largura} dizer={emCasas} aoMudar={(largura) => mexer('ruas', { largura })} />
        <div className="lb-field">
          <p className="lb-label lb-cidade-titulo">O que nasce dos lados</p>
          <Chapas rotulo="O que nasce dos lados" opcoes={DOS_LOTES} valor={o.nascem ?? 'nada'} aoEscolher={(id) => mexer('ruas', { nascem: id === 'nada' ? null : id })} />
        </div>
        {o.nascem !== null && <Escolha rotulo="De que lado" opcoes={DE_QUE_LADO} valor={o.lados} aoEscolher={(lados) => mexer('ruas', { lados })} />}
        <Lista rotulo="Passando pela água" opcoes={PONTES} valor={o.travessia} aoEscolher={(travessia) => mexer('ruas', { travessia })} />
        {o.nascem !== null && <EstiloECores />}
      </div>
    </>
  )
}
/** O lado é o de quem anda do começo ao fim da rua. No mapa o y cresce para baixo, e por isso a faixa `e` cai à direita dele. */
const DE_QUE_LADO = [{ id: 'ed' as const, nome: 'Dos dois' }, { id: 'd' as const, nome: 'Só do esquerdo' }, { id: 'e' as const, nome: 'Só do direito' }] // as const: cada id é um valor de `lados`
const SEM_COR = '#6b665c'
export function Chapas({ rotulo, opcoes, valor, aoEscolher }: { readonly rotulo: string; readonly opcoes: readonly (TipoDeLote | 'nada')[]; readonly valor: TipoDeLote | 'nada' | null; readonly aoEscolher: (valor: TipoDeLote | 'nada') => void }) {
  const nomeDe = (id: TipoDeLote | 'nada'): string => (id === 'nada' ? 'Nada' : ZONAS[id].nome)
  return (
    <GrupoDeEscolha
      rotulo={rotulo}
      className="lb-ctr-chapas"
      opcaoClassName="lb-ctr-chapa"
      opcoes={opcoes.map((id) => ({ valor: id, nome: nomeDe(id) }))}
      valor={valor}
      aoEscolher={aoEscolher}
      desenhar={(id) => (
        <>
          <i className="lb-ctr-ponto" style={{ background: id === 'nada' ? SEM_COR : ZONAS[id].cor }} />
          <span>{nomeDe(id)}</span>
        </>
      )}
    />
  )
}

function DosPredios() {
  const o = useMaoDoConstrutor((s) => s.predios)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  const casas = o.grupo === 'predio'
  const opcoes = casas ? PREDIOS.map(({ id, nome }) => ({ id, nome, img: miniatura(`predio-${id}`) })) : SOLTAS.map(({ id, nome }) => ({ id, nome, img: miniatura(`solta-${id}`) }))
  return (
    <>
      <DicaEFica gaveta="predios" dica={casas ? GAVETAS[3].frase : 'Um clique põe a peça no chão. R gira.'} />
      <div className="lb-ctr-pecas">
        <Quadros rotulo={casas ? 'Casas e prédios' : 'Peças soltas'} opcoes={opcoes} valor={o.peca} aoEscolher={(peca) => mexer('predios', { peca })} />
      </div>
      <div className="lb-ctr-controles">
        <Escolha rotulo="Mostrar" opcoes={[{ id: 'predio', nome: 'Casas' }, { id: 'solta', nome: 'Peças soltas' }]} valor={o.grupo} aoEscolher={(grupo) => mexer('predios', { grupo, peca: grupo === 'predio' ? PREDIOS[0].id : SOLTAS[0].id })} />
        {casas && <Lista rotulo="O que funciona nela" opcoes={LOJAS_NA_LISTA} valor={o.loja === null ? 'costume' : o.loja || 'nada'} aoEscolher={(id) => mexer('predios', { loja: id === 'costume' ? null : id === 'nada' ? '' : id })} />}
        {casas && o.girado && <Botao ic="ruas" texto="Virar de frente para a rua" ao={() => mexer('predios', { girado: false, giro: 0 })} />}
        {casas && <EstiloECores />}
      </div>
      {casas && !o.girado && <p className="lb-ctr-nota">A casa que você põe é sua: refazer o bairro não mexe nela.</p>}
    </>
  )
}

function DaGente() {
  const { faz, forma, raio } = useMaoDoConstrutor((s) => s.gente)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  const pinta = faz === 'poe' || faz === 'tira'
  return (
    <>
      {faz === 'ver' ? <p className="lb-ctr-dica">{FRASE_DA_GENTE.ver}</p> : <DicaEFica gaveta="gente" dica={`${FRASE_DA_GENTE[faz]}${pinta ? ` ${FORMAS[forma].dica}` : ''}`} />}
      <ControlesDaGente formas={
        <>
          <Formas formas={DE_MANCHA} valor={forma} aoEscolher={(nova) => mexer('gente', { forma: nova })} />
          {forma === 'pincel' && <TamanhoDoPincel valor={raio} aoMudar={(novo) => mexer('gente', { raio: novo })} />}
        </>
      } />
    </>
  )
}

const O_QUE_SAI: readonly { readonly id: OQueSai; readonly nome: string }[] = [{ id: 'tudo', nome: 'Tudo' }, { id: 'arvores', nome: 'Árvores' }, { id: 'moitas', nome: 'Moitas e flores' }, { id: 'pedras', nome: 'Pedras' }, { id: 'rocas', nome: 'Roças' }]
const FRASE_DO_VERDE = {
  planta: GAVETAS[5].frase,
  tira: 'O que você pintar sai e não nasce de novo ali, nem quando o bairro se refaz.',
  devolve: 'O que você tirou volta a nascer onde você pintar.',
}
function DoVerde() {
  const o = useMaoDoConstrutor((s) => s.verde)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  return (
    <>
      <DicaEFica gaveta="verde" dica={`${FRASE_DO_VERDE[o.faz]} ${FORMAS[o.forma].dica}`} />
      {o.faz === 'planta' && (
        <div className="lb-ctr-pecas">
          <Quadros rotulo="O que plantar" opcoes={PLANTAS_NA_TELA} valor={o.grupo} aoEscolher={(grupo) => mexer('verde', { grupo })} />
        </div>
      )}
      <div className="lb-ctr-controles">
        <Escolha rotulo="O pincel" opcoes={[{ id: 'planta', nome: 'Planta' }, { id: 'tira', nome: 'Tira' }, { id: 'devolve', nome: 'Devolve' }]} valor={o.faz} aoEscolher={(faz) => mexer('verde', { faz })} />
        {o.faz !== 'planta' && <Escolha rotulo={o.faz === 'tira' ? 'O que sai' : 'O que volta'} opcoes={O_QUE_SAI} valor={o.sai} aoEscolher={(sai) => mexer('verde', { sai })} />}
        <Formas formas={DE_MANCHA} valor={o.forma} aoEscolher={(forma) => mexer('verde', { forma })} />
        {o.forma === 'pincel' && <TamanhoDoPincel valor={o.raio} aoMudar={(raio) => mexer('verde', { raio })} />}
        {o.faz === 'planta' && <Medida rotulo="Quanto planta" limites={[0.15, 1]} passo={0.05} valor={o.quanto} dizer={emPalavras('poucas', 'algumas', 'muitas', [0.4, 0.75])} aoMudar={(quanto) => mexer('verde', { quanto })} />}
      </div>
      {o.faz !== 'planta' && <p className="lb-ctr-nota">Uma árvore só: clique nela com Selecionar. Para tirar as de fora dos bairros de uma vez, veja a ficha da cidade.</p>}
    </>
  )
}

const CHAOS_NA_TELA = MATERIAIS_DA_MAO.map(({ id, nome, cor }) => ({ id, nome, img: quadroDeChao(cor) }))
const FRASE_DO_CHAO = {
  poe: GAVETAS[6].frase,
  tira: 'Tira o chão que você pôs: o da cidade volta, com as plantas dele.',
  aterra: 'O mar vira terra onde você pintar, com praia na beira nova.',
  alaga: 'Vira água onde você pintar.',
}
function DoChao() {
  const o = useMaoDoConstrutor((s) => s.chao)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  const temMar = useMapStore((s) => marDaCosta(s.map) !== undefined)
  const pinceis = [{ id: 'poe' as const, nome: 'Põe' }, { id: 'tira' as const, nome: 'Tira' }, ...(temMar ? [{ id: 'aterra' as const, nome: 'Terra no mar' }] : []), { id: 'alaga' as const, nome: 'Água' }] // as const: cada id é um jeito do pincel
  const faz = o.faz === 'aterra' && !temMar ? 'poe' : o.faz
  return (
    <>
      <DicaEFica gaveta="chao" dica={`${FRASE_DO_CHAO[faz]} ${FORMAS[o.forma].dica}`} />
      {faz === 'poe' && (
        <div className="lb-ctr-pecas">
          <Quadros rotulo="Que chão" opcoes={CHAOS_NA_TELA} valor={o.material} aoEscolher={(material) => mexer('chao', { material })} />
        </div>
      )}
      <div className="lb-ctr-controles">
        <Escolha rotulo="O pincel" opcoes={pinceis} valor={faz} aoEscolher={(novo) => mexer('chao', { faz: novo })} />
        <Formas formas={DA_BEIRA} valor={o.forma} aoEscolher={(forma) => mexer('chao', { forma })} />
        {o.forma === 'pincel' && <TamanhoDoPincel valor={o.raio} aoMudar={(raio) => mexer('chao', { raio })} />}
        {faz === 'poe' && <Toggle label="As plantas de baixo saem" checked={o.plantas} onChange={(plantas) => mexer('chao', { plantas })} />}
      </div>
    </>
  )
}

function DeApagar() {
  const o = useMaoDoConstrutor((s) => s.apagar)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  return (
    <>
      <DicaEFica gaveta="apagar" dica={`${GAVETAS[7].frase} ${FORMAS[o.forma].dica}`} />
      <div className="lb-ctr-controles">
        <Escolha rotulo="O que sai" opcoes={[{ id: 'plantas', nome: 'Só as plantas' }, { id: 'casas', nome: 'Só as casas' }, { id: 'tudo', nome: 'Casas e plantas' }]} valor={o.oQue} aoEscolher={(oQue) => mexer('apagar', { oQue })} />
        <Formas formas={DE_MANCHA} valor={o.forma} aoEscolher={(forma) => mexer('apagar', { forma })} />
        {o.forma === 'pincel' && <TamanhoDoPincel valor={o.raio} aoMudar={(raio) => mexer('apagar', { raio })} />}
      </div>
      <p className="lb-ctr-nota">Uma coisa só: clique nela com Selecionar e aperte Delete.</p>
    </>
  )
}
