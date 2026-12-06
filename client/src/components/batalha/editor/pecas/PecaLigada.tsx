import { NOME_DO_GOLPE_MAX } from '../../../../lib/batalha/combate'
import { OPCOES_DA_LIGADA_MAX, RECURSO_A_CADA_VEZ_MAX, RODADA_DA_LIGADA_MAX, type ACadaVezDaLigada, type ModDaForma, type OpcaoDaLigada, type PecaLigada as PecaLigadaDoMotor } from '../../../../lib/batalha/mecanica/pecas'
import { Caixa, Escolher, Frase, Mais, Nota, Numero, Segmentos, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import { STATUS_DAS_PECAS, semOItem, trocado } from './vocabulario'

/** O dado de reação também entra (a opção "+1 no dado de reação" da passiva de hoje); o resto é o vocabulário das peças. */
const ATRIBUTOS_DA_LIGADA = [...STATUS_DAS_PECAS, { valor: 'reacao', rotulo: 'Dado de reação' }]

/** O "a cada vez" de partida ao ligar a caixa: +10 de HP. */
const A_CADA_VEZ_DE_PARTIDA: ACadaVezDaLigada = { hp: 10, sp: 0, mods: [] }

/** O lembrete de partida ao ligar a caixa: a partir da rodada 3. */
const RODADA_DE_PARTIDA = 3

function nomeDoAtributo(atributo: string): string {
  return ATRIBUTOS_DA_LIGADA.find((opcao) => opcao.valor === atributo)?.rotulo ?? atributo
}

/** Os atributos que somam (cada um uma vez só: o leitor recusa repetido). */
function ListaDeAtributos({ rotulo, mods, minimo, aoMudar }: { rotulo: string; mods: readonly ModDaForma[]; minimo: number; aoMudar: (mods: ModDaForma[]) => void }) {
  const livre = ATRIBUTOS_DA_LIGADA.find((opcao) => !mods.some((mod) => mod.atributo === opcao.valor))
  return (
    <>
      {mods.map((mod, indice) => (
        // A posição é a identidade: trocar o atributo não pode remontar a linha (o foco sumiria).
        <Frase key={indice} sub>
          <Escolher
            rotulo={`${rotulo}: atributo`}
            valor={mod.atributo}
            opcoes={ATRIBUTOS_DA_LIGADA.filter((opcao) => opcao.valor === mod.atributo || !mods.some((outro) => outro.atributo === opcao.valor))}
            onChange={(atributo) => aoMudar(trocado(mods, indice, { ...mod, atributo }))}
          />
          <Numero rotulo={`${rotulo}: quanto`} valor={mod.valor} minimo={-200} maximo={200} semZero onChange={(valor) => aoMudar(trocado(mods, indice, { ...mod, valor }))} />
          {mods.length > minimo && <Tirar rotulo={`Tirar ${nomeDoAtributo(mod.atributo)}`} onClick={() => aoMudar(semOItem(mods, indice))} />}
        </Frase>
      ))}
      {livre !== undefined && (
        <Mais fantasma onClick={() => aoMudar([...mods, { atributo: livre.valor, valor: 1 }])}>
          Atributo
        </Mais>
      )}
    </>
  )
}

/**
 * LIGA À MÃO (migração das habilidades, rodada 2, M2; docs/design/migracao-habilidades/PLANO.md): só na passiva. O dono
 * ATIVA a passiva em qualquer rodada (como a passiva de texto), paga o custo e conta os usos da habilidade, e o selo dela
 * fica até desligar. Cada parte liga e desliga: o lembrete do Ativar, o "a cada começo da vez" (HP, SP e atributos que
 * SOMAM no mesmo selo, sem fim) e as opções do Ativar (cada uma põe o selo com os atributos dela). O motor lê a mesma peça
 * (`lib/batalha/passivas.ts`), e o resumo a escreve.
 */
export function PecaLigada({ peca, aoMudar }: PropsDaPeca<'ligada'>) {
  const { lembra, aCadaVez } = peca
  const opcoes = peca.opcoes ?? []
  const sem = (chave: 'lembra' | 'aCadaVez' | 'opcoes'): PecaLigadaDoMotor => {
    const { [chave]: _antes, ...resto } = peca
    return resto
  }
  const comOpcoes = (novas: readonly OpcaoDaLigada[]): PecaLigadaDoMotor => (novas.length === 0 ? sem('opcoes') : { ...peca, opcoes: novas })
  const comVez = (vez: ACadaVezDaLigada) => aoMudar({ ...peca, aCadaVez: vez })
  return (
    <>
      <Nota>O Ativar vale em qualquer rodada; o selo da passiva fica até desligar. O selo leva o nome e os atributos do 1º selo dos Efeitos.</Nota>
      <Frase>
        <Caixa rotulo="Lembra de ativar" marcado={lembra !== undefined} onChange={(sim) => aoMudar(sim ? { ...peca, lembra: { quando: 'rodada', n: RODADA_DE_PARTIDA } } : sem('lembra'))} />
        {lembra !== undefined && (
          <>
            <Segmentos
              rotulo="Quando lembra"
              valor={lembra.quando}
              opcoes={[
                { valor: 'rodada', rotulo: 'a partir da rodada' },
                { valor: 'vidaAbaixo', rotulo: 'com a vida abaixo de' },
              ]}
              onChange={(quando) => aoMudar({ ...peca, lembra: { quando, n: quando === 'rodada' ? RODADA_DE_PARTIDA : 50 } })}
            />
            <Numero rotulo={lembra.quando === 'rodada' ? 'Rodada do lembrete' : '% da vida do lembrete'} valor={lembra.n} minimo={1} maximo={lembra.quando === 'rodada' ? RODADA_DA_LIGADA_MAX : 99} onChange={(n) => aoMudar({ ...peca, lembra: { ...lembra, n } })} />
            {lembra.quando === 'vidaAbaixo' && <Texto>%</Texto>}
          </>
        )}
      </Frase>
      <Frase>
        <Caixa rotulo="A cada começo da vez, enquanto ligada" marcado={aCadaVez !== undefined} onChange={(sim) => aoMudar(sim ? { ...peca, aCadaVez: A_CADA_VEZ_DE_PARTIDA } : sem('aCadaVez'))} />
        {aCadaVez !== undefined && (
          <>
            <Numero rotulo="HP a cada vez" valor={aCadaVez.hp} minimo={-RECURSO_A_CADA_VEZ_MAX} maximo={RECURSO_A_CADA_VEZ_MAX} onChange={(hp) => comVez({ ...aCadaVez, hp })} />
            <Texto>HP,</Texto>
            <Numero rotulo="SP a cada vez" valor={aCadaVez.sp} minimo={-RECURSO_A_CADA_VEZ_MAX} maximo={RECURSO_A_CADA_VEZ_MAX} onChange={(sp) => comVez({ ...aCadaVez, sp })} />
            <Texto>SP</Texto>
          </>
        )}
      </Frase>
      {aCadaVez !== undefined && (
        <>
          <Nota>Os atributos somam no MESMO selo a cada vez, sem fim (Força +10, +10, +10 = +30).</Nota>
          <ListaDeAtributos rotulo="A cada vez" mods={aCadaVez.mods} minimo={0} aoMudar={(mods) => comVez({ ...aCadaVez, mods })} />
        </>
      )}
      <Frase>
        <Caixa rotulo="Opções no Ativar" marcado={opcoes.length > 0} onChange={(sim) => aoMudar(sim ? comOpcoes([{ nome: 'Opção 2', mods: [{ atributo: 'reacao', valor: 1 }] }]) : sem('opcoes'))} />
      </Frase>
      {opcoes.map((opcao, indice) => (
        <div key={indice}>
          <Frase sub>
            <TextoCurto rotulo={`Nome da opção ${indice + 1}`} valor={opcao.nome} maximo={NOME_DO_GOLPE_MAX} onChange={(nome) => aoMudar(comOpcoes(trocado(opcoes, indice, { ...opcao, nome: nome.trim() })))} />
            <Tirar rotulo={`Tirar a opção ${opcao.nome}`} onClick={() => aoMudar(comOpcoes(semOItem(opcoes, indice)))} />
          </Frase>
          <ListaDeAtributos rotulo={`Opção ${indice + 1}`} mods={opcao.mods} minimo={1} aoMudar={(mods) => aoMudar(comOpcoes(trocado(opcoes, indice, { ...opcao, mods })))} />
        </div>
      ))}
      {opcoes.length > 0 && opcoes.length < OPCOES_DA_LIGADA_MAX && (
        <Mais fantasma onClick={() => aoMudar(comOpcoes([...opcoes, { nome: `Opção ${opcoes.length + 2}`, mods: [{ atributo: 'forca', valor: 10 }] }]))}>
          Opção
        </Mais>
      )}
    </>
  )
}
