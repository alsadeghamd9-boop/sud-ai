// Entry point: restore the database from the GitHub backup when it is missing, then start the app.
// The restore must finish BEFORE the app opens the databases and starts listening.
import { recoverCentralAuth, restoreIfNeeded } from './backup.mjs';

const status = await restoreIfNeeded();
if (status?.restoredFiles?.length) {
  console.log(`[boot] استُعيدت ${status.restoredFiles.length} قاعدة قبل بدء الخادم`);
}
if (status?.lastRestoreError) {
  console.warn(`[boot] تحذير استعادة: ${status.lastRestoreError}`);
}
// لو القاعدة المركزية ضاعت، نستعيد الحسابات من نسخة مستأجر قبل فتح أي قاعدة.
recoverCentralAuth();

await import('./index.mjs');
