import { useEffect, useMemo, useState, type JSX } from 'react'
import { PlacarDeBolas } from '../../minigames/cassino/globo/PlacarDeBolas'
import { fichas as emFichas, GRITO, lista } from '../../minigames/cassino/bingo/textos'
import { useBolasNaFrente } from '../../minigames/cassino/bingo/useRodadaDoBingo'
import type { MinigameCassino } from '../../minigames/cassino/tipos'
import { Contagem } from '../../minigames/cassino/tela/partesDaRodada'
import type { MesaDoBingo } from '../../player/estadoDoBingo'
import { CARTELAS_MAX, LETRAS, NUMEROS, RELAMPAGO } from '../../regras/cassino/bingo/cartela'
import { cartelasNaRodada, CHANCE_DO_RELAMPAGO, devolucaoExata, noitesNoLucro, premiosDaRodada } from '../../regras/cassino/bingo/casa'
import { escolhasDoBingo, opcoesDasEscolhas, SALAS_DO_BINGO, type EscolhasDoBingo } from '../../regras/cassino/bingo/opcoes'
import { CASTIGO, CASTIGO_MAX, type RitmoDoBingo } from '../../regras/cassino/bingo/ritmo'
import { GIROS_DA_NOITE } from '../../regras/cassino/noites'
import type { Faixa } from '../../regras/faixa'
import { ponteDoCassino } from '../../stores/cassinoDoMestreStore'
import type { BingoAoVivo, CassinoAoVivo, ComandoNoBingo } from '../../tipos/rede'
import { NumeroComPassos } from '../aoAcionar/LinhaDoEfeito'
import { Pastilhas } from '../controlesDoMinigame/campos'
import { Acoes, Botao } from '../grimorio/Botao'
import { GrupoAvancado } from '../grimorio/Nota'
import { Toggle } from '../Toggle'
import { mesaDoMestre, MestreNoBingo } from './MestreNoBingo'
import './painelDoBingo.css'

/**
 * O BINGO no painel do mestre (`PainelDoCassino`): como é a rodada, quanto a casa leva, o placar das 75 bolas e os botões de quem
 * conduz. As contas são exatas, e só o mestre as vê.
 */

interface MudaOBingo {
  minigame: MinigameCassino
  onChange(minigame: MinigameCassino): void
}

const VALENDO = [{ valor: 'fichas', rotulo: 'Fichas' }, { valor: 'graca', rotulo: 'De graça' }] as const
const QUEM_CANTA = [{ valor: 'maquina', rotulo: 'A máquina' }, { valor: 'mestre', rotulo: 'Eu canto' }] as const
const RITMOS: readonly { valor: RitmoDoBingo; rotulo: string }[] = [{ valor: 'calmo', rotulo: 'Calmo' }, { valor: 'normal', rotulo: 'Normal' }, { valor: 'rapido', rotulo: 'Rápido' }]
const CASTIGOS: Faixa = { minimo: 0, maximo: CASTIGO_MAX, padrao: CASTIGO }
const DELA = Array.from({ length: CARTELAS_MAX }, (_, i) => i + 1)
const numero = (n: number): string => n.toLocaleString('pt-BR')
const semSom = (): null => null

