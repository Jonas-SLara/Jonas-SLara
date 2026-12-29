# Chatbot WhatsApp com Fastify e PostgreSQL

Consulte o [manual de deploy e execução](docs/deploy.md) para instalar Docker/NVM, configurar o `.env`, subir os serviços e conectar uma instância WhatsApp.

Neste exemplo foi utilizado o evolution API, com uma api não oficial o Baileys para fins didaticos de criação das instancias de conexão e configuração do webhook, o processo se mostra bem semelhante a whatssap cloud api da meta
só que com ressalvas quanto aos formatos diferentes de payloads de mensagens

será utilizado a api oficial da meta com a criação do app no meta business suit e a criação do portfólio empresarial

tal documentação pode ser encontrada em

[https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages)


# Modelo ER simplificado para atendimento humano para uma plataforma web separada

```mermaid
erDiagram

    APPS_META {
        uuid id PK
        varchar meta_app_id UK
        varchar nome
        varchar ambiente
        varchar app_secret
        boolean ativo
        timestamp criado_em
        timestamp atualizado_em
    }

    CONTAS_WHATSAPP_BUSINESS {
        uuid id PK
        varchar waba_id UK
        varchar nome
        varchar business_portfolio_id
        varchar status
        timestamp criada_em
        timestamp atualizada_em
    }

    APP_WABA {
        uuid app_meta_id PK, FK
        uuid conta_whatsapp_id PK, FK
        varchar status_integracao
        timestamp criado_em
    }

    NUMEROS_WHATSAPP {
        uuid id PK
        uuid conta_whatsapp_id FK
        varchar phone_number_id UK
        varchar numero_exibicao
        varchar nome_verificado
        varchar status
        varchar modo_integracao
        timestamp criado_em
        timestamp atualizado_em
    }

    ATENDENTES {
        uuid id PK
        varchar nome
        varchar email UK
        text senha_hash
        varchar perfil
        boolean ativo
        timestamp criado_em
        timestamp atualizado_em
    }

    ATENDENTE_NUMERO {
        uuid atendente_id PK, FK
        uuid numero_whatsapp_id PK, FK
        timestamp criado_em
    }

    CONTATOS {
        uuid id PK
        varchar nome
        varchar telefone
        timestamp criado_em
        timestamp atualizado_em
    }

    CONVERSAS {
        uuid id PK
        uuid numero_whatsapp_id FK
        uuid contato_id FK
        varchar contato_whatsapp_id
        varchar status
        varchar modo_atendimento
        timestamp ultima_mensagem_cliente_em
        timestamp ultima_mensagem_em
        timestamp criada_em
        timestamp atualizada_em
    }

    ATENDIMENTOS {
        uuid id PK
        uuid conversa_id FK
        uuid atendente_id FK
        varchar status
        timestamp solicitado_em
        timestamp iniciado_em
        timestamp finalizado_em
        text observacoes
    }

    MENSAGENS {
        uuid id PK
        uuid conversa_id FK
        uuid atendimento_id FK
        uuid atendente_id FK
        varchar whatsapp_message_id
        varchar direcao
        varchar origem
        varchar tipo
        text conteudo_texto
        varchar status
        varchar mensagem_respondida_id_externo
        timestamp enviada_em
        timestamp recebida_em
        text erro_envio
    }

    ANEXOS {
        uuid id PK
        uuid mensagem_id FK
        varchar meta_media_id
        varchar tipo
        varchar mime_type
        varchar nome_arquivo
        text caminho_armazenamento
        bigint tamanho_bytes
        timestamp criado_em
    }

    APPS_META ||--o{ APP_WABA : integra
    CONTAS_WHATSAPP_BUSINESS ||--o{ APP_WABA : permite

    CONTAS_WHATSAPP_BUSINESS ||--o{ NUMEROS_WHATSAPP : possui

    ATENDENTES ||--o{ ATENDENTE_NUMERO : acessa
    NUMEROS_WHATSAPP ||--o{ ATENDENTE_NUMERO : autoriza

    NUMEROS_WHATSAPP ||--o{ CONVERSAS : recebe
    CONTATOS ||--o{ CONVERSAS : participa

    CONVERSAS ||--o{ ATENDIMENTOS : possui
    ATENDENTES o|--o{ ATENDIMENTOS : realiza

    CONVERSAS ||--o{ MENSAGENS : contem
    ATENDIMENTOS o|--o{ MENSAGENS : agrupa
    ATENDENTES o|--o{ MENSAGENS : envia

    MENSAGENS ||--o{ ANEXOS : possui
```

[https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages)


## Arquitetura

O diagrama abaixo mostra a arquitetura planejada, incluindo o atendimento automático com IA e o atendimento humano pela interface web. O webhook, a integração com IA, as rotas de atendimento e a interface web ainda precisam ser implementados.

```mermaid
flowchart TD
  Cliente[Cliente no WhatsApp] <-->|Mensagens| Meta[WhatsApp Cloud API]
  Meta -->|POST webhook| Rotas[Rotas Fastify]
  Atendente[Atendente ou administrador] -->|Visualiza e responde| Web[Interface web de atendimento]
  Web <-->|Requisições HTTP| Rotas
  Rotas --> Controladores[Controladores]
  Controladores --> Servicos[Serviços e regras de negócio]
  Servicos <--> Banco[(PostgreSQL)]
  Servicos <-->|Contexto e resposta| IA[Serviço de IA]
  Servicos -->|Envia resposta| Meta
```

O fluxo previsto para uma mensagem recebida e uma resposta é:

1. O cliente envia uma mensagem pelo WhatsApp. A Meta encaminha o evento ao backend por `POST /webhook`.
2. A rota encaminha o evento ao controlador e ao serviço de conversas, que identifica a conversa e salva a mensagem no PostgreSQL.
3. Quando o atendimento automático estiver ativo, o serviço envia o contexto necessário à IA, recebe uma resposta, registra-a e a envia ao cliente pela WhatsApp Cloud API.
4. Quando a conversa estiver em atendimento humano, o atendente acessa a interface web para consultar as conversas e suas mensagens. A interface faz requisições à API do backend.
5. Ao responder pela interface, o atendente envia a mensagem ao backend, que a registra e solicita o envio à WhatsApp Cloud API. A Meta entrega a resposta ao cliente no WhatsApp.
6. As notificações de status enviadas pela Meta ao webhook permitem atualizar o estado das mensagens no banco para consulta pela interface.

As rotas recebem as requisições, os controladores encaminham os dados e os serviços aplicam as regras e acessam as integrações. A verificação inicial do webhook pela Meta utiliza `GET /webhook`. O acesso à interface e às rotas de atendimento deverá ser autenticado e autorizado conforme a função do usuário.

Uma possível regra para o serviço de conversas é responder automaticamente às cinco primeiras mensagens de texto, incluir na quinta um aviso de encaminhamento e encaminhar as seguintes para atendimento humano. Essa regra é uma proposta, não um comportamento já implementado.



## Organização dos módulos em src/modules

1. **agent/** responsável pela integração com agentes e personalização do atendimento por IA com dados persistiveis
2. **auth/** responsável pela autenticação de todos os endpoints com token jwt no backend para chamadas http
3. **chat/**  contém todos os endpoints para envio e recebimento de mensagens no bot usando a conexão com os apps da conta e os numeros
4. **integration/** cuidar de toda a integração com a meta e armazenamento das configurações do portfolio empresarial, apps, contas de whatsapp business e numeros cadastrados e configurados
5. **interceptors/** webhooks em execução para escutar os eventos de mensagens disparados pela cloud meta api e configurados no app
6. **attendant** cuidar do cadastro de atendentes e usuario para uso do sistema e atendimento pelos números cadastrados, todos visualizam a fila de atendimento com suas devidas permissoes
7. **media** modulo para cuidar de armazenamento de arquivos e anexos enviados por mensagens

# Configurando o webhook na meta

[https://developers.facebook.com/docs/graph-api/webhooks/getting-started](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)

[https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview)

## Quais rotas a Meta precisa?

| Método | Quando é usado | O que seu backend faz |
|---|---|---|
| `GET` | Durante a configuração ou alteração do webhook. | Compara o Verify Token e retorna o `hub.challenge`. |
| `POST` | Quando a Meta envia eventos. | Valida a assinatura, identifica os dados e processa ou armazena o evento. |

no geral sempre configure 
```bash
fastify.get("/webhooks/meta/:appKey", ...)
fastify.post("/webhooks/meta/:appKey", ...)
```