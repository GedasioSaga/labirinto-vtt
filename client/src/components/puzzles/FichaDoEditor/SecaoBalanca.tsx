import type { ComponentProps } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import {
  avisosDaBalanca,
  balancaDoPuzzle,
  comAPronta,
  contaEscrita,
  gerarBalanca,
  lerBalanca,
  NOME_DA_DIFERENCA,
  NOME_DA_PECA,
  NOME_DO_MATERIAL_DA_BALANCA,
  NOME_DO_MODO,
  pesagensQuePrecisa,
  primeiraPesagem,
  prontaDaBalanca,
  PRONTAS_DA_BALANCA,
  solucaoDaBalanca,
  textoDasPesagens,
} from '../../../puzzles/balanca/balanca'
import {
  CARGA_DA_BALANCA_MAX,
  DIFERENCAS_DA_FALSA,
  LIMITE_DE_PESAGENS_MAX,
  MATERIAIS_DA_BALANCA,
  MODOS_DA_BALANCA,
  PECAS_DA_BALANCA_MAX,
  PECAS_DA_BALANCA_MIN,
  PESO_DA_BALANCA_MAX,
  PESOS_DA_BALANCA_MAX,
  PESOS_DA_BALANCA_MIN,
  type BalancaDoPuzzle,
  type ModoDaBalanca,
} from '../../../puzzles/tipos'
import { comBalanca } from '../edicao'
import { NumeroDoCampo, Secao, type PropsDaSecao } from './comum'
import './secaoBalanca.css'

/**
 * A BALANÇA NA FICHA DO EDITOR (25/12/2026): o jogo (achar a falsa ou
 * equilibrar), o visual, a de fábrica, a gerada ou a montada, e cada regra num
 * liga e desliga. A ficha faz a conta das pesagens e avisa quando não dá.
 */

const OPCOES_DO_MODO = MODOS_DA_BALANCA.map((modo) => ({ valor: modo, rotulo: NOME_DO_MODO[modo] }))
const OPCOES_DO_MATERIAL = MATERIAIS_DA_BALANCA.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DA_BALANCA[material] }))
const OPCOES_DA_DIFERENCA = DIFERENCAS_DA_FALSA.map((diferenca) => ({ valor: diferenca, rotulo: NOME_DA_DIFERENCA[diferenca] }))
const SEMENTES = 1_000_000
const SORTEADA = 'sorteada'

/** O número com o nome dele à vista (o `NumeroDoCampo` sozinho só tem o nome para o leitor de tela). */
function NumeroComNome(props: ComponentProps<typeof NumeroDoCampo>) {
  return (
    <div className="gr-campo">
      <span className="gr-campo__rot">{props.rotulo}</span>
      <NumeroDoCampo {...props} />
    </div>
  )
}