export function RegrasDoBingo({ minigame, onChange }: MudaOBingo): JSX.Element {
  const escolhas = escolhasDoBingo(minigame.bingo)
  const { deGraca, sala, mestreCanta, ritmo, mostraFaltas, castigo } = escolhas
  const mudar = (novas: Partial<EscolhasDoBingo>): void => {
    const { bingo: _antes, ...resto } = minigame
    const bingo = opcoesDasEscolhas({ ...escolhas, ...novas })
    onChange(bingo === undefined ? resto : { ...resto, bingo })
  }
  const salas = SALAS_DO_BINGO.filter((quantas) => quantas > 0 || deGraca).map((quantas) => ({ valor: String(quantas), rotulo: quantas === 0 ? 'Só quem joga' : String(quantas) }))
  return (
    <>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Valendo</legend>
        <Pastilhas rotulo="Valendo" opcoes={VALENDO} valor={deGraca ? 'graca' : 'fichas'} onChange={(valor) => mudar({ deGraca: valor === 'graca' })} />
        {deGraca && <span className="lb-label">Para festa de vila: ninguém paga cartela, e quem ganha leva só a festa.</span>}
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Quem canta as bolas</legend>
        <Pastilhas rotulo="Quem canta as bolas" opcoes={QUEM_CANTA} valor={mestreCanta ? 'mestre' : 'maquina'} onChange={(valor) => mudar({ mestreCanta: valor === 'mestre' })} />
        {mestreCanta ? <span className="lb-label">Você aperta e o globo dá a bola: nem você sabe qual vem.</span> : <Pastilhas rotulo="Ritmo" opcoes={RITMOS} valor={ritmo} onChange={(novo) => mudar({ ritmo: novo })} />}
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Cartelas na sala</legend>
        <Pastilhas rotulo="Cartelas na sala" opcoes={salas} valor={String(sala)} onChange={(valor) => mudar({ sala: SALAS_DO_BINGO.find((quantas) => String(quantas) === valor) ?? sala })} />
        <span className="lb-label">{sala === 0 ? 'Sem robôs: joga só quem está na mesa.' : 'Fregueses do salão, com nome inventado, completam até este número.'}</span>
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Durante a rodada</legend>
        <Toggle label="Mostrar quantas faltam para os outros" checked={mostraFaltas} onChange={(liga) => mudar({ mostraFaltas: liga })} />
        <div className="lb-field">
          <span className="lb-label" aria-hidden="true">Quem grita à toa espera</span>
          <NumeroComPassos rotulo="Quem grita à toa espera" valor={castigo} faixa={CASTIGOS} passo={1} mostrar={(n) => (n === 0 ? 'nada' : n === 1 ? '1 bola' : `${n} bolas`)} onChange={(novo) => mudar({ castigo: novo })} />
        </div>
      </fieldset>
    </>
  )
}

/** `fichas` = com quanto a pessoa chega. */
export function CasaDoBingo({ minigame: { bingo, nivel, apostaMinima: preco }, fichas }: { minigame: MinigameCassino; fichas: number }): JSX.Element {
  const { sala } = escolhasDoBingo(bingo)
  const { casa, premios, cartelas, linhas } = useMemo(() => {
    const naSala = cartelasNaRodada(sala, 1)
    return {
      cartelas: naSala,
      casa: Math.round((1 - devolucaoExata(naSala, preco, nivel)) * 100),
      premios: premiosDaRodada(naSala, preco, nivel),
      linhas: DELA.map((dela) => ({ dela, lucro: Math.round(noitesNoLucro({ dela, sala, preco, nivel, fichas })) })),
    }
  }, [fichas, nivel, preco, sala])
  return (
    <>
      <span className="lb-label">
        Só você vê: de cada 100 fichas em cartelas, a casa fica com {casa}. A rodada paga {emFichas(premios.linha)} na linha e {emFichas(premios.bingo)} no bingo.
      </span>
      <span className="lb-label">
        Bingo até a bola {RELAMPAGO.ate} paga mais {emFichas(RELAMPAGO.paga * preco)}: sai em cerca de 1 a cada {numero(Math.round(1 / (CHANCE_DO_RELAMPAGO * cartelas)))} rodadas.
      </span>
      <GrupoAvancado rotulo="Noites no lucro">
        <span className="lb-label">Uma noite são {GIROS_DA_NOITE} rodadas, chegando com {numero(fichas)} fichas.</span>
        <table className="pk-contas">
          <thead><tr><th scope="col">Cartelas</th><th scope="col">Gasta por rodada</th><th scope="col">Noites no lucro</th></tr></thead>
          <tbody>
            {linhas.map(({ dela, lucro }) => <tr key={dela}><th scope="row">{dela}</th><td>{numero(dela * preco)}</td><td>{lucro} de 100</td></tr>)}
          </tbody>
        </table>
      </GrupoAvancado>
    </>
  )
}

function oQueAcontece({ fase, parada, naMesa, prontos, premio, sairam, grito, ganhou, encerrada }: MesaDoBingo, naFrente: number): string {
  if (fase === 'aberta') return `Venda aberta: ${prontos} com cartela, ${naMesa} na mesa.`
  if (fase === 'fim') return encerrada === true ? 'Rodada encerrada antes da hora.' : ganhou.bingo === undefined ? 'Saíram as 75 bolas, e ninguém gritou bingo.' : `${lista(ganhou.bingo.nomes)}: bingo com ${ganhou.bingo.bola} bolas.`
  if (parada === true) return 'O globo está parado.'
  if (fase === 'conferindo' && grito !== undefined) return `${grito.quem} gritou ${GRITO[grito.premio]}`
  return `Bola ${Math.min(naFrente, sairam.length)} de ${NUMEROS}, valendo ${premio === 'linha' ? 'a linha' : 'o bingo cheio'}.`
}

