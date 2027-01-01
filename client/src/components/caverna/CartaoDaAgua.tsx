import { corProntaDaLavaPelaCor, ehCorProntaDaAgua, LARGURA_DO_RIO, liquidoDa, nomeDaAgua, type Liquido } from '../../lib/agua/dados'
import { SEM_VIVA, vivaDa } from '../../lib/agua/viva'
import type { CaraDaAgua, PincelDaAgua } from '../../regras/caverna/aguaDaCaverna'
import { PINCEL_DA_CAVERNA } from '../../regras/caverna/gestos'
import { aguaTocada } from '../../regras/caverna/luzDaCaverna'
import { SEM_MATO, useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { Agua } from '../../types/map'
import { SeletorDeCor } from '../AguaControls'
import { AguaVivaNoCartao } from '../AguaViva'
import { LavaQueFereNoCartao } from '../LavaQueFere'
import { ApagarNoFim, Cabeca } from '../cidade/Cabeca'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import { SomDaQuedaNoCartao } from '../SomDaQueda'
import { Toggle } from '../Toggle'
import { FormaDoModo } from './FormaDoModo'
import { ReguaDeMedida } from './ReguaDeMedida'

/** O CARTÃO DA ÁGUA DA CAVERNA (tecla 9): o que o pincel vai pintar, ou a água da Caverna que o clique escolheu. */

const FORMAS: readonly { readonly valor: PincelDaAgua['tipo']; readonly nome: string }[] = [{ valor: 'lago', nome: 'Lago' }, { valor: 'rio', nome: 'Rio' }]
export const LIQUIDOS: readonly { readonly valor: Liquido; readonly nome: string }[] = [{ valor: 'agua', nome: 'Água' }, { valor: 'lava', nome: 'Lava' }]

const emPorcento = (v: number): string => `${Math.round(v)}%`
const emCasas = (v: number): string => `${v.toLocaleString('pt-BR')} ${v === 1 ? 'casa' : 'casas'}`

/** Uma medida de 0 a 100 do mapa. */
function ReguaDaAgua({ id, rotulo, valor, aoMudar }: { readonly id: string; readonly rotulo: string; readonly valor: number; readonly aoMudar: (valor: number, juntar: string) => void }) {
  return <Regua id={`lb-caverna-agua-${id}`} rotulo={rotulo} limites={[0, 100]} passo={5} dizer={emPorcento} valor={valor} aoMudar={aoMudar} />
}

interface CaraNoCartao {
  readonly cara: CaraDaAgua
  readonly mudar: (muda: Partial<CaraDaAgua>, juntar?: string) => void
}

export function CorDaAguaNoCartao({ cara, mudar }: CaraNoCartao) {
  return (
    <SeletorDeCor
      id="lb-caverna-agua-cor"
      liquido={liquidoDa(cara)}
      cor={cara.cor}
      corPronta={liquidoDa(cara) === 'lava' ? corProntaDaLavaPelaCor(cara.cor) : (cara.corPronta ?? null)}
      onChange={(cor, pronta) => mudar({ cor, corPronta: pronta !== null && ehCorProntaDaAgua(pronta) ? pronta : undefined }, 'cor')}
    />
  )
}

export function BarraNoCartao({ cara, mudar }: CaraNoCartao) {
  return (
    <>
      <Toggle label="Barra a passagem" checked={cara.barra === true} onChange={(liga) => mudar({ barra: liga ? true : undefined })} />
      <p className="lb-field__hint">{cara.barra === true ? 'A ficha do jogador não entra; a visão passa por cima.' : `Desligada, a ficha entra na ${liquidoDa(cara) === 'lava' ? 'lava' : 'água'}.`}</p>
    </>
  )
}

/** Correnteza, ondas, espuma e a beira. */
export function JeitoDaAguaNoCartao({ cara, tipo, mudar }: CaraNoCartao & { readonly tipo: Agua['tipo'] }) {
  const lava = liquidoDa(cara) === 'lava'
  const medida = (campo: 'velocidade' | 'ondas' | 'espuma' | 'margemMolhada' | 'brilhoDaLava') => (valor: number, juntar: string) => mudar({ [campo]: valor }, `${campo}-${juntar}`)
  return (
    <>
      {tipo === 'rio' && <ReguaDaAgua id="correnteza" rotulo="Correnteza" valor={cara.velocidade ?? 0} aoMudar={medida('velocidade')} />}
      {(tipo !== 'rio' || lava) && <ReguaDaAgua id="ondas" rotulo={lava ? 'Borbulhas' : 'Ondas'} valor={cara.ondas ?? 0} aoMudar={medida('ondas')} />}
      {!lava && <ReguaDaAgua id="espuma" rotulo="Espuma" valor={cara.espuma ?? 0} aoMudar={medida('espuma')} />}
      <ReguaDaAgua id="margem" rotulo={lava ? 'Chão torrado na beira' : 'Chão molhado na beira'} valor={cara.margemMolhada ?? 0} aoMudar={medida('margemMolhada')} />
      {lava && <ReguaDaAgua id="brilho" rotulo="Brilho da lava" valor={cara.brilhoDaLava ?? 0} aoMudar={medida('brilhoDaLava')} />}
      <AguaVivaNoCartao prefixo="lb-caverna-agua" viva={cara} tipo={tipo} liquido={liquidoDa(cara)} aoMudar={mudar} />
      {lava && <LavaQueFereNoCartao prefixo="lb-caverna-agua" dano={cara.dano} aoMudar={(dano, juntar) => mudar({ dano }, juntar)} />}
      {tipo === 'lago' && !lava && <Toggle label="Água parada" checked={cara.parada === true} onChange={(liga) => mudar({ parada: liga ? true : undefined })} />}
      {!lava && <Toggle label="Mato na beira" checked={cara.mato?.ligado !== false} onChange={(liga) => mudar({ mato: liga ? undefined : SEM_MATO })} />}
    </>
  )
}

/** O rio que atravessa os degraus da caverna: cai neles, com som se o mestre quiser. */
function QuedaDoRioNoCartao({ cara, mudar }: CaraNoCartao) {
  return (
    <>
      <Toggle label="Cai em cada degrau" checked={cara.cai === true} onChange={(liga) => mudar({ cai: liga ? true : undefined })} />
      <p className="lb-field__hint">{cara.cai === true ? 'Do alto para o chão, e do chão para o fundo, o rio despenca.' : 'Desligada, o rio passa liso por cima do degrau.'}</p>
      {cara.cai === true && <SomDaQuedaNoCartao som={cara.som} liquido={liquidoDa(cara)} aoMudar={(som, juntar) => mudar({ som }, juntar)} />}
    </>
  )
}

/** A cara da água, a mesma na que vai nascer e na escolhida. */
function CaraDaAguaNoCartao({ cara, tipo, mudar }: CaraNoCartao & { readonly tipo: Agua['tipo'] }) {
  return (
    <>
      <CorDaAguaNoCartao cara={cara} mudar={mudar} />
      <JeitoDaAguaNoCartao cara={cara} tipo={tipo} mudar={mudar} />
      {tipo === 'rio' && <QuedaDoRioNoCartao cara={cara} mudar={mudar} />}
      <BarraNoCartao cara={cara} mudar={mudar} />
    </>
  )
}

export function CartaoDaAgua() {
  const map = useMapStore((s) => s.map)
  const mudarAgua = useMapStore((s) => s.mudarAgua)
  const apagarAgua = useMapStore((s) => s.apagarAgua)
  const { agua, setAgua, setCaraDaAgua, pincel, setPincel, tocada, tocar } = useFerramentaDaCaverna()
  const escolhida = aguaTocada(map, tocada)
  if (escolhida !== null) {
    const { id, tipo } = escolhida
    return (
      <>
        <Cabeca titulo={nomeDaAgua(escolhida, map.aguas ?? [])}>O que você mudar aqui vale já nesta água</Cabeca>
        <button type="button" className="lb-btn lb-btn--block" onClick={() => tocar(null)}>Voltar para a próxima água</button>
        <p className="lb-field__hint">{`Puxe os pontos ${tipo === 'rio' ? 'do rio' : 'da margem'} no mapa, os cantos para esticar e a bolinha de cima para girar.`}</p>
        <div className="lb-field">
          <p className="lb-label lb-cidade-titulo">Líquido</p>
          <GrupoDeEscolha rotulo="Líquido" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={LIQUIDOS} valor={liquidoDa(escolhida)} aoEscolher={(liquido) => {
            // A outra cara vem junto: a água não fica laranja, nem a lava azul.
            const { cor, corPronta, margemMolhada, brilhoDaLava, ...outra } = agua.caras[liquido]
            mudarAgua(id, { liquido: liquido === 'lava' ? 'lava' : undefined, cor, corPronta, margemMolhada, brilhoDaLava, ...SEM_VIVA, ...vivaDa(outra) })
          }} />
        </div>
        {tipo === 'rio' && <Regua id="lb-caverna-agua-largura" rotulo="Largura do rio" limites={[LARGURA_DO_RIO.min, Math.max(LARGURA_DO_RIO.max, escolhida.largura ?? 0)]} passo={0.25} dizer={emCasas} valor={escolhida.largura ?? LARGURA_DO_RIO.padrao} aoMudar={(largura, juntar) => mudarAgua(id, { largura }, `largura-${juntar}`)} />}
        <CaraDaAguaNoCartao cara={escolhida} tipo={tipo} mudar={(muda, juntar) => mudarAgua(id, muda, juntar)} />
        <ApagarNoFim onClick={() => apagarAgua(id)}>{liquidoDa(escolhida) === 'lava' ? 'Apagar esta lava' : 'Apagar esta água'}</ApagarNoFim>
      </>
    )
  }
  const cara = agua.caras[agua.liquido]
  return (
    <>
      <Cabeca titulo={agua.liquido === 'lava' ? 'Lava nova' : 'Água nova'}>Vale para a próxima pincelada</Cabeca>
      <div className="lb-field">
        <GrupoDeEscolha rotulo="Líquido" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={LIQUIDOS} valor={agua.liquido} aoEscolher={(liquido) => setAgua({ liquido })} />
        <GrupoDeEscolha rotulo="Forma" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={FORMAS} valor={agua.tipo} aoEscolher={(tipo) => setAgua({ tipo })} />
        <p className="lb-field__hint">{agua.tipo === 'rio' ? 'Puxe no sentido da correnteza. A largura é a do pincel.' : 'Uma pincelada que encosta em outro lago do mesmo líquido aumenta ele.'}</p>
      </div>
      {agua.tipo === 'lago' ? <FormaDoModo faz="agua" id="lb-caverna-agua-pincel" /> : <ReguaDeMedida id="lb-caverna-agua-pincel" rotulo="Pincel" faixa={PINCEL_DA_CAVERNA} valor={pincel} aoMudar={setPincel} />}
      <CaraDaAguaNoCartao cara={cara} tipo={agua.tipo} mudar={setCaraDaAgua} />
    </>
  )
}