export function SecaoBalanca({ puzzle, mudar }: PropsDaSecao) {
  const balanca = balancaDoPuzzle(puzzle)
  if (balanca === null) return null
  const { modo, material, pecas, diferenca, pesos, carga, limite } = balanca
  const trocar = (mudanca: Partial<BalancaDoPuzzle>) => mudar((atual) => comBalanca(atual, (antes) => lerBalanca({ ...antes, ...mudanca }) ?? antes))
  const pronta = prontaDaBalanca(balanca)
  const avisos = avisosDaBalanca(balanca)
  const { uma, varias } = NOME_DA_PECA[material]
  const precisa = pesagensQuePrecisa(pecas, diferenca)
  const escolherModo = (novo: ModoDaBalanca) => {
    const primeira = PRONTAS_DA_BALANCA.find(({ jogo }) => jogo.modo === novo)
    if (novo !== modo && primeira !== undefined) mudar((atual) => comBalanca(atual, (antes) => comAPronta(antes, primeira)))
  }
  const trocarPeso = (indice: number, peso: number) => trocar({ pesos: pesos.map((antes, i) => (i === indice ? peso : antes)) })
  const livre = Array.from({ length: PESO_DA_BALANCA_MAX }, (_, i) => i + 1).find((peso) => peso > Math.max(...pesos)) ?? PESO_DA_BALANCA_MAX

  return (
    <>
      <Secao titulo="Balança" conta={modo === 'falsa' ? `${pecas} ${varias}` : `${pesos.length} pesos`}>
        <CampoSeg rotulo="Jogo" opcoes={OPCOES_DO_MODO} valor={modo} onChange={escolherModo} />
        <p className="pze-nota">{modo === 'falsa' ? 'Peças que parecem iguais, e uma com o peso errado. O grupo acha qual é, em poucas pesagens.' : 'Uma carga no prato da esquerda. O grupo acha os pesos que igualam os pratos.'}</p>
        <CampoSeg rotulo="Visual" opcoes={OPCOES_DO_MATERIAL} valor={material} onChange={(novo) => novo !== material && trocar({ material: novo })} />
        <div className="gr-campo">
          <span className="gr-campo__rot">De fábrica</span>
          <div className="pze-ba__linha">
            {PRONTAS_DA_BALANCA.filter(({ jogo }) => jogo.modo === modo).map((opcao) => (
              <Botao key={opcao.id} tamanho="p" aria-pressed={pronta?.id === opcao.id} title={opcao.quando} onClick={() => mudar((atual) => comBalanca(atual, (antes) => comAPronta(antes, opcao)))}>
                {opcao.nome}
              </Botao>
            ))}
          </div>
          {pronta !== null && <p className="pze-nota">Nesta: {pronta.quando}.</p>}
        </div>

        {modo === 'falsa' ? (
          <>
            <NumeroComNome rotulo="Peças" valor={pecas} min={PECAS_DA_BALANCA_MIN} max={PECAS_DA_BALANCA_MAX} onChange={(n) => n !== pecas && trocar({ pecas: n, limite: limite === 0 ? 0 : pesagensQuePrecisa(n, diferenca) })} />
            <CampoSeg rotulo="A falsa é" opcoes={OPCOES_DA_DIFERENCA} valor={diferenca} onChange={(nova) => nova !== diferenca && trocar({ diferenca: nova, limite: limite === 0 ? 0 : pesagensQuePrecisa(pecas, nova) })} />
            <NumeroComNome rotulo="Pesagens (0 = sem limite)" valor={limite} min={0} max={LIMITE_DE_PESAGENS_MAX} onChange={(n) => n !== limite && trocar({ limite: n })} />
            <label className="gr-campo">
              <span className="gr-campo__rot">Qual é a falsa</span>
              <select className="gr-entrada" value={balanca.falsa === null ? SORTEADA : String(balanca.falsa)} onChange={(evento) => trocar({ falsa: evento.currentTarget.value === SORTEADA ? null : Number(evento.currentTarget.value) })}>
                <option value={SORTEADA}>Sorteada</option>
                {Array.from({ length: pecas }, (_, i) => (
                  <option key={i} value={i}>
                    {uma} {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <p className="pze-nota">Agora: {solucaoDaBalanca(balanca, 0)}. Só o mestre lê isto.</p>
          </>
        ) : (
          <>
            <NumeroComNome rotulo="Quanto a carga pesa" valor={carga} min={1} max={CARGA_DA_BALANCA_MAX} onChange={(n) => n !== carga && trocar({ carga: n })} />
            <div className="gr-campo" role="group" aria-label="Os pesos do jogo">
              <span className="gr-campo__rot">Os pesos do jogo</span>
              <div className="pze-ba__pesos">
                {pesos.map((peso, i) => (
                  <NumeroDoCampo key={i} rotulo={`Peso ${i + 1}`} valor={peso} min={1} max={PESO_DA_BALANCA_MAX} onChange={(n) => n !== peso && trocarPeso(i, n)} />
                ))}
              </div>
              <div className="pze-ba__linha">
                <Botao tamanho="p" disabled={pesos.length >= PESOS_DA_BALANCA_MAX} onClick={() => trocar({ pesos: [...pesos, livre] })}>
                  Pôr um peso
                </Botao>
                <Botao tamanho="p" disabled={pesos.length <= PESOS_DA_BALANCA_MIN} onClick={() => trocar({ pesos: pesos.slice(0, -1) })}>
                  Tirar o maior
                </Botao>
              </div>
            </div>
            <NumeroComNome rotulo="Pesagens (0 = sem limite)" valor={limite} min={0} max={LIMITE_DE_PESAGENS_MAX} onChange={(n) => n !== limite && trocar({ limite: n })} />
          </>
        )}
        <div className="pze-ba__linha">
          <Botao tamanho="p" onClick={() => mudar((atual) => comBalanca(atual, (antes) => gerarBalanca(antes, Math.floor(Math.random() * SEMENTES))))}>
            {modo === 'falsa' ? 'Sortear outra falsa' : 'Gerar outra carga'}
          </Botao>
        </div>
        {avisos.length > 0 ? (
          <ul className="pze-ba__avisos">
            {avisos.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        ) : (
          <p className="pze-nota">
            {modo === 'falsa'
              ? `Conferido: ${textoDasPesagens(precisa)} ${precisa === 1 ? 'basta' : 'bastam'} para achar sempre, começando com ${primeiraPesagem(pecas, diferenca)} de cada lado.`
              : `Conferido: ${contaEscrita(balanca)} (a carga entra na conta da direita).`}
          </p>
        )}
      </Secao>

      <Secao titulo="Regras da balança">
        <CampoLiga rotulo="Anotar as pesagens no quadro" ajuda="Desligado, o grupo guarda de cabeça ou no papel." ligado={balanca.anota} onChange={(anota) => trocar({ anota })} />
        {modo === 'falsa' ? (
          <CampoLiga rotulo="Errar sorteia outra falsa" ajuda="Quem aponta a errada recomeça com outra falsa: não adianta ir riscando uma por uma." ligado={balanca.trocaNoErro} onChange={(trocaNoErro) => trocar({ trocaNoErro })} />
        ) : (
          <>
            <CampoLiga rotulo="Escrever o peso na carga" ajuda="Ligado, o grupo faz a conta. Desligado, procura pesando." ligado={balanca.mostraCarga} onChange={(mostraCarga) => trocar({ mostraCarga })} />
            <CampoLiga rotulo="O prato mostra quanto falta" ajuda="Desce pouco quando falta pouco. Desligado, só diz qual lado pesa mais." ligado={balanca.mostraQuanto} onChange={(mostraQuanto) => trocar({ mostraQuanto })} />
            <CampoLiga rotulo="Pesos também no prato da carga" ajuda="Um peso junto da carga conta ao contrário: dá para igualar com menos pesos." ligado={balanca.doisPratos} onChange={(doisPratos) => trocar({ doisPratos })} />
          </>
        )}
      </Secao>
    </>
  )
}
