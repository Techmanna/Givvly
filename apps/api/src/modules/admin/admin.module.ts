import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { PrismaModule } from "../../infra/prisma/prisma.module";
import { LedgerModule } from "../ledger/ledger.module";
import { AuthModule } from "../auth/auth.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PaymentsInfraModule } from "../../infra/payments/payments-infra.module";

@Module({
  imports: [
    PrismaModule,
    LedgerModule,
    AuthModule,
    NotificationsModule,
    PaymentsInfraModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}

