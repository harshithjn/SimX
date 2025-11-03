// @ts-check
import { initSchema } from '@aws-amplify/datastore';
import { schema } from './schema';



const { Company, Investment } = initSchema(schema);

export {
  Company,
  Investment
};