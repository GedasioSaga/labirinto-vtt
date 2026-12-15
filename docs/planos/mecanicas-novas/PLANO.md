# Mecânicas novas: as 7 ideias aceitas em 14/12/2026

Pedido do dono em `PEDIDOS.md`, entradas "Ideias novas aceitas" (21:12) e "Mais 3 ideias aceitas" (21:27), literal lá. Plano escrito em 14/12/2026 às 21:46.

Ordem dele para as 7: **plano no conselho (máximo 2 voltas), construção depois da rotina, uma por vez, salvo ordem dele.** O método é o de `docs/planos/imersao/PLANO.md`: levantar, desenhar o contrato, construir, conselho e o "antes de publicar". A comporta (`PEDIDOS.md`, 19:39) é o molde de mecânica de mundo: a regra pura em `lib/agua/comporta.ts`, o seco que anda em `lib/agua/secaDoRio.ts`, o desenho em `pixi/aguaDoMapa.ts` e só o efeito no recorte do jogador (`RecorteDaAgua.seco`).

## Regras que valem para as 7

- **Campo novo é opcional.** Mapa antigo abre igual, sem migração. Quando o app antigo perderia o campo ao gravar, sobe a `versaoDoFormato` (`lib/versaoDoFormato.ts`), e ele avisa.
- **Nada embutido.** Cada efeito liga, desliga e tem valor. O clique do mestre vence o automático.
- **O jogador só recebe o que a ficha dele vê.** Nunca vai: sala secreta não revelada, zona oculta, outra cena, piso em que ele não está, id do mestre, nome que o mestre deu.
- **A regra é pura.** Ela mora em `client/src/regras/` (quando o mestre e o jogador calculam igual) ou em `lib/<assunto>/`. Sem React, Pixi, rede nem store.
- **Teto de 1.000 linhas.** Estes arquivos já estão perto: `player/vista/montarCena.ts` (992), `pixi/drawAmbiente.ts` (901), `net/hostBridge.ts` (876) e `pixi/aguaDoMapa.ts` (775). Nada novo entra dentro deles; o código novo vai num módulo próprio, e eles só ganham a chamada.
- **Testes.** Durante a construção, só `tsc`. Os testes abaixo são do "antes de publicar" ou de quando o dono pedir, com no máximo 2 por situação.
  - Animação usa as camadas de `~/.claude/rules/teste-de-jogos.md`: gráfico do estado a cada 0,1 s, folha de contato de 12 a 16 quadros, p95 do quadro ≤ 17 ms e nenhuma tarefa ≥ 200 ms.
  - Antes de lançar, 1 jornada só de cliques.
  - Mecânica que grava dado do grupo entra no teste da campanha inteira.
- **Movimento e cor que incomodam.** Tremor, pulso e balanço têm teto de velocidade, desligam na tela de cada jogador e obedecem `prefers-reduced-motion`.
- **Animação de ambiente** termina em até 5 s.
- **Balanceador:** só entra o que mexe na luta (dano da chuva de fogo, dano de poça). Esses efeitos nascem desligados.
- **Na mesma tarefa:** atualizar o `CLAUDE.md` da pasta e, se a fonte tiver diagrama, o diagrama e a linha dele no `docs/diagrams/INDEX.md`.

## Passo 0: abrir espaço no `player/vista/montarCena.ts` (P)

Ele tem 992 linhas. Poças, rastros, plataforma, chuva de fogo e inundação ganham camada na tela do jogador e passariam do teto.
- Antes da primeira dessas mecânicas: teste de caracterização da área, depois mover as camadas de efeito que não são da rotina (o gás, `gasNaCena.ts`, e vizinhos) para `player/vista/camadasDeEfeito.ts`, onde as próximas camadas se registram.
- `genteNaCena` fica onde está até o R0 fechar. Depois, `tsc`, o teste da área e a guarda.

## 1. Rastros (M; G se a gente de fundo também deixar)

- **Já existe:** nenhum rastro. Perto disso: o chão que molha na chuva (`types/mapa/ambiente.ts:100`), a vida em proporção (`lib/vidaDaFicha.ts:205`), a condição `caido` (`types/mapa/fichas.ts:45`) e o passo do jogador (`net/sessao/movimentoNaSessao.ts`). O molde de estado vivo que vai na tela é a `vida` (`net/vidaNoHost.ts`).
- **Dado gravado:** `MapData.rastros?: { ligado, duracaoMin (1-120, padrão 20), pegadas?, sangue?: { limiarDaVida 0-100, padrão 30 }, arrasto?, chuvaApaga? (padrão sim), quem: 'jogadores' | 'todos' }` e `Token.semRastro?: true`.
  - As marcas são estado vivo (`stores/rastrosStore.ts`), nunca vão ao arquivo. DECISÃO DO CLAUDE: rastro dura minutos de jogo; fechou o app, sumiu.
  - A marca é `{ x, y, ang, tipo: 'pegada' | 'sangue' | 'arrasto' | 'molhada', nasceu, piso, fichaId }`. Uma por casa a cada passagem e 600 por cena; a mais velha sai primeiro.
  - O sangue sai da ficha com vida abaixo do limiar; o arrasto, da ficha `caido` que é movida.
- **Rede:** vai só a marca em casa que a ficha vê agora, com a idade e sem `fichaId` (`lib/nevoa/rastrosParaJogador.ts`), no caminho da tela, como a `vida`. Como a tela muda a cada passo, o campo novo leva o aviso em `LeituraDoPatch` (`net/viewPatch.ts`). Nunca vai: marca em sala secreta, zona oculta, outro piso ou outra cena, nem de quem é.
- **Onde mora:** regra pura em `lib/rastros/` (`marcarPasso`; `rastrosQueValem(rastros, agora, opcoes, chuva)`, com o desbotar). Desenho em `pixi/rastrosDoMapa.ts`, um só para o mestre e o jogador, com faixa nova em `lib/camadas/ordem.ts`. Tela: seção "Rastros" no painel da cena, ao lado do Ambiente.
- **Opções:** cada tipo liga e desliga; a duração; a chuva apaga (sim/não; chuva mais forte apaga mais rápido); quem deixa.
- **O mestre faz:** painel da cena → Rastros → liga e escolhe os tipos; "Limpar rastros"; clique direito na ficha → "Não deixa rastro".
- **Testes:**
  - regra (2): a marca some no tempo; com chuva, some antes;
  - recorte (2): marca em sala secreta não sai; nenhuma leva `fichaId`;
  - p95 ≤ 17 ms com 600 marcas e a rotina ligada.
- **Dependências:**
  - vem depois do R0 da rotina, porque divide o caminho da tela (`net/sessao/recorteNaSessao.ts`, `net/telaEnviadaNoHost.ts`, `net/viewPatch.ts`);
  - usa a chuva (7) e as poças (6b); sem elas, essas opções ficam escondidas;
  - rastro de ficha com vida e de figurante é um segundo passo, porque lê o `stores/vidaStore.ts`.

## 2. O corpo na tela (M)

- **Já existe:**
  - a jogadora recebe da própria ficha a vida em proporção (`barraVistaPeloJogador`, `lib/vidaDaFicha.ts:205`, só com a ficha do sistema ligada) e as condições (`lib/nevoa/fichasParaJogador.ts:182-190`);
  - `TokenCondition` tem `envenenado` e não tem bêbado (`types/mapa/fichas.ts:45`). As condições do mestre moram em `lib/condicoesProprias.ts`, com o editor em `components/condicoes/editor/EditorPuroDaCondicao.tsx`;
  - o movimento reduzido do jogador: `player/puzzle/movimento.ts`. O impacto na tela (ideia 17, bloco C3) ainda não existe.
- **Dado gravado:**
  - `Adventure.corpoNaTela?: { vidaBaixa?: { ligado, limiar 5-50 (padrão 25), forca 0-100 }, veneno?: { ligado, forca }, bebado?: { ligado, forca } }`;
  - na condição do mestre, a peça `efeitoNaTela?: 'vidaBaixa' | 'veneno' | 'balanco'`. O `envenenado` vale `veneno` de fábrica, e `lib/condicoes/catalogo.ts` ganha a condição pronta "Bêbado", com balanço.
