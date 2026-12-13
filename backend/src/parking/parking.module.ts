import { Module } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { EmbeddedBroker } from '../mqtt/embedded-broker';
import { ParkingController } from './parking.controller';
import { ParkingGateway } from './parking.gateway';
import { ParkingService } from './parking.service';
import { MqttService } from './mqtt.service';
import { SimulationService } from './simulation.service';
import { DemoService } from './demo.service';

@Module({
  controllers: [ParkingController],
  providers: [ParkingService, ParkingGateway, MqttService, DbService, EmbeddedBroker, SimulationService, DemoService],
})
export class ParkingModule {}
