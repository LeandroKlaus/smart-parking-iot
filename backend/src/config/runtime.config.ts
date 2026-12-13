import { ConfigService } from '@nestjs/config';

export function hardwareMode(config: ConfigService): boolean {
  return config.get('APP_MODE', 'hardware') === 'hardware';
}

export function physicalSpots(config: ConfigService): string[] {
  const ids = String(config.get('HARDWARE_SPOTS', 'A-01,A-02,A-03')).split(',').map(x => x.trim().toUpperCase());
  if (!ids.length || ids.some(x => !/^[ABC]-(0[1-9]|1[0-2])$/.test(x)) || new Set(ids).size !== ids.length) {
    throw new Error('HARDWARE_SPOTS deve conter vagas distintas entre A-01 e C-12.');
  }
  return ids;
}
