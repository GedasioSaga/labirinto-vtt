//! A VOLTA: deixar a campanha como ela era num ponto.
//!
//! Com o app aberto, só se PREPARA: confere o ponto e o guardado, objeto por objeto, e
//! grava a intenção em `volta.json`. Quem troca os arquivos é a abertura seguinte, antes
//! de a primeira janela existir: nada na memória pode gravar o estado velho por cima.
//!
//! ```text
//! MARCADA ──> VOLTANDO ──> (fim) voltou
//!    │            │
//!    │            └─ erro ──> DESFAZENDO ──> (fim) desfeita
//!    └─ erro, nada foi mexido ─────────────> (fim) desfeita
//! ```
//!
//! UMA QUEDA em qualquer linha deixa `volta.json` com a fase, e a abertura seguinte refaz
//! a fase desde o começo. Cada passo pode rodar de novo sem mudar o resultado: arquivo já
//! certo é pulado, pasta já devolvida fica. Por isso a campanha termina inteira no ponto
//! ou inteira no guardado, nunca um pedaço de cada.
//!
//! O QUE A VOLTA TIRA. Um arquivo que o ponto não tem só sai se mora na pasta de um mapa
//! (ou de um RPG) que o ponto tem: a cena criada depois, dentro de um mapa antigo. O mapa
//! criado depois do ponto fica.
//!
//! NADA SE PERDE. Antes de trocar, tudo o que está no disco e em nenhum ponto vira um
//! ponto `antes-de-restaurar` ([`proteger`]).

use std::collections::{BTreeSet, HashMap, HashSet};
use std::io::ErrorKind;
use std::ops::ControlFlow;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};

use super::armazem::{self, Ambiente, Armazem, Motivo, PontoGuardado};
use super::disco::{self, como_u64, no_disco};
use super::escopo::Escopo;
use super::lixeira::{self, Devolucao, Devolvido};
use super::trava::Trava;
use super::{erro_disco, pedido_invalido, ErroPontos, PASTA_DOS_PONTOS};
use crate::preludio::plano::{self, EntradaDaCopia};

#[cfg(test)]
mod testes;

const ARQUIVO_DA_INTENCAO: &str = "volta.json";
const ARQUIVO_DO_RESULTADO: &str = "ultima-volta.json";
/// Para onde vai a intenção que não abre, em vez de ser apagada.
const INTENCAO_DE_LADO: &str = "volta-de-lado.json";
const PASTA_DA_TROCA: &str = "troca";
const FORMATO_DA_INTENCAO: u32 = 1;
/// Aberturas em que o desfazer pode falhar antes de a volta desistir e só avisar.
const DESISTE_NA_FALHA: u32 = 2;

const AVISO_MUDOU_DEPOIS: &str = "A campanha mudou depois de guardada. O que estava no disco ganhou um ponto próprio.";
const AVISO_JA_HAVIA_OUTRO: &str = "Algo apagado não voltou da lixeira, porque já há outro no lugar.";
const AVISO_SUMIU_DA_LIXEIRA: &str = "Algo apagado não voltou, porque não está mais na lixeira.";
const AVISO_FICOU_FORA_DA_LIXEIRA: &str = "Algo que tinha saído da lixeira não pôde voltar para ela.";
const AVISO_FALTA_DESFAZER: &str =
    "A campanha pode estar com arquivos de dois momentos. Feche os programas que usam a pasta do Labirinto e abra o app de novo antes de salvar.";
const AVISO_DESISTIU: &str =
    "Não deu para desfazer a volta em duas aberturas, e a campanha pode estar com arquivos de dois momentos. O estado de antes está na lista de pontos: volte para ele.";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Fase {
    /// Pedida. Nada foi mexido.
    Marcada,
    Voltando,
    Desfazendo,
}

/// `volta.json`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Intencao {
    formato: u32,
    /// O ponto para onde voltar, e a hora dele.
    id: String,
    quando: u64,
    /// O estado de antes: para onde desfazer.
    guardado_id: String,
    fase: Fase,
    /// O que sai da lixeira. Decidido uma vez, ao começar.
    devolver: Vec<Devolucao>,
    avisos: Vec<String>,
    /// Aberturas em que o desfazer falhou.
    falhas: u32,
}

