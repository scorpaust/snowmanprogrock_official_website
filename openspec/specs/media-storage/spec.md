# media-storage Specification

## Purpose

Permite à equipa enviar fotos, vídeos e outros ficheiros e entrega-os aos visitantes com rapidez e com a proteção certa.

## Requirements

### Requirement: Ficheiros antigos conservados
O sistema SHALL servir os 31 ficheiros referidos na base de dados nos mesmos endereços `/objects/uploads/<id>`, exceto os que sejam ficheiros pagos.

#### Scenario: Foto antiga
- **WHEN** um visitante abre uma foto importada
- **THEN** recebe a foto com o tipo de ficheiro correto

#### Scenario: Ficheiro em falta
- **WHEN** a verificação da importação não encontra um dos 31 ficheiros
- **THEN** termina com erro e indica o ficheiro e o registo afetado

### Requirement: Envio de ficheiros
O sistema SHALL aceitar da equipa imagens até 20 MB, vídeos até 200 MB e ficheiros digitais até 500 MB, e mostrar o progresso.

#### Scenario: Vídeo de 50 MB
- **WHEN** a equipa envia um vídeo de 50 MB
- **THEN** o envio termina e o vídeo toca na galeria

#### Scenario: Tipo proibido
- **WHEN** alguém envia HTML ou SVG como imagem
- **THEN** o envio é recusado

#### Scenario: Envio interrompido
- **WHEN** o envio falha a meio
- **THEN** o ficheiro não fica disponível e a equipa pode tentar de novo

### Requirement: Imagem de perfil
O sistema SHALL aceitar de um cliente apenas imagens até 5 MB para o seu próprio perfil.

#### Scenario: Cliente envia vídeo
- **WHEN** um cliente envia um vídeo
- **THEN** o envio é recusado

### Requirement: Imagens à medida
O sistema SHALL entregar imagens de conteúdo no tamanho e formato adequados ao ecrã.

#### Scenario: Telemóvel
- **WHEN** a galeria abre num telemóvel
- **THEN** nenhuma miniatura descarrega a foto original

### Requirement: Vídeos com avanço
O sistema SHALL permitir ver e avançar vídeos sem descarregar primeiro o ficheiro todo.

#### Scenario: Avançar
- **WHEN** um visitante avança para o meio de um vídeo
- **THEN** o vídeo continua a partir desse ponto

### Requirement: Vídeos preparados para a web
O sistema SHALL comprimir no envio os vídeos acima de 5,5 Mbit/s ou maiores do que 1080p, e guardar todos os vídeos com o índice no início do ficheiro. Se o browser não conseguir, envia o original e avisa quem envia.

#### Scenario: Vídeo pesado
- **WHEN** a equipa envia um vídeo de 1080p a 17 Mbit/s
- **THEN** o ficheiro guardado tem cerca de 4,5 Mbit/s e abre sem esperar pelo fim do ficheiro

#### Scenario: Miniatura
- **WHEN** a equipa envia um vídeo sem miniatura
- **THEN** o painel cria uma imagem a partir do vídeo e a galeria mostra-a