- **Rede:** vai só a configuração (3 chaves e números) no snapshot. A página calcula o efeito com o que já recebe da PRÓPRIA ficha. Nunca vai a vida nem a condição de outra ficha (a regra de hoje).
- **Onde mora:**
  - regra pura em `regras/corpoNaTela.ts`: `efeitosDoCorpo(ficha, opcoes)` devolve pulso, verde e balanço de 0 a 1. A "Visão de jogador" usa a mesma;
  - cor e tremor numa camada de DOM sobre o canvas (`player/pagina/corpoNaTela.tsx`);
  - o balanço na câmera do jogador (`player/vista/cameraDaCena.ts`), nunca como CSS no canvas, que tira o clique do lugar.
- **Opções:** cada efeito liga e desliga, com a força. Teto de 1 pulso por segundo e de 2 px de tremor a 1x. A jogadora desliga na própria tela; com movimento reduzido, fica só a cor.
- **O mestre faz:** Opções da campanha → "O corpo na tela" (3 linhas: chave, força e prévia); no editor da condição, "Efeito na tela".
- **Testes:**
  - regra (2): o limiar da vida; a condição do mestre com efeito;
  - animação: gráfico do pulso e do balanço a 0,1 s, folha de contato, p95 ≤ 17 ms com os 3 ligados;
  - jornada: o mestre põe "Envenenado", e a tela da jogadora fica verde.
- **Dependências:** nenhuma. DECISÃO DO CLAUDE: a camada nasce em `player/efeitosDaTela/`, e o C3 a reaproveita. Sem ficha do sistema não há vida, e a vida baixa não acende; o painel diz isso.

## 3. Elevadores, plataformas e escada de bueiro (G: 3a bueiro P, 3b plataforma G)

- **Já existe:**
  - pisos na mesma cena: `Stair.levaAoPiso` e a transição (`types/mapa/escadas.ts:48`, `:53`), com a troca no ponto (`lib/pisos.ts:329`, `:356`);
  - a cabine entre cenas (`lib/cabine.ts`, mora na aventura), desenhada pela peça `elevadorAntigo` (`lib/mobilia/pecasNovas.ts:672`);
  - as peças `bueiro` (`:585`), `alcapao` e `escadaDeMao` (`:5035`), que só desenham. Não existe peça `escadaDeMarinheiro`: a mais perto é a `escadaDeMao`, e a transição `animacoes/transicao/_escadaEnferrujada.ts` desenha uma escada de marinheiro.
- **3a. Escada de bueiro:**
  - `Stair.feitio?: 'bueiro'`, com o `shape` em `'straight'`: o app antigo desenha uma escada reta e não perde nada;
  - desenho em `pixi/escadaDeBueiro.ts` (o `drawStairs.ts` tem 509 linhas): a boca redonda com aro e a escada de madeira descendo; embaixo, a escada subindo para a luz. A regra é a de hoje.
- **3b. Plataforma (elevador da mesma cena):**
  - `MapData.plataformas?`, em `types/mapa/plataformas.ts`: `{ id, x, y, largura, altura, rotacao?, paradas: number[] (2 ou mais), atual, segundos (1-5, padrão 3), aparencia: 'madeira' | 'metal' | 'gaiola', jogadorChama?: true }`, com `PlayerSecret` e `NaCamada`. A viagem em curso é estado da sessão.
  - Regra pura em `regras/plataforma.ts`: `quemVaiJunto` (fichas com o centro em cima) e `vaoQueBarra` (sem a plataforma no piso, a área é poço e barra, no molde de `aguaQueBarra`).
  - A animação dura até 5 s: ao descer, a plataforma e as fichas encolhem e escurecem, a sombra cresce e o vão aparece. No piso de chegada, o contrário.
- **Rede:** vai a plataforma do piso dele quando a área está na visão, com "sobe" ou "desce". Nunca vão as paradas, o piso que ele não conhece nem a plataforma `secret`.
- **O mestre faz:** ferramenta "Plataforma" (arrasta o retângulo); no painel, as paradas, o tempo, a aparência e "Subir"/"Descer". Opcional, "O jogador pode chamar": um pedido no molde da porta pedida (`net/ponte/portasEEsconderijosNaPonte.ts`).
- **Entre cenas** continua a cabine. DECISÃO DO CLAUDE: a animação de subir e descer entra depois, como transição da cabine.
- **Testes:**
  - regra (2): quem vai junto; o vão barra;
  - recorte (1): as paradas não saem;
  - animação: gráfico das alturas, folha de contato e p95 ≤ 17 ms;
  - jornada com o mestre e a jogadora.
