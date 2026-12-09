// Entry point: restore the database from the GitHub backup when it is missing, then start the app.
import { restoreIfNeeded } from './backup.mjs';

await restoreIfNeeded();

await import('./index.mjs');
