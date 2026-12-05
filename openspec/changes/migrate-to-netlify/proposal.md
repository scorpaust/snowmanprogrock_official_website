# Proposal

## Why

O site da banda só funciona no Replit, cuja subscrição vai acabar, e `www.snowmanprogrock.com` já responde 404. O código também tem erros graves: cobra 100 vezes o preço e permite criar encomendas "pagas" sem pagar.

## What Changes

**Mudar de casa**
- O site, a API e os ficheiros passam para o Netlify. A base de dados passa para a Neon.
- Os 31 ficheiros enviados pelo site são descarregados do Replit. O SQL só guarda os seus endereços.
- **BREAKING**: o site deixa de correr no Replit.
- **BREAKING**: as sessões antigas e a palavra-passe de administrador antiga deixam de funcionar. Essa palavra-passe está escrita no código.

**Corrigir erros**
- Dinheiro: preço, quantidades, stock, portes e estado do pagamento.
- Segurança: encomendas, comentários e ficheiros pagos hoje estão demasiado abertos. O painel também envia palavras-passe cifradas ao browser.
- Dados: o arranque do servidor pode hoje apagar conteúdo. Deixa de o fazer.
- **BREAKING**: saem as rotas públicas que criam encomendas, artigos de encomenda e pagamentos soltos.

**Melhorar o site**
- Visual mais cuidado, mais rápido e fácil de usar no telemóvel, mantendo o preto e o roxo da banda.
- Estados claros de carregamento, erro e "sem conteúdo".
- Consentimento antes do Google Analytics, YouTube e Spotify. Páginas de privacidade e de condições de venda.

**Ligar o domínio**
- `www.snowmanprogrock.com` passa a apontar para o Netlify, sem mexer no email do domínio.

## Capabilities

### New Capabilities
- `site-hosting`: publicação do site, pré-visualizações, domínio e HTTPS.
- `content-data`: base de dados, importação e proteção do conteúdo.
- `media-storage`: envio, guarda e entrega de fotos, vídeos e outros ficheiros.
- `access-control`: entrada e permissões da equipa e dos clientes.
- `online-store`: catálogo, carrinho, encomendas, portes e pagamentos.
- `digital-downloads`: entrega protegida da música comprada.
- `visitor-messages`: formulário de contacto e comentários.
- `public-site`: aspeto, idiomas, acessibilidade, velocidade, pesquisa e privacidade.

### Modified Capabilities

Nenhuma. O projeto ainda não tem specs.

## Impact

- **Servidor**: `server/` passa a correr como função do Netlify. O ficheiro `server/storage.ts` perde os dados de arranque e o modo em memória, que não é usado.
- **Cliente**: todas as páginas públicas. No painel, envio de ficheiros, encomendas e contactos.
- **Dados**: migrações SQL e importação de `backup_base_dados.sql`. Este ficheiro tem dados pessoais e fica fora do Git.
- **Dependências**: saem os pacotes do Replit e o armazenamento Google. O `package-lock.json` tem 31 endereços que só existem dentro do Replit, por isso `npm ci` falha noutros computadores.
- **Serviços**: Netlify (plano grátis antigo), Neon, Stripe (novo webhook) e DNS (hoje em `registrar-servers.com`).
- **Fora desta mudança**: envio automático de emails e recuperação de palavra-passe por email. O site atual também não os tem.