- **Dependências:** a 3a antes da 3b. A 3b vem depois do R0, porque o vão também barra a ficha com vida (`lib/vida/sala.ts`).

## 4. Cartaz de procurado (P)

- **Já existe:**
  - os documentos: os papéis em `PAPEIS_DO_DOCUMENTO` (`documentos/tipos.ts:28`), a imagem por `midia:<id>` (`:113`), o papel no chão (`documentos/noMapa.ts`), a lista branca ao jogador (`documentos/resolver.ts`) e o desenho (`documentos/Papel.tsx`, 519 linhas);
  - a peça de mapa `cartazDeProcurado` (`texturas/meioTermo/moveis/cartazDeProcurado.ts`), um desenho genérico que não muda.
- **Dado gravado:** papel novo `'cartaz'` e `Documento.cartaz?: { nome (até 40), valor (até 16 dígitos, mostrado com ponto), moeda? (texto curto), cor (papel, #rrggbb), tinta?, titulo? (padrão "PROCURADO"), rodape? (padrão "VIVO OU MORTO") }`. A imagem usa o `imagemDoPapel` de hoje.
  - `VERSAO_DO_DOCUMENTO` passa a 3. O app antigo lê o papel torto como `alfinete` (`PAPEL_PADRAO`, `:31`). O documento mora na biblioteca do app, fora da campanha.
- **Desenho próprio:** moldura, faixa do título, retrato com borda, nome grande e valor, com fonte do sistema. Sem emblema, sem símbolo de moeda e sem texto da obra citada. O aviso de direito autoral já foi dado e não se repete.
- **Rede:** o caminho do documento de hoje. O `resolver.ts` põe os campos do cartaz na lista branca, e a imagem é liberada por conexão, como as outras mídias. Nunca vão `dicaDe` nem os trechos do mestre (como hoje).
- **Onde mora:** `documentos/cartaz/` (`Cartaz.tsx`, `cartaz.css` e `lerCartaz`). A seção do editor fica em `components/documentos/FichaDoDocumento.tsx` e mostra os campos quando o papel é cartaz.
- **Opções:** título, rodapé, moeda e desgaste (o desgaste do papel já existe), cada um liga e desliga.
- **O mestre faz:** Documentos → "Novo cartaz" → imagem (arrasta ou cola), nome, valor e cor (6 prontas ou livre), com a prévia ao vivo → "Dar ao grupo" ou "Pôr no mapa" (os botões de hoje). "Salvar como imagem" (PNG) é opcional; o conselho decide.
- **Testes:**
  - leitor (1): o cartaz torto abre sem quebrar;
  - resolver (1): o jogador recebe só os campos da lista;
  - jornada: criar e dar ao grupo;
  - 3 prints de layout, a 1280 px.
- **Dependências:** nenhuma. Só mexe em `documentos/` e `components/documentos/`.

## 5. Contagem regressiva (M)

- **Já existe:**
  - avisos do mestre à cena: o alarme (`sceneAlarm`) e o abalo (`net/sessao/avisosDoMestreNaSessao.ts:57` e `:243`, mensagem em `net/protocolo/mensagensDoMestre.ts:264`, leitor em `player/conexao/despachoDosPinos.ts:126`). A faixa do alarme no jogador é `player/PlayerAlarmBanner.tsx`;
  - sons ao vivo (`net/ponte/sonsAoVivoNaPonte.ts`), a alavanca (`lib/lever.ts`) e o estado do mundo (`lib/estadoDoMundo.ts`). Não existe cronômetro.
- **Dado gravado:** estado da sessão, não do mapa: `Cronometro { id, rotulo (até 40), totalMs, restanteMs, rodando, cena | 'todas', aoZerar: Acao[] }`, no máximo 3 ao mesmo tempo.
  - Ao fechar o app, ele vai pausado para a mesa (`adventure.json`, chave `mesa`, `lib/mesaNoArquivo.ts`) e volta pausado.
  - As ações ao zerar ligam uma a uma: mostrar uma frase; tocar um som da aba Sons; tremer a tela (abalo, com força); acionar uma alavanca ou um estado do mundo; pausar a cena; começar a inundação de uma sala (depois da 6).
