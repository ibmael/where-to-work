/* The applications, in the language of the page. */
import { recordIn } from '../application-record.js';
import { T } from '../lang.js';

export * from '../application-record.js';
export const { STATE, channelOf, ago } = recordIn(T);
