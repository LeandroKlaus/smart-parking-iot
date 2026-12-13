import type { AppProps } from 'next/app';
import ThemeToggle from '../components/ThemeToggle';
import '../styles/globals.css';

export default function App({ Component, pageProps }: AppProps) {
  return <><ThemeToggle /><Component {...pageProps} /></>;
}