/** O botão espera o respiro entre uma bola e outra. `desde` é do relógio do sistema. */
function CantarAProxima({ desde, cantar }: { desde: number; cantar: () => void }): JSX.Element {
  const [pode, setPode] = useState(0)
  useEffect(() => {
    const espera = setTimeout(() => setPode(desde), Math.max(0, desde - Date.now()))
    return () => clearTimeout(espera)
  }, [desde])
  return <Botao variante="latao" disabled={pode < desde} onClick={cantar}>Cantar a próxima</Botao>
}

function Rodada({ bingo, mandar }: { bingo: BingoAoVivo; mandar: (comando: ComandoNoBingo) => void }): JSX.Element {
  const mesa = useMemo(() => mesaDoMestre(bingo), [bingo])
  const naFrente = useBolasNaFrente(mesa, semSom)
  const { fase, ganhou, premio, proximaEm, prontos } = mesa
  const corre = fase === 'cantando' || fase === 'conferindo'
  return (
    <>
      <span className="lb-label" role="status">{oQueAcontece(mesa, naFrente.length)} {fase === 'aberta' && proximaEm !== undefined && <Contagem key={proximaEm} fechaEm={proximaEm} />}</span>
      {corre && ganhou.linha !== undefined && <span className="lb-label">Linha: {lista(ganhou.linha.nomes)}, com {ganhou.linha.bola} bolas.</span>}
      <PlacarDeBolas classe="pb-placar" quantas={NUMEROS} letras={LETRAS} sairam={naFrente} />
      <Acoes>
        {fase === 'aberta' && <Botao disabled={prontos === 0} onClick={() => mandar({ tipo: 'comecar' })}>Começar agora</Botao>}
        {bingo.cantaDesde !== undefined && <CantarAProxima desde={bingo.cantaDesde} cantar={() => mandar({ tipo: 'cantar' })} />}
        {corre && <Botao onClick={() => mandar({ tipo: 'encerrar' })}>Encerrar a rodada</Botao>}
      </Acoes>
      {corre && bingo.mesa.deGraca !== true && <span className="lb-label">{fase === 'conferindo' && premio === 'bingo' ? 'O bingo já saiu: encerrando, a rodada é cobrada e paga agora.' : 'Encerrando, ninguém paga cartela, e a linha que já saiu é paga.'}</span>}
    </>
  )
}

/** A rodada deste globo e os botões dele. Todos ali ouvem as mesmas bolas: a foto de um serve por todos. */
export function PlacarDoBingo({ pinId, minigame, mesas }: { pinId: string; minigame: MinigameCassino; mesas: readonly CassinoAoVivo[] }): JSX.Element {
  const [jogando, setJogando] = useState(false)
  const [semSala, setSemSala] = useState(false)
  const bingo = mesas.find((mesa) => mesa.bingo !== undefined)?.bingo
  const mandar = (comando: ComandoNoBingo): boolean => {
    const ponte = ponteDoCassino()
    setSemSala(ponte === null)
    ponte?.comandoNoBingo(pinId, comando)
    return ponte !== null
  }
  return (
    <fieldset className="lb-minigame__grupo">
      <legend className="lb-label">A rodada</legend>
      {bingo === undefined ? <span className="lb-label">A venda abre quando alguém senta no globo, e fecha 25 segundos depois da primeira cartela, ou assim que todos tiverem a sua.</span> : <Rodada bingo={bingo} mandar={mandar} />}
      <Botao onClick={() => { if (mandar({ tipo: 'jogar' })) setJogando(true) }}>Jogar também</Botao>
      {semSala && <span className="lb-label" role="status">Abra a sala para jogar.</span>}
      {jogando && bingo?.sentado === true && <MestreNoBingo minigame={minigame} bingo={bingo} mandar={mandar} aoFechar={() => { mandar({ tipo: 'sair' }); setJogando(false) }} />}
    </fieldset>
  )
}
