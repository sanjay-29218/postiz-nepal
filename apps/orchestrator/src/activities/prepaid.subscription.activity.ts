import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { PrepaidPaymentService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/prepaid.payment.service';

@Injectable()
@Activity()
export class PrepaidSubscriptionActivity {
  constructor(private _prepaidPaymentService: PrepaidPaymentService) {}

  @ActivityMethod()
  async processPrepaidRenewalReminders() {
    return this._prepaidPaymentService.processRenewalReminders();
  }

  @ActivityMethod()
  async expireLapsedPrepaidSubscriptions() {
    return this._prepaidPaymentService.expireLapsedSubscriptions();
  }
}