impl Intencao {
    fn valida(&self, escopo: &Escopo) -> bool {
        self.formato == FORMATO_DA_INTENCAO
            && armazem::eh_id(&self.id)
            && armazem::eh_id(&self.guardado_id)
            && self.devolver.iter().all(|devolucao| devolucao.valida(escopo))
    }
}

enum NoDisco {
    Nada,
    /// Não abre, ou manda mexer onde não pode.
    Torta,
    Aberta(Intencao),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Estado {
    Voltou,
    Desfeita,
}

/// `ultima-volta.json`: o que a tela conta, uma vez, depois de reabrir.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UltimaVolta {
    pub id: String,
    /// A hora do ponto, não a da volta.
    pub quando: u64,
    pub guardado_id: String,
    pub estado: Estado,
    pub avisos: Vec<String>,
}

/// A volta está marcada.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Preparada {
    /// Quantos arquivos o ponto tem.
    pub arquivos: u64,
}

/// Por que a volta parou no meio.
#[derive(Debug)]
enum Parou {
    /// O teste parou aqui, como uma queda de luz: nada mais roda, nem o desfazer.
    Queda,
    Erro(ErroPontos),
}

impl From<ErroPontos> for Parou {
    fn from(erro: ErroPontos) -> Self {
        Self::Erro(erro)
    }
}

/// Avisa cada passo dado. No app ninguém ouve; nos testes, é por onde a luz cai.
struct Passos<'a> {
    sonda: &'a mut dyn FnMut(&'static str) -> ControlFlow<()>,
}

impl Passos<'_> {
    fn deu(&mut self, passo: &'static str) -> Result<(), Parou> {
        match (self.sonda)(passo) {
            ControlFlow::Continue(()) => Ok(()),
            ControlFlow::Break(()) => Err(Parou::Queda),
        }
    }
}

fn arquivo_da_intencao(dados: &Path) -> PathBuf {
    dados.join(PASTA_DOS_PONTOS).join(ARQUIVO_DA_INTENCAO)
}

fn guardado_invalido() -> ErroPontos {
    ErroPontos::novo("guardado_invalido", "O estado de agora não ficou bem guardado. A volta não começou, e nada foi mexido.")
}

fn volta_no_meio() -> ErroPontos {
    ErroPontos::novo("volta_no_meio", "Uma volta no tempo ainda não terminou. Feche o Labirinto e abra de novo.")
}

fn arquivo_preso() -> ErroPontos {
    erro_disco("Um arquivo da campanha não pôde ser trocado. Outro programa pode estar com ele aberto.")
}

// ---------------------------------------------------------------------------
// Com o app aberto
// ---------------------------------------------------------------------------

/// Há uma volta marcada ou no meio? Se o disco não responde, sim.
pub(super) fn ha_intencao(dados: &Path) -> bool {
    disco::ocupado(&arquivo_da_intencao(dados))
}

/// Confere o ponto e o guardado, objeto por objeto, e SÓ ENTÃO grava a intenção.
pub(super) fn preparar(dados: &Path, id: &str, guardado_id: &str) -> Result<Preparada, ErroPontos> {
    let armazem = Armazem::abrir(dados)?;
    exigir_terminada(&armazem)?;
    if id == guardado_id {
        return Err(pedido_invalido("O ponto pedido e o guardado são o mesmo. Nada foi mexido."));
    }
    let ponto = armazem.ler_ponto(id)?;
    armazem.conferir(&ponto)?;
    let guardado = armazem.ler_ponto(guardado_id).map_err(|_| guardado_invalido())?;
    if guardado.motivo != Motivo::AntesDeRestaurar {
        return Err(guardado_invalido());
    }
    armazem.conferir(&guardado).map_err(|_| guardado_invalido())?;
    gravar_intencao(
        &armazem,
        &Intencao {
            formato: FORMATO_DA_INTENCAO,
            id: ponto.id.clone(),
            quando: ponto.manifesto.quando,
            guardado_id: guardado.id,
            fase: Fase::Marcada,
            devolver: Vec::new(),
            avisos: Vec::new(),
            falhas: 0,
        },
    )?;
    Ok(Preparada { arquivos: como_u64(ponto.arquivos().len()) })
}

