import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ParkingModule } from './parking/parking.module';
import { APP_GUARD } from '@nestjs/core';
import { AccessGuard } from './access';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ParkingModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AccessGuard }],
})
export class AppModule {}
