//! O DRIVE DE MENTIRA (só nos testes): um servidor em 127.0.0.1 que guarda pastas e
//! arquivos na memória e responde às rotas que `drive.rs` usa, e só a elas.
//!
//! - Pedido fora do combinado é recusado: consulta que ele não conhece, token errado,
//!   envio em pedaços. Não há rota de apagar nem de mudar: se o app um dia pedir uma, o
//!   teste quebra aqui.
//! - A lista vem em páginas de [`POR_PAGINA`], menores do que o app pede: o Google também
//!   pode mandar menos, e quem lista tem de seguir até o fim.
//! - O token é inventado e já nasce na memória do login; os testes não têm cofre.

use std::collections::{BTreeMap, HashMap};
use std::net::Ipv4Addr;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use axum::body::Bytes;
use axum::extract::{DefaultBodyLimit, Path, Query, Request, State};
use axum::http::{header, HeaderMap, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse as _, Response};
use axum::routing::{get, post};
use axum::Router;
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest as _, Sha256};

use super::google::EstadoGoogle;
use super::{plano, PreludioEstado};

const TOKEN: &str = "token-inventado-do-drive-de-mentira";
const POR_PAGINA: usize = 3;
const TIPO_PASTA: &str = "application/vnd.google-apps.folder";

type Parametros = Query<HashMap<String, String>>;
type Propriedades = BTreeMap<String, String>;

/// O que o app manda ao criar uma pasta ou enviar um arquivo.
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Metadados {
    name: String,
    mime_type: String,
    #[serde(default)]
    parents: Vec<String>,
    #[serde(default)]
    app_properties: Propriedades,
}

struct Arquivo {
    id: String,
    metadados: Metadados,
    conteudo: Vec<u8>,
    /// O que o Google calculou ao receber.
    checksum: String,
}

#[derive(Default)]
struct Guardado {
    /// Na ordem em que nasceram (o `createdTime`).
    arquivos: Vec<Arquivo>,
    /// Envios grandes abertos e ainda sem o conteúdo.
    sessoes: HashMap<String, Metadados>,
    envios: usize,
    /// Quantos envios ainda passam antes de a conexão cair. `None` = não cai.
    cai_em: Option<usize>,
    /// Para onde a sessão de envio grande manda o conteúdo. `None` = para cá.
    sessao_em: Option<String>,
    /// O envio chega e fica sem resposta.
    mudo: bool,
}

impl Guardado {
    fn guardar(&mut self, metadados: Metadados, conteudo: Vec<u8>) -> &Arquivo {
        let checksum = plano::hex(&Sha256::digest(&conteudo));
        let novo = Arquivo { id: format!("arquivo-{}", self.arquivos.len()), metadados, conteudo, checksum };
        self.arquivos.push(novo);
        &self.arquivos[self.arquivos.len() - 1]
    }

    /// O envio passa, ou a conexão "cai"?
    fn passa_mais_um(&mut self) -> bool {
        match &mut self.cai_em {
            Some(0) => false,
            Some(faltam) => {
                *faltam -= 1;
                true
            }
            None => true,
        }
    }
}

#[derive(Clone)]
struct Servidor {
    base: String,
    guardado: Arc<Mutex<Guardado>>,
    /// Um envio chegou e ficou sem resposta.
    sem_resposta: Arc<tokio::sync::Notify>,
}

impl Servidor {
    fn guardado(&self) -> MutexGuard<'_, Guardado> {
        self.guardado.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

pub(crate) struct DriveDeMentira {
    servidor: Servidor,
    http: reqwest::Client,
    tarefa: tokio::task::JoinHandle<()>,
}

impl Drop for DriveDeMentira {
    fn drop(&mut self) {
        self.tarefa.abort();
    }
}

impl DriveDeMentira {
    pub(crate) async fn ligar() -> Result<Self, Box<dyn std::error::Error>> {
        let ouvinte = tokio::net::TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await?;
        let servidor = Servidor { base: format!("http://{}", ouvinte.local_addr()?), guardado: Arc::default(), sem_resposta: Arc::default() };
        let rotas = Router::new()
            .route("/drive/v3/files", get(listar).post(criar_pasta))
            .route("/drive/v3/files/{id}", get(baixar))
            .route("/upload/drive/v3/files", post(enviar).put(terminar_envio_grande))
            .layer(DefaultBodyLimit::disable())
            .layer(axum::middleware::from_fn(conferir_token))
            .with_state(servidor.clone());
        let tarefa = tokio::spawn(async move {
            let _ = axum::serve(ouvinte, rotas).await;
        });
        // O do app só aceita HTTPS. Sem seguir redirecionamento, como ele.
        let http = reqwest::Client::builder().no_proxy().redirect(reqwest::redirect::Policy::none()).build()?;
        Ok(Self { servidor, http, tarefa })
    }

