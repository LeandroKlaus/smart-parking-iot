import { Html, Head, Main, NextScript } from 'next/document';

// Aplicar antes de pintar a pagina evita um clarão escuro ao restaurar o tema claro.
const initialTheme = `(function(){var theme='dark';try{if(localStorage.getItem('smartparking-theme')==='light')theme='light';}catch(e){}document.documentElement.dataset.theme=theme;})();`;

export default function Document() {
  return <Html lang="pt-BR">
    <Head><script dangerouslySetInnerHTML={{ __html: initialTheme }} /></Head>
    <body><Main /><NextScript /></body>
  </Html>;
}
