/**
 * Unit Tests: Opportunity Intent Qualification Service
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OpportunityCategoryEnum } from '../../../src/contracts/opportunity-contract';
import { opportunityIntentQualificationService } from '../../../src/services/opportunities/opportunity-intent-qualification.service';

describe('Opportunities: Intent Qualification Service', () => {
  it('qualifies genuine software project requests', () => {
    const examples = [
      {
        title: 'Looking for a developer to build our website',
        text: 'We are a boutique law firm looking for a developer to build our website using modern React and Tailwind. Fixed price budget of $5,000.',
      },
      {
        title: 'Need a React/Node developer for a paid project',
        text: 'Our team needs an experienced developer for a paid project to migrate legacy APIs to Node.js.',
      },
      {
        title: 'Seeking an agency for an e-commerce redesign',
        text: 'We are an established fashion brand seeking an agency for an e-commerce redesign on Shopify Plus. Send proposals to info@example.com.',
      },
    ];

    for (const ex of examples) {
      const result = opportunityIntentQualificationService.evaluateIntent({
        title: ex.title,
        sourceText: ex.text,
        category: OpportunityCategoryEnum.PROJECT_REQUEST,
        profileCategory: OpportunityCategoryEnum.PROJECT_REQUEST,
      });

      assert.equal(
        result.isQualified,
        true,
        `Expected '${ex.title}' to qualify as genuine project intent`
      );
      assert.ok(result.score >= 0.6, `Score ${result.score} should be >= 0.6`);
      assert.ok(result.matchedTriggers.length > 0);
    }
  });

  it('rejects educational tutorials and discussion articles', () => {
    const tutorial = {
      title: 'React 19 Hooks Tutorial: Building a Modern Website',
      text: 'In this tutorial, I demonstrate how to build our website navigation with new React 19 compiler features. Hope you find this guide useful!',
    };

    const result = opportunityIntentQualificationService.evaluateIntent({
      title: tutorial.title,
      sourceText: tutorial.text,
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      profileCategory: OpportunityCategoryEnum.PROJECT_REQUEST,
    });

    assert.equal(result.isQualified, false);
    assert.ok(
      result.matchedNegativeKeywords.includes('tutorial'),
      'Must flag tutorial negative keyword'
    );
  });

  it('rejects developers advertising their own services', () => {
    const selfPromo = {
      title: 'Senior Fullstack Engineer Available For Hire',
      text: 'I am a fullstack developer with 8 years of React/Node experience. Hire me for your freelance needs or contract work. Check out my portfolio!',
    };

    const result = opportunityIntentQualificationService.evaluateIntent({
      title: selfPromo.title,
      sourceText: selfPromo.text,
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      profileCategory: OpportunityCategoryEnum.PROJECT_REQUEST,
    });

    assert.equal(result.isQualified, false);
    assert.ok(
      result.disqualificationReason?.toLowerCase().includes('self-promotion') ||
        result.matchedNegativeKeywords.some((k) => ['hire me', 'available for hire'].includes(k))
    );
  });

  it('rejects corporate headcount job postings when profile seeks commercial project briefs', () => {
    const jobPost = {
      title: 'Senior Software Engineer - React & TypeScript',
      text: 'We are expanding our core team. We offer comprehensive health insurance, 401(k) matching, and 20 days paid time off. Full-time employee position.',
    };

    const result = opportunityIntentQualificationService.evaluateIntent({
      title: jobPost.title,
      sourceText: jobPost.text,
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      profileCategory: OpportunityCategoryEnum.PROJECT_REQUEST,
    });

    assert.equal(result.isQualified, false);
    assert.ok(
      result.disqualificationReason?.toLowerCase().includes('corporate employment benefits')
    );
  });

  it('captures budget only when explicitly provided and never synthesizes', () => {
    const withBudget = {
      title: 'Need a developer to build mobile app',
      text: 'Seeking a developer to build our mobile app. Budget is $12,000 fixed price.',
    };

    const resultWith = opportunityIntentQualificationService.evaluateIntent({
      title: withBudget.title,
      sourceText: withBudget.text,
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      profileCategory: OpportunityCategoryEnum.PROJECT_REQUEST,
    });

    assert.ok(resultWith.detectedBudget);
    assert.ok(resultWith.detectedBudget?.raw.includes('12,000'));

    const withoutBudget = {
      title: 'Looking for a developer to build our website',
      text: 'Looking for a developer to build our website. Please send portfolio.',
    };

    const resultWithout = opportunityIntentQualificationService.evaluateIntent({
      title: withoutBudget.title,
      sourceText: withoutBudget.text,
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      profileCategory: OpportunityCategoryEnum.PROJECT_REQUEST,
    });

    assert.equal(
      resultWithout.detectedBudget,
      undefined,
      'Must NOT invent or guess a budget when none is provided'
    );
  });
});
