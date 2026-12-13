# Revisão de figuras e quadros — 13 de dezembro de 2026

Arquivo principal: [artigo Word](../artigo/Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx). Versão de conferência: [PDF](../artigo/Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.pdf).

## Alterações solicitadas

As nove fotografias e capturas fornecidas foram incorporadas ao Word. O menu enviado sem um arquivo de imagem foi reproduzido textualmente a partir do `INICIAR.cmd` indicado pelo usuário, com essa origem identificada na legenda. Não é apresentado como uma nova captura de execução.

| Figura | Local | Conteúdo |
| --- | --- | --- |
| 1 | 3.3 Ambiente e ferramentas | Reprodução textual do menu INICIAR.cmd |
| 2 | 4.1.6 Interfaces | Painel: vacância, vaga sem leitura e vaga livre |
| 3 | 4.1.6 Interfaces | Entrada, ticket, QR e câmera/OCR em A-01 |
| 4 | 4.1.6 Interfaces | Acompanhamento do ticket e expiração, em dois painéis |
| 5 | 4.2 Protótipo físico | Duas fotografias dos três conjuntos e das sondas |
| 6 | 4.2 Protótipo físico | Fotografia da operação no computador |
| 7 | 4.2 Protótipo físico | Diagnóstico de A-01, A-02 e A-03 |
| 8 | 4.2 Protótipo físico | Dois extratos de mensagens MQTT da mesma captura |

As figuras possuem legenda, fonte e chamada no texto. Foram utilizados recortes não destrutivos nos objetos do Word para destacar interfaces e mensagens; os pixels dos nove arquivos originais foram preservados, sem recompressão ou retoque. As cópias estão em [imagens](../artigo/imagens). O Markdown referencia os arquivos originais completos; os recortes de apresentação são próprios do Word e do PDF.

O Quadro 1 foi reorganizado com um trabalho por linha, mantendo cinco colunas para legibilidade. Contém Castro et al., Nascimento Junior et al., Coelho et al., Geng e Cassandras, Shoup, Park Assist M5/TKH Security e este projeto. Shoup é identificado como fundamentação analítica do problema, sem atribuir a ele funcionalidades de um sistema embarcado. A comparação comercial permanece documental.

Os requisitos foram separados em dois quadros: Quadro 2, com RF01–RF11, e Quadro 3, com RNF01–RNF07. Os quadros seguintes e suas referências foram renumerados de 4 a 8. Os textos dos dezoito requisitos foram preservados.

## Coerência das evidências

As capturas do OCR mostram o ponto A-01. O texto foi atualizado para descrever uma webcam associada a um ponto configurável, em vez de afirmar que ela é fixa em A-02. A figura de entrada mostra leitura em A-01 e ticket atribuído a A-03; essa diferença foi explicitada, sem apresentar o registro como comprovação do estacionamento identificado em A-03 ou da realocação física completa. A captura seguinte documenta a expiração do ticket.

A indisponibilidade de A-02 continua descrita como caso demonstrativo aproveitado da falha de conexão observada. As fotografias de três conjuntos montados não foram utilizadas para afirmar comunicação válida simultânea dos três nós. A explicação de que leitura inválida não autoriza nova oferta foi mantida.

As mensagens de telemetria foram contextualizadas: o estado publicado é filtrado por leituras concordantes, enquanto a distância pode ser a amostra mais recente durante uma transição. As capturas não são apresentadas como aferição de acurácia ou segurança elétrica.

## Verificação e preservação

- Documento aberto no Microsoft Word sem solicitação de reparo.
- Exportação para PDF e conferência visual de todas as páginas por visão geral, com inspeção ampliada das figuras e dos quadros alterados.
- Versão final: 32 páginas, onze tabelas/quadros, oito figuras numeradas e onze objetos de imagem (algumas figuras possuem dois painéis).
- Capa, autoria, fontes, margens, estilos, cabeçalhos, rodapés e propriedades de seção do arquivo-base conservados.
- Dentro do DOCX, foram alterados apenas o texto principal, suas relações de imagens e os tipos de conteúdo, além da inclusão dos dez arquivos de mídia (nove originais e a reprodução do menu).
- Backup anterior, PDF de conferência, imagens de inspeção e manifesto de integridade preservados na pasta local de auditoria `SmartParkingRevisao/artigo-imagens-20261213`.
- Nenhuma regra do software, configuração de hardware, serviço ativo ou dado operacional foi alterado nesta revisão.

O arquivo-base desta revisão já continha datas históricas em outubro; elas não foram substituídas pela data desta edição. As novas imagens são identificadas como acervo de 2026, e suas datas visíveis permanecem nas próprias capturas.
