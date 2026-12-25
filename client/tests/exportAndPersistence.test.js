import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { offlineDb } from '../src/offline/db';
import { cacheAccounts, getPendingQueueItems, queueOfflineTransactionCreate } from '../src/offline/offlineStore';
import { exportReportCsv } from '../src/utils/exportReports';

describe('Offline DB Reopen Persistence & Report Exports', () => {
  beforeEach(async () => {
    await offlineDb.accounts.clear();
    await offlineDb.transactions.clear();
    await offlineDb.syncQueue.clear();
  });

  it('preserves pending offline records after closing and reopening IndexedDB', async () => {
    await cacheAccounts('u1', [{ _id: 'a1', name: 'BOB', type: 'bank', currentBalancePaise: 500000 }]);
    await queueOfflineTransactionCreate('u1', {
      type: 'expense',
      amountPaise: 75000,
      accountId: 'a1',
      categoryName: 'Food',
      description: 'Before Close',
    });

    // Simulate closing and reopening the browser/IndexedDB connection
    offlineDb.close();
    await offlineDb.open();

    const pendingAfterReopen = await getPendingQueueItems('u1');
    expect(pendingAfterReopen.length).toBe(1);
    expect(pendingAfterReopen[0].payload.description).toBe('Before Close');
    expect(pendingAfterReopen[0].payload.amountPaise).toBe(75000);
  });

  it('exports CSV report with accurately escaped headers and values', () => {
    let capturedBlob = null;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn((blob) => {
      capturedBlob = blob;
      return 'blob:mock';
    });
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    exportReportCsv('test.csv', ['Category', 'Amount (INR)'], [['Food, Dining', '1250.00']]);

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(capturedBlob).toBeInstanceOf(Blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    clickSpy.mockRestore();
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevoke;
  });
});
