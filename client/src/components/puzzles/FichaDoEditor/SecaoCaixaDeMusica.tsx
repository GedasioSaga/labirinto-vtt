import { useState, type KeyboardEvent as EventoDeTecla } from 'react'
import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { sementeNova } from '../../../puzzles/giratorias/giratorias'
import { caixaDeMusicaDoPuzzle, gradeDaCaixa, lerCaixaDeMusica, melodiaEmNotas, NOME_DA_ESCALA, NOME_DO_MATERIAL_DA_CAIXA, pinosDaMelodia, textoDaMelodia } from '../../../puzzles/caixaDeMusica/caixaDeMusica'
import { FABRICA_DA_CAIXA_DE_MUSICA, MELODIAS_DE_FABRICA, NOTAS_DA_ESCALA, PASSOS_DA_CAIXA_DE_MUSICA, PAUSA, type MelodiaDeFabrica } from '../../../puzzles/caixaDeMusica/musica'
import { tocarMelodiaInteira } from '../../../puzzles/caixaDeMusica/somDaCaixaDeMusica'
import { ESCALAS_DA_CAIXA_DE_MUSICA, MATERIAIS_DA_CAIXA_DE_MUSICA, type CaixaDeMusicaDoPuzzle } from '../../../puzzles/tipos'
import { comCaixaDeMusica } from '../edicao'
import { Secao, type PropsDaSecao } from './comum'

/**
 * A CAIXA DE MÚSICA NA FICHA DO EDITOR (29/11): a melodia (uma das cinco de
 * fábrica ou a do mestre, escrita na grade: um passo por coluna, uma lâmina
 * por linha, no máximo uma nota por passo), o Ouvir, os nomes das notas, a
 * partitura na tampa, o material e o Embaralhar de novo. Cada efeito liga e
 * desliga sozinho; a melodia só de pausas não fecha, e a ficha avisa.
 */

type EscolhaDaMelodia = MelodiaDeFabrica | 'montado'
const OPCOES_DA_MELODIA: readonly { valor: EscolhaDaMelodia; rotulo: string }[] = [...MELODIAS_DE_FABRICA.map((fabrica) => ({ valor: fabrica, rotulo: FABRICA_DA_CAIXA_DE_MUSICA[fabrica].nome })), { valor: 'montado', rotulo: 'Minha melodia' }]
const OPCOES_DOS_PASSOS = PASSOS_DA_CAIXA_DE_MUSICA.map((passos) => ({ valor: String(passos), rotulo: `${passos} passos` }))
const OPCOES_DA_ESCALA = ESCALAS_DA_CAIXA_DE_MUSICA.map((escala) => ({ valor: escala, rotulo: NOME_DA_ESCALA[escala] }))
const OPCOES_DO_MATERIAL = MATERIAIS_DA_CAIXA_DE_MUSICA.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DA_CAIXA[material] }))

export function SecaoCaixaDeMusica({ puzzle, mudar }: PropsDaSecao) {
  const caixa = caixaDeMusicaDoPuzzle(puzzle)
  if (caixa === null) return null
  /** Uma mudança na caixa, relida pelo leitor (o que não vale fica como estava; a melodia acompanha os passos e a escala). */
  const trocar = (mudanca: Partial<CaixaDeMusicaDoPuzzle>) => mudar((atual) => comCaixaDeMusica(atual, (antes) => lerCaixaDeMusica({ ...antes, ...mudanca }) ?? antes))
  const grade = gradeDaCaixa(caixa)
  const semNotas = pinosDaMelodia(grade).length === 0
  const escolha: EscolhaDaMelodia = caixa.desenho === 'montado' ? 'montado' : caixa.fabrica

  function escolher(valor: EscolhaDaMelodia): void {
    if (valor === escolha || caixa === null) return
    // A melodia do mestre começa da que estava (dá para ajustar uma de fábrica).
    if (valor === 'montado') trocar({ desenho: 'montado', passos: grade.passos, escala: grade.escala, melodia: [...grade.melodia] })
    else trocar({ desenho: 'fabrica', fabrica: valor })
  }

  return (
    <Secao titulo="Caixa de música">
      <CampoSeg rotulo="Melodia" forma="grade" opcoes={OPCOES_DA_MELODIA} valor={escolha} onChange={escolher} />
      {caixa.desenho === 'montado' && (
        <>
          <CampoSeg rotulo="Passos da volta" opcoes={OPCOES_DOS_PASSOS} valor={String(caixa.passos)} onChange={(valor) => Number(valor) !== caixa.passos && trocar({ passos: Number(valor) as CaixaDeMusicaDoPuzzle['passos'] })} />
          <CampoSeg rotulo="Lâminas do pente" opcoes={OPCOES_DA_ESCALA} valor={caixa.escala} onChange={(escala) => escala !== caixa.escala && trocar({ escala })} />
          <GradeDaMelodia caixa={caixa} onMudar={(melodia) => trocar({ melodia })} />
        </>
      )}
      <p className="pze-nota">{textoDaMelodia(caixa)}: {melodiaEmNotas(grade.melodia, grade.escala)}.</p>
      <Botao tamanho="p" className="pze-alinha-inicio" disabled={semNotas} onClick={() => tocarMelodiaInteira(grade.melodia, grade.escala)}>
        Ouvir a melodia
      </Botao>
      {semNotas && (
        <p className="pze-nota">
          <strong>Atenção:</strong> a melodia só tem pausas, e a caixa não abre assim. Ponha pelo menos uma nota na grade.
        </p>
      )}
      <CampoLiga rotulo="Nomes das notas" ajuda="No pente e embaixo de cada nota da partitura. Desligado, o jogador compara as notas pela altura." ligado={caixa.nomesDasNotas} onChange={(nomesDasNotas) => trocar({ nomesDasNotas })} />
      <CampoLiga rotulo="Partitura na tampa" ajuda="Desligado, a tampa fica vazia: entregue a partitura de outro jeito, como um documento escondido no mapa." ligado={caixa.partituraNaTampa} onChange={(partituraNaTampa) => trocar({ partituraNaTampa })} />
      <CampoSeg rotulo="Madeira" opcoes={OPCOES_DO_MATERIAL} valor={caixa.material} onChange={(material) => material !== caixa.material && trocar({ material })} />
      <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ embaralho: sementeNova() })}>
        Embaralhar de novo
      </Botao>
      <p className="pze-nota">O jogador começa com parte dos pinos certos caídos e alguns em furos errados (nunca já resolvido). A ordem de pôr não importa: a gaveta secreta abre quando o tambor fica igual à partitura. Ver resolvido, embaixo do quadro, mostra o tambor certo.</p>
    </Secao>
  )
}

