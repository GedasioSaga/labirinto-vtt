/** A FICHA DA ÁGUA, DO CAIS, DO PÍER, DO QUEBRA-MAR E DA MURALHA. O nome nasce vazio: só existe se o mestre escrever. */
import type { ReactNode } from 'react'
import { LIMITES_DA_MURALHA } from '../../../regras/cidade/muralha'
import { CHAOS, LARGURA_DA_AGUA, LARGURA_DA_OBRA, OBRAS } from '../../../regras/construtor/catalogo'
import { ehIlhaInteira, ehTerra } from '../../../regras/construtor/costa'
import type { Olhar } from '../../../regras/construtor/olhar'
import type { AguaDaCidade, Muro, Obra } from '../../../regras/construtor/tipos'
import { fazerNoConstrutor } from '../../../stores/construtor/fazerNoConstrutor'
import { apagarOEscolhido, duplicarOEscolhido, girarOEscolhido, mexerNaCosta, trancar, type ComTranca } from '../../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor, type PecaDoMuroNaMao } from '../../../stores/construtor/maoDoConstrutor'
import { pecasDoMuro } from '../../../stores/construtor/muroNaTela'
import { useMapStore } from '../../../stores/mapStore'
import { Escolha } from '../../cidade/Escolha'
import { Toggle } from '../../Toggle'
import { PASSO_DO_GIRO } from '../maoNoMapa'
import { CHAOS_NA_TELA } from '../BarraDoConstrutor'
import { Botao, Lista, Medida, Quadros, Secao, emCasas } from '../pecas'

/** O alto e o nome que todas as fichas do Construtor usam chegam prontos de lá. */
export interface PecasDaFicha {
  readonly cabeca: (titulo: string, frase: string, cor?: string) => ReactNode
  readonly nome: (rotulo: string) => ReactNode
  readonly naVistaDela: (qual: string) => ReactNode
}
const TRANCADA = 'Trancada: nada mexe nela até você destrancar.'
/** O rio, o lago, o mar, o cais, o píer e o quebra-mar; a terra e a muralha ficam com a outra. */
const TRANCADO = 'Trancado: nada mexe nele até você destrancar.'
const PELOS_PONTOS = 'Puxe os pontos claros para mudar a forma. O losango no meio põe mais um, e dois cliques num ponto tiram ele.'
const COR_DA_AGUA = '#4a96b2'
const COR_DA_TERRA = '#8aa95e'

const QUAL: Readonly<Record<AguaDaCidade['qual'], { readonly nome: string; readonly rotulo: string; readonly qual: string }>> = {
  rio: { nome: 'Rio', rotulo: 'Nome do rio', qual: 'este rio' },
  lago: { nome: 'Lago', rotulo: 'Nome do lago', qual: 'este lago' },
  mar: { nome: 'Mar', rotulo: 'Nome do mar', qual: 'este mar' },
  terra: { nome: 'Terra', rotulo: 'Nome da terra', qual: 'esta terra' },
}
const BEIRAS = [{ id: 'praia', nome: 'Areia' }, { id: 'cais', nome: 'Pedra' }] as const // as const: as duas beiras do rio

/** Girar, trancar, copiar e apagar: o pé das três fichas. `inteira` falso = a terra que vai até a borda do mapa, e só se puxa. */
function NoFim({ item, trancada = false, apagar, inteira = true, copia = true }: { readonly item: ComTranca; readonly trancada?: boolean; readonly apagar: string; readonly inteira?: boolean; readonly copia?: boolean }) {
  return (
    <div className="lb-ctr-linha">
      {inteira && <Botao ic="girar" texto="Girar" titulo="Um pouco para a direita. Tecla R" parado={trancada} ao={() => girarOEscolhido(PASSO_DO_GIRO)} />}
      <Botao ic={trancada ? 'tranca' : 'destranca'} texto={trancada ? 'Destrancar' : 'Trancar'} titulo="Com a tranca, nada muda aqui" ligado={trancada} ao={() => trancar(item, !trancada)} />
      {copia && <Botao ic="copiar" texto="Copiar" titulo="Põe uma cópia ao lado. Ctrl+D" ao={duplicarOEscolhido} />}
      {inteira && !trancada && <Botao ic="apagar" texto={apagar} titulo="Delete" perigo ao={apagarOEscolhido} />}
    </div>
  )
}

