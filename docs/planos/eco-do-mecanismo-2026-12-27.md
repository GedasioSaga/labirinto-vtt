# Eco do mecanismo (ideia 9): plano

Só li, não rodei nada. Caminhos a partir de `C:\dev\labirinto\client\src\`. Li a ideia (`docs/planos/ideias-de-imersao-2026-12-24.md:33`) e a versão escolhida (`ideias-escolhidas-2026-12-25.md:50`).

**1. O que se vê e ouve (uma foto cada)**
- **Quem puxou** lê a frase do mestre no aviso de sempre ("A corrente estica e algo responde longe"). Vazia: "Você puxou a alavanca".
- **Na sala da porta**, com ela na luz: grãos e poeira caem do batente, a pedra raspa, a tela treme de leve.
- **Na sala vizinha:** seta na borda da tela e "Algo pesado se moveu a leste", com um baque surdo. Some em 5 s.
- **O mestre** vê a mesma poeira na cena aberta e lê "Eco: Bia viu, Caio ouviu" (ou "ninguém perto").

**2. O que já existe e o que falta**
- **Direção:** a mensagem `noise` já leva 8 rumos com seta (`lib/noise.ts`, `PlayerNoiseCue.tsx`) e não abre cartão. Ganha só `oQue?` (até 60 letras). O texto usa a rosa dos ventos, como o Ruído e a versão escolhida; a seta mostra "à direita".
- **Quem ouve:** `ondaDoBarulhoNaCena` (`regras/vida/onda.ts`) e `fichasQueOuviram` (`lib/vida/ruidoDoMestre.ts`). Não usar `somPelaPorta`: depende de sala com região, e o dono faz cômodos só de paredes.
- **Quem vê:** `escondidoDela` mais a luz da última vista, como em `recadosDoMundoNaSessao.ts`.
- **Desenho:** `criarPedacos`, `desenharLista`, a nuvem `poeira` e o `tremer` do palco do canhão.
- **Falta:** "Ao acionar" e a alavanca ligada direto à porta não mandam recado nenhum; só "Muda o mundo" manda. O eco é um cálculo só, chamado pelos três.
- **Sem recado dobrado:** em "Muda o mundo", quem recebeu eco vai com `ouvirCasas: 0`, então não lê também "Você ouve uma porta abrir".

**3. Quem percebe o quê**
- **No lugar:** o ponto da coisa, 0,3 casa para o lado da ficha (`pontoParaOlhar`), está na luz de antes, fora de teto fechado e no andar dela. Até 4 coisas, as mais perto.
- **Por perto:** quem não viu nenhuma e tem ficha com custo da onda abaixo do alcance (14 casas; porta fechada custa 4, parede 8). Um aviso por jogadora: a coisa mais perto, com o rumo a partir da ficha mais perto.
- **Quem puxou** entra na mesma conta. **Longe, noutra cena, noutro andar, ficha oculta ou jogadora aguardando:** nada.
- **Cena pausada na hora em que a coisa se move:** nada, nem depois. **Batalha:** igual, porque nada cobre o menu da vez.
- **Desfazer:** não faz eco.

**4. Segredo** (`antes` e `depois` são os mapas da troca)
- **Nada sai** se em `depois` a coisa segue em `escondidoDela`: porta secreta, sala secreta não achada, zona oculta, camada ou peça oculta. "Revelar para" vale.
- **Escondida em `antes` e aberta agora:** só poeira, e só para quem tem o ponto na luz. Os outros não recebem nada, nem "por perto". `comPassagensReveladas` tira o segredo do mapa, mas o recorte ainda o guarda para quem não viu (`passagemPorAchar.ts`); olhar só `depois` vazaria.
- **No fio, "por perto":** `dir` e `oQue`. **"No lugar":** o segmento do vão que ela já vê e as forças. Nunca id, nome, tipo, sala, distância ou `Prop.eco`/`Pin.eco`.
- **Teste com isca:** a mesma alavanca move uma porta comum, uma secreta fora da luz, uma dentro de sala secreta, uma comporta em zona oculta e uma porta noutro andar. Com alcance 30, só a comum gera mensagem. Repetir só com as quatro iscas: zero mensagens de eco.

**5. Poeira, tremor e som**
- **Poeira:** largura do vão mais 0,5 casa de cada lado, 26 grãos e 10 nuvens, 3,5 s no total. Usar `pesa: 0`, `alt: 1.2` e `va` negativa: `alturaEm` ignora `alt` quando há peso.
- **Tremor:** 3 px por 0,9 s, um só mesmo com 4 coisas.
- **Som no lugar:** pedra raspando, 2,2 s, -24 LUFS (±2), pico até -6 dBFS. **Por perto:** baque de 0,8 s, -30 LUFS (±2), sem agudo acima de 500 Hz. Medir com `scripts/som/medidas.cjs` e entregar os `.wav`; medir não é ouvir. Canal "efeitos".
- **Movimento reduzido:** uma nuvem parada que apaga em 1 s, sem grãos nem tremor; o som fica.

**6. Onde o mestre liga**
- Seção "Eco" em `AoAcionarFicha.tsx`, entre "Mais opções" e "Avisar que dá para usar". **Nasce desligada**, também em alavanca nova.
- Ao ligar: "No lugar" e "Por perto" ligados, frase de quem puxou vazia. Em "Mais opções": alcance 14 (4 a 30), frase de perto "Algo pesado se moveu" (a direção entra no fim), poeira, tremor e som de 0 a 100% (nascem em 100%; 0 desliga) e "Os NPCs também ouvem", desligado.
- Sem alvo pesado, uma linha avisa: "O eco só sai com porta, comporta, grade, jaula ou portão."
- **Arquivo:** `Prop.eco?` e `Pin.eco?`; ausente = desligado, e o mapa de hoje grava igual.
- **Formato 16:** o 15 é da grade. `fundo-com-movimento-2026-12-27.md:49` também reserva o 16, mas ainda não está no código: passe-o para 17.
- **Depende da grade:** com `GRADES_QUE_ABREM` ainda `false`, conhecer o 16 faria o app aceitar mapa 15 e apagar a grade. Se ela não ligar antes, o eco fica com o 15 e a grade passa a 16.

**7. O que entra agora**
- **Entram:** porta que abre ou fecha, comporta e, quando a chave ligar, grade, jaula e portão (sem mudar código).
- **Não entram:** só trancar ou destrancar, luz (já tem "A luz apagou" em "Muda o mundo"), nível da água, enchente, gás e troca de versão.

**8. Arquivos e fatias (um dono, em sequência; vermelho antes de codar)**
- **F1. Regra e arquivo.** Novos: `types/mapa/eco.ts`, `regras/ecoDoMecanismo.ts` (`oQuePesaMudou(antes, depois)`, limites, leitor tolerante), `lib/doMapFile/formato16.ts`. Mudam: `types/mapa/objetos.ts` e `pinos.ts`, `lib/versaoDoFormato.ts`, `lib/formatoDosArquivos.ts`, `camposDoFormato8.ts` e `pinoDoArquivo.ts` (leem o `avisoDeUso`, o molde).
  - *Aceite:* porta e comporta contam, tranca e luz não; ida e volta igual em `campanhaInteira.idaEVolta.test.ts`; mapa sem eco não muda de formato.
- **F2. Sessão e ponte.** Novos: `net/sessao/ecoNaSessao.ts`, `net/ponte/ecoNaPonte.ts`, `net/protocoloDoEco.ts` (`eco.lugar`).
  - `motorDaAutomacao.ts`: `RodadaDaAutomacao.mudou?: { antes, depois }`, para o passo com atraso também ecoar; ausente no Desfazer.
  - `automacaoNaPonte.ts` e `mundoQueMudaNaPonte.ts` chamam o eco depois de gravar e **antes** do `broadcastNow`.
  - `applyDoorAndBroadcast` ganha um retorno entre gravar e difundir; `mensagensNaPonte.ts` o usa só com `usoDaAlavanca`.
  - `doApp/automacaoNoApp.ts`: "Acionar agora" também ecoa.
  - `pin.lever.answer` ganha `frase?`, enviada quando a lista roda de verdade (no "eu aprovo", só depois do Deixar).
  - *Aceite:* `hostSession.eco.test.ts` com a isca do item 4; `hostBridge.eco.test.ts` com as três ligações, atraso, pausa e Desfazer.
  - *Cuidado:* `contratoDaSessao.ts` tem 997 linhas. Ponha o método em `SessaoDoEco` e estenda na linha 69, como `SessaoDoVolante`. `hostBridge.ts` tem 950. Método novo derruba `preludio/mesa/nemONomeChega.test.ts` até ser ensinado lá.
- **F3. Telas.** Novos: `lib/eco/desenhoDoEco.ts`, `lib/eco/somDoEco.ts`, `stores/ecoStore.ts` (mestre). Mudam: `PalcoDoCanhao.tsx` e `quadroDoPalco.ts` (prop `ecos`, também no `vivo()`), `CanhaoDaJogadora.tsx`, `canhaoNoEditor.tsx`, `lib/noise.ts`, `PlayerNoiseCue.tsx`, `recadosERespostas.tsx`, `leitoresDosRecados.ts`, `mensagensDoMestre.ts`, `todasAsMensagensDoMestre.ts` e, em `player/conexao/`, `despachoDosSons.ts`, `avisosDosPedidos.ts`, `despachoDosItens.ts` e `estado.ts`. Não toque em `quandoTocarSom.ts`: está modificado sem commit por outra frente.
  - *Aceite:* folha de 12 quadros (0 a 3,5 s), nada vivo aos 3,6 s, tremor 0 no movimento reduzido, som na meta, nenhuma tarefa de 200 ms.
- **F4. Ficha.** Novos: `components/aoAcionar/EcoDoAcionavel.tsx`, `stores/mapa/fatiaDoEco.ts` (molde: `fatiaDoAvisoDeUso.ts`).
  - *Aceite:* `e2e/eco-jornada.spec.ts`, só por cliques, no molde de `grade-jornada.spec.ts`. O mestre liga o eco; Bia puxa e lê a frase; Lara vê a poeira; Caio lê a direção. Desligado, só sobra o aviso de sempre. 4 fotos.
- **F5. NPC e fecho.** `doApp/ecoNoApp.ts` chama `useVidaStore.barulho(..., { modo: 'ouvem' })`, só com a chave ligada.
  - *Aceite:* o guarda perto vai ver; com a chave desligada, não. Depois: `CLAUDE.md` de `net`, `regras`, `stores` e `player`, `tsc` e a guarda do código.

**Não entra:** eco noutra cena, porta aberta à mão, pelo mestre, por puzzle ou minigame, padrão para a cena toda, som escolhido da biblioteca e marca no caderno.

**Riscos:** (a) calcular depois do `broadcastNow` usa a luz nova e erra quem viu; (b) o número do formato disputado por três frentes hoje; (c) 14 casas é palpite: o dono ajusta na ficha depois de jogar.

**Próximo passo:** `programador` em F1 e F2 (o teste da isca nasce vermelho), `programador-frontend` em F3 e F4, `programador` em F5. Antes da F1, confirme se `GRADES_QUE_ABREM` já está `true` na main.
