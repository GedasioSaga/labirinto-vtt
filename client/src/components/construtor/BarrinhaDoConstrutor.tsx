/** A BARRINHA: o que mais se faz com o que está escolhido, ao lado dele. Quem a leva pelo mapa é `ligarAoMapa`. */
import { LARGURA_DA_AGUA, LARGURA_DA_OBRA } from '../../regras/construtor/catalogo'
import { ehIlhaInteira } from '../../regras/construtor/costa'
import { ehMarComTerra } from '../../regras/construtor/naTela'
import type { AguaDaCidade, Casa, Escolhido, Muro, Obra, Planta, Rua, Zona } from '../../regras/construtor/tipos'
import type { Olhar } from '../../regras/construtor/olhar'
import { useConstrutorStore } from '../../stores/construtor/construtorStore'
import { fazerNoConstrutor } from '../../stores/construtor/fazerNoConstrutor'
import { apagarOEscolhido, duplicarOEscolhido, girarOEscolhido, mexerNaCosta, mudarTamanho, PASSO_DO_TAMANHO, refazerOQuarteirao, tamanhosDa, trancar, umQuartoDeVolta, type ComTranca } from '../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor } from '../../stores/construtor/maoDoConstrutor'
import { PASSO_DO_GIRO } from './maoNoMapa'
import { Icone, type NomeDoIcone } from './pecas'
import { useEscolhidos, useOlhar } from './useOlhar'

export const MAIS_ANDARES = 20

/** O botão da barrinha do relevo: a mesma peça ao lado do que está escolhido, seja forma ou casa. */
const Botao = ({ ic, texto, titulo, ao, perigo = false, ligado, parado = false }: { readonly ic: NomeDoIcone; readonly texto: string; readonly titulo?: string; readonly ao: () => void; readonly perigo?: boolean; readonly ligado?: boolean; readonly parado?: boolean }) => (
  <button type="button" className={`lb-forma__botao${perigo ? ' lb-ctr-perigo' : ''}`} title={titulo} aria-pressed={ligado} disabled={parado} aria-disabled={parado || undefined} onClick={ao}>
    <Icone nome={ic} />
    {texto}
  </button>
)
const Copiar = () => <Botao ic="copiar" texto="Copiar" titulo="Põe uma cópia ao lado. Ctrl+D" ao={duplicarOEscolhido} />
const Apagar = ({ texto = 'Apagar' }: { readonly texto?: string }) => <Botao ic="apagar" texto={texto} titulo="Delete" perigo ao={apagarOEscolhido} />

export function BarrinhaDoConstrutor() {
  const olhar = useOlhar()
  const itens = useEscolhidos(olhar)
  const quarteirao = useConstrutorStore((s) => s.selecao.quarteirao)
  const pedido = useMaoDoConstrutor((s) => s.pedido)
  // Quem está vendo gente ou cores clica de casa em casa: a barrinha tapava a vizinha, com o Apagar em cima dela.
  const soOlhando = useMaoDoConstrutor((s) => s.gaveta === 'gente' || s.gaveta === 'vistas')
  if (olhar === null || pedido !== null || soOlhando) return null
  if (quarteirao !== null) return <DoQuarteirao olhar={olhar} em={quarteirao} />
  if (itens.length > 1) {
    return (
      <>
        <Botao ic="girar" texto="Girar" titulo="Gira o grupo um pouco. Tecla R" ao={() => girarOEscolhido(PASSO_DO_GIRO)} />
        <Copiar />
        <Apagar />
      </>
    )
  }
  const unico = itens.at(0)
  return unico === undefined ? null : <DeUm olhar={olhar} item={unico} />
}

function DeUm({ olhar, item: { tabela, id } }: { readonly olhar: Olhar; readonly item: Escolhido }) {
  const zona = tabela === 'zonas' ? olhar.pega('zonas', id) : null
  if (zona !== null) return <DoBairro zona={zona} vazios={olhar.vaziosDe(id)} />
  const casa = tabela === 'casas' ? olhar.pega('casas', id) : null
  if (casa !== null) return <DaCasa casa={casa} />
  const rua = tabela === 'ruas' ? olhar.pega('ruas', id) : null
  if (rua !== null) return <DaRua rua={rua} />
  const agua = tabela === 'aguas' ? olhar.pega('aguas', id) : null
  if (agua !== null) return <DaAgua agua={agua} olhar={olhar} />
  const obra = tabela === 'obras' ? olhar.pega('obras', id) : null
  if (obra !== null) return <DaObra obra={obra} />
  const muro = tabela === 'muros' ? olhar.pega('muros', id) : null
  if (muro !== null) return <DoMuro muro={muro} />
  const planta = tabela === 'plantas' ? olhar.pega('plantas', id) : null
  return (
    <>
      {planta !== null && <DaPlanta planta={planta} />}
      <Copiar />
      <Apagar />
    </>
  )
}

