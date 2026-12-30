# Chatbot WhatsApp com Fastify e PostgreSQL

Consulte o [manual de deploy e execução](docs/deploy.md) para instalar Docker/NVM, configurar o `.env`, subir os serviços e conectar uma instância WhatsApp.

Neste exemplo foi utilizado o evolution API, com uma api não oficial o Baileys para fins didaticos de criação das instancias de conexão e configuração do webhook, o processo se mostra bem semelhante a whatssap cloud api da meta
só que com ressalvas quanto aos formatos diferentes de payloads de mensagens

será utilizado a api oficial da meta com a criação do app no meta business suit e a criação do portfólio empresarial

tal documentação pode ser encontrada em

[https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages)


# Modelo ER simplificado da plataforma de atendimento

## Responsabilidade das entidades

- `Account` representa uma conta da plataforma e agrupa usuários, apps Meta e atendimentos.
- `AppMeta` guarda as credenciais e configurações de um app da Meta. Cada `WhatsAppBusinessAccount` fica vinculada a um app.
- `WhatsAppBusinessAccount` representa a conta de mensagens da Meta; `WhatsAppPhone` representa cada número comercial cadastrado nela.
- `User` é a identidade de login e autorização. Guarda nome, e-mail, hash da senha, papel (`ADMIN` ou `ATTENDANT`) e conta proprietária.
- `Attendant` é o perfil operacional de um usuário que pode assumir atendimentos humanos. Ele permite atribuir `SupportSession` e identificar o atendente que enviou uma `Message`; nem todo usuário precisa ter esse perfil.
- `Contact` guarda a identidade do cliente no WhatsApp. `Chat` relaciona esse contato a um número comercial e agrupa o histórico de mensagens e atendimentos.
- `SupportSession` registra uma etapa de atendimento humano para um chat, com atendente opcional enquanto aguarda atribuição, status, observações e horários.
- `Message` guarda cada mensagem do chat, sua direção, tipo, conteúdo, status, horário, número comercial relacionado e, quando enviada por uma pessoa, o atendente autor.

### O que `Chat` representa

`Chat` representa o histórico persistente entre um contato e um número de WhatsApp da empresa. A restrição única em `(phone, contact)` significa que o modelo mantém um histórico para cada par contato/número, mesmo que esse contato volte a falar depois de vários dias. As mensagens recebidas e enviadas ficam em `Message`, e as etapas de atendimento humano ficam em `SupportSession`.

Portanto, `Chat` **não é a janela de atendimento de 24 horas**. Essa janela se inicia ou é renovada quando o cliente envia uma mensagem e é calculada a partir do horário da mensagem recebida mais recente. A regra de envio deve consultar esse horário e aplicar as regras vigentes da plataforma; `created_at` do chat não determina se a janela está aberta. [A documentação da WhatsApp Business Platform descreve a janela de atendimento do cliente](https://www.twilio.com/docs/whatsapp/key-concepts#customer-service-window).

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

| Método | Quando é usado | O que seu backend deve fazer |
|---|---|---|
| `GET` | Quando a Meta verifica a URL do webhook. | Conferir um token e devolver o `challenge`. |
| `POST` | Quando ocorre um evento inscrito. | Validar a assinatura, receber o evento e responder à Meta. |

O HTTPS utiliza TLS para proteger os dados em trânsito.
Quando a Meta se conecta ao  domínio, o servidor apresenta um certificado digital. Esse certificado permite que a Meta confira se está falando com o servidor associado ao domínio e estabeleça uma comunicação criptografada.
A Meta exige um certificado válido e informa que certificados autossinados não são aceitos. 
Um certificado válido pode ser configurado, por exemplo, no Nginx com Let's Encrypt.

considere usar secrets se houver um unico app cadastrado

```mermaid
sequenceDiagram
    participant Meta
    participant Route as Webhook Route
    participant App as AppMeta Service
    participant Secrets as Secrets Service

    Meta->>Route: GET com appUUID e verify_token
    Route->>App: buscarPorUuid(appUUID)
    App-->>Route: App cadastrado
    Route->>Secrets: buscarVerifyToken(app)
    Secrets-->>Route: Token esperado
    Route->>Route: Comparar modo e token
    Route-->>Meta: 200 + hub.challenge
```

## Como funciona a verificação do webhook da meta [2026]

A Meta envia algo semelhante a: GET /webhook?hub.mode=subscribe&hub.verify_token=meu_token&hub.challenge=123456789
Os valores são enviados como query parameters, ou seja, parâmetros que vêm depois do ? na URL.

| Parâmetro | Quem define? | Função |
|---|---|---|
| `hub.mode` | Meta | Indica o tipo da solicitação; normalmente `subscribe`. |
| `hub.verify_token` | Você | Permite comparar com o token configurado no seu backend. |
| `hub.challenge` | Meta | Valor que seu servidor deve devolver. |


1. suponhamos que voce criou o verify_token no painel da meta
2. criou o app na base de dados ou em um secret no .env
3. o backend deve ser capaz de processar a requisição e verificar se o token recebido no parametro é o mesmo que esta configurado na aplicação, seja por meio do armazenamento em um banco de dados ou de um secret
4. se for igual responde 

```bash
HTTP/1.1 200 OK
Content-Type: text/plain

123456789
```

5.O corpo precisa conter o valor recebido em hub.challenge, não um objeto JSON com uma mensagem de sucesso. Esse é o comportamento exigido na documentação.