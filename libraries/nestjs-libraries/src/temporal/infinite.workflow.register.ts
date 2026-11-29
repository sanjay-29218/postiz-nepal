import { Global, Injectable, Module, OnModuleInit } from '@nestjs/common';
import { TemporalService } from 'nestjs-temporal-core';
import { isPrepaidBillingConfigured } from '@gitroom/nestjs-libraries/services/payment/payment.providers';

@Injectable()
export class InfiniteWorkflowRegister implements OnModuleInit {
  constructor(private _temporalService: TemporalService) {}

  async onModuleInit(): Promise<void> {
    if (!!process.env.RUN_CRON) {
      try {
        await this._temporalService.client
          ?.getRawClient()
          ?.workflow?.start('missingPostWorkflow', {
            workflowId: 'missing-post-workflow',
            taskQueue: 'main',
          });
      } catch (err) {}

      // Prepaid periods only exist when eSewa / Khalti is configured
      if (isPrepaidBillingConfigured()) {
        try {
          await this._temporalService.client
            ?.getRawClient()
            ?.workflow?.start('prepaidSubscriptionWorkflowV1', {
              workflowId: 'prepaid-subscription-workflow-v1',
              taskQueue: 'main',
            });
        } catch (err) {}
      }
    }
  }
}

@Global()
@Module({
  imports: [],
  controllers: [],
  providers: [InfiniteWorkflowRegister],
  get exports() {
    return this.providers;
  },
})
export class InfiniteWorkflowRegisterModule {}