const Trancar = ({ item, trancada = false }: { readonly item: ComTranca; readonly trancada?: boolean }) => (
  <Botao ic={trancada ? 'tranca' : 'destranca'} texto={trancada ? 'Destrancar' : 'Trancar'} titulo="Com a tranca, nada muda aqui" ligado={trancada} ao={() => trancar(item, !trancada)} />
)
/** Quanto o rio e o cais alargam a cada clique, em casas; segurar na régua da ficha vai mais fino. */
const [PASSO_DO_RIO, PASSO_DA_OBRA] = [2, 0.6]
const umDecimo = (v: number): number => Math.round(v * 10) / 10
const Largura = ({ valor, limites: [menor, maior], passo, ao }: { readonly valor: number; readonly limites: readonly [number, number]; readonly passo: number; readonly ao: (valor: number) => void }) => (
  <>
    <Botao ic="alarga" texto="Alargar" parado={valor >= maior} ao={() => ao(umDecimo(Math.min(maior, valor + passo)))} />
    <Botao ic="estreita" texto="Estreitar" parado={valor <= menor} ao={() => ao(umDecimo(Math.max(menor, valor - passo)))} />
  </>
)
function DaAgua({ agua, olhar }: { readonly agua: AguaDaCidade; readonly olhar: Olhar }) {
  const { id, raio, faz, trancada = false } = agua
  // O mar com terra não se escolhe para mover: a beira dele é a da terra, e é ela que se pega.
  if (ehMarComTerra(olhar, { tabela: 'aguas', id })) return <Botao ic="mover" texto="Mexer na costa" titulo="Pega a terra mais perto de onde você clicou" ao={mexerNaCosta} />
  return (
    <>
      {raio !== undefined && !trancada && <Largura valor={raio * 2} limites={LARGURA_DA_AGUA} passo={PASSO_DO_RIO} ao={(v) => fazerNoConstrutor({ tipo: 'mudarAgua', id, partes: { raio: v / 2 } })} />}
      <Trancar item={{ tabela: 'aguas', id }} trancada={trancada} />
      {faz !== 'terra' && <Copiar />}
      {/* O continente só se puxa: apagar é da ilha. */}
      {!trancada && (faz !== 'terra' || ehIlhaInteira(agua, [olhar.dados.largura, olhar.dados.altura])) && <Apagar />}
    </>
  )
}
const DaObra = ({ obra: { id, largura, trancada = false } }: { readonly obra: Obra }) => (
  <>
    {!trancada && <Largura valor={largura} limites={LARGURA_DA_OBRA} passo={PASSO_DA_OBRA} ao={(v) => fazerNoConstrutor({ tipo: 'mudarObra', id, partes: { largura: v } })} />}
    <Trancar item={{ tabela: 'obras', id }} trancada={trancada} />
    <Copiar />
    {!trancada && <Apagar />}
  </>
)
function DoMuro({ muro: { id, p, fechada, trancada = false } }: { readonly muro: Muro }) {
  const pedir = useMaoDoConstrutor((s) => s.pedir)
  const tranca = <Trancar item={{ tabela: 'muros', id }} trancada={trancada} />
  if (trancada) return <>{tranca}<Copiar /></>
  return (
    <>
      <Botao ic="torre" texto="Pôr torre" titulo="Clique no muro, onde a torre fica" ao={() => pedir({ tipo: 'noMuro', id, oQue: 'torre', faz: 'por' })} />
      <Botao ic="portao" texto="Pôr portão" titulo="Clique no muro, onde o portão abre" ao={() => pedir({ tipo: 'noMuro', id, oQue: 'portao', faz: 'por' })} />
      <Botao ic="canhao" texto="Pôr canhão" titulo="Clique no muro, do lado para onde ele atira" ao={() => pedir({ tipo: 'noMuro', id, oQue: 'canhao', faz: 'por' })} />
      {fechada
        ? <Botao ic="laco" texto="Abrir a volta" titulo="Tira o pedaço que liga a última ponta à primeira" ao={() => fazerNoConstrutor({ tipo: 'mudarMuro', id, partes: { fechada: false } })} />
        : <Botao ic="circulo" texto="Fechar a volta" titulo="Liga a última ponta à primeira" parado={p.length < 3} ao={() => fazerNoConstrutor({ tipo: 'mudarMuro', id, partes: { fechada: true } })} />}
      {tranca}
      <Copiar />
      <Apagar />
    </>
  )
}

