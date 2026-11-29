import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import { PrepaidSubscriptionActivity } from '@gitroom/orchestrator/activities/prepaid.subscription.activity';

const { processPrepaidRenewalReminders, expireLapsedPrepaidSubscriptions } =
  proxyActivities<PrepaidSubscriptionActivity>({
    startToCloseTimeout: '10 minute',
    retry: {
      maximumAttempts: 3,
      backoffCoefficient: 1,
      initialInterval: '2 minutes',
    },
  });

// Prepaid (eSewa / Khalti) periods: renewal reminders before expiresAt and
// the lapse teardown after it. One sweep reads expiresAt from the database,
// so extensions need no signal.
export async function prepaidSubscriptionWorkflowV1() {
  let loops = 0;
  while (true) {
    // A sweep that failed every attempt must not end this workflow, the
    // next tick runs it again
    try {
      await expireLapsedPrepaidSubscriptions();
    } catch (err) {}

    try {
      await processPrepaidRenewalReminders();
    } catch (err) {}

    await sleep('15 minutes');

    // Keep the history small, the new run sweeps immediately
    if (++loops >= 96 || workflowInfo().historyLength > 1000) {
      return await continueAsNew<typeof prepaidSubscriptionWorkflowV1>();
    }
  }
}
