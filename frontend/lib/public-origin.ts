import { networkInterfaces } from 'node:os';

// O celular precisa do endereco LAN do notebook, mesmo que a cancela use localhost.
export function publicOrigin(host: string, interfaces = networkInterfaces()) {
  const request = new URL(`http://${host || 'localhost:3001'}`);
  const candidates = Object.entries(interfaces).flatMap(([name, entries]) =>
    (entries || []).filter(i => i.family === 'IPv4' && !i.internal &&
      (/^192\.168\./.test(i.address) || /^10\./.test(i.address) || /^172\.(1[6-9]|2\d|3[01])\./.test(i.address)))
      .map(i => ({ name, address: i.address })));
  // vEthernet tambem contem "Ethernet", mas seu IP nao e o da bancada.
  // Priorizar interfaces fisicas sem depender da ordem retornada pelo Windows.
  const priority = (name: string) => {
    if (/vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|vpn|tailscale|zerotier|loopback|\b(?:tap|tun)\b/i.test(name)) return -1;
    return /^(?:wi-?fi|wireless|ethernet)(?:$|[\s\d-])/i.test(name) ? 1 : 0;
  };
  candidates.sort((a, b) => priority(b.name) - priority(a.name));
  const address = candidates.find(i => i.address === request.hostname)?.address || candidates[0]?.address;
  if (address) request.hostname = address;
  return { origin: request.origin, localOnly: !address };
}