    /// Um Prelúdio com a conta conectada a este Drive.
    pub(crate) fn preludio(&self) -> PreludioEstado {
        PreludioEstado {
            google: EstadoGoogle::com_token(TOKEN),
            http: tokio::sync::OnceCell::new_with(Some(self.http.clone())),
            base_do_drive: Some(self.servidor.base.clone()),
            ..PreludioEstado::default()
        }
    }

    /// Quantos arquivos o app enviou (pasta não conta).
    pub(crate) fn envios(&self) -> usize {
        self.servidor.guardado().envios
    }

    /// `Some(n)` = depois de mais `n` envios, a conexão cai. `None` = ela voltou.
    pub(crate) fn cair_depois_de(&self, envios: Option<usize>) {
        self.servidor.guardado().cai_em = envios;
    }

    /// Daqui em diante todo envio fica sem resposta, com a conexão aberta.
    pub(crate) fn emudecer(&self) {
        self.servidor.guardado().mudo = true;
    }

    /// Espera um envio chegar e ficar sem resposta.
    pub(crate) async fn um_envio_sem_resposta(&self) {
        self.servidor.sem_resposta.notified().await;
    }

    pub(crate) fn sessao_de_envio_em(&self, endereco: &str) {
        self.servidor.guardado().sessao_em = Some(endereco.to_owned());
    }

    /// Os nomes do que há na pasta `nome`, em ordem.
    pub(crate) fn nomes_em(&self, pasta: &str) -> Vec<String> {
        let guardado = self.servidor.guardado();
        let maes: Vec<&str> =
            guardado.arquivos.iter().filter(|arquivo| arquivo.metadados.name == pasta).map(|arquivo| arquivo.id.as_str()).collect();
        let mut nomes: Vec<String> = guardado
            .arquivos
            .iter()
            .filter(|arquivo| arquivo.metadados.parents.iter().any(|mae| maes.contains(&mae.as_str())))
            .map(|arquivo| arquivo.metadados.name.clone())
            .collect();
        nomes.sort();
        nomes
    }

    /// Põe uma pasta direto no Drive, como um Labirinto de outra versão a deixou.
    pub(crate) fn por_pasta(&self, mae: Option<&str>, nome: &str, propriedades: &[(&str, &str)]) -> String {
        self.por(mae, nome, TIPO_PASTA, propriedades, Vec::new())
    }

    pub(crate) fn por_arquivo(&self, mae: &str, nome: &str, propriedades: &[(&str, &str)], conteudo: &[u8]) -> String {
        self.por(Some(mae), nome, "application/octet-stream", propriedades, conteudo.to_vec())
    }

    fn por(&self, mae: Option<&str>, nome: &str, tipo: &str, propriedades: &[(&str, &str)], conteudo: Vec<u8>) -> String {
        let metadados = Metadados {
            name: nome.to_owned(),
            mime_type: tipo.to_owned(),
            parents: mae.into_iter().map(str::to_owned).collect(),
            app_properties: propriedades.iter().map(|(chave, valor)| ((*chave).to_owned(), (*valor).to_owned())).collect(),
        };
        self.servidor.guardado().guardar(metadados, conteudo).id.clone()
    }