- **Rede:** par novo `net/cronometroNoHost.ts` + `net/protocoloDoCronometro.ts`. A mensagem `cronometro` (`{ id, rotulo, restanteMs, rodando, estilo }`) sai a cada mudança e a cada 10 s, e a página conta sozinha a partir do recebimento, sem relógio comum.
  - Vai só a quem está na cena do cronômetro (ou a todos, se for `'todas'`).
  - Nunca vão as ações ao zerar, a cena-alvo nem a alavanca. Ao zerar, o jogador recebe só o que perceberia: a frase, o som, o tremor.
  - Mensagem nova ganha parágrafo em `net/protocolo/versaoDoProtocolo.ts`; a página antiga ignora o tipo.
- **Onde mora:** regra pura em `lib/cronometro.ts` (o restante, o zerou, as ações devidas; quem dispara é o mestre); `stores/cronometroStore.ts`; tela do mestre em `components/painelDaSala/Cronometro.tsx`, com atalho no topo; jogador em `player/pagina/Cronometro.tsx`.
- **Opções:** estilo (digital ou ampulheta); tique nos últimos 10 s (liga e volume); pulso vermelho no fim (liga); quem vê (a cena ou todos); cada ação.
- **O mestre faz:** "Cronômetro" → tempo (mm:ss), rótulo, quem vê e "Ao zerar" (marca as ações) → Começar. Durante a contagem: Pausar, +30 s, −30 s e Parar. Zerou e ele quer segurar: "Segurar" cancela as ações.
- **Testes:**
  - regra (2): zera na hora certa com pausa; ação desligada não dispara;
  - rede (2): jogador de outra cena não recebe; nenhuma ação vai no fio;
  - jornada por cliques, e o teste da campanha (grava na mesa).
- **Dependências:** nenhuma; a ação "inundar" entra quando a 6a existir.

## 6. Sala que inunda e poças (G: 6a inundação G, 6b poças M)

- **Já existe:**
  - água com nível Baixa/Alta e "Barra a passagem" (`types/mapa/chaoEAgua.ts:161`, `:183`), com a regra em `aguaQueBarra` (`lib/agua/regra.ts:92`) e a do recorte (`:145`);
  - a troca de nível animada (`lib/agua/trocaDeNivel.ts:18`) e a frente que anda da comporta (`lib/agua/secaDoRio.ts:168`);
  - o perigo de água sala a sala pelas portas abertas (`MapData.perigos`, `lib/perigo.ts:119`; o jogador recebe só as salas tomadas que vê, `:195`). A zona de perigo `'agua'` fica em `types/mapa/regioesEAreas.ts:42`.
- **6a. Inundação:** `Agua.enchente?: { sala, de 0-100, ate 0-100, segundos (10 s a 30 min), limiarLento? (padrão 40), limiarBarra? (padrão 80), ralo?: { x, y }, nivelGuardado? }`, num lago desenhado no contorno da sala.
  - DECISÃO DO CLAUDE: a inundação é um lago preso a uma sala, não um tipo novo. Ela reaproveita o shader, o recorte e a regra.
  - A água entra pelo ralo ou pela porta (uma frente que anda, como a da comporta), e o fundo escurece com o nível.
  - Acima do `limiarBarra`, vale a regra de hoje (`barra` com `nivel: 'alta'`). Entre os dois limiares, a opção "anda devagar" (passo dobrado) só vale se o mestre ligar.
  - Ao pausar ou fechar, grava-se o nível de agora. "Transbordar" (opcional) passa para as salas ligadas por porta aberta, pela regra de `lib/perigo.ts`.
- **6b. Poças:** um tipo leve novo, que não é `Agua`: `MapData.pocas?`, em `types/mapa/pocas.ts`: `{ id, x, y, raio (0,3 a 3 casas), liquido: 'agua' | 'sangue' | 'oleo' | 'lama' | 'acido' | 'lava', cor?, efeitos?: { molhaPegada?, avisaAoPisar?, dano? } }`, com `NoPiso` e `PlayerSecret`.
  - O desenho é estático e barato (`pixi/pocasDoMapa.ts`). Os efeitos nascem desligados. "Avisa ao pisar" manda à Caixa do mestre que a ficha pisou no óleo, e o mestre decide o teste. "Dano" entra no balanceador.
