//! As rotas do Lobby, numa lista fechada (seção 5.4): o que a webview pede
//! (`PedidoNuvem`) vira uma `Rota` com os ids conferidos, e a URL sai só
//! daqui, com a base fixa.

use serde::Deserialize;
use serde_json::Value;

use super::{
    pedido_invalido, ErroNuvem, DESDE_LIMITE_PADRAO, ID_DE_CAMPANHA_MAX, SALA_DO_CHAT_LIMITE_PADRAO,
};
use crate::net::media::{self, TipoDeMidia, TipoDeVideo};

/// Id de campanha conferido: só vai no caminho da URL nesta forma.
pub(super) struct CampanhaId(pub(super) String);

impl CampanhaId {
    pub(super) fn validar(bruto: &str) -> Result<Self, ErroNuvem> {
        let ok = (1..=ID_DE_CAMPANHA_MAX).contains(&bruto.len())
            && bruto
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-');
        if ok {
            Ok(Self(bruto.to_owned()))
        } else {
            Err(pedido_invalido("O id da campanha não tem a forma esperada."))
        }
    }
}

/// Id de mídia conferido (`<64 hex>.<webp|png|jpg|gif>`): o Lobby só aceita
/// imagem (6.6).
pub(super) struct IdDeImagem {
    pub(super) id: String,
    pub(super) tipo: TipoDeMidia,
}

impl IdDeImagem {
    pub(super) fn validar(bruto: &str) -> Result<Self, ErroNuvem> {
        match media::tipo_do_id(bruto) {
            Some(tipo) if !tipo.eh_audio() => Ok(Self {
                id: bruto.to_owned(),
                tipo,
            }),
            _ => Err(pedido_invalido(
                "A mídia do Lobby é só imagem (webp, png, jpg ou gif) com o nome pelo hash.",
            )),
        }
    }
}

/// Id de vídeo conferido (`<64 hex>.<mp4|webm>`): o vídeo da cutscene que vai
/// para a Galeria do site (14/11/2026).
pub(super) struct IdDeVideo {
    pub(super) id: String,
    pub(super) tipo: TipoDeVideo,
}

