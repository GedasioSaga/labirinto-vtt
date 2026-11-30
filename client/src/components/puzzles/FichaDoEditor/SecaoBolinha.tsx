import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { sementeNova } from '../../../puzzles/giratorias/giratorias'
import { urlDaCaixa } from '../../../puzzles/bolinha/arte'
import { bolinhaDoPuzzle, labirintoDaBolinha, lerBolinha, NOME_DO_AO_CAIR, NOME_DO_MATERIAL_DA_BOLINHA, semArmadilha, textoDoTempo } from '../../../puzzles/bolinha/bolinha'
import { DESENHOS_DE_FABRICA } from '../../../puzzles/bolinha/labirintos'
import { AO_CAIR_NA_BOLINHA, LABIRINTOS_DE_FABRICA, LADO_DA_BOLINHA_MAX, LADO_DA_BOLINHA_MIN, MATERIAIS_DA_BOLINHA, type BolinhaDoPuzzle } from '../../../puzzles/tipos'
import { comBolinha } from '../edicao'
import { desenhoEmTexto } from '../../../puzzles/bolinha/bolinha'
import { GradeDoLabirinto } from './GradeDoLabirinto'
import { Secao, type PropsDaSecao } from './comum'

/**
 * O LABIRINTO DA BOLINHA NA FICHA DO EDITOR (28/11): o labirinto (um dos cinco
 * de fábrica ou um gerado, com tamanho e semente), o material da caixa, os
 * buracos e o que a queda faz, o tempo por tentativa e o Recomeçar do jogador.
 * Cada efeito liga e desliga sozinho. A saída sempre se alcança (o leitor e o
 * gerador conferem); Ver resolvido traça a rota mais curta no quadro.
 */

const OPCOES_DO_MATERIAL = MATERIAIS_DA_BOLINHA.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DA_BOLINHA[material] }))
const OPCOES_DO_AO_CAIR = AO_CAIR_NA_BOLINHA.map((aoCair) => ({ valor: aoCair, rotulo: NOME_DO_AO_CAIR[aoCair] }))
const OPCOES_DO_LADO = Array.from({ length: LADO_DA_BOLINHA_MAX - LADO_DA_BOLINHA_MIN + 1 }, (_, i) => {
  const lado = LADO_DA_BOLINHA_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})
/** As durações de bolso; o tempo que veio de outro lugar entra na lista para não sumir. */
const TEMPOS = [30, 60, 90, 120, 180, 300] as const
const TEMPO_AO_LIGAR = 90