- **Rede:** a água da sala sai pelo `Agua.recorte` de hoje (só as células conhecidas), com o nível e quanto falta. As poças saem só no que ele conhece, como a neblina pintada, sem id nem efeitos. Nunca vão a forma da sala não vista, a sala de origem nem a poça escondida.
- **Onde mora:** a regra em `lib/agua/enchente.ts` (o nível no instante, a frente) e em `regras/pocas.ts` (`pocaEm`); a leitura do arquivo em `lib/doMapFile/`.
- **O mestre faz:** inundação: Sala selecionada → "Água sobe" → tempo, até onde e limiares → Começar, Pausar ou Esvaziar. Poça: ferramenta "Poça" (clique põe, arrasto muda o raio) e, no painel, o líquido, a cor e os efeitos.
- **Testes:**
  - regra (2): o nível no tempo, com pausa; acima do limiar, barra;
  - recorte (1): poça escondida não sai;
  - animação da inundação: gráfico do nível, folha de contato e p95 ≤ 17 ms com a comporta e a rotina ligadas;
  - jornada, e o teste da campanha (grava).
- **Dependências:** a 6a só depois da comporta aprovada, porque mexe em `pixi/aguaDoMapa.ts`, `pixi/agua/shaderDaAgua.ts`, `lib/agua/regra.ts`, `lib/agua/recorte.ts` e `components/AguaControls.tsx`. A 6b tem arquivos próprios; por isso a poça ganha ferramenta própria, fora do `AguaControls.tsx`.

## 7. Chuva, vento e chuva de fogo (M)

- **Já existe quase toda a chuva:** `AmbienteDoMapa` (`types/mapa/ambiente.ts:88`) com a chuva, o vento (8 direções e força, `:75`), o relâmpago, o som da chuva e o chão que molha.
  - A regra mora em `lib/ambiente.ts` (`ventoDoMapa` `:134`, `vetorDoVento` `:139`, `ambienteParaJogador` `:301`). O desenho fica em `pixi/drawAmbiente.ts` (901 linhas) e `pixi/ambiente/shaderDasParticulas.ts`.
  - O abrigo vai no recorte (`ambienteSeco` e `ambienteCoberto`, `types/map.ts:348`, `:355`). O gás das zonas de fumaça e vapor (`pixi/gasDoPerigo.ts`) ignora o vento.
- **Dado gravado:** campos opcionais novos dentro de `AmbienteDoMapa`. O app antigo os perde ao gravar, então a `versaoDoFormato` sobe.
  - `abafa?: 0-100` (padrão 40 com chuva): baixa o volume dos sons ao vivo e do som da cena na página do jogador, conforme a chuva.
  - `apagaRastros?: boolean` (padrão sim): lido pela regra dos rastros (1).
  - `deixaPocas?: 0-100` (padrão 0): poças de chuva geradas por semente, só onde não é seco nem coberto. Não são gravadas uma a uma; o desenho é o de `pixi/pocasDoMapa.ts` (6b).
  - `ventoNoGas?: boolean` (padrão sim): a fumaça e o gás derivam na direção do vento, só no desenho (deslocamento do ruído no shader). Mover a zona que machuca (X casas por minuto) é uma opção 2, que o conselho decide, porque mexe no balanceador.
  - `chuvaDeFogo?: { ligada, intensidade, acende?, dano? }`: pedras de fogo caindo com rastro e brilho, faísca no impacto e marca de queimado que some. Respeita o abrigo, e o vento inclina a queda. "Acende" (desligado de fábrica) propõe ao mestre um fogo de perigo no chão aberto, e ele confirma na Caixa. "Dano" (desligado) tira N por turno de quem está a céu aberto e entra no balanceador.
