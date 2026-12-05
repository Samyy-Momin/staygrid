import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PublicSitesController, WebsitesController } from './websites.controller';
import { WebsitesService } from './websites.service';
import { BookingsModule } from '../bookings/bookings.module';

@Module({
  imports: [PrismaModule, AuthModule, NotificationsModule, BookingsModule],
  controllers: [WebsitesController, PublicSitesController],
  providers: [WebsitesService],
})
export class WebsitesModule {}
