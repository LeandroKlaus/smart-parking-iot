import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';
import Aedes from 'aedes';

// O broker MQTT rodando dentro do proprio Node. Assim os sensores (ESP32 de
// verdade ou os virtuais) publicam em parking/# direto aqui, sem precisar
// instalar o Mosquitto na maquina.
@Injectable()
export class EmbeddedBroker implements OnModuleInit, OnModuleDestroy {
  private aedes: any; // o tipo do aedes nao bate com o default import (ver o new abaixo)
  private server: net.Server;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    const port = parseInt(this.config.get('MQTT_PORT', '1883'), 10);
    this.aedes = new (Aedes as any)();
    const username = this.config.get<string>('MQTT_USERNAME', '');
    const password = this.config.get<string>('MQTT_PASSWORD', '');
    if (!!username !== !!password) throw new Error('Configure MQTT_USERNAME e MQTT_PASSWORD juntos.');
    if (username) this.aedes.authenticate = (_client, user, pass, done) => {
      done(null, user === username && pass?.toString() === password);
    };
    this.server = net.createServer(this.aedes.handle);
    this.server.on('error', e => console.error('[MQTT] Falha do broker:', e.message));
    this.server.listen(port, '0.0.0.0', () => console.log(`[MQTT] broker embarcado escutando na rede, porta ${port}`));
    this.aedes.on('client', (c) => console.log(`[MQTT] cliente conectado: ${c.id}`));
  }

  onModuleDestroy() {
    this.server?.close();
    this.aedes?.close();
  }
}