impl IdDeVideo {
    pub(super) fn validar(bruto: &str) -> Result<Self, ErroNuvem> {
        match media::tipo_do_video(bruto) {
            Some(tipo) => Ok(Self {
                id: bruto.to_owned(),
                tipo,
            }),
            None => Err(pedido_invalido(
                "O vídeo da Galeria é mp4 ou webm com o nome pelo hash.",
            )),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Metodo {
    Get,
    Post,
    Put,
}

/// Todas as rotas que o app usa. A URL sai só daqui: base fixa + caminho
/// montado com ids já conferidos e números.
pub(super) enum Rota {
    Eu,
    Publicar(CampanhaId),
    Membros(CampanhaId),
    Ops(CampanhaId),
    Desde {
        campanha: CampanhaId,
        rev: u64,
        limite: u32,
    },
    Exportar {
        campanha: CampanhaId,
        de_rev: Option<u64>,
        ate_rev: Option<u64>,
    },
    /// A cópia da sala do chat (v2, C3R): as mensagens com `mudou > desde`.
    SalaDoChat {
        campanha: CampanhaId,
        desde: u64,
        limite: u32,
    },
    /// A sala aberta no app, publicada no Lobby (B3); também a batida que
    /// renova o prazo. A resposta traz a chave dos bilhetes.
    AbrirSala(CampanhaId),
    /// A sala fechou no app (B3): o Lobby apaga o registro e a chave.
    FecharSala(CampanhaId),
    EnviarMidia {
        campanha: CampanhaId,
        midia: IdDeImagem,
    },
    BaixarMidia {
        campanha: CampanhaId,
        midia: IdDeImagem,
    },
    /// Um pedaço do vídeo da Galeria (`parte` conta de 0; `tamanho` é o do
    /// vídeo inteiro, para o Worker conferir o teto já no primeiro).
    EnviarParteDoVideo {
        campanha: CampanhaId,
        video: IdDeVideo,
        parte: u64,
        tamanho: u64,
    },
    /// Todos os pedaços subiram: o Worker confere o hash e põe na Galeria.
    FecharVideo {
        campanha: CampanhaId,
        video: IdDeVideo,
    },
    /// A lista da Galeria (os vídeos que estão no site).
    Galeria(CampanhaId),
    /// O mestre tira o vídeo da Galeria (o Worker apaga os bytes).
    TirarDaGaleria {
        campanha: CampanhaId,
        video: IdDeVideo,
    },
}

impl Rota {
    pub(super) fn metodo(&self) -> Metodo {
        match self {
            Self::Eu
            | Self::Desde { .. }
            | Self::Exportar { .. }
            | Self::SalaDoChat { .. }
            | Self::BaixarMidia { .. }
            | Self::Galeria(_) => Metodo::Get,
            Self::Publicar(_)
            | Self::Membros(_)
            | Self::Ops(_)
            | Self::AbrirSala(_)
            | Self::FecharSala(_)
            | Self::FecharVideo { .. }
            | Self::TirarDaGaleria { .. } => Metodo::Post,
            Self::EnviarMidia { .. } | Self::EnviarParteDoVideo { .. } => Metodo::Put,
        }
    }

    pub(super) fn caminho(&self) -> String {
        match self {
            Self::Eu => "/api/eu".to_owned(),
            Self::Publicar(campanha) => format!("/api/c/{}/publicar", campanha.0),
            Self::Membros(campanha) => format!("/api/c/{}/membros", campanha.0),
            Self::Ops(campanha) => format!("/api/c/{}/ops", campanha.0),
            Self::Desde {
                campanha,
                rev,
                limite,
            } => format!("/api/c/{}/desde/{rev}?limite={limite}", campanha.0),
            Self::Exportar {
                campanha,
                de_rev,
                ate_rev,
            } => {
                let mut consulta = Vec::new();
                if let Some(de) = de_rev {
                    consulta.push(format!("deRev={de}"));
                }
                if let Some(ate) = ate_rev {
                    consulta.push(format!("ateRev={ate}"));
                }
                let base = format!("/api/c/{}/exportar", campanha.0);
                if consulta.is_empty() {
                    base
                } else {
                    format!("{base}?{}", consulta.join("&"))
                }
            }
            Self::SalaDoChat {
                campanha,
                desde,
                limite,
            } => format!(
                "/api/c/{}/chat/sala?desde={desde}&limite={limite}",
                campanha.0
            ),
            Self::AbrirSala(campanha) => format!("/api/c/{}/sala", campanha.0),
            Self::FecharSala(campanha) => format!("/api/c/{}/sala/fechar", campanha.0),
            Self::EnviarMidia { campanha, midia } | Self::BaixarMidia { campanha, midia } => {
                format!("/api/c/{}/midia/{}", campanha.0, midia.id)
            }
            Self::EnviarParteDoVideo {
                campanha,
                video,
                parte,
                tamanho,
            } => format!(
                "/api/c/{}/video/{}/parte/{parte}?tamanho={tamanho}",
                campanha.0, video.id
            ),
            Self::FecharVideo { campanha, video } => {
                format!("/api/c/{}/video/{}/fechar", campanha.0, video.id)
            }
            Self::Galeria(campanha) => format!("/api/c/{}/galeria", campanha.0),
            Self::TirarDaGaleria { campanha, video } => {
                format!("/api/c/{}/galeria/{}/tirar", campanha.0, video.id)
            }
        }
    }
}

/// O que a webview manda ao `nuvem_pedir`: uma rota da lista e os dados dela.
/// A mídia tem comandos próprios (os bytes vêm do disco, não da webview).
#[derive(Deserialize)]
#[serde(
    tag = "rota",
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum PedidoNuvem {
    /// Variante de struct vazia (não unitária) para o `deny_unknown_fields`
    /// valer também aqui.
    Eu {},
    Publicar {
        campanha_id: String,
        corpo: Value,
    },
    Membros {
        campanha_id: String,
        corpo: Value,
    },
    Ops {
        campanha_id: String,
        corpo: Value,
    },
    Desde {
        campanha_id: String,
        rev: u64,
        #[serde(default)]
        limite: Option<u32>,
    },
    Exportar {
        campanha_id: String,
        #[serde(default)]
        de_rev: Option<u64>,
        #[serde(default)]
        ate_rev: Option<u64>,
    },
    /// v2 (C3R): a cópia da sala do chat. `desde` é o cursor `mudou` do Worker.
    SalaDoChat {
        campanha_id: String,
        desde: u64,
        #[serde(default)]
        limite: Option<u32>,
    },
    /// B3: `corpo` = `{codigo, enderecos}`, conferido pelo Worker.
    AbrirSala {
        campanha_id: String,
        corpo: Value,
    },
    /// B3: sem corpo da webview (vai o `{}` fixo).
    FecharSala {
        campanha_id: String,
    },
    /// Cutscene: a lista da Galeria do site.
    Galeria {
        campanha_id: String,
    },
    /// Cutscene: o mestre tira o vídeo da Galeria pelo app (vai o `{}` fixo).
    TirarDaGaleria {
        campanha_id: String,
        video_id: String,
    },
}

impl PedidoNuvem {
    /// A rota com os ids conferidos e o corpo (só nas rotas POST).
    pub(super) fn validar(self) -> Result<(Rota, Option<Value>), ErroNuvem> {
        Ok(match self {
            Self::Eu {} => (Rota::Eu, None),
            Self::Publicar { campanha_id, corpo } => (
                Rota::Publicar(CampanhaId::validar(&campanha_id)?),
                Some(corpo),
            ),
            Self::Membros { campanha_id, corpo } => (
                Rota::Membros(CampanhaId::validar(&campanha_id)?),
                Some(corpo),
            ),
            Self::Ops { campanha_id, corpo } => {
                (Rota::Ops(CampanhaId::validar(&campanha_id)?), Some(corpo))
            }
            Self::Desde {
                campanha_id,
                rev,
                limite,
            } => {
                let limite = limite.unwrap_or(DESDE_LIMITE_PADRAO);
                if !(1..=DESDE_LIMITE_PADRAO).contains(&limite) {
                    return Err(pedido_invalido(format!(
                        "O limite do desde vai de 1 a {DESDE_LIMITE_PADRAO}."
                    )));
                }
                let campanha = CampanhaId::validar(&campanha_id)?;
                (
                    Rota::Desde {
                        campanha,
                        rev,
                        limite,
                    },
                    None,
                )
            }
            Self::Exportar {
                campanha_id,
                de_rev,
                ate_rev,
            } => {
                if let (Some(de), Some(ate)) = (de_rev, ate_rev) {
                    if de > ate {
                        return Err(pedido_invalido(
                            "Na exportação, deRev não pode passar de ateRev.",
                        ));
                    }
                }
                let campanha = CampanhaId::validar(&campanha_id)?;
                (
                    Rota::Exportar {
                        campanha,
                        de_rev,
                        ate_rev,
                    },
                    None,
                )
            }
            Self::SalaDoChat {
                campanha_id,
                desde,
                limite,
            } => {
                let limite = limite.unwrap_or(SALA_DO_CHAT_LIMITE_PADRAO);
                if !(1..=SALA_DO_CHAT_LIMITE_PADRAO).contains(&limite) {
                    return Err(pedido_invalido(format!(
                        "O limite da sala do chat vai de 1 a {SALA_DO_CHAT_LIMITE_PADRAO}."
                    )));
                }
                let campanha = CampanhaId::validar(&campanha_id)?;
                (
                    Rota::SalaDoChat {
                        campanha,
                        desde,
                        limite,
                    },
                    None,
                )
            }
            Self::AbrirSala { campanha_id, corpo } => (
                Rota::AbrirSala(CampanhaId::validar(&campanha_id)?),
                Some(corpo),
            ),
            Self::FecharSala { campanha_id } => (
                Rota::FecharSala(CampanhaId::validar(&campanha_id)?),
                Some(Value::Object(serde_json::Map::new())),
            ),
            Self::Galeria { campanha_id } => {
                (Rota::Galeria(CampanhaId::validar(&campanha_id)?), None)
            }
            Self::TirarDaGaleria {
                campanha_id,
                video_id,
            } => (
                Rota::TirarDaGaleria {
                    campanha: CampanhaId::validar(&campanha_id)?,
                    video: IdDeVideo::validar(&video_id)?,
                },
                Some(Value::Object(serde_json::Map::new())),
            ),
        })
    }
}
