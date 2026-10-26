/**
 * Opportunity Outreach Draft Service
 *
 * Implements deterministic outreach proposal generation for genuine qualified opportunities.
 *
 * Safety & Anti-Hallucination Guarantees:
 * - Only generates drafts for records with explicitly verified, qualifying emails (hasQualifyingEmail === true).
 * - Excluded, invalid, or missing-email records are strictly rejected.
 * - Real email sending is NEVER performed in this service or this phase (Safe Review Mode).
 * - Distinguishes Developer Job vacancies from Commercial Project RFPs.
 * - Retains exact source attribution, author attribution, and detected technical requirements.
 */

import {
  NormalizedOpportunityRecord,
  OpportunityCategory,
  OpportunityCategoryEnum,
  OpportunityStatusEnum,
  OutreachDraft,
} from '@/contracts/opportunity-contract';

export interface DraftableOpportunityInput {
  title: string;
  description: string;
  category: OpportunityCategory;
  source: string;
  sourceUrl: string;
  canonicalUrl?: string;
  organizationName?: string | null;
  authorName?: string | null;
  primaryEmail?: string | null;
  hasQualifyingEmail: boolean;
  status?: string;
  projectScope?: string | null;
  budgetOrSalary?: string | null;
}

export class OpportunityOutreachDraftService {
  /**
   * Checks whether an opportunity is eligible for outreach draft generation
   */
  public isEligibleForDraft(record: DraftableOpportunityInput): boolean {
    if (!record.hasQualifyingEmail || !record.primaryEmail) {
      return false;
    }
    if (record.status && record.status.startsWith('EXCLUDED_')) {
      return false;
    }
    return true;
  }

  /**
   * Generates a tailored outreach proposal draft for a qualified opportunity
   */
  public generateDraft(record: DraftableOpportunityInput): OutreachDraft | null {
    if (!this.isEligibleForDraft(record)) {
      return null;
    }

    const email = record.primaryEmail!.trim().toLowerCase();
    const recipientName = record.authorName?.trim() || record.organizationName?.trim() || 'Hiring Team';
    const cleanSource = record.source.replace(/_/g, ' ');
    const sourceRef = record.sourceUrl || record.canonicalUrl || cleanSource;

    let subject = '';
    let body = '';

    if (
      record.category === OpportunityCategoryEnum.JOB_POSTING ||
      record.category === OpportunityCategoryEnum.PUBLIC_HIRING_POST
    ) {
      // Developer Job Vacancy Application Draft
      const roleTitle = record.title.length > 60 ? `${record.title.slice(0, 57)}...` : record.title;
      subject = `Application: Full-Stack Developer — ${roleTitle}`;

      const detectedTech = this.extractMentionedTechnologies(record.title + ' ' + record.description);
      const techPhrase = detectedTech.length > 0 ? ` (specializing in ${detectedTech.join(', ')})` : '';

      body = [
        `Hi ${recipientName},`,
        '',
        `I came across your vacancy posting for "${record.title}" on ${cleanSource} (${sourceRef}) and wanted to reach out directly regarding the position.`,
        '',
        `I am a Full-Stack Software Engineer${techPhrase} with extensive hands-on experience designing, shipping, and scaling modern web applications. My focus is on clean architecture, responsive frontend experiences (React, Next.js), and resilient, high-throughput backend services (Node.js, TypeScript).`,
        '',
        `I would welcome the opportunity to discuss how my technical background aligns with your engineering goals. Are you available for a brief 10-15 minute conversation this week, or should I forward my resume and selected production case studies for your review?`,
        '',
        'Best regards,',
        'Extractly Engineering Lead',
      ].join('\n');
    } else {
      // Commercial Project / Freelance Brief Proposal Draft
      const scope = record.projectScope || 'Web & Software Development';
      const cleanTitle = record.title.length > 60 ? `${record.title.slice(0, 57)}...` : record.title;
      subject = `Engineering Proposal: ${cleanTitle}`;

      const budgetNote = record.budgetOrSalary ? ` We have noted your indicated budget/compensation (${record.budgetOrSalary}) and are confident in delivering within these parameters.` : '';

      body = [
        `Hi ${recipientName},`,
        '',
        `I noticed your project brief regarding "${record.title}" published on ${cleanSource} (${sourceRef}).`,
        '',
        `Our engineering team specializes in full-lifecycle ${scope.toLowerCase()}, including custom web application development, responsive client portals, and robust API integrations using modern React, Next.js, TypeScript, and Node.js.${budgetNote}`,
        '',
        'We take end-to-end ownership of project execution, ensuring rapid milestone delivery, rigorous code quality, and maintainable software architecture.',
        '',
        'Would you be open to a quick 10-minute discovery call this week to review your technical requirements and timeline, or would you prefer our preliminary architecture overview by email first?',
        '',
        'Best regards,',
        'Extractly Project Solutions',
      ].join('\n');
    }

    return {
      subject,
      body,
      targetEmail: email,
      generatedAt: new Date().toISOString(),
      status: 'DRAFT',
      tone: 'PROFESSIONAL',
    };
  }

  /**
   * Identifies prominent technology stack mentions in source text
   */
  private extractMentionedTechnologies(text: string): string[] {
    const candidateTechs: Array<{ regex: RegExp; name: string }> = [
      { regex: /\breact(?:\.js)?\b/i, name: 'React' },
      { regex: /\bnext(?:\.js)?\b/i, name: 'Next.js' },
      { regex: /\bnode(?:\.js)?\b/i, name: 'Node.js' },
      { regex: /\btypescript\b/i, name: 'TypeScript' },
      { regex: /\bmern\b/i, name: 'MERN Stack' },
      { regex: /\bgraphql\b/i, name: 'GraphQL' },
      { regex: /\bpostgresql|postgres\b/i, name: 'PostgreSQL' },
      { regex: /\btailwind(?:css)?\b/i, name: 'Tailwind CSS' },
      { regex: /\bvue(?:\.js)?\b/i, name: 'Vue.js' },
    ];

    const detected: string[] = [];
    for (const t of candidateTechs) {
      if (t.regex.test(text)) {
        detected.push(t.name);
      }
    }
    return detected.slice(0, 4); // Limit to top 4 technologies
  }
}

export const opportunityOutreachDraftService = new OpportunityOutreachDraftService();
