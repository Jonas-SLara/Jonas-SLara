# Manual de deploy e execução

Este guia instala Docker e Node.js (via NVM), configura PostgreSQL, Redis, Evolution API e o backend Fastify, cria uma instância do WhatsApp e mostra como acompanhar os logs.

## 1. Requisitos e diretórios

Os comandos abaixo consideram Ubuntu/Debian com acesso `sudo`. O Docker Compose v2 é usado como `docker compose`. O Compose principal, em `backend/docker-compose.yml`, sobe PostgreSQL, Redis e Evolution API. O arquivo `backend/docker-compose.dev.yml` sobe o backend; ambos compartilham a rede Docker `app-network`.

```bash
cd /caminho/para/Jonas-SLara/chatbot_evolution_api/backend
```

Em produção, use uma máquina Linux atualizada e exponha somente as portas necessárias por firewall/reverse proxy. No compose atual, as portas são publicadas em `127.0.0.1`, então só ficam acessíveis pela própria máquina. Para acesso externo, configure um proxy HTTPS e ajuste a publicação de portas de forma consciente.

## 2. Instalar Docker Engine e Compose

Se já houver uma instalação Docker em uso, confira antes com `docker --version` e `docker compose version`. Em Ubuntu/Debian, instale pelo repositório oficial do Docker:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
```

Use o ID e o codinome da distribuição automaticamente (`ubuntu` ou `debian`):

```bash
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Valide a instalação:

```bash
sudo docker run --rm hello-world
docker compose version
```

Para executar Docker sem `sudo`, adicione seu usuário ao grupo `docker` e entre novamente na sessão:

```bash
sudo usermod -aG docker "$USER"
```

O grupo `docker` permite privilégios equivalentes a administrador no host. Se preferir, mantenha `sudo` em todos os comandos Docker.

## 3. Instalar NVM e Node.js

NVM é necessário para desenvolvimento ou execução direta do backend no host. O backend em contêiner usa Node da imagem `node:24-alpine` e não depende do NVM instalado na máquina.

Instale o NVM pelo instalador publicado no projeto e carregue-o no shell:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
nvm install 24
nvm use 24
node --version
npm --version
```

Abra um novo terminal se `nvm` não for encontrado. O guia assume Node 24, em linha com o Dockerfile do backend.

## 4. Configurar variáveis de ambiente

Na pasta `chatbot_evolution_api/backend`, crie o arquivo local `.env` a partir do exemplo:

```bash
cp .env.example .env
```

Edite `.env` e troque todas as senhas e chaves de exemplo. O arquivo contém valores inventados e não deve ser usado como conjunto de credenciais de produção. Não compartilhe nem versione o `.env`.

As variáveis principais são:

| Variável | Uso |
| --- | --- |
| `POSTGRES_*` | Cria o usuário, senha e banco inicial do PostgreSQL. |
| `REDIS_*` | Configura Redis protegido por senha. Mantenha a senha igual nas URLs Redis. |
| `AUTHENTICATION_API_KEY` | Chave global para administrar a Evolution API e criar instâncias. |
| `DATABASE_CONNECTION_URI` | URL PostgreSQL usada pela Evolution API. |
| `CACHE_REDIS_URI` | Conexão Redis usada pela Evolution API. |
| `INSTANCE_NAME` | Nome único da instância WhatsApp que será criada. |
| `EVOLUTION_API_URL` | URL que o backend usa para chamar a Evolution. No Docker, use `http://evolution-api:8080`. |
| `EVOLUTION_API_KEY` | Chave da instância usada pelo backend ao enviar mensagens. Pode ser definida no pedido de criação da instância. |
| `APP_PORT` | Porta HTTP do Fastify, normalmente `3000`. |
| `DATABASE_URL_APP` | URL PostgreSQL usada pelo backend. No contêiner, o host é `postgres`. |
| `WEBHOOK_TOKEN` | Token de webhook definido para uso futuro. A rota atual ainda não o valida. |

As URLs em `.env.example` usam nomes DNS da rede Docker (`postgres`, `redis`, `evolution-api`). Se executar o backend diretamente no host com `npm run dev`, altere os hosts para `127.0.0.1`, por exemplo `DATABASE_URL_APP=postgresql://...@127.0.0.1:5432/evolution_db` e `EVOLUTION_API_URL=http://127.0.0.1:8080`.

## 5. Subir bancos e Evolution API

Ainda em `backend/`, suba o Compose principal:

```bash
docker compose -f docker-compose.yml up -d
```

Confira o estado e os logs iniciais:

```bash
docker compose -f docker-compose.yml ps
docker compose -f docker-compose.yml logs -f postgres redis evolution-api
```

Use `Ctrl+C` para sair do acompanhamento dos logs; isso não para os contêineres. A Evolution fica publicada localmente em `http://127.0.0.1:8080` (valor padrão de `EVOLUTION_PORT`). PostgreSQL e Redis também ficam limitados ao loopback do host.

