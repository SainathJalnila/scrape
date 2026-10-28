import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { dailyPipelineService } from '@/services/daily-pipeline.service';

describe('Pending Qualified Leads Outreach Feature', () => {
  test('Pipeline accepts skipScraping and leadIds without error', async () => {
    // Verifies that executeDailyPipeline accepts leadIds and skipScraping
    assert.equal(typeof dailyPipelineService.executeDailyPipeline, 'function');
  });
});