export function FichaDaAgua({ agua, olhar, cabeca, nome, naVistaDela }: PecasDaFicha & { readonly agua: AguaDaCidade; readonly olhar: Olhar }) {
  const { id, qual, raio, beira, trancada = false } = agua
  const terra = ehTerra(agua)
  const inteira = !terra || ehIlhaInteira(agua, [olhar.dados.largura, olhar.dados.altura])
  const deTerra = qual === 'mar' && olhar.dados.tabelas.aguas.some(ehTerra)
  const beiraNova = useMaoDoConstrutor((s) => s.agua.beira)
  const { nome: oQueE, rotulo, qual: esta } = QUAL[qual]
  const titulo = (agua.nome ?? '') !== '' ? (agua.nome ?? '') : terra && inteira ? 'Ilha' : qual === 'rio' && beira === 'cais' ? 'Canal' : oQueE
  const frase = trancada ? (terra ? TRANCADA : TRANCADO) : deTerra ? 'É da terra que se puxa a beira do mar.' : inteira ? `${PELOS_PONTOS}${terra ? ' A cidade se arruma em volta.' : ''}` : 'Esta terra vai até a borda do mapa: puxe a beira dela pelos pontos claros.'
  return (
    <>
      {cabeca(titulo, frase, terra ? COR_DA_TERRA : COR_DA_AGUA)}
      {nome(rotulo)}
      {deTerra && <div className="lb-ctr-linha"><Botao ic="mover" texto="Mexer na costa" titulo="Pega a terra mais perto de onde você clicou" ao={mexerNaCosta} /></div>}
      {raio !== undefined && (
        <Secao titulo="A forma">
          <Medida rotulo="Largura" limites={LARGURA_DA_AGUA} passo={0.5} valor={raio * 2} dizer={emCasas} aoMudar={(v, juntar) => fazerNoConstrutor({ tipo: 'mudarAgua', id, partes: { raio: v / 2 } }, { juntar })} />
          <Escolha rotulo="Beira" opcoes={BEIRAS} valor={beira === 'cais' ? 'cais' : 'praia'} aoEscolher={(nova) => fazerNoConstrutor({ tipo: 'mudarAgua', id, partes: { beira: nova } })} />
        </Secao>
      )}
      {terra && (
        <Secao titulo="A forma">
          <Escolha rotulo="A beira que você puxar" opcoes={[{ id: 'praia', nome: 'Praia' }, { id: 'falesia', nome: 'Pedra' }]} valor={beiraNova} aoEscolher={(nova) => useMaoDoConstrutor.getState().mexer('agua', { beira: nova })} />
        </Secao>
      )}
      {naVistaDela(esta)}
      {!deTerra && <NoFim item={{ tabela: 'aguas', id }} trancada={trancada} apagar={terra ? 'Apagar a ilha' : 'Apagar'} inteira={inteira} copia={!terra} />}
    </>
  )
}

const DA_OBRA: Readonly<Record<Obra['feitio'], { readonly rotulo: string; readonly qual: string }>> = {
  quebramar: { rotulo: 'Nome do quebra-mar', qual: 'este quebra-mar' }, pier: { rotulo: 'Nome do píer', qual: 'este píer' }, cais: { rotulo: 'Nome do cais', qual: 'este cais' },
}
/** O píer de fábrica é de tábua, com o nome de terra que o mapa sempre guardou. */
const CHAOS_DO_PIER: typeof CHAOS = CHAOS.map(([chao, nome]) => [chao, chao === OBRAS.pier.chao ? 'Tábua' : nome])
export function FichaDaObra({ obra: { id, feitio, largura, chao, reta, nome: dele = '', trancada = false }, cabeca, nome, naVistaDela }: PecasDaFicha & { readonly obra: Obra }) {
  const mudar = (partes: Partial<Obra>, juntar?: string): void => fazerNoConstrutor({ tipo: 'mudarObra', id, partes }, { juntar })
  return (
    <>
      {cabeca(dele === '' ? OBRAS[feitio].nome : dele, trancada ? TRANCADO : PELOS_PONTOS)}
      {nome(DA_OBRA[feitio].rotulo)}
      <Secao titulo="A forma">
        <Medida rotulo="Largura" limites={LARGURA_DA_OBRA} passo={0.2} valor={largura} dizer={emCasas} aoMudar={(v, juntar) => mudar({ largura: v }, juntar)} />
        <Lista rotulo="Feito de" opcoes={feitio === 'pier' ? CHAOS_DO_PIER : CHAOS} valor={chao} aoEscolher={(c) => mudar({ chao: c })} parado={trancada} />
        <Toggle label="Reta entre os pontos" checked={reta} onChange={(v) => mudar({ reta: v })} />
      </Secao>
      {naVistaDela(DA_OBRA[feitio].qual)}
      <NoFim item={{ tabela: 'obras', id }} trancada={trancada} apagar="Apagar" />
    </>
  )
}