/// O reinício não aconteceu: a volta marcada deixa de valer. A que já começou, não.
pub(super) fn desistir(dados: &Path) -> Result<(), ErroPontos> {
    let armazem = Armazem::abrir(dados)?;
    exigir_terminada(&armazem)?;
    tirar_a_intencao(&armazem)
}

/// Uma volta que começou e não terminou trava o resto: a campanha no disco pode estar com
/// arquivos de dois momentos, e isso não é ponto que se guarde.
pub(super) fn exigir_terminada(armazem: &Armazem) -> Result<(), ErroPontos> {
    match ler_intencao(armazem)? {
        NoDisco::Aberta(volta) if volta.fase != Fase::Marcada => Err(volta_no_meio()),
        _ => Ok(()),
    }
}

/// Os pontos que `volta.json` cita: a limpeza não pode tirá-los. Intenção que não abre é
/// erro, porque ninguém sabe o que ela cita.
pub(super) fn citados(armazem: &Armazem) -> Result<Vec<String>, ErroPontos> {
    match ler_intencao(armazem)? {
        NoDisco::Nada => Ok(Vec::new()),
        NoDisco::Aberta(volta) => Ok(vec![volta.id, volta.guardado_id]),
        NoDisco::Torta => Err(erro_disco("A volta marcada não abriu.")),
    }
}

/// O resultado da última volta, entregue uma vez só.
pub(super) fn pegar_a_ultima(dados: &Path) -> Result<Option<UltimaVolta>, ErroPontos> {
    let arquivo = dados.join(PASTA_DOS_PONTOS).join(ARQUIVO_DO_RESULTADO);
    let texto = match disco::com_paciencia(|| std::fs::read(&arquivo)) {
        Ok(texto) => texto,
        Err(erro) if erro.kind() == ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err(erro_disco("Não deu para ler o resultado da volta.")),
    };
    let _ = disco::apagar_arquivo(&arquivo);
    Ok(serde_json::from_slice(&texto).ok())
}

// ---------------------------------------------------------------------------
// Na abertura
// ---------------------------------------------------------------------------

/// Pega a trava e termina a volta marcada. `None` = outro Labirinto cuida dos pontos.
///
/// Só espera pela trava quando há uma volta: é o reinício, e o processo de antes ainda
/// está saindo. Sem volta marcada, a abertura não atrasa.
pub(super) fn ao_abrir(dados: &Path, espera: Duration) -> Option<Trava> {
    let espera = if ha_intencao(dados) { espera } else { Duration::ZERO };
    let trava = Trava::esperar(dados, espera).ok().flatten()?;
    if let Ok(armazem) = Armazem::abrir(dados) {
        // O que deu errado já está em `ultima-volta.json` ou continua em `volta.json`,
        // para a abertura seguinte. O app abre de qualquer jeito.
        let _ = retomar(&armazem, &mut Passos { sonda: &mut |_| ControlFlow::Continue(()) });
    }
    Some(trava)
}

