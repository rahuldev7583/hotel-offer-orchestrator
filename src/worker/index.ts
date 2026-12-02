import { NativeConnection, Worker } from '@temporalio/worker';
import * as activities from '../activities';
import { config } from '../config';

async function run() {
  const connection = await NativeConnection.connect({ address: config.temporalAddress });
  const worker = await Worker.create({
    connection,
    taskQueue: 'hotel-offers',
    workflowsPath: require.resolve('../workflows'),
    activities,
  });

  console.log('Worker started on task queue "hotel-offers"');
  await worker.run();
}

run().catch((err) => {
  console.error('Worker failed:', err);
  process.exit(1);
});