## 6. Criar e conectar a instância WhatsApp

Crie uma instância usando a chave global `AUTHENTICATION_API_KEY`. O exemplo cria a instância com o nome e o token da instância definidos no `.env`, e solicita QR Code:

```bash
curl -X POST "http://127.0.0.1:8080/instance/create" \
  -H "Content-Type: application/json" \
  -H "apikey: troque_por_uma_chave_global_longa" \
  -d '{
    "instanceName": "atendimentodemo",
    "token": "DemoTokenTrocar123",
    "qrcode": true,
    "integration": "WHATSAPP-BAILEYS",
    "webhook": "http://backend:3000/api/hook",
    "webhookByEvents": false,
    "events": ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE"]
  }'
```

Troque os valores do pedido pelos mesmos valores colocados em `AUTHENTICATION_API_KEY`, `INSTANCE_NAME` e `EVOLUTION_API_KEY`. O endereço `http://backend:3000/api/hook` só funciona na rede Docker e pressupõe que o backend já esteja iniciado (seção 7). Se ainda não iniciou o backend, suba-o antes desta chamada ou remova temporariamente os campos `webhook`, `webhookByEvents` e `events`; a Evolution pode retornar o QR Code imediatamente. Se não vier, solicite a conexão:

```bash
curl "http://127.0.0.1:8080/instance/connect/atendimentodemo" \
  -H "apikey: troque_por_uma_chave_global_longa"
```

Abra o QR Code retornado (campo `base64`/`code`, conforme a resposta da versão instalada) e leia no WhatsApp do telefone: **Dispositivos conectados → Conectar dispositivo**. Consulte o estado da conexão:

```bash
curl "http://127.0.0.1:8080/instance/connectionState/atendimentodemo" \
  -H "apikey: troque_por_uma_chave_global_longa"
```

Proteja as chaves: não cole respostas com QR Code ou tokens em tickets públicos. Depois que a instância estiver conectada, o backend usa `EVOLUTION_API_KEY` para as chamadas de envio.

## 7. Subir o backend

O segundo Compose usa uma rede externa `app-network`, criada pelo Compose principal. Suba o backend:

```bash
docker compose -f docker-compose.dev.yml up -d --build
```

Verifique os serviços e teste a rota de health check:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml ps
curl http://127.0.0.1:3000/api/check
```

O health check atual retorna a hora do servidor; ele não executa uma consulta de teste ao banco. A rota de webhook registrada é `POST /api/hook`. Por enquanto, ela registra o payload nos logs, responde com `received: true` e não persiste mensagens. A rota `POST /api/messages` solicita envio de texto pela Evolution.

Para chamar a rota de envio, use o formato aceito pelo schema do projeto. Exemplo:

```bash
curl -X POST http://127.0.0.1:3000/api/messages \
  -H 'Content-Type: application/json' \
  -d '{"number":"5511999999999","text":"Mensagem de teste"}'
```

## 8. Ver logs e administrar

Logs em tempo real:

```bash
docker compose -f docker-compose.yml logs -f evolution-api postgres redis
docker compose -f docker-compose.dev.yml logs -f backend
```

Últimas 200 linhas, sem seguir continuamente:

```bash
docker compose -f docker-compose.yml logs --tail=200
docker compose -f docker-compose.dev.yml logs --tail=200 backend
```

Reiniciar um serviço:

```bash
docker compose -f docker-compose.yml restart evolution-api
docker compose -f docker-compose.dev.yml restart backend
```

Parar os serviços, preservando os dados nos volumes:

```bash
docker compose -f docker-compose.dev.yml down
docker compose -f docker-compose.yml down
```

Subir novamente após uma alteração no código:

```bash
docker compose -f docker-compose.dev.yml up -d --build
```

Não use `down -v` para uma parada normal: essa opção remove volumes e apaga os dados persistidos dos bancos e instâncias.

## 9. Execução do backend sem Docker (desenvolvimento)

Com NVM/Node 24 instalado e a infraestrutura iniciada pelo Compose principal, ajuste no `.env` os hosts de conexão para `127.0.0.1`, instale dependências e rode o modo watch:

```bash
npm ci
npm run dev
```

Esse terminal exibe os logs do Fastify. Para voltar à execução conteinerizada, pare o processo com `Ctrl+C` e rode os comandos da seção 7.

## Referências

- [Instalação do Docker Engine no Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
- [Projeto NVM](https://github.com/nvm-sh/nvm)
- [Criar instância na Evolution API](https://github.com/evolution-foundation/evolution-docs/blob/main/docs/03-Instance%20contoller/00-create-instance.md)
- [Conectar uma instância e obter QR Code](https://github.com/evolution-foundation/evolution-docs)
