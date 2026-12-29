# Chatbot WhatsApp com Fastify e PostgreSQL

Consulte o [manual de deploy e execução](docs/deploy.md) para instalar Docker/NVM, configurar o `.env`, subir os serviços e conectar uma instância WhatsApp.

Neste exemplo foi utilizado o evolution API, com uma api não oficial o Baileys para fins didaticos de criação das instancias de conexão e configuração do webhook, o processo se mostra bem semelhante a whatssap cloud api da meta
só que com ressalvas quanto aos formatos diferentes de payloads de mensagens

será utilizado a api oficial da meta com a criação do app no meta business suit e a criação do portfólio empresarial

tal documentação pode ser encontrada em

[https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages)


# Simplified ER model for the human support platform

```mermaid
erDiagram

    ACCOUNT {
        int id PK
        varchar account_name
        varchar company_name
        varchar cnpj
        varchar business_portfolio_id UK
        boolean verified
        date date_verified
        varchar email_contact
        varchar phone_contact
        varchar site_contact
        varchar cep
        timestamp created_at
        timestamp updated_at
    }

    APP_META {
        uuid id PK
        varchar name
        varchar meta_app_id UK
        boolean is_dev
        boolean is_active
        varchar app_secret
        int account_id FK
        timestamp created_at
        timestamp updated_at
    }

    WHATSAPP_BUSINESS_ACCOUNT {
        int id PK
        varchar waba_id UK
        varchar name
        boolean is_active
        uuid app_meta_id FK
        timestamp created_at
        timestamp updated_at
    }

    WHATSAPP_PHONE {
        uuid id PK
        varchar phone_number_id UK
        varchar display_phone_number
        varchar verified_name
        boolean is_active
        int whatsapp_business_account_id FK
        timestamp created_at
        timestamp updated_at
    }

    USERS {
        uuid id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        timestamp created_at
        timestamp updated_at
    }

    ATTENDANT {
        uuid id PK
        uuid user_id FK
        int account_id FK
        timestamp created_at
    }

    CONTACT {
        uuid id PK
        varchar whatsapp_contact_id UK
        varchar name
        varchar phone
        timestamp created_at
        timestamp updated_at
    }

    CHAT {
        uuid id PK
        uuid phone_id FK
        uuid contact_id FK
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    SUPPORT_SESSION {
        uuid id PK
        uuid chat_id FK
        int account_id FK
        uuid attendant_id FK
        varchar status
        text notes
        timestamp created_at
        timestamp started_at
        timestamp completed_at
        timestamp updated_at
    }

    MESSAGE {
        uuid id PK
        uuid chat_id FK
        uuid sender_attendant_id FK
        varchar meta_message_id UK
        varchar direction
        varchar type
        text text
        varchar status
        timestamp sent
        timestamp created_at
    }

    ACCOUNT ||--o{ APP_META : owns
    APP_META ||--o{ WHATSAPP_BUSINESS_ACCOUNT : integrates
    WHATSAPP_BUSINESS_ACCOUNT ||--o{ WHATSAPP_PHONE : owns
    USERS ||--o| ATTENDANT : has_profile
    ACCOUNT ||--o{ ATTENDANT : assigns
    CONTACT ||--o{ CHAT : participates
    WHATSAPP_PHONE ||--o{ CHAT : receives
    CHAT ||--o{ SUPPORT_SESSION : has
    ACCOUNT ||--o{ SUPPORT_SESSION : owns
    ATTENDANT o|--o{ SUPPORT_SESSION : handles
    CHAT ||--o{ MESSAGE : contains
    ATTENDANT o|--o{ MESSAGE : sends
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
