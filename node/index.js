const { readFileSync } = require('node:fs');
const http = require('node:http');
const { randomInt } = require('node:crypto');
const mysql = require('mysql2/promise');

const db = mysql.createPool({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // O MySQL gera uma CA local. O volume de leitura só compartilha esse certificado.
  ssl: {
    ca: readFileSync(process.env.DB_CA || '/certs/ca.pem'),
    verifyIdentity: false
  },
  connectionLimit: 10,
  charset: 'utf8mb4'
});

const nomes = ['Wescley', 'Luiz', 'Ana', 'André', 'João', 'Vitória', 'Marina', 'José'];

function escaparHtml(texto) {
  return texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function pagina(pessoas) {
  const itens = pessoas.map(({ name }) => `      <li>${escaparHtml(name)}</li>`).join('\n');
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Full Cycle Rocks!</title>
  <style>
    body { margin: 0; font: 1rem/1.5 system-ui, sans-serif; background: #141719; color: #fafafa; }
    main { max-width: 36rem; margin: 8vh auto; padding: 0 1.5rem; }
    h1 { color: #ffcb48; font-size: clamp(2rem, 7vw, 3.25rem); margin-bottom: .4rem; }
    p { color: #c5ced3; margin-top: 0; }
    ul { padding: 1rem 2.5rem; border-radius: .75rem; background: #22282b; }
    li { padding: .45rem 0; }
    li::marker { color: #ffcb48; }
  </style>
</head>
<body>
  <main>
    <h1>Full Cycle Rocks!</h1>
    <p>A cada atualização, um novo registro entra na lista.</p>
    <h2>Pessoas cadastradas (${pessoas.length})</h2>
    <ul>
${itens}
    </ul>
  </main>
</body>
</html>`;
}

async function atender(req, res) {
  const caminho = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  try {
    // As verificações automáticas não devem gerar cadastros.
    if (caminho === '/health') {
      await db.query('SELECT 1');
      res.writeHead(200).end('OK');
      return;
    }
    if (caminho === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    if (caminho !== '/') {
      res.writeHead(404).end();
      return;
    }
    if (req.method !== 'GET') {
      res.writeHead(405, { Allow: 'GET' }).end();
      return;
    }

    const nome = nomes[randomInt(nomes.length)];
    await db.execute('INSERT INTO people (name) VALUES (?)', [nome]);
    const [pessoas] = await db.query('SELECT name FROM people ORDER BY id');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(pagina(pessoas));
  } catch (erro) {
    console.error('Falha ao atender a requisição:', erro.message);
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Serviço temporariamente indisponível.');
  }
}

async function iniciar() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS people (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL
    ) CHARACTER SET utf8mb4
  `);
  http.createServer(atender).listen(3000, '0.0.0.0', () => {
    console.log('Aplicação pronta na porta 3000.');
  });
}

iniciar().catch(async (erro) => {
  console.error('Falha ao preparar a tabela people:', erro.message);
  await db.end();
  process.exitCode = 1;
});
