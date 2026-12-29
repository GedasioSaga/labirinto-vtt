# client/src/regras/batalha: a regra da batalha que o host e a tela do jogador fazem igual

## O que mora aqui
A conta que o host confere e que a tela do jogador (o app pela LAN e o site do Lobby) faz sozinha para acender os botões. Fase 2, item 6 do plano (`docs/planos/arrumacao-2026-12/FASE-2-MAPA.md` §6).
- `alcance.ts`:
  - `mudancaDoSelo(selo)`: o que o selo faz no alcance (a peça montada; sem ela, a condição pelo nome; o "só o nome" não lê nada);
  - `selosDoAlcance(selos, tokenId)`: os selos de quem age que mudam o alcance, sem corte. Quem chama: `lib/batalha/alcance/doGolpe.ts` (`mudancasDoAlcanceDeQuemAge`, a porta do host e do mestre) e `lib/batalha/daVista/cartas.ts` (o `alcance` de cada selo da carta, por `mudancaDoSelo`).
- `selosDaCarta.ts`: `selosParaACarta(selos, teto)`, o corte dos selos da carta no fio. O selo que a tela confere (alcance, bloqueio, saída da reação) entra antes do teto de 8 e, com nome torto, vai com o nome limpo. Quem chama: `lib/batalha/daVista/cartas.ts` (`formaESelosDaCarta`).
- `bloqueiosNaTela.ts` (B36): o "Não pode..." de cada selo como a tela dela o lê: a lista inteira do que ela já pode ler, senão `'incertos'`, e aí o botão fica aceso e o host responde. Quem chama: `lib/batalha/daVista/cartas.ts` e `net/batalha/estadoDaBatalhaNoFio.ts`.
- `cortesDoDano.ts` (B33): quanto de um golpe chega: a marca, a guarda, o que anula, depois as %, depois os números (a marca e a guarda só a mira manda: o golpe já as resolveu antes). É a única conta: o golpe (`stores/batalha/doGolpe/acertoNoAlvo.ts`), a mira (`components/batalha/doMenu/cortesNaMira.ts`), o robô (`lib/treino/roboEsperto.ts`) e o boneco (`lib/condicoes/ensaio.ts`) chamam daqui.
- `regraDaFicha.ts`: a condição cuja regra mora numa técnica (criada nela, ajustada só nela ou "só o nome"). `regraDaFichaNaTela` diz o que vai a quem olha (o "Anula o dano" e o dano dela, se ele lê aquela ficha; senão `'incerta'`), também quando só o número é da técnica ou a criada mudou depois de posta (a marca com regra própria e toda guarda são sempre `'incerta'`), e `regraDaFichaLida` confere o que chegou. Quem chama: `lib/batalha/daVista/cartas.ts` (`seloNaCarta`) e `net/batalha/estadoDaBatalhaNoFio.ts` (`lerSeloVisto`); quem usa é a mira (`components/batalha/doMenu/cortesNaMira.ts`).
- `reacao.ts`:
  - `tecnicasDaReacao(quem)`: as técnicas que a caixa REAÇÃO oferece ao alvo e a quem rebate de perto (`por`), acesas ou cinza com o motivo do host. Quem chama: `components/batalha/BatalhaDoJogador.tsx` (`reacoesDaCaixa`);
  - `motivoDeQuemReage(selos)` e `saidasTiradasDeQuemReage(selos, peloAtacante)`: o "Não pode reagir/usar técnica" e as saídas tiradas. Quem chama: a caixa e o portão do host (`stores/batalha/doGolpe/reacaoComTecnica.ts`, `portaDaReacaoComTecnica` e `motivoDaSaidaTiradaNaReacao`);
  - `reacoesComOBloqueio` e `reacoesComOsRequisitos`: `components/batalha/requisitosNoMenu.ts` reexporta para a tela do mestre.

- `vidasNoRegistro.ts`: a vida (e o Escudo) antes e depois de cada linha do registro, lida da reversão que a linha já guarda, e de quem a jogadora pode lê-la. Quem chama: `components/batalha/dadosDaFaixa.ts` (`leitorDoMestre`, mestre e Arena) e `lib/batalha/vistaDoJogador.ts` (o recorte dela).
- `desfazerAUltima.ts`: qual linha o Desfazer volta (`ultimaLinhaQueSeDesfaz`), se a vez que passou já não volta pela tecla (`vezJaJogada`), a hora de cada passo do mapa (`quandoDosPassos`) e a frase do Ctrl+Z. A linha diz quem a causou (`causa`, `CausaDaLinha`): linha nova que o mestre só assina e que se acerta sozinha a cada gravação leva `sozinha`, senão o Desfazer fica preso nela. Quem chama: `batalhaJanela/` (a mesa e `ctrlZDaBatalha.ts`) e `lib/arena/passos.ts` (a Arena).
- `armaDaTecnica.ts` (B38): as armas equipadas para uma técnica cuja fórmula usa o Dano da Arma ou da Bala, cada uma com a conta pronta e a bala do pente dela, qual vem marcada (a Padrão; sem ela, a de maior dano entre as que servem) e a frase quando a arma não serve. `null` = a fórmula não usa. Quem chama: `components/batalha/dadosDoMenu.ts` (o menu e a mira de todos), `lib/batalha/doGolpe/npc.ts`, `lib/batalha/ensaio/ensaio.ts` e `lib/livros/saude.ts` (o editor e os números do encontro).

## Imports
- Como `regras/`: só `lib/` puro e `types/`. Nunca `stores/`, `net/`, `components/`, `pixi/`, `player/`. A guarda confere (`node scripts/guarda-do-codigo.cjs`).
- Os testes (`*.test.ts`) ficam fora do muro: eles montam o host de verdade e a tela de verdade.

## Pegadinhas
- O jogador só recebe a carta pelo fio: nome do selo, `alcance` já lido, `criada` (a regra da criada volta na tela por `cartasComAsCriadas`). O "só o nome" (`semRegra`), a própria e a variação vão como `regraDaFicha` (o que a mira usa) e `bloqueios` (o que ela não pode fazer): no resto a tela lê esses pelo nome. Mudar isso é mexer em `net/protocoloDaBatalha.ts` (as partes em `net/batalha/`).
- Mais de 8 selos que a tela confere na mesma ficha ainda passam do teto do fio.
- O host confere o custo que a tela confirma (`motivoDaReacaoComTecnica`); a caixa usa o custo da ficha. Por isso o portão não usa a lista da caixa.

## Como testar
- `cd client; npx vitest run src/regras/batalha/`: cada teste compara a tela (pelo fio) com o host.
