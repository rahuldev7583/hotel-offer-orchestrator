import { Client, Connection } from '@temporalio/client';
import { config } from '../config';
import hotelOffersWorkflow from '../workflows';

async function run() {
  const connection = await Connection.connect({ address: config.temporalAddress });
  const client = new Client({ connection });

  const result = await client.workflow.execute(hotelOffersWorkflow, {
    taskQueue: 'hotel-offers',
    workflowId: `hotel-offers-delhi-${Date.now()}`,
    args: [{ city: 'delhi' }],
  });

  console.log(JSON.stringify(result, null, 2));
  await connection.close();
}

run().catch((err) => {
  console.error('Workflow failed:', err);
  process.exit(1);
});