- **Rede:** atravessa como o ambiente de hoje: o mapa inteiro, sem forma. As poças de chuva são calculadas na página com a mesma semente, só nas casas do recorte. "Acende" e "dano" nunca vão; o fogo que nascer vai pelo caminho da zona de perigo.
- **Onde mora:** a regra em `lib/ambiente.ts` (395 linhas) ou num `lib/chuva.ts` novo; a chuva de fogo em `pixi/ambiente/chuvaDeFogo.ts` (o `drawAmbiente.ts` não cresce); o vento no gás, num uniforme novo do `gasDoPerigo.ts`.
- **O mestre faz:** Ambiente → Chuva: "Abafa os sons", "Apaga rastros" e "Deixa poças"; Vento: "Empurra fumaça e gás"; o efeito novo "Chuva de fogo", com a intensidade, "Acende o chão" e "Dano a céu aberto".
- **Testes:**
  - regra (2): as poças de chuva são iguais no mestre e no jogador; nada cai no abrigo;
  - animação: gráfico, folha de contato da chuva de fogo e p95 ≤ 17 ms com chuva forte, chuva de fogo e gás;
  - som medido (LUFS, pico, cliques), com o aviso de que medir não é ouvir e o `.wav` entregue;
  - jornada.
- **Dependências:** "Deixa poças" depois da 6b e "Apaga rastros" depois da 1; até lá, essas opções ficam escondidas. O `drawAmbiente.ts` e o `gasDoPerigo.ts` são da 0.6.41 (atmosfera), ainda não publicada: só mexer depois que ela sair. O barulho que a rotina ouve (`lib/vida/ouvir.ts`) só fica abafado depois do R0.

## Ordem de construção recomendada

Uma por vez, como o dono mandou, e tudo depois da rotina (R0 fechado e a 0.6.42 publicada).

| # | O quê | Tamanho | Por que nesta posição |
|---|---|---|---|
| 1 | 4. Cartaz de procurado | P | Só mexe em documentos. Nada a esperar |
| 2 | 5. Contagem regressiva | M | Par de rede próprio, fora da tela do jogador |
| 3 | 3a. Escada de bueiro | P | Um campo na escada e um desenho novo |
| 4 | 2. O corpo na tela | M | Só a página do jogador e a condição; abre a camada que o C3 reusa |
| 5 | Passo 0. Partir o `montarCena.ts` | P | Antes de toda camada nova na tela do jogador |
| 6 | 6b. Poças | M | Tipo novo, arquivos próprios |
| 7 | 7. Chuva, vento e chuva de fogo | M | Depois da 0.6.41 publicada e das poças |
| 8 | 1. Rastros | M | Usa a chuva e as poças, e divide a tela com a vida |
| 9 | 3b. Plataforma | G | Mexe em piso, passagem e recorte. Depois do bueiro |
| 10 | 6a. Inundação | G | Depois da comporta aprovada. Por último, por ser a maior |

**Se o dono liberar o paralelo** (no máximo 3 escritores, arquivos disjuntos, todos na main):
- Onda A: Cartaz (`documentos/`, `components/documentos/`) junto com Cronômetro (`net/cronometro*`, `net/protocoloDoCronometro.ts`, `stores/cronometroStore.ts`, `components/painelDaSala/`, `player/pagina/Cronometro.tsx`) e Bueiro (`types/mapa/escadas.ts`, `pixi/escadaDeBueiro.ts`, `lib/stairs.ts`, o painel da escada).
- Onda B, depois do Passo 0: Corpo na tela (`regras/corpoNaTela.ts`, `player/efeitosDaTela/`, `player/vista/cameraDaCena.ts`, o editor da condição) junto com Poças (`types/mapa/pocas.ts`, `regras/pocas.ts`, `pixi/pocasDoMapa.ts`, `lib/nevoa/pocasParaJogador.ts`).
- Em série, depois: 7, 1, 3b e 6a. Todas tocam o recorte, a pilha de camadas e a tela do jogador.
- **Arquivos de costura:** um dono por vez, cada um com o seu commit: `types/map.ts` (o `MapData`), `lib/doMapFile/` (a leitura), `lib/nevoa/pacoteDoRecorte.ts` (o que fica e o que vai), `lib/camadas/ordem.ts`, `lib/versaoDoFormato.ts`, `player/vista/montarCena.ts` e `net/protocolo/versaoDoProtocolo.ts`.

## Conflitos com a rotina de NPC e com a comporta

