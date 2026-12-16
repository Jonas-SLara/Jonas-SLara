## Comandos para criação inicial das dependencias

1. npm init -y
2. pnpm install mongodb
3. pnpm install -D typescript tsx @types/node
4. pnpm install zod
5. pnpm install -D migrate-mongo
6. npx migrate-mongo init


# Capacitação: MongoDB local com Node.js

Nesta etapa vamos trabalhar com os documentos reais de [clientes.json](docs/clientes.json) e [pedidos.json](docs/pedidos.json): subir o MongoDB em Docker, executar uma migration que carrega esses arquivos, confirmar a conexão e fazer uma consulta simples. Não usaremos Zod, endpoints ou CRUD completo.

> `produtos.json`, `promocoes.json` e `entregadores.json` estão vazios; por isso não entram na carga inicial.

## Pré-requisitos

Instale uma versão LTS do Node.js, Docker e MongoDB Compass pelos sites oficiais:

- [Node.js](https://nodejs.org/en/download)
- [Docker Engine](https://docs.docker.com/engine/install/) (Linux) ou [Docker Desktop](https://www.docker.com/products/docker-desktop/) (macOS/Windows)
- [MongoDB Compass](https://www.mongodb.com/try/download/compass)

Confirme as instalações:

```bash
node --version
npm --version
docker --version
docker compose version
```

As migrations e a conexão já estão prontas. Portanto, não é necessário executar `migrate-mongo init`, `migrate-mongo create` nem algum comando para “criar a conexão”.

## Ambiente e Docker

Crie o arquivo local de ambiente:

```bash
cp .env.example .env
```

Ele define a única configuração de acesso usada pela aplicação, teste e migration:

```dotenv
MONGODB_URI=mongodb://localhost:27017/loja
```

O [docker-compose.yml](docker-compose.yml) inicia MongoDB em `localhost:27017`, mantém os dados em um volume e possui healthcheck. Instale as dependências e suba o banco:

```bash
npm install
npm run docker:up
docker compose ps
```

Para desligar o container sem apagar o volume, execute `npm run docker:down`.

## Migration e carga dos JSONs

Scripts disponíveis:

| Script | Finalidade |
| --- | --- |
| `npm run migration:up` | Cria estrutura e carrega os JSONs. |
| `npm run migration:status` | Exibe migrations pendentes/aplicadas. |
| `npm run migration:down` | Reverte a carga inicial. |
| `npm run test:connection` | Testa a conexão real. |
| `npm run dev` | Executa a consulta simples. |

Comandos para gerenciar as migrations

1. npx migrate-mongo create nome 	Criar uma migration
2. npx migrate-mongo up 	Executar migrations pendentes
3. npx migrate-mongo down 	Reverter a última migration aplicada
4. npx migrate-mongo status 	Consultar o estado das migrations

## Conexão e teste

[src/database/connection.ts](src/database/connection.ts) lê `MONGODB_URI`, cria um único `MongoClient` sob demanda e reutiliza o mesmo banco em chamadas posteriores. O driver oficial administra o pool; não é criada uma conexão por consulta. Quando conectada, a aplicação registra:

```text
MongoDB conectado com sucesso.
```

O arquivo [tests/connection.test.ts](tests/connection.test.ts) executa `ping` e exige `ok: 1`:

```bash
npm run test:connection
vitest run tests/connection.test.ts
```

Apesar de muitas vezes ser chamado de teste unitário, ele é tecnicamente um teste de integração: confirma que variável de ambiente, driver, rede e MongoDB local funcionam juntos. A saída esperada contém:

```text
✓ tests/connection.test.ts (1 test)
```

## Consulta simples

Há somente uma função de leitura em [src/services/pedidos.service.ts](src/services/pedidos.service.ts): ela procura pedidos `EM_ENTREGA` e projeta `codigo`, `status`, cidade de entrega e total. Não há Zod, criação/alteração/exclusão nem endpoint HTTP.

Depois da migration, execute:

```bash
npm run dev
```

O arquivo [src/index.ts](src/index.ts) imprime o resultado e fecha a conexão ao final.

## MongoDB Compass

No Compass, use **New Connection** com:

```text
mongodb://localhost:27017/loja
```

Abra a base `loja`. As collections de negócio são `clientes` e `pedidos`; `changelog` controla as migrations. Os exercícios a seguir podem ser colados inteiros no **Mongosh Playground** do Compass. Nas telas **Documents**, use apenas o filtro e a projeção nos campos correspondentes.

## Exercícios de consulta

1. Liste somente nome e contatos de todos os clientes.

```javascript
db.clientes.find({}, { _id: 0, nome: 1, contatos: 1 })
```

2. Encontre clientes com algum endereço em Santa Maria, projetando nome e endereços.

```javascript
db.clientes.find(
  { enderecos: { $elemMatch: { cidade: "Santa Maria" } } },
  { _id: 0, nome: 1, enderecos: 1 }
)
```

3. Liste pedidos em entrega com código, cidade e total.

```javascript
db.pedidos.find(
  { status: "EM_ENTREGA" },
  { _id: 0, codigo: 1, status: 1, "endereco_entrega.cidade": 1, "valores.total": 1 }
)
```

4. Busque pedidos que contenham `Teclado mecânico`, usando uma propriedade dentro do array `itens`.

```javascript
db.pedidos.find(
  { "itens.nome": "Teclado mecânico" },
  { _id: 0, codigo: 1, itens: 1 }
)
```

5. Use agregação para separar itens, calcular o subtotal de cada um e agrupar o total por produto.

```javascript
db.pedidos.aggregate([
  { $unwind: "$itens" },
  {
    $project: {
      _id: 0,
      produto: "$itens.nome",
      quantidade: "$itens.quantidade",
      subtotal_item: { $multiply: ["$itens.valor_unitario", "$itens.quantidade"] }
    }
  },
  {
    $group: {
      _id: "$produto",
      quantidade_total: { $sum: "$quantidade" },
      faturamento_bruto: { $sum: "$subtotal_item" }
    }
  },
  { $project: { _id: 0, produto: "$_id", quantidade_total: 1, faturamento_bruto: 1 } }
])
```

## Referências

- [Driver oficial MongoDB para Node.js](https://www.mongodb.com/docs/drivers/node/current/)
- [Documentação do MongoDB Compass](https://www.mongodb.com/docs/compass/current/)
- [Referência do Docker Compose](https://docs.docker.com/compose/)
- [migrate-mongo](https://github.com/seppevs/migrate-mongo)