const DaPlanta = ({ planta }: { readonly planta: Planta }) => (
  <>
    <Botao ic="mover" texto="Mover" titulo="Clique aqui e depois no lugar novo, ou arraste" ao={() => useMaoDoConstrutor.getState().pedir({ tipo: 'mover' })} />
    <Botao ic="girar" texto="Girar" titulo="Tecla R" ao={() => girarOEscolhido(Math.PI / 4)} />
    <Botao ic="mais" texto="Maior" parado={planta.tam >= tamanhosDa(planta)[1]} ao={() => mudarTamanho(planta, planta.tam + PASSO_DO_TAMANHO)} />
    <Botao ic="menos" texto="Menor" parado={planta.tam <= tamanhosDa(planta)[0]} ao={() => mudarTamanho(planta, planta.tam - PASSO_DO_TAMANHO)} />
  </>
)

function DoQuarteirao({ olhar, em }: { readonly olhar: Olhar; readonly em: readonly [number, number] }) {
  const dono = olhar.donoDoChao(...em)
  return (
    <>
      <Botao ic="refaz" texto="Refazer só este" ao={() => refazerOQuarteirao(em)} />
      <Apagar texto="Apagar as casas" />
      {dono !== null && <Botao ic="zonas" texto="Bairro inteiro" ao={() => useConstrutorStore.getState().escolher([{ tabela: 'zonas', id: dono.id }])} />}
    </>
  )
}

function DoBairro({ zona: { id, p }, vazios }: { readonly zona: Zona; readonly vazios: number }) {
  const naBeira = useMaoDoConstrutor((s) => s.zonas.zona === id)
  const { mexerNaBeira } = useMaoDoConstrutor.getState()
  // Ele pinta a beira, e é em cima dela que a barrinha fica: Aumenta, Diminui e Pronto já estão na gaveta.
  if (naBeira) return null
  const refazer = <Botao ic="refaz" texto="Refazer" titulo="Outras ruas e outras casas. O que você mexeu à mão fica" ao={() => fazerNoConstrutor({ tipo: 'refazerBairro', id })} />
  if (p === undefined) return <>{refazer}<Botao ic="laco" texto="Dar contorno" titulo="Desenha uma beira que se puxa, em volta do que você pintou" ao={() => fazerNoConstrutor({ tipo: 'darForma', id })} /><Apagar /></>
  return (
    <>
      {refazer}
      <Botao ic="mais" texto="Aumentar" titulo="Pintar para fora da beira" ao={() => mexerNaBeira(id, true)} />
      <Botao ic="menos" texto="Diminuir" titulo="Pintar por cima da beira" ao={() => mexerNaBeira(id, false)} />
      {vazios > 0 && <Botao ic="predios" texto={vazios === 1 ? 'Encher 1 vazio' : `Encher ${vazios} vazios`} titulo="Põe casa nos lugares que ficaram vazios" ao={() => fazerNoConstrutor({ tipo: 'encherBairro', id })} />}
      <Copiar />
      <Apagar />
    </>
  )
}

function DaCasa({ casa }: { readonly casa: Casa }) {
  const { id, trancada, andares } = casa
  return (
    <>
      <Botao ic="girar" texto="Girar" titulo="Um quarto de volta. A tecla R gira aos poucos" parado={trancada} ao={() => umQuartoDeVolta(casa)} />
      <Botao ic="mais" texto="Um andar" titulo="Um andar a mais" parado={trancada || andares >= MAIS_ANDARES} ao={() => fazerNoConstrutor({ tipo: 'mudarCasa', id, partes: { andares: andares + 1 } })} />
      <Botao ic={trancada ? 'tranca' : 'destranca'} texto={trancada ? 'Destrancar' : 'Trancar'} titulo="Trancada, nada mexe nela" ligado={trancada} ao={() => fazerNoConstrutor({ tipo: 'trancarCasa', id, trancada: !trancada })} />
      <Copiar />
      {!trancada && <Apagar />}
    </>
  )
}

function DaRua({ rua: { id } }: { readonly rua: Rua }) {
  const pedir = useMaoDoConstrutor((s) => s.pedir)
  return (
    <>
      <Botao ic="dividir" texto="Dividir" titulo="Uma rua vira duas" ao={() => pedir({ tipo: 'dividir', id })} />
      <Botao ic="juntar" texto="Juntar" titulo="Esta rua e outra viram uma" ao={() => pedir({ tipo: 'juntar', id })} />
      <Botao ic="apagar" texto="Apagar um trecho" ao={() => pedir({ tipo: 'trecho', id, de: null })} />
      <Copiar />
      <Apagar texto="Apagar tudo" />
    </>
  )
}
