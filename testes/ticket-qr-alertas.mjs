// Testes de regras sem escrever no banco ou gerar tickets operacionais.
import assert from 'node:assert/strict';
import { driverAlert } from '../frontend/lib/driver-alert.ts';
import { publicOrigin } from '../frontend/lib/public-origin.ts';

const previous = {ticket: 'SP-TESTE', vaga: 'A-02', status: 'reservado', realocacoes: 0};
assert.equal(driverAlert(null, previous), null, 'Abrir o ticket nao deve disparar realocacao');
assert.equal(driverAlert(previous, {...previous}), null, 'Snapshot repetido nao repete alerta');
assert.equal(driverAlert(previous, {...previous, status: 'estacionado'}), null, 'Confirmar presenca nao e realocacao');
const moved = {...previous, vaga: 'A-01', realocacoes: 1};
assert.match(driverAlert(previous, moved).message, /A-02 para A-01/);
assert.equal(driverAlert(moved, {...moved}), null);
assert.equal(driverAlert(previous, {...moved, ticket: 'OUTRO'}), null, 'Nao misturar tickets');
assert.equal(driverAlert(moved, {...moved, vaga: null, status: 'saiu'}), null, 'Saida nao e realocacao');
const waiting = {...previous, vaga: null, status: 'aguardando'};
assert.match(driverAlert(previous, waiting).title, /fila/);
assert.match(driverAlert(waiting, moved).message, /Siga para a vaga A-01/);
const iface = address => ({ address, family: 'IPv4', internal: false, netmask: '', mac: '', cidr: null });
const interfaces = {CliOrt: [iface('10.1.2.3')], 'Wi-Fi': [iface('192.168.0.4')]};
assert.equal(publicOrigin('localhost:3001', interfaces).origin, 'http://192.168.0.4:3001');
assert.equal(publicOrigin('10.1.2.3:3401', interfaces).origin, 'http://10.1.2.3:3401');
assert.equal(publicOrigin('localhost:3001', {}).localOnly, true);
const virtualFirst = {'vEthernet (WSL)': [iface('172.29.144.1')], Ethernet: [iface('192.168.0.3')]};
assert.equal(publicOrigin('localhost:3001', virtualFirst).origin, 'http://192.168.0.3:3001', 'QR nao usa vEthernet antes da Ethernet fisica');
assert.equal(publicOrigin('localhost:3401', {'VirtualBox Host-Only': [iface('192.168.56.1')], 'Conexao local': [iface('10.0.0.8')]}).origin, 'http://10.0.0.8:3401');
assert.equal(publicOrigin('192.168.0.3:3401', virtualFirst).origin, 'http://192.168.0.3:3401', 'Preservar IP e porta da rede solicitada');
console.log('Regras de alertas e endereco LAN: 15 verificacoes aprovadas.');