fn retomar(armazem: &Armazem, passos: &mut Passos<'_>) -> Result<(), Parou> {
    let mut volta = match ler_intencao(armazem)? {
        NoDisco::Aberta(volta) => volta,
        NoDisco::Torta => {
            let dados = armazem.dados();
            let _ = disco::renomear(&arquivo_da_intencao(dados), &armazem.raiz().join(INTENCAO_DE_LADO));
            return Ok(());
        }
        NoDisco::Nada => {
            let _ = disco::apagar_pasta(&armazem.raiz().join(PASTA_DA_TROCA));
            return Ok(());
        }
    };

    if volta.fase == Fase::Marcada {
        match comecar(armazem, &volta, passos) {
            Ok(comecada) => volta = comecada,
            Err(Parou::Queda) => return Err(Parou::Queda),
            // Nada foi mexido: a campanha é a de antes.
            Err(Parou::Erro(erro)) => {
                volta.avisos.push(erro.mensagem);
                return encerrar(armazem, &volta, Estado::Desfeita, passos);
            }
        }
    }

    if volta.fase == Fase::Voltando {
        match voltar(armazem, &mut volta, passos) {
            Ok(()) => return encerrar(armazem, &volta, Estado::Voltou, passos),
            Err(Parou::Queda) => return Err(Parou::Queda),
            Err(Parou::Erro(erro)) => {
                volta.avisos.push(erro.mensagem);
                volta.fase = Fase::Desfazendo;
                // Se a fase nova não gravar, desfazer agora ainda é o certo: uma queda
                // daqui em diante só faria a próxima abertura tentar a volta de novo.
                let _ = gravar_intencao(armazem, &volta);
                passos.deu("desfazendo")?;
            }
        }
    }

    match desfazer(armazem, &mut volta, passos) {
        Ok(()) => encerrar(armazem, &volta, Estado::Desfeita, passos),
        Err(Parou::Queda) => Err(Parou::Queda),
        Err(Parou::Erro(erro)) => {
            volta.falhas = volta.falhas.saturating_add(1);
            if volta.falhas >= DESISTE_NA_FALHA {
                volta.avisos.push(AVISO_DESISTIU.to_owned());
                return encerrar(armazem, &volta, Estado::Desfeita, passos);
            }
            // A intenção fica, e a abertura seguinte tenta de novo. O aviso desta vez não
            // vai junto: se der certo lá, ele já não vale.
            gravar_intencao(armazem, &volta)?;
            volta.avisos.extend([erro.mensagem, AVISO_FALTA_DESFAZER.to_owned()]);
            gravar_resultado(armazem, &volta, Estado::Desfeita);
            Ok(())
        }
    }
}

/// Confere tudo de novo, garante que o estado de agora está guardado e vira a fase.
/// Qualquer erro aqui dentro deixa a campanha intocada.
fn comecar(armazem: &Armazem, marcada: &Intencao, passos: &mut Passos<'_>) -> Result<Intencao, Parou> {
    let ponto = armazem.ler_ponto(&marcada.id)?;
    armazem.conferir(&ponto)?;
    let guardado = armazem.ler_ponto(&marcada.guardado_id)?;
    armazem.conferir(&guardado)?;
    passos.deu("conferiu os dois")?;

    let mut volta = marcada.clone();
    let agora = plano::manifesto(&armazem.fotografar(true)?.arquivos, 0, "").arquivos;
    if plano::assinatura(&agora) != plano::assinatura(guardado.arquivos()) {
        // Alguém gravou entre guardar e reabrir. Desfazer tem de trazer ISTO de volta.
        volta.guardado_id = guardar_o_de_agora(armazem)?;
        volta.avisos.push(AVISO_MUDOU_DEPOIS.to_owned());
        passos.deu("guardou de novo")?;
    }
    volta.devolver = lixeira::para_voltar(armazem, &ponto)?;
    volta.fase = Fase::Voltando;
    gravar_intencao(armazem, &volta)?;
    passos.deu("virou a fase")?;
    Ok(volta)
}

fn voltar(armazem: &Armazem, volta: &mut Intencao, passos: &mut Passos<'_>) -> Result<(), Parou> {
    let ponto = armazem.ler_ponto(&volta.id)?;
    let mut avisos: BTreeSet<&str> = BTreeSet::new();
    for devolucao in &volta.devolver {
        match lixeira::devolver(armazem, devolucao)? {
            Devolvido::NoLugar => {}
            Devolvido::Ocupado => {
                avisos.insert(AVISO_JA_HAVIA_OUTRO);
            }
            Devolvido::Sumiu => {
                avisos.insert(AVISO_SUMIU_DA_LIXEIRA);
            }
        }
        passos.deu("devolveu")?;
    }
    volta.avisos.extend(avisos.into_iter().map(str::to_owned));
    proteger(armazem)?;
    passos.deu("protegeu")?;
    ir_para(armazem, &ponto, &Sentido::Voltar, passos)
}

