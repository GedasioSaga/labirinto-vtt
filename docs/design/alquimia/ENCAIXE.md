# Mesa de alquimia: plano de encaixe da primeira versão

**Não encaixar antes de o dono jogar o protótipo.** O que ele mudar lá entra aqui primeiro. A primeira versão tem duas poções: o Antídoto e a Fórmula de Recuperação. O desenho está em `DESENHO.md`.

## O menor caminho

Três peças, e cada uma já tem um igual no programa.

| Peça | O que é | Segue o caminho de |
|---|---|---|
| A mesa | O objeto `mesaDeAlquimia`, já desenhado, com as 4 versões | O registro da arte nova. As linhas estão no bilhete `alquimia-mesa.md` |
| Os itens | 4 ingredientes e 2 poções no Acervo do mestre | As peças de puzzle, que entraram uma vez no índice com a categoria e a pasta delas (`lib/acervoDeItens.ts`, versão 4) |
| O minigame | Um desafio posto na mesa | A pesca: `esperaComecar: false`, cada um joga no seu tempo |

A poção é um item comum, com o efeito nas peças que o programa já lê. Por isso a batalha e o "Usar" fora dela não ganham regra nova. As duas poções, na versão Boa e na Fraca, já passaram pelo leitor do programa (`lerMecanica`) e pelo teste de uso fora da batalha.

## Arquivos novos

| Arquivo | O que mora ali |
|---|---|
| `client/src/regras/alquimia/tabela.ts` | Os 4 ingredientes e as 2 receitas. **Receita nova é uma linha aqui** |
| `client/src/regras/alquimia/preparo.ts` | `receitaDe`, `etapasDe`, `naEtapa`, `purezaDe`, `qualidadeDe`, `enfraquecer`. Puro, igual para o mestre e o jogador |
| `client/src/regras/alquimia/itens.ts` | Ingrediente e poção viram item do Acervo: nome, descrição, ícone e efeito |
| `client/src/minigames/alquimia/tipos.ts` | O que fica gravado no desafio, e o padrão |
| `client/src/minigames/alquimia/sim.ts`, `arte.ts`, `som.ts` | Os gestos, a bancada e o som, vindos do protótipo |
| `client/src/minigames/alquimia/guia.ts` | A mão de "Ver como é". Joga na mesma `sim.ts` e só na tela de quem pediu: nada vai pela rede e nada é gasto |
| `client/src/minigames/alquimia/tela/` | A tela do jogador, com o estilo ao lado |
| `client/src/components/controlesDoMinigame/PainelDaAlquimia.tsx` | O painel do mestre: dificuldade, jogar o preparo, receitas desta mesa |
| `client/src/net/alquimiaNoHost.ts` e `protocoloDaAlquimia.ts` | O mestre abre, confere e entrega; as mensagens |

O gesto de ferver já está no `sim.ts` do protótipo e vai junto: nenhuma das duas poções o usa, mas a terceira receita pode usar.

## O que toca em arquivo disputado

Só linha de registro ou de despacho, escrita pelo costureiro.

| Arquivo | A linha |
|---|---|
| `regras/convite/vidaDoConvite.ts` | `alquimia: { esperaComecar: false, quedaNoJogo: 'volta ao convite', prontoVaiDeNovo: true }`, e a linha gêmea em `vidaDoConviteNosMinijogos.test.tsx` |
| `minigames/registro.ts` e `minigames/tipos.ts` | A entrada do jogo. Sem painel ou sem leitor, não compila |
| `lib/doMapFile/minigamesDoArquivo.ts` | O leitor do desafio, campo a campo |
| `lib/acervoDeItens.ts` | A versão nova do índice, que põe a categoria e a pasta "Alquimia" com os 6 itens, uma vez |
| `net/protocolo/*`, `net/sessao/minijogosNaSessao.ts`, `net/sessao/rotaNaSessao.ts` | A união das mensagens e o despacho no mestre |
| `player/conexao/despachoDosMinigames.ts`, `pedidosDosMinigames.ts` | O despacho no jogador |
| `components/MinigameControls.tsx` | O painel na tabela |

