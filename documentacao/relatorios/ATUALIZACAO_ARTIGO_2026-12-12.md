# Atualização técnica do artigo — 12 de dezembro de 2026

Arquivo: `documentacao/artigo/Artigo_Lumen_et_Virtus_Alocacao_Vagas_IoT.docx`.

Atualizados os resumos em português, inglês e espanhol, os requisitos, a descrição das regras, as interfaces, as tabelas pertinentes, os resultados computacionais, as limitações, a conclusão e a referência do sensor.

## Conteúdo alinhado

- AJ-SR04M identificado, com revisão/modo e caracterização física tratados separadamente da identificação do modelo.
- Reserva de 120 s desde a emissão, sem renovação por releitura, realocação, fila ou reinício.
- Confirmação iniciada dentro do prazo pode concluir sua janela; sem estacionamento identificado, o ticket expira sem inventar disponibilidade física.
- Presença e placa necessárias para confirmar o primeiro estacionamento do titular no modo físico.
- QR individual com código e token; acompanhamento restrito ao próprio ticket por HTTP e Socket.IO.
- Operação local com sessão/chave, impressão pelo navegador, avisos, som ativado pelo usuário, contagem e duração congelada no encerramento.
- SQLite preserva prazos e tokens; a persistência não substitui leituras atuais dos sensores.
- Suítes de software com 141, 46, 32 e 15 verificações, totalizando 234, e testes de navegador, sem atribuir desempenho físico ou acurácia de OCR a essas execuções.
- Leitor com ponto fixo, regiões e multicâmera; uma câmera fixa em A-02 não identifica as demais vagas.

## Preservação do Word

Foi modificada somente a parte `word/document.xml`. As demais partes do arquivo, incluindo estilos, configurações, cabeçalhos, rodapés, imagens e relacionamentos, permaneceram idênticas ao original desta revisão.

Foram mantidos 376 elementos de parágrafo no XML, nove tabelas e as propriedades dos parágrafos, runs, seções e tabelas. Ajustes `xml:space` nos trechos editados preservam os espaços entre palavras quando o Word carrega o documento. Autoria e títulos foram mantidos.

O Word abriu o resultado sem reparo. O texto dos parágrafos longos foi comparado com o texto lido pelo Word. A nova redação recalculou a paginação de 22 para 21 páginas; não foram alterados fontes, margens ou espaçamentos para controlar artificialmente esse número.

`MONOGRAFIA.md` foi sincronizado com o artigo e preserva nove tabelas em Markdown. `REFERENCIAS.md` recebeu a identificação e o manual AJ-SR04M.

Backup e verificações:

```text
C:\Users\lekla\AppData\Local\SmartParkingRevisao\artigo-20261212\
Artigo_ANTES_2026-12-12.docx
MONOGRAFIA_ANTES.md
validacao.json
word-validacao.json
```

Esta atualização é técnica, baseada na implementação e nos testes computacionais conferidos. Não declara validação física integrada nem garante aprovação editorial pela revista. Os slides não foram alterados nesta tarefa.

## Instalação solicitada

O passo a passo específico desta máquina está em [INSTALAR_PYTHON_ESP32_NESTE_PC.md](../guias/INSTALAR_PYTHON_ESP32_NESTE_PC.md). A assinatura digital do instalador Python incluído e os hashes dos modelos OCR compactados foram conferidos. O guia orienta a instalação; essas ferramentas não foram instaladas nem placas foram gravadas durante a atualização do artigo.