fn desfazer(armazem: &Armazem, volta: &mut Intencao, passos: &mut Passos<'_>) -> Result<(), Parou> {
    let guardado = armazem.ler_ponto(&volta.guardado_id)?;
    let ponto = armazem.ler_ponto(&volta.id).ok();
    let mut ficou_fora = false;
    for devolucao in volta.devolver.iter().rev() {
        ficou_fora |= lixeira::recolher(armazem, devolucao).is_err();
        passos.deu("recolheu")?;
    }
    if ficou_fora {
        volta.avisos.push(AVISO_FICOU_FORA_DA_LIXEIRA.to_owned());
    }
    proteger(armazem)?;
    passos.deu("protegeu")?;
    ir_para(armazem, &guardado, &Sentido::Desfazer(ponto.as_ref()), passos)
}

/// Conta o resultado e tira a intenção. Daqui em diante a campanha é do mestre de novo.
fn encerrar(armazem: &Armazem, volta: &Intencao, estado: Estado, passos: &mut Passos<'_>) -> Result<(), Parou> {
    gravar_resultado(armazem, volta, estado);
    passos.deu("contou")?;
    tirar_a_intencao(armazem)?;
    passos.deu("terminou")?;
    if estado == Estado::Voltou {
        lixeira::esquecer(armazem, &volta.devolver);
    }
    let _ = disco::apagar_pasta(&armazem.raiz().join(PASTA_DA_TROCA));
    Ok(())
}

// ---------------------------------------------------------------------------
// Trocar os arquivos
// ---------------------------------------------------------------------------

enum Sentido<'a> {
    Voltar,
    /// Com o ponto que se tentou aplicar, se ele ainda abre: só sai o que ele pôs.
    Desfazer(Option<&'a PontoGuardado>),
}

/// Um arquivo já montado em `troca/`, pronto para entrar no lugar.
struct Troca {
    montado: PathBuf,
    destino: PathBuf,
}

/// Deixa os arquivos do escopo como no `alvo`. Tudo o que pode falhar vem antes da
/// primeira troca: abrir os objetos, gravar em `troca/` e ver se algo está preso.
fn ir_para(armazem: &Armazem, alvo: &PontoGuardado, sentido: &Sentido<'_>, passos: &mut Passos<'_>) -> Result<(), Parou> {
    let dados = armazem.dados();
    // Um ponto velho pode ter algo que a lista de hoje deixa de fora: fica como está.
    let entradas: Vec<&EntradaDaCopia> =
        alvo.arquivos().iter().filter(|entrada| armazem.escopo().entra(&entrada.caminho)).collect();
    let saidas = o_que_sai(armazem, &entradas, sentido)?;
    let trocas = montar(armazem, &entradas)?;
    passos.deu("montou")?;

    let saem = saidas.iter().map(|caminho| no_disco(dados, caminho));
    for lugar in trocas.iter().map(|troca| troca.destino.clone()).chain(saem) {
        disco::esta_solto(&lugar).map_err(|_| arquivo_preso())?;
    }
    passos.deu("viu tudo solto")?;

    for Troca { montado, destino } in &trocas {
        disco::criar_a_mae(destino).and_then(|()| disco::renomear(montado, destino)).map_err(|_| arquivo_preso())?;
        passos.deu("trocou")?;
    }
    for caminho in &saidas {
        let saida = no_disco(dados, caminho);
        disco::apagar_arquivo(&saida).map_err(|_| arquivo_preso())?;
        // Para em `maps/`: a pasta de cada biblioteca fica, mesmo vazia.
        if let (Some(mae), Some(biblioteca)) = (saida.parent(), caminho.split('/').next()) {
            disco::tirar_pastas_vazias(mae, &dados.join(biblioteca));
        }
        passos.deu("tirou")?;
    }

    let faltou = entradas.iter().any(|entrada| !matches!(esta_certo(dados, entrada), Ok(true)));
    let sobrou = saidas.iter().any(|caminho| disco::ocupado(&no_disco(dados, caminho)));
    if faltou || sobrou {
        return Err(arquivo_preso().into());
    }
    passos.deu("conferiu a troca")
}