| Mecânica | Rotina (`lib/vida`, `stores/vidaStore.ts`, `pixi/gente`, `net/vidaNoHost.ts`, `lib/nevoa/vidaParaJogador.ts`) | Comporta (`lib/agua`, `pixi/aguaDoMapa.ts`) |
|---|---|---|
| 1. Rastros | **Alto.** Mesmo caminho da tela (`recorteNaSessao`, `telaEnviadaNoHost`, `viewPatch` com `LeituraDoPatch`). A ficha com vida anda pelo `vidaStore`. Faixa nova ao lado de `genteDaVida` em `ordem.ts`. Figurante não deixa rastro na primeira entrega | Baixo: a pegada molhada lê a poça, não a água |
| 2. Corpo na tela | Nenhum | Nenhum |
| 3a. Bueiro | Nenhum | Nenhum |
| 3b. Plataforma | **Médio.** O vão vira barreira em `lib/vida/sala.ts`; a ficha com vida em cima da plataforma | Nenhum |
| 4. Cartaz | Nenhum | Nenhum |
| 5. Cronômetro | Nenhum | Baixo: a ação "inundar" (6a). Fechar a comporta como ação só leria `comComportaTrocada` (`lib/agua/comporta.ts:166`) |
| 6a. Inundação | Baixo: NPC na água alta segue a regra que a água já tem | **Alto.** `aguaDoMapa.ts`, `shaderDaAgua.ts`, `regra.ts`, `recorte.ts`, `AguaControls.tsx` e a cachoeira. Esperar a volta 2 aprovada |
| 6b. Poças | Nenhum | Médio só se entrar no `AguaControls.tsx`; por isso, ferramenta própria |
| 7. Chuva e vento | Médio para o barulho abafado (`lib/vida/ouvir.ts`), que fica fora da primeira entrega | Nenhum. Espera a 0.6.41 (`drawAmbiente.ts`, `gasDoPerigo.ts`) |

## Riscos

1. **O teto de 1.000 linhas.** `montarCena.ts` (992), `drawAmbiente.ts` (901), `hostBridge.ts` (876) e `aguaDoMapa.ts` (775) recebem quase todas as mecânicas. Detectar cedo: o Passo 0, e `node scripts/guarda-do-codigo.cjs` no fim de cada mecânica.
2. **Segredo vazando pelo que é vivo.** Pegada em sala secreta ou de ficha escondida, parada de plataforma num piso não visto, água que desenha a forma da sala, ação do cronômetro no fio. Detectar cedo: 1 teste de recorte por mecânica, no molde do `vidaSecreta` da rotina e da auditoria `docs/planos/consertos-0.6.39/VAZAMENTOS.md`.
3. **O desempenho somado.** A rotina já mede p95 de 16,8 ms contra o teto de 17. Chuva de fogo, rastros, poças e inundação somam por cima. Detectar cedo: medir com tudo ligado (`node scripts/medir-desempenho.cjs` e o spec de peso da rotina), num caso "cena de chuva com 80 figurantes", antes de cada publicação.
- Menores: o balanço do bêbado pode enjoar (por isso o teto, o desligar e o movimento reduzido); o cartaz precisa de desenho próprio; o cronômetro que volta pausado precisa do teste da campanha.

## DECISÕES DO CLAUDE (para o conselho conferir)

- Rastro é estado vivo, não vai ao arquivo; o figurante não deixa rastro na primeira entrega.
- O corpo na tela é calculado na página do jogador com o que ele já recebe; só a configuração viaja.
- A escada de bueiro é um `feitio` da escada, não um `shape` novo (o app antigo não perde a escada).
- A plataforma da mesma cena é um tipo novo; o elevador entre cenas continua sendo a cabine.
- O cartaz é um papel novo do documento, não uma peça de mapa.
- O cronômetro é estado da sessão, guardado pausado na mesa.
- A inundação é um lago preso a uma sala; a poça é um tipo leve à parte.
- A chuva de fogo e os extras da chuva são campos do `AmbienteDoMapa`; "acende" e "dano" nascem desligados.

## Próximo passo

Conselho neste plano (no máximo 2 voltas; depois, segue pelo recomendado). Então, por ordem: `programador-frontend` constrói cada mecânica em TypeScript (nenhuma toca o Rust). `testador` roda as camadas de teste no "antes de publicar". A conferência item por item contra o texto literal do `PEDIDOS.md` vem antes de publicar.