`types/mapa/`, `main.css` e `player.css` não mudam.

## O dado do mapa

Tudo dentro do desafio, e opcional. Mapa antigo não tem o desafio, então abre e grava igual.

```ts
interface MinigameAlquimia {
  jogo: 'alquimia'
  npc: string
  fala: string
  dificuldade: 'facil' | 'normal' | 'dificil' // nasce 'facil'
  /** Desligado, a poção sai Boa na hora. */
  jogarOPreparo: boolean
  /** Ausente: todas as da tabela. */
  receitas?: string[]
}
```

A ficha do personagem não ganha campo: as duas receitas são conhecidas desde o começo.

**De onde sai o efeito.** O frasco entregue copia o item do Acervo do mestre, achado pelo id do item de fábrica. Se o mestre mudar a cura de 150 para outro número, a mesa entrega o número dele. Se ele tiver apagado o item, vale o de fábrica.

**Como o mestre confere os ingredientes.** Pelo `itemId` da vaga da mochila, que já guarda de qual item do Acervo ela veio. Os 6 itens nascem com id fixo, então "é uma Raiz Purifica" é uma comparação de id, e o mestre pode mudar o nome sem quebrar a mesa.

## A conversa entre o jogador e o mestre

1. O jogador encosta na mesa e abre. O mestre manda as receitas desta mesa.
2. O jogador escolhe uma. O mestre confere a posse e responde com um número de preparo e a semente.
3. O preparo roda no aparelho do jogador. Nada foi gasto.
4. O jogador manda as notas das etapas. O mestre confere a posse outra vez, limita cada nota de 0 a 1, recusa tempo curto demais, calcula a qualidade, tira os ingredientes e põe o frasco, numa mudança só.
5. O mesmo número de preparo só vale uma vez. Quem cai volta ao convite, sem gastar nada.

## Campanha e balanceador

- **Teste da campanha:** o mapa de exemplo ganha uma mesa com o desafio, e o personagem ganha um Antídoto e uma Fórmula fraca na mochila. A ida e volta pelo arquivo devolve tudo igual.
- **Balanceador:** nada novo. Ele já lê cura e tirar condição em item da mochila.

## Os três testes, que nascem vermelhos

1. `client/src/regras/alquimia/preparo.test.ts`: os ingredientes e os números do dono, escritos à mão no teste. Vitalis com água cura 150, Purifica com Amarelo tira Envenenado, Boa e Fraca passam em `lerMecanica`, e Vitalis com Amarelo não vira nada.
2. `client/src/net/alquimiaNoHost.test.ts`: largar ou cair não gasta; terminar gasta uma vez e entrega um frasco; a mesma entrega repetida não dá o segundo; sem o ingrediente não há preparo.
3. `client/src/lib/alquimiaNaCampanha.test.ts`: mapa sem alquimia grava os mesmos bytes de antes, e mapa com alquimia vai e volta igual.

## Ordem

1. Tabela, preparo e o teste 1.
2. Os 6 itens no Acervo, com os ícones de `icones/icones.js`.
3. A mesa no catálogo, pelo bilhete.
4. Mestre, mensagens e o teste 2.
5. Tela do jogador, painel do mestre e o teste 3.
6. Uma jornada só de cliques, com mestre e jogador: pôr a mesa, abrir, preparar o Antídoto, cair, voltar, terminar e usar num personagem envenenado.

## A decidir no encaixe

O bilhete da mesa avisa que todo objeto cujo nome começa com `mesa` oferece "Jogar nesta mesa" (Xadrez, Damas e Dominó). Na mesa com o desafio de alquimia, o botão da alquimia vem primeiro; sem desafio, ela é mesa como as outras.