/// O arquivo da campanha já tem o conteúdo desta entrada?
fn esta_certo(dados: &Path, entrada: &EntradaDaCopia) -> std::io::Result<bool> {
    let hash = disco::hash_se_existe(&no_disco(dados, &entrada.caminho))?;
    Ok(hash.as_deref() == Some(entrada.sha256.as_str()))
}

/// Grava em `troca/`, até o disco, cada arquivo que não está certo. Os objetos são
/// conferidos na leitura.
fn montar(armazem: &Armazem, entradas: &[&EntradaDaCopia]) -> Result<Vec<Troca>, ErroPontos> {
    let dados = armazem.dados();
    let nao_montou = || erro_disco("Não deu para montar os arquivos da volta. Veja se há espaço no disco.");
    let pasta = armazem.raiz().join(PASTA_DA_TROCA);
    disco::apagar_pasta(&pasta).and_then(|()| std::fs::create_dir_all(&pasta)).map_err(|_| nao_montou())?;
    let mut trocas = Vec::new();
    for entrada in entradas {
        if !disco::sem_atalho(dados, &entrada.caminho) {
            return Err(erro_disco("Uma pasta da campanha é um atalho para outro lugar, e a volta não grava fora da pasta do app."));
        }
        if esta_certo(dados, entrada).map_err(|_| arquivo_preso())? {
            continue;
        }
        let montado = pasta.join(trocas.len().to_string());
        let conteudo = armazem.ler_objeto(&entrada.sha256)?;
        disco::gravar_ate_o_disco(&montado, &conteudo).map_err(|_| nao_montou())?;
        trocas.push(Troca { montado, destino: no_disco(dados, &entrada.caminho) });
    }
    Ok(trocas)
}

/// Os arquivos do escopo que estão no disco, não estão no alvo e têm de sair. A
/// comparação é em minúsculas: no Windows, `maps/A` e `maps/a` são o mesmo lugar.
fn o_que_sai(armazem: &Armazem, entradas: &[&EntradaDaCopia], sentido: &Sentido<'_>) -> Result<Vec<String>, ErroPontos> {
    let dados = armazem.dados();
    let no_alvo: HashSet<String> = entradas.iter().map(|entrada| entrada.caminho.to_lowercase()).collect();
    let lista = armazem.escopo().listar(dados).map_err(|_| erro_disco("Não deu para ler a campanha no disco."))?;
    let sobram = lista.arquivos.into_keys().filter(|caminho| !no_alvo.contains(&caminho.to_lowercase()));
    Ok(match sentido {
        Sentido::Voltar => {
            let pastas: HashSet<&str> = no_alvo.iter().filter_map(|caminho| pasta_do_mapa(caminho)).collect();
            sobram.filter(|caminho| pasta_do_mapa(&caminho.to_lowercase()).is_some_and(|pasta| pastas.contains(pasta))).collect()
        }
        Sentido::Desfazer(ponto) => {
            let postos: HashMap<String, &EntradaDaCopia> = ponto
                .iter()
                .flat_map(|ponto| ponto.arquivos())
                .map(|entrada| (entrada.caminho.to_lowercase(), entrada))
                .collect();
            sobram
                .filter(|caminho| {
                    postos.get(&caminho.to_lowercase()).is_some_and(|posto| matches!(esta_certo(dados, posto), Ok(true)))
                })
                .collect()
        }
    })
}

/// `maps/<id>/…` → `maps/<id>`. `None` para o que mora direto numa pasta de biblioteca
/// (`sistemas/<id>.json`) ou em `<appData>`: ali, arquivo a mais é coisa nova, e fica.
fn pasta_do_mapa(caminho: &str) -> Option<&str> {
    let (fim, _) = caminho.match_indices('/').nth(1)?;
    Some(&caminho[..fim])
}