/**
 * A melodia do mestre na grade: cada coluna é um passo e cada linha uma
 * lâmina (a mais aguda em cima). Tocar numa casa põe a nota naquele passo;
 * tocar na nota que já está ali a apaga (vira pausa). As setas andam pela
 * grade e Espaço ou Enter marca.
 */
function GradeDaMelodia({ caixa, onMudar }: { caixa: CaixaDeMusicaDoPuzzle; onMudar: (melodia: number[]) => void }) {
  const notas = NOTAS_DA_ESCALA[caixa.escala]
  const [foco, setFoco] = useState(0)
  const linhas = Array.from({ length: notas.length }, (_, i) => notas.length - 1 - i)

  function marcar(passo: number, nota: number): void {
    const melodia = Array.from({ length: caixa.passos }, (_, i) => caixa.melodia[i] ?? PAUSA)
    melodia[passo] = melodia[passo] === nota ? PAUSA : nota
    onMudar(melodia)
  }

  function tecla(evento: EventoDeTecla<HTMLDivElement>): void {
    const passo = Math.floor(foco / notas.length)
    const nota = foco % notas.length
    const destino: Partial<Record<string, number>> = {
      ArrowRight: Math.min(caixa.passos - 1, passo + 1) * notas.length + nota,
      ArrowLeft: Math.max(0, passo - 1) * notas.length + nota,
      ArrowUp: passo * notas.length + Math.min(notas.length - 1, nota + 1),
      ArrowDown: passo * notas.length + Math.max(0, nota - 1),
    }
    const novo = destino[evento.key]
    if (novo === undefined) return
    evento.preventDefault()
    setFoco(novo)
    evento.currentTarget.querySelector<HTMLElement>(`[data-casa="${novo}"]`)?.focus()
  }

  return (
    <div className="gr-campo">
      <span className="gr-campo__rot">Melodia na grade</span>
      <div className="pze-cm-grade" role="group" aria-label={`Melodia: ${caixa.passos} passos, ${notas.length} lâminas`} style={{ gridTemplateColumns: `auto repeat(${caixa.passos}, minmax(0, 1fr))` }} onKeyDown={tecla}>
        {linhas.map((nota) => (
          <div key={nota} className="pze-cm-grade__linha">
            <span className="pze-cm-grade__nome" aria-hidden="true">
              {notas[nota]?.curto}
            </span>
            {Array.from({ length: caixa.passos }, (_, passo) => {
              const casa = passo * notas.length + nota
              const ligada = caixa.melodia[passo] === nota
              return (
                <button
                  key={passo}
                  type="button"
                  className="pze-cm-grade__casa"
                  data-casa={casa}
                  data-compasso-impar={Math.floor(passo / 4) % 2 === 1 || undefined}
                  tabIndex={casa === foco ? 0 : -1}
                  aria-pressed={ligada}
                  aria-label={`Passo ${passo + 1}, ${notas[nota]?.falado ?? ''}`}
                  onFocus={() => setFoco(casa)}
                  onClick={() => marcar(passo, nota)}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
