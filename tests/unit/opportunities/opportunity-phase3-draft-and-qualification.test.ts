/**
 * Phase 3 Unit Tests: Outreach Draft Generation, Job Qualification & E2E Discovery
 *
 * Tests:
 * 1. OpportunityOutreachDraftService generates tailored proposals for project requests.
 * 2. OpportunityOutreachDraftService generates tailored job applications for developer vacancies.
 * 3. Strict rejection of records without qualifying verbatim email.
 * 4. Strict rejection of excluded or low-intent records.
 * 5. OpportunityIntentQualificationService accurately qualifies MERN, React, and Node.js positions.
 * 6. Disqualification of generic career advice, interview tips, and personal essays.
 * 7. End-to-end integration: Discovering live items, qualification, deduplication, and draft generation.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  OpportunityCategoryEnum,
  OpportunityStatusEnum,
  PublicationDateConfidenceEnum,
  RemoteTypeEnum,
  SearchRunStatusEnum,
  SourceOpportunityItem,
} from '../../../src/contracts/opportunity-contract';
import {
  OpportunityOutreachDraftService,
  opportunityOutreachDraftService,
} from '../../../src/services/opportunities/opportunity-outreach-draft.service';
import { opportunityIntentQualificationService } from '../../../src/services/opportunities/opportunity-intent-qualification.service';
import { OpportunityOrchestratorService } from '../../../src/services/opportunities/opportunity-orchestrator.service';
import { IOpportunityAdapter } from '../../../src/services/opportunities/opportunity-adapter.interface';
import { createDefaultOpportunityProfile } from '../../../src/services/opportunities/default-profile';

describe('Opportunities Phase 3: Outreach Drafts & Job Qualification', () => {
  it('generates tailored proposal for commercial project requests', () => {
    const record = {
      title: 'Looking for a developer to build our website and CRM',
      description: 'Need a team to build our React and Node.js internal dashboard. Budget $8,000.',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      source: 'HACKER_NEWS',
      sourceUrl: 'https://news.ycombinator.com/item?id=123456',
      organizationName: 'Global Logistics',
      authorName: 'Alex Mercer',
      primaryEmail: 'alex@example.com',
      hasQualifyingEmail: true,
      status: OpportunityStatusEnum.QUALIFIED,
      projectScope: 'Custom CRM Dashboard',
      budgetOrSalary: '$8,000 USD',
    };

    const draft = opportunityOutreachDraftService.generateDraft(record);
    assert.ok(draft !== null);
    assert.equal(draft.targetEmail, 'alex@example.com');
    assert.equal(draft.status, 'DRAFT');
    assert.ok(draft.subject.includes('Engineering Proposal'));
    assert.ok(draft.body.includes('Global Logistics') || draft.body.includes('Alex Mercer'));
    assert.ok(draft.body.includes('React'));
    assert.ok(draft.body.includes('$8,000 USD'));
    assert.ok(draft.body.includes('https://news.ycombinator.com/item?id=123456'));
  });

  it('generates tailored application for developer job postings', () => {
    const record = {
      title: 'Full Stack Engineer (React, Node.js, TypeScript)',
      description: 'We are hiring a Senior Full-Stack Engineer to scale our core API and frontend.',
      category: OpportunityCategoryEnum.JOB_POSTING,
      source: 'HACKER_NEWS',
      sourceUrl: 'https://news.ycombinator.com/item?id=999888',
      organizationName: 'Stripe YC Team',
      authorName: 'Sarah Jenkins',
      primaryEmail: 'careers@example.com',
      hasQualifyingEmail: true,
      status: OpportunityStatusEnum.QUALIFIED,
    };

    const draft = opportunityOutreachDraftService.generateDraft(record);
    assert.ok(draft !== null);
    assert.equal(draft.targetEmail, 'careers@example.com');
    assert.equal(draft.status, 'DRAFT');
    assert.ok(draft.subject.includes('Application: Full-Stack Developer'));
    assert.ok(draft.body.includes('Sarah Jenkins') || draft.body.includes('Stripe YC Team'));
    assert.ok(draft.body.includes('React'));
    assert.ok(draft.body.includes('resume'));
  });

  it('strictly rejects records without qualifying email or with exclusion status', () => {
    // 1. Missing email
    const noEmailRecord = {
      title: 'Need a Next.js Developer',
      description: 'Looking for a developer, DM me on Twitter.',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      source: 'HACKER_NEWS',
      sourceUrl: 'https://news.ycombinator.com/item?id=111',
      primaryEmail: null,
      hasQualifyingEmail: false,
      status: OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL,
    };

    assert.equal(opportunityOutreachDraftService.isEligibleForDraft(noEmailRecord), false);
    assert.equal(opportunityOutreachDraftService.generateDraft(noEmailRecord), null);

    // 2. Excluded low intent
    const excludedRecord = {
      title: 'How I learned React in 30 days',
      description: 'Tutorial on React hooks.',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      source: 'HACKER_NEWS',
      sourceUrl: 'https://news.ycombinator.com/item?id=222',
      primaryEmail: 'blogger@example.com',
      hasQualifyingEmail: true,
      status: OpportunityStatusEnum.EXCLUDED_LOW_INTENT,
    };

    assert.equal(opportunityOutreachDraftService.isEligibleForDraft(excludedRecord), false);
    assert.equal(opportunityOutreachDraftService.generateDraft(excludedRecord), null);
  });

  it('qualifies developer jobs (MERN, React, Node.js, Full Stack vacancies)', () => {
    const jobExamples = [
      {
        title: 'Hiring Senior React & Node.js Developer',
        text: 'Acme is hiring a Senior Full-Stack developer with MERN experience. Apply at dev-jobs@example.com',
      },
      {
        title: 'Join our team as a Full-Stack Engineer',
        text: 'Open role for a TypeScript and Next.js developer. Send your resume to hiring@example.com',
      },
      {
        title: 'Software Engineer - Frontend (React)',
        text: 'We are expanding our core dev team. Competitive salary + equity. Email portfolio to hr@example.com',
      },
    ];

    for (const ex of jobExamples) {
      const res = opportunityIntentQualificationService.evaluateIntent({
        title: ex.title,
        sourceText: ex.text,
        category: OpportunityCategoryEnum.JOB_POSTING,
        profileCategory: OpportunityCategoryEnum.JOB_POSTING,
      });

      assert.equal(
        res.isQualified,
        true,
        `Expected '${ex.title}' to qualify as developer job vacancy`
      );
      assert.ok(res.score >= 0.6);
      assert.ok(res.matchedTriggers.length > 0);
    }
  });

  it('rejects generic career advice, interview tips, and personal essays', () => {
    const adviceExamples = [
      {
        title: 'Top 10 Interview Tips for React Developers',
        text: 'Here are the best interview tips and resume tips to land a high-paying job in tech.',
      },
      {
        title: 'How to pass technical coding interviews in 2026',
        text: 'A guide on salary negotiation and how to pass junior developer interviews.',
      },
      {
        title: 'Why I quit my software engineering job',
        text: 'A personal story about tech burnout and my journey taking a sabbatical.',
      },
    ];

    for (const ex of adviceExamples) {
      const res = opportunityIntentQualificationService.evaluateIntent({
        title: ex.title,
        sourceText: ex.text,
        category: OpportunityCategoryEnum.JOB_POSTING,
        profileCategory: OpportunityCategoryEnum.JOB_POSTING,
      });

      assert.equal(
        res.isQualified,
        false,
        `Expected career discussion '${ex.title}' to be disqualified`
      );
      assert.ok(res.matchedNegativeKeywords.length > 0);
    }
  });

  it('executes end-to-end discovery run with live adapter and attaches outreach draft', async () => {
    const liveAdapter: IOpportunityAdapter = {
      sourceId: 'HACKER_NEWS',
      displayName: 'Hacker News (YC Official)',
      async fetchOpportunities() {
        const item: SourceOpportunityItem = {
          sourceId: 'HACKER_NEWS',
          externalId: 'hn-live-001',
          canonicalUrl: 'https://news.ycombinator.com/item?id=50199999',
          category: OpportunityCategoryEnum.PROJECT_REQUEST,
          title: 'Looking for a developer to build our website on Next.js',
          sourceText:
            'We are a boutique firm looking for a developer to build our website using modern React and Next.js. Budget is $10,000 fixed price. Email proposals to projects@example.com.',
          organizationName: 'Acme Partners',
          authorName: 'Rachel Green',
          publishedAt: new Date().toISOString(),
          dateConfidence: PublicationDateConfidenceEnum.CONFIRMED,
          sourceProvidedEmail: 'projects@example.com',
          retrievedAt: new Date().toISOString(),
          remoteType: RemoteTypeEnum.REMOTE,
        };
        return {
          sourceId: 'HACKER_NEWS',
          success: true,
          items: [item],
          totalFound: 1,
          durationMs: 45,
          error: null,
        };
      },
      normalizeItem(raw: any) {
        return raw;
      },
    };

    const mockEmailService = {
      async qualifyOpportunityEmail() {
        return {
          hasQualifyingEmail: true,
          email: 'projects@example.com',
          evidence: {
            rawEmail: 'projects@example.com',
            normalizedEmail: 'projects@example.com',
            snippet: 'proposals to projects@example.com',
            sourceLocation: 'POST_BODY' as const,
            sourceUrl: 'https://news.ycombinator.com/item?id=50199999',
            extractionMethod: 'VERBATIM_SOURCE_REGEX' as const,
            extractedAt: new Date().toISOString(),
            domain: 'example.com',
            domainType: 'CORPORATE' as const,
            syntaxValid: true,
            mxStatus: 'CONFIRMED' as const,
            mxHosts: ['mail.example.com'],
            isDisposable: false,
            isBlocked: false,
            qualificationStatus: 'VERIFIED_CORPORATE' as any,
          },
          status: 'VERIFIED_CORPORATE' as any,
          exclusionReason: null,
        };
      },
      normalizeEmail(e: string) {
        return e.trim().toLowerCase();
      },
    };

    const orchestrator = new OpportunityOrchestratorService({
      adapters: [liveAdapter],
      emailService: mockEmailService as any,
    });

    const profile = createDefaultOpportunityProfile(1, 'tenant-corp');
    const result = await orchestrator.executeProfileRun(profile);

    assert.equal(result.run.status, SearchRunStatusEnum.COMPLETED);
    assert.equal(result.run.metrics.totalDiscovered, 1);
    assert.equal(result.run.metrics.totalQualified, 1);

    const qualifiedRecord = result.records[0];
    assert.equal(qualifiedRecord.status, OpportunityStatusEnum.QUALIFIED);
    assert.equal(qualifiedRecord.primaryEmail, 'projects@example.com');
    assert.ok(qualifiedRecord.outreachDraft !== null);
    assert.equal(qualifiedRecord.outreachDraft?.targetEmail, 'projects@example.com');
    assert.ok(qualifiedRecord.outreachDraft?.subject.includes('Engineering Proposal'));
    assert.ok(qualifiedRecord.outreachDraft?.body.includes('Next.js'));
  });
});
