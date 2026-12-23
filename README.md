# Nginx como proxy reverso com Node.js e MySQL

Desafio de Docker da Full Cycle. Cada acesso a `GET /` insere um nome na tabela
`people` e devolve uma página HTML com o título **Full Cycle Rocks!** e todos
os nomes em ordem de cadastro. Os nomes são sorteados e podem se repetir.

## Como executar

Com o Docker Engine e o Docker Compose v2 ou o Docker Desktop em execução,
deixe a porta 8080 livre e abra um terminal na pasta que contém
`docker-compose.yml`. Execute apenas o comando abaixo.

```sh
docker compose up
```

A primeira execução baixa as imagens, instala as dependências na imagem
Node.js e inicializa o MySQL. Aguarde o Nginx iniciar e abra
[http://localhost:8080](http://localhost:8080). Atualize a página duas vezes.
Em um banco novo, a lista passa de um para dois e depois três registros.

## Como a requisição percorre os serviços

1. O **Nginx** recebe a chamada na porta 8080 do computador, mapeada para a
   porta 80 do contêiner. A diretiva `proxy_pass` encaminha a requisição
   para `http://node:3000` na rede interna do Compose.
2. O **Node.js** usa o serviço `db` como endereço do MySQL. Ele cria a tabela
   `people` se necessário, insere o nome com uma consulta parametrizada e
   lê a lista com `SELECT name FROM people ORDER BY id`.
3. O **MySQL** guarda os registros no volume `mysql_data`. O Node.js monta
   o HTML e o Nginx entrega a resposta ao navegador.

Apenas o Nginx publica uma porta no computador. Dentro de cada contêiner,
`localhost` identifica o próprio contêiner. Por isso, a comunicação entre
os serviços usa os nomes `node` e `db`.

## Volumes e inicialização

| Montagem | Finalidade |
| --- | --- |
| `./node:/app` | Mapeia o código local para o ambiente de desenvolvimento. |
| `/app/node_modules` | Mantém as dependências instaladas na imagem separadas das do computador. |
| `mysql_data:/var/lib/mysql` | Preserva os cadastros após parar e recriar os contêineres. |
| `mysql_ca:/certs` | Compartilha o certificado público da CA do MySQL com o Node.js em modo de leitura. |

O Compose aguarda uma consulta bem-sucedida ao MySQL e a cópia do
certificado antes de iniciar o Node.js. O Nginx aguarda o Node.js responder
em `/health`. Essa rota consulta o banco sem inserir nomes. A solicitação de
`/favicon.ico` também não altera a lista.

As credenciais de exemplo são exclusivas do laboratório. A conexão usa a CA
gerada pelo MySQL local. A verificação do nome do host está desativada porque
o certificado automático não foi emitido para o nome de serviço `db`.

## Verificações opcionais

Em outro terminal, na mesma pasta, confira os serviços e os logs.

```sh
docker compose ps
docker compose logs --tail=30 db node nginx
```

Confira diretamente no banco os nomes exibidos na página.

```sh
docker compose exec db mysql -u app -p fullcycle -e "SELECT id, name FROM people ORDER BY id;"
```

Digite `app_dev` quando solicitado. Para testar a persistência, anote o total
de nomes, pare o projeto com `docker compose down` e execute novamente
`docker compose up`. O próximo acesso deve mostrar os nomes anteriores e
mais um registro.

Se editar `node/index.js`, execute `docker compose restart node` para
recarregar o processo. Se alterar as dependências e o arquivo de lock,
use `docker compose up --build --renew-anon-volumes` para atualizar a imagem
e o volume anônimo de dependências.