    /// Troca o conteúdo de um arquivo. `percebe` = o Google recalculou o checksum; senão,
    /// a lista ainda jura que o arquivo está certo.
    pub(crate) fn estragar(&self, nome: &str, conteudo: &[u8], percebe: bool) -> Result<(), String> {
        let mut guardado = self.servidor.guardado();
        let arquivo = guardado.arquivos.iter_mut().find(|arquivo| arquivo.metadados.name == nome).ok_or("não há esse arquivo")?;
        arquivo.conteudo = conteudo.to_vec();
        if percebe {
            arquivo.checksum = plano::hex(&Sha256::digest(conteudo));
        }
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// As rotas
// ---------------------------------------------------------------------------

/// Uma recusa no formato da API.
fn recusar(status: StatusCode, mensagem: &str) -> Response {
    (status, json!({ "error": { "code": status.as_u16(), "message": mensagem } }).to_string()).into_response()
}

fn estranho(mensagem: &str) -> Response {
    recusar(StatusCode::BAD_REQUEST, mensagem)
}

/// Em toda rota.
async fn conferir_token(pedido: Request, seguir: Next) -> Response {
    let certo = format!("Bearer {TOKEN}");
    if pedido.headers().get(header::AUTHORIZATION).is_some_and(|valor| valor.as_bytes() == certo.as_bytes()) {
        seguir.run(pedido).await
    } else {
        recusar(StatusCode::UNAUTHORIZED, "token errado")
    }
}

/// Um pedaço do `q` de uma listagem.
enum Condicao {
    Mae(String),
    Nome(String),
    Tipo(String),
    Propriedade(String, String),
    ForaDaLixeira,
}

impl Condicao {
    fn vale(&self, arquivo: &Metadados) -> bool {
        match self {
            Self::Mae(id) => arquivo.parents.contains(id),
            Self::Nome(nome) => arquivo.name == *nome,
            Self::Tipo(tipo) => arquivo.mime_type == *tipo,
            Self::Propriedade(chave, valor) => arquivo.app_properties.get(chave) == Some(valor),
            Self::ForaDaLixeira => true,
        }
    }
}

/// `'...'` no começo do texto → o que há dentro e o resto.
fn entre_aspas(texto: &str) -> Option<(String, &str)> {
    let (dentro, resto) = texto.strip_prefix('\'')?.split_once('\'')?;
    Some((dentro.to_owned(), resto))
}

fn ler_condicao(texto: &str) -> Option<(Condicao, &str)> {
    if let Some(resto) = texto.strip_prefix("trashed = false") {
        return Some((Condicao::ForaDaLixeira, resto));
    }
    if let Some(resto) = texto.strip_prefix("name = ") {
        return entre_aspas(resto).map(|(nome, resto)| (Condicao::Nome(nome), resto));
    }
    if let Some(resto) = texto.strip_prefix("mimeType = ") {
        return entre_aspas(resto).map(|(tipo, resto)| (Condicao::Tipo(tipo), resto));
    }
    if let Some(resto) = texto.strip_prefix("appProperties has { key=") {
        let (chave, resto) = entre_aspas(resto)?;
        let (valor, resto) = entre_aspas(resto.strip_prefix(" and value=")?)?;
        return Some((Condicao::Propriedade(chave, valor), resto.strip_prefix(" }")?));
    }
    let (mae, resto) = entre_aspas(texto)?;
    Some((Condicao::Mae(mae), resto.strip_prefix(" in parents")?))
}

/// `None` = uma consulta que `drive.rs` não fazia quando este servidor foi escrito.
fn ler_consulta(q: &str) -> Option<Vec<Condicao>> {
    let mut condicoes = Vec::new();
    let mut resto = q;
    loop {
        let (condicao, depois) = ler_condicao(resto)?;
        condicoes.push(condicao);
        if depois.is_empty() {
            return Some(condicoes);
        }
        resto = depois.strip_prefix(" and ")?;
    }
}

fn descrever(arquivo: &Arquivo) -> Value {
    let mut descricao = json!({
        "id": arquivo.id,
        "name": arquivo.metadados.name,
        "appProperties": arquivo.metadados.app_properties,
    });
    if arquivo.metadados.mime_type != TIPO_PASTA {
        descricao["size"] = arquivo.conteudo.len().to_string().into();
        descricao["sha256Checksum"] = arquivo.checksum.as_str().into();
    }
    descricao
}

async fn listar(State(servidor): State<Servidor>, Query(parametros): Parametros) -> Response {
    let Some(condicoes) = parametros.get("q").and_then(|q| ler_consulta(q)) else {
        return estranho("consulta desconhecida");
    };
    if parametros.get("orderBy").is_some_and(|ordem| ordem != "createdTime") {
        return estranho("ordem desconhecida");
    }
    let Ok(pulo) = parametros.get("pageToken").map_or(Ok(0), |texto| texto.parse::<usize>()) else {
        return estranho("página desconhecida");
    };
    let guardado = servidor.guardado();
    let mut achados = guardado.arquivos.iter().filter(|arquivo| condicoes.iter().all(|condicao| condicao.vale(&arquivo.metadados))).skip(pulo);
    let pagina: Vec<Value> = achados.by_ref().take(POR_PAGINA).map(descrever).collect();
    let mut resposta = json!({ "files": pagina });
    if achados.next().is_some() {
        resposta["nextPageToken"] = (pulo + POR_PAGINA).to_string().into();
    }
    resposta.to_string().into_response()
}

async fn criar_pasta(State(servidor): State<Servidor>, corpo: Bytes) -> Response {
    match serde_json::from_slice::<Metadados>(&corpo) {
        Ok(metadados) if metadados.mime_type == TIPO_PASTA => {
            descrever(servidor.guardado().guardar(metadados, Vec::new())).to_string().into_response()
        }
        _ => estranho("só pasta nasce sem conteúdo"),
    }
}

async fn baixar(State(servidor): State<Servidor>, Path(id): Path<String>, Query(parametros): Parametros) -> Response {
    if parametros.get("alt").map(String::as_str) != Some("media") {
        return estranho("o app só baixa o conteúdo");
    }
    match servidor.guardado().arquivos.iter().find(|arquivo| arquivo.id == id) {
        Some(arquivo) => arquivo.conteudo.clone().into_response(),
        None => recusar(StatusCode::NOT_FOUND, "arquivo não encontrado"),
    }
}

fn achar(onde: &[u8], marca: &[u8]) -> Option<usize> {
    onde.windows(marca.len()).position(|janela| janela == marca)
}

/// As duas partes de um `multipart/related`: os metadados e o conteúdo.
fn ler_multipart(cabecalhos: &HeaderMap, corpo: &[u8]) -> Option<(Metadados, Vec<u8>)> {
    const FIM_DO_CABECALHO: &[u8] = b"\r\n\r\n";
    let tipo = cabecalhos.get(header::CONTENT_TYPE)?.to_str().ok()?;
    let fronteira = tipo.strip_prefix("multipart/related; boundary=")?;
    let corpo = corpo.strip_prefix(format!("--{fronteira}\r\n").as_bytes())?;
    let corpo = corpo.strip_suffix(format!("\r\n--{fronteira}--").as_bytes())?;
    let corpo = &corpo[achar(corpo, FIM_DO_CABECALHO)? + FIM_DO_CABECALHO.len()..];
    let entre = format!("\r\n--{fronteira}\r\n");
    let fim = achar(corpo, entre.as_bytes())?;
    let metadados = serde_json::from_slice(&corpo[..fim]).ok()?;
    let segunda = &corpo[fim + entre.len()..];
    let conteudo = &segunda[achar(segunda, FIM_DO_CABECALHO)? + FIM_DO_CABECALHO.len()..];
    Some((metadados, conteudo.to_vec()))
}

/// Guarda o arquivo, ou deixa a conexão "cair" sem guardar nada.
fn receber(servidor: &Servidor, metadados: Metadados, conteudo: Vec<u8>) -> Response {
    let mut guardado = servidor.guardado();
    if !guardado.passa_mais_um() {
        return recusar(StatusCode::SERVICE_UNAVAILABLE, "a conexão caiu");
    }
    guardado.envios += 1;
    descrever(guardado.guardar(metadados, conteudo)).to_string().into_response()
}

async fn enviar(State(servidor): State<Servidor>, cabecalhos: HeaderMap, Query(parametros): Parametros, corpo: Bytes) -> Response {
    let mudo = servidor.guardado().mudo;
    if mudo {
        servidor.sem_resposta.notify_one();
        std::future::pending::<()>().await;
    }
    match parametros.get("uploadType").map(String::as_str) {
        Some("multipart") => match ler_multipart(&cabecalhos, &corpo) {
            Some((metadados, conteudo)) => receber(&servidor, metadados, conteudo),
            None => estranho("multipart torto"),
        },
        Some("resumable") => {
            let Ok(metadados) = serde_json::from_slice::<Metadados>(&corpo) else {
                return estranho("metadados tortos");
            };
            let mut guardado = servidor.guardado();
            let sessao = format!("sessao-{}", guardado.sessoes.len());
            let base = guardado.sessao_em.clone().unwrap_or_else(|| servidor.base.clone());
            let endereco = format!("{base}/upload/drive/v3/files?uploadType=resumable&upload_id={sessao}");
            guardado.sessoes.insert(sessao, metadados);
            [(header::LOCATION, endereco)].into_response()
        }
        _ => estranho("envio desconhecido"),
    }
}

async fn terminar_envio_grande(State(servidor): State<Servidor>, Query(parametros): Parametros, corpo: Bytes) -> Response {
    let aberta = parametros.get("upload_id").and_then(|sessao| servidor.guardado().sessoes.remove(sessao));
    match aberta {
        Some(metadados) => receber(&servidor, metadados, corpo.to_vec()),
        None => recusar(StatusCode::NOT_FOUND, "sessão de envio desconhecida"),
    }
}
