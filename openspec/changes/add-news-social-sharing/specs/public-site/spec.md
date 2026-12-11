# Spec Delta

## MODIFIED Requirements

### Requirement: Pesquisa e partilha
O sistema SHALL dar a cada página pública um título, uma descrição e um endereço principal, e SHALL publicar mapa do site e robots.

#### Scenario: Partilha de notícia
- **WHEN** uma rede social lê o endereço de uma notícia sem correr JavaScript
- **THEN** recebe o título e a imagem dessa notícia

#### Scenario: Pré-visualização preparada para as redes
- **WHEN** uma rede social lê o endereço de uma notícia que tem textos de partilha
- **THEN** recebe como título e descrição o título e o resumo preparados para as redes, e a imagem de partilha da notícia em 1200×630

#### Scenario: Notícia só com vídeo
- **WHEN** uma rede social lê o endereço de uma notícia sem fotos e com um vídeo do YouTube
- **THEN** recebe como imagem a miniatura desse vídeo em 1200×630

#### Scenario: Idioma do endereço partilhado
- **WHEN** uma rede social lê o endereço de uma notícia partilhado em espanhol, que usa o mesmo caminho `/noticias` do português
- **THEN** a pré-visualização vem em espanhol, e o endereço principal da página não muda

#### Scenario: Página inexistente
- **WHEN** um endereço não existe
- **THEN** recebe uma página 404 traduzida com estado HTTP 404
