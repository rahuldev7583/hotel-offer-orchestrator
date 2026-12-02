import { Client, Connection } from '@temporalio/client';
import { config } from '../config';

export const temporalClient = new Client({
  connection: Connection.lazy({ address: config.temporalAddress }),
});