/// Se algo do que está no disco não está em ponto nenhum, guarda tudo num ponto novo. É o
/// que deixa trocar sem perder: o mapa editado depois do último ponto e então apagado
/// volta da lixeira com a edição, e ela seria trocada pela do ponto.
fn proteger(armazem: &Armazem) -> Result<(), ErroPontos> {
    let foto = armazem.fotografar(true)?;
    let todos = armazem.ler_todos()?;
    let guardados: HashSet<(&str, &str)> = todos
        .pontos
        .iter()
        .flat_map(PontoGuardado::arquivos)
        .map(|entrada| (entrada.caminho.as_str(), entrada.sha256.as_str()))
        .collect();
    let tudo_guardado =
        foto.arquivos.iter().all(|arquivo| guardados.contains(&(arquivo.caminho.as_str(), arquivo.sha256.as_str())));
    if tudo_guardado {
        return Ok(());
    }
    guardar_o_de_agora(armazem).map(drop)
}

/// Um ponto `antes-de-restaurar` do que está no disco, conferido. Devolve o id.
fn guardar_o_de_agora(armazem: &Armazem) -> Result<String, ErroPontos> {
    let dados = armazem.dados();
    let id = armazem::criar(dados, Motivo::AntesDeRestaurar, &Ambiente::de(dados))?.ponto.id;
    armazem.conferir(&armazem.ler_ponto(&id)?)?;
    Ok(id)
}

// ---------------------------------------------------------------------------
// Os arquivos da volta
// ---------------------------------------------------------------------------

fn ler_intencao(armazem: &Armazem) -> Result<NoDisco, ErroPontos> {
    let arquivo = arquivo_da_intencao(armazem.dados());
    let texto = match disco::com_paciencia(|| std::fs::read(&arquivo)) {
        Ok(texto) => texto,
        Err(erro) if erro.kind() == ErrorKind::NotFound => return Ok(NoDisco::Nada),
        Err(_) => return Err(erro_disco("Não deu para ler a volta marcada.")),
    };
    let volta = serde_json::from_slice(&texto).ok().filter(|volta: &Intencao| volta.valida(armazem.escopo()));
    Ok(volta.map_or(NoDisco::Torta, NoDisco::Aberta))
}

fn gravar_intencao(armazem: &Armazem, volta: &Intencao) -> Result<(), ErroPontos> {
    let nao_gravou = || erro_disco("Não deu para marcar a volta no disco. Nada foi mexido.");
    let texto = serde_json::to_vec(volta).map_err(|_| nao_gravou())?;
    disco::gravar_com_troca(&arquivo_da_intencao(armazem.dados()), &texto).map_err(|_| nao_gravou())
}

/// Tira `volta.json` do caminho. Se não dá para apagar, muda de nome: com ele ali, a
/// próxima abertura voltaria no tempo de novo, por cima do trabalho novo.
fn tirar_a_intencao(armazem: &Armazem) -> Result<(), ErroPontos> {
    let arquivo = arquivo_da_intencao(armazem.dados());
    disco::apagar_arquivo(&arquivo)
        .or_else(|_| disco::renomear(&arquivo, &armazem.raiz().join(INTENCAO_DE_LADO)))
        .map_err(|_| erro_disco("Não deu para tirar a volta marcada do disco."))
}

/// Melhor esforço: sem ele a tela não conta o resultado, mas a volta terminou do mesmo jeito.
fn gravar_resultado(armazem: &Armazem, volta: &Intencao, estado: Estado) {
    let resultado = UltimaVolta {
        id: volta.id.clone(),
        quando: volta.quando,
        guardado_id: volta.guardado_id.clone(),
        estado,
        avisos: volta.avisos.clone(),
    };
    if let Ok(texto) = serde_json::to_vec(&resultado) {
        let _ = disco::gravar_com_troca(&armazem.raiz().join(ARQUIVO_DO_RESULTADO), &texto);
    }
}