const EM_CIMA: readonly { readonly oQue: PecaDoMuroNaMao; readonly um: string; readonly varios: string }[] = [
  { oQue: 'torre', um: 'torre', varios: 'torres' }, { oQue: 'portao', um: 'portão', varios: 'portões' }, { oQue: 'canhao', um: 'canhão', varios: 'canhões' },
]
/** O que vai no muro, um a um: pôr e tirar ficam na mão até Esc. */
function NoMuro({ muro }: { readonly muro: Muro }) {
  useMapStore((s) => s.map)
  const pedido = useMaoDoConstrutor((s) => s.pedido)
  const { pedir } = useMaoDoConstrutor.getState()
  const pecas = pecasDoMuro(muro)
  const { id, trancada = false } = muro
  return (
    <Secao titulo="Em cima do muro">
      {EM_CIMA.map(({ oQue, um, varios }) => {
        const n = pecas.filter((p) => p.oQue === oQue).length
        const naMao = (faz: 'por' | 'tirar'): boolean => pedido?.tipo === 'noMuro' && pedido.oQue === oQue && pedido.faz === faz
        const pegar = (faz: 'por' | 'tirar'): void => pedir(naMao(faz) ? null : { tipo: 'noMuro', id, oQue, faz })
        return (
          <div key={oQue} className="lb-ctr-linha-de-campo">
            <span className="lb-label">{n === 0 ? `Nenhum${oQue === 'torre' ? 'a' : ''} ${um}` : `${n} ${n === 1 ? um : varios}`}</span>
            <div className="lb-ctr-linha">
              <Botao ic={oQue} texto="Pôr" titulo={`Clique no muro para pôr ${oQue === 'torre' ? 'uma' : 'um'} ${um}`} ligado={naMao('por')} parado={trancada} ao={() => pegar('por')} />
              <Botao ic="menos" texto="Tirar" titulo={`Clique ${oQue === 'torre' ? 'na' : 'no'} ${um} que sai`} ligado={naMao('tirar')} parado={trancada || n === 0} ao={() => pegar('tirar')} />
            </div>
          </div>
        )
      })}
      <p className="lb-ctr-nota">No mapa, arraste cada um pelo muro. Dois cliques tiram.</p>
    </Secao>
  )
}

/** O lado de dentro da muralha fechada ganha um chão só dele: terra pisada, pedra, areia. As ruas e as casas ficam por cima. */
function ChaoDeDentro({ muro: { p } }: { readonly muro: Muro }) {
  const onde = { como: 'forma', contorno: p } as const // as const: o jeito do gesto é a palavra exata
  return (
    <Secao titulo="Chão do lado de dentro">
      <Quadros rotulo="Chão do lado de dentro" pequenos opcoes={CHAOS_NA_TELA} valor={null} aoEscolher={(material) => fazerNoConstrutor({ tipo: 'porChao', onde, material, plantas: false })} />
      <div className="lb-ctr-linha">
        <Botao ic="apagar" texto="Tirar o chão de dentro" ao={() => fazerNoConstrutor({ tipo: 'tirarChao', onde })} />
      </div>
    </Secao>
  )
}
const emGraus = (v: number): string => `${v} graus`

export function FichaDoMuro({ muro, cabeca, nome, naVistaDela }: PecasDaFicha & { readonly muro: Muro }) {
  const { id, p, fechada, largura, cadaTorre, quina, paraNaAgua = false, nome: dele = '', trancada = false } = muro
  const mudar = (partes: Partial<Muro>, juntar?: string): void => fazerNoConstrutor({ tipo: 'mudarMuro', id, partes }, { juntar })
  return (
    <>
      {cabeca(dele === '' ? 'Muralha' : dele, trancada ? TRANCADA : 'Puxe os pontos claros para mudar a forma. Onde uma rua atravessa, o portão se abre sozinho.')}
      {nome('Nome da muralha')}
      <Secao titulo="A forma">
        <Medida rotulo="Grossura" limites={LIMITES_DA_MURALHA.largura} passo={0.2} valor={largura} dizer={emCasas} aoMudar={(v, juntar) => mudar({ largura: v }, juntar)} />
        <Medida rotulo="Uma torre a cada" limites={LIMITES_DA_MURALHA.cadaTorre} passo={1} valor={cadaTorre} dizer={emCasas} aoMudar={(v, juntar) => mudar({ cadaTorre: v }, juntar)} />
        <Medida rotulo="Torre na quina a partir de" limites={LIMITES_DA_MURALHA.quina} passo={5} valor={quina} dizer={emGraus} aoMudar={(v, juntar) => mudar({ quina: v }, juntar)} />
        <Toggle label="Fechada em volta" checked={fechada} disabled={!fechada && p.length < 3} onChange={(v) => mudar({ fechada: v })} />
        <Toggle label="Para na água" checked={paraNaAgua} onChange={(v) => mudar({ paraNaAgua: v })} />
      </Secao>
      <NoMuro muro={muro} />
      {fechada && <ChaoDeDentro muro={muro} />}
      {naVistaDela('esta muralha')}
      <NoFim item={{ tabela: 'muros', id }} trancada={trancada} apagar="Apagar a muralha" />
    </>
  )
}
