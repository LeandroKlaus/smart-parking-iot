# Revisão do artigo para a banca — 12 de dezembro de 2026

Documento principal: [Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx](../artigo/Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx).

## Conteúdo atualizado

- Retirada integral da metodologia anteriormente utilizada, de sua sigla e da referência correspondente. A metodologia agora descreve pesquisa aplicada, exploratória e descritiva, desenvolvimento por prototipação incremental e verificação funcional por cenários, com apoio em Sommerville.
- Arquitetura explicitada: cliente-servidor em quatro camadas lógicas, backend NestJS em instância única, integração orientada a eventos, MQTT/Aedes, HTTP, Socket.IO, frontend Next.js/React e banco SQLite. Não se atribuem microsserviços à implementação.
- Requisitos organizados no Quadro 2: onze funcionais e sete não funcionais. Quadros seguintes e suas referências no texto foram renumerados.
- Trabalhos relacionados ampliados com Geng e Cassandras, Shoup e o produto comercial Park Assist M5, da TKH Security. A comparação distingue descrição documental de experimento comparativo e não reivindica novidade universal sobre reservas.
- Problema de procura e competição por vagas fundamentado em literatura técnica internacional. Estatísticas contextuais que não eram necessárias ao argumento foram retiradas, junto de referências que deixaram de ser utilizadas.
- Bancada descrita como efetivamente montada, com operação observada de A-01 e A-03 e uso da indisponibilidade de A-02 como caso demonstrativo de falha de nó.
- Resposta à falha explicitada: ausência de eco é erro; leitura inválida, desconexão ou telemetria vencida excluem a vaga de novas ofertas. Cadastro, histórico e vínculos são preservados. A indisponibilidade não é interpretada como vaga livre.
- Atualizações recentes de interface documentadas: leitura medida e estado de domínio separados, contagens, telemetria e registros por Socket.IO, recuperação após reconexão e temas claro/escuro.
- Persistência, prazos, identidade, reserva, realocação, FIFO, QR e token descritos de acordo com os contratos implementados.
- Tabela 2 e conclusão mostram a origem dos nove cenários e das 141 asserções, distinguindo preparação, regras e limpeza final.
- Ameaças à validade interna, externa, de construto e das conclusões, além de viabilidade elétrica, mecânica, operacional e segurança, reunidas na seção 4.6.
- Uso seguro do acompanhamento definido: consulta antes de dirigir ou após estacionar em local seguro e permitido, ticket imprimível, passageiro ou apoio do operador. O aplicativo não implementa detecção de movimento, bloqueio de celular ou navegação por rota. A classificação do art. 252 do CTB foi tratada com precisão, sem chamar automaticamente a conduta de crime.
- Declaração de uso de ChatGPT/Codex na seção 4.7, distinguindo assistência à redação/código do componente EasyOCR. Não se atribuem autoria à ferramenta ou medições físicas inexistentes.
- Resumo, Abstract, Resumen, discussão e conclusão sincronizados. Revisão linguística de português e dos resumos, títulos e referências cruzadas.

## Caso demonstrativo A-02

A falha de conexão observada foi aproveitada para representar um nó indisponível. O sistema mostrou ausência de leitura válida e não ofertou A-02, mantendo A-01 e A-03 disponíveis conforme suas próprias leituras. O texto não atribui defeito físico comprovado ao sensor/ESP32 nem afirma que a falha original foi induzida deliberadamente. A observação não substitui ensaio de operação válida simultânea dos três nós ou do conflito físico com OCR em A-02.

## Limitação elétrica confirmada pelos autores

Foi informado que o pino de alimentação do AJ-SR04M está no barramento positivo da protoboard e que não foram realizadas medições. Isso não identifica a tensão do barramento ou o nível do ECHO. A montagem sem resistores e a alimentação por USB foram registradas como características observadas; não foi publicada uma garantia de ECHO limitado a 3,3 V. A compatibilidade elétrica da ligação direta permanece sem caracterização instrumental, com referência ao datasheet da Espressif.

## Origem das 141 asserções

Script: [verificar-integracao.mjs](../../testes/verificar-integracao.mjs). As mudanças no script acrescentam somente o detalhamento da contagem por cenário e limpeza; não alteram as entradas ou os critérios das asserções.

| Cenário | Asserções, incluindo o reset inicial |
| --- | ---: |
| Alocação ordinal e idempotência | 9 |
| Validação HTTP | 8 |
| Reserva e falso positivo | 14 |
| Placa anterior ao sensor e Socket.IO | 13 |
| Placa durante a confirmação | 9 |
| Placa posterior à ocupação | 12 |
| Saída, vacância e reoferta | 12 |
| Lotação e FIFO | 53 |
| MQTT e payloads | 10 |
| Subtotal dos nove cenários | 140 |
| Limpeza final, fora dos cenários | 1 |
| Total | 141 |

Uma verificação é somada por status HTTP conferido; comparações de estado, vínculos e eventos também incrementam a contagem. O cenário de lotação inclui 36 emissões. Portanto, 141 asserções não significam 141 cenários, veículos ou medições físicas independentes.

Relatório estruturado: [regressao-integracao.json](evidencias-artigo-2026-12-12/regressao-integracao.json). O horário ISO do script está em UTC; a execução ocorreu na noite de 12 de dezembro, no fuso America/Manaus.

## Verificações executadas nesta revisão

| Suíte | Resultado |
| --- | --- |
| verificar-integracao.mjs | 9 cenários, 141 asserções aprovadas |
| verificar-demo.mjs | Fluxo, interrupção e reset aprovados |
| verificar-hardware.mjs | 46 asserções aprovadas |
| verificar-reserva-acesso.mjs | 33 verificações aprovadas |
| ticket-qr-alertas.mjs | 15 verificações aprovadas |
| verificar-tempo-real-browser.mjs | 16 verificações aprovadas |

As cinco suítes com contagem explícita somam 251 verificações. Não se soma a execução sem contador do roteiro como se fosse outra quantidade de asserções. Os testes utilizaram bancos e portas isolados, sem criar tickets na bancada operacional.

## Preservação e conferência do documento

O arquivo de referência foi preservado como backup no diretório local de auditoria. Somente `word/document.xml` foi alterado dentro do DOCX; estilos, temas, imagens, cabeçalhos, rodapés e propriedades de seção foram conservados. Capa, nomes e dados de autoria foram mantidos.

A inclusão do quadro de requisitos e a ampliação do conteúdo alteram naturalmente a paginação: a versão revisada tem **24 páginas e dez tabelas**, contando quadros e tabelas. A versão anterior tinha 21 páginas e nove tabelas. O documento foi aberto no Word sem reparo, exportado para PDF e conferido visualmente, incluindo capa, quadro de requisitos, tabela de cenários e visão geral das páginas. A largura das colunas do modelo foi mantida; as descrições da tabela de testes ocupam sua coluna mais larga.

O espelho [MONOGRAFIA.md](../artigo/MONOGRAFIA.md) contém o mesmo texto do Word. Um PDF de conferência acompanha o documento na pasta do artigo. A conferência técnica não substitui a aprovação dos autores nem a revisão das exigências editoriais da revista para submissão.