export function SecaoBolinha({ puzzle, mudar }: PropsDaSecao) {
  const bolinha = bolinhaDoPuzzle(puzzle)
  if (bolinha === null) return null
  /** Uma mudança na caixa, relida pelo leitor (o que não vale fica como estava). */
  const trocar = (mudanca: Partial<BolinhaDoPuzzle>) => mudar((atual) => comBolinha(atual, (antes) => lerBolinha({ ...antes, ...mudanca }) ?? antes))
  const labirinto = labirintoDaBolinha(bolinha)
  const presa = !bolinha.recomecar && !semArmadilha(labirinto, bolinha.aoCair)
  const tempos = (TEMPOS as readonly number[]).includes(bolinha.tempo) || bolinha.tempo === 0 ? TEMPOS : [...TEMPOS, bolinha.tempo].sort((a, b) => a - b)
  const miniatura = (mudanca: Pick<BolinhaDoPuzzle, 'desenho' | 'fabrica'>) => urlDaCaixa(labirintoDaBolinha({ ...bolinha, ...mudanca }), bolinha.material)

  return (
    <Secao titulo="Caixa">
      <div className="gr-campo">
        <span className="gr-campo__rot">Labirinto</span>
        <div className="pze-modelos">
          {LABIRINTOS_DE_FABRICA.map((fabrica) => {
            const desenho = DESENHOS_DE_FABRICA[fabrica]
            const escolhido = bolinha.desenho === 'fabrica' && bolinha.fabrica === fabrica
            return (
              <button key={fabrica} type="button" className="pze-modelo pze-modelo--disco" aria-pressed={escolhido} aria-label={`Labirinto: ${desenho.nome}, ${desenho.dificuldade.toLowerCase()}`} onClick={() => !escolhido && trocar({ desenho: 'fabrica', fabrica })}>
                <img className="pze-modelo__arte" src={miniatura({ desenho: 'fabrica', fabrica })} alt="" draggable={false} />
                <span className="pze-modelo__nome">
                  {desenho.nome} · {desenho.dificuldade}
                </span>
              </button>
            )
          })}
          <button type="button" className="pze-modelo pze-modelo--disco" aria-pressed={bolinha.desenho === 'gerado'} aria-label={`Labirinto gerado, ${bolinha.lado} por ${bolinha.lado}`} onClick={() => bolinha.desenho !== 'gerado' && trocar({ desenho: 'gerado' })}>
            <img className="pze-modelo__arte" src={miniatura({ desenho: 'gerado', fabrica: bolinha.fabrica })} alt="" draggable={false} />
            <span className="pze-modelo__nome">Gerado · {bolinha.lado} x {bolinha.lado}</span>
          </button>
          <button type="button" className="pze-modelo pze-modelo--disco" aria-pressed={bolinha.desenho === 'mao'} aria-label="Labirinto desenhado à mão" onClick={() => bolinha.desenho !== 'mao' && trocar({ desenho: 'mao', mapa: bolinha.mapa ?? desenhoEmTexto(labirinto) })}>
            <img className="pze-modelo__arte" src={miniatura({ desenho: 'mao', fabrica: bolinha.fabrica })} alt="" draggable={false} />
            <span className="pze-modelo__nome">Desenhado à mão</span>
          </button>
        </div>
      </div>
      {bolinha.desenho === 'gerado' && (
        <>
          <CampoSeg rotulo="Tamanho" opcoes={OPCOES_DO_LADO} valor={String(bolinha.lado)} onChange={(valor) => Number(valor) !== bolinha.lado && trocar({ lado: Number(valor) })} />
          <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ semente: sementeNova() })}>
            Gerar outro
          </Botao>
        </>
      )}
      {bolinha.desenho === 'mao' && <GradeDoLabirinto bolinha={bolinha} trocar={trocar} />}
      <CampoSeg rotulo="Material" opcoes={OPCOES_DO_MATERIAL} valor={bolinha.material} onChange={(material) => material !== bolinha.material && trocar({ material })} />
      <CampoLiga rotulo="Buracos" ajuda="Buracos no fundo da caixa, fora da rota mais curta. Cair num deles faz a bolinha voltar." ligado={bolinha.buracos} onChange={(buracos) => trocar({ buracos })} />
      {bolinha.buracos && <CampoSeg rotulo="Ao cair num buraco" opcoes={OPCOES_DO_AO_CAIR} valor={bolinha.aoCair} onChange={(aoCair) => aoCair !== bolinha.aoCair && trocar({ aoCair })} />}
      {bolinha.buracos && (
        <CampoLiga
          rotulo="Castigo a cada queda"
          ajuda={bolinha.castigoNaQueda === true ? 'Quem inclinou a caixa leva o castigo de "Se errar", logo abaixo, a cada queda num buraco.' : 'Desligado, cair só faz a bolinha voltar.'}
          ligado={bolinha.castigoNaQueda === true}
          onChange={(castigoNaQueda) => trocar({ castigoNaQueda })}
        />
      )}
      <CampoLiga rotulo="Tempo por tentativa" ajuda="Conta da primeira inclinação. Acabou, a bolinha volta ao começo e o relógio espera a próxima." ligado={bolinha.tempo > 0} onChange={(ligado) => trocar({ tempo: ligado ? TEMPO_AO_LIGAR : 0 })} />
      {bolinha.tempo > 0 && <CampoSeg rotulo="Duração" opcoes={tempos.map((segundos) => ({ valor: String(segundos), rotulo: textoDoTempo(segundos) }))} valor={String(bolinha.tempo)} onChange={(valor) => Number(valor) !== bolinha.tempo && trocar({ tempo: Number(valor) })} />}
      <CampoLiga rotulo="O jogador pode recomeçar" ajuda="Mostra o Recomeçar na tela do jogador: a bolinha volta ao começo, sem castigo." ligado={bolinha.recomecar} onChange={(recomecar) => trocar({ recomecar })} />
      {presa && <p className="pze-nota"><strong>Atenção:</strong> sem o Recomeçar, a bolinha pode parar num canto de onde não sai mais. Ligue o Recomeçar ou escolha outro labirinto.</p>}
      <p className="pze-nota">A bolinha rola até encostar numa parede, e a saída sempre se alcança: Ver resolvido, embaixo do quadro, traça a rota mais curta. Inclinar não castiga; a caixa certa destrava o que você escolher em Ao resolver.</p>
    </Secao>
  )
}
