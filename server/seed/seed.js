import path from 'fs';
import { generateRulebookPdf, RULEBOOK_FILENAME, RULEBOOK_PATH } from './generateRulebookPdf.js';
import { extractPdfPages } from '../services/pdf.js';
import { dbStore } from '../models/store.js';

export async function runSeed() {
  console.log('[Seed] Generating 42-page University Housing Handbook PDF...');
  await generateRulebookPdf();
  console.log('[Seed] Generated PDF successfully at:', RULEBOOK_PATH);

  console.log('[Seed] Extracting PDF pages and calculating hash...');
  const { fileHash, pageCount, pages } = await extractPdfPages(RULEBOOK_PATH);

  const documentId = 'seed-rulebook-doc-1';

  // Check if document already exists
  const existing = dbStore.getDocument(documentId);
  if (existing) {
    dbStore.deleteDocument(documentId);
  }

  console.log('[Seed] Seeding Document record...');
  const doc = dbStore.createDocument({
    _id: documentId,
    id: documentId,
    title: 'University Residence and Housing Regulations',
    filename: RULEBOOK_FILENAME,
    pageCount,
    status: 'ready',
    fileHash,
    createdAt: new Date().toISOString(),
    scanStatus: 'completed',
    suggestedQuestions: [
      'What happens if I fail to vacate within 24 hours?',
      'Are there any mandatory cleaning surcharges or fees?',
      'Can university staff enter my room without notice?',
      'What is the deadline for housing renewal?',
      'What is the policy on swimming pools or pet alligators?'
    ]
  });

  console.log(`[Seed] Seeding ${pages.length} pages...`);
  const docPages = pages.map(p => ({
    ...p,
    documentId: doc.id
  }));
  dbStore.createPages(docPages);

  console.log('[Seed] Seeding demo questions with verified citations...');
  // 1. Planted question on page 31 (Penalty)
  dbStore.createQuestion({
    documentId: doc.id,
    question: 'What happens if I fail to vacate within 24 hours of notification?',
    found: true,
    answer: 'If you fail to vacate within 24 hours of notification, you will be charged a mandatory penalty of $150 per day and forfeit your entire semester deposit. In addition, an academic hold will be placed on your registration.',
    confidence: 'high',
    citations: [
      {
        page: 31,
        quote: 'Failure to vacate the premises within 24 hours of notification will incur a mandatory fine of $150 per day plus immediate forfeiture of the entire semester deposit.',
        verified: true
      }
    ]
  });

  // 2. Planted question on page 35 (Fee)
  dbStore.createQuestion({
    documentId: doc.id,
    question: 'Are there any hidden fees or cleaning charges at the end of the term?',
    found: true,
    answer: 'Yes, a mandatory non-refundable deep cleaning surcharge of $120 is automatically charged to your bursar account at the end of the semester regardless of how clean your room is.',
    confidence: 'high',
    citations: [
      {
        page: 35,
        quote: 'A mandatory non-refundable deep cleaning surcharge of $120 will be debited from student bursar accounts automatically upon semester end regardless of documented room handover condition.',
        verified: true
      }
    ]
  });

  // 3. Planted question on page 38 (Exception)
  dbStore.createQuestion({
    documentId: doc.id,
    question: 'Can university staff enter my room without notice?',
    found: true,
    answer: 'Yes, under the administrative exemptions clause, the housing authority reserves discretion to exempt staff from quiet hours, and students forfeit all rights to dispute entry without 48-hour notice during scheduled maintenance.',
    confidence: 'high',
    citations: [
      {
        page: 38,
        quote: 'The housing authority reserves the sole discretion to exempt university administrative staff from noise or inspection restrictions while students forfeit all rights to dispute room entry without prior 48-hour notice',
        verified: true
      }
    ]
  });

  // 4. Honest 'not found' question
  dbStore.createQuestion({
    documentId: doc.id,
    question: 'Can I keep a pet alligator or use the campus rooftop swimming pool?',
    found: false,
    answer: 'Fine Print could not find proof of this in the document. As per our core thesis, we never guess.',
    confidence: 'low',
    citations: []
  });

  console.log('[Seed] Seeding Risk Scan flags...');
  const flags = [
    {
      documentId: doc.id,
      category: 'Penalty',
      severity: 'high',
      page: 31,
      quote: 'Failure to vacate the premises within 24 hours of notification will incur a mandatory fine of $150 per day plus immediate forfeiture of the entire semester deposit.',
      plainMeaning: 'If told to leave, vacating within 24 hours is essential to avoid losing your deposit and incurring $150 daily fines.',
      action: 'Pack and vacate room immediately upon notification or file formal emergency stay request.',
      verified: true,
      dueDate: null
    },
    {
      documentId: doc.id,
      category: 'Fee',
      severity: 'medium',
      page: 35,
      quote: 'A mandatory non-refundable deep cleaning surcharge of $120 will be debited from student bursar accounts automatically upon semester end regardless of documented room handover condition.',
      plainMeaning: 'You will automatically be billed $120 when moving out even if you scrubbed the room completely clean.',
      action: 'Budget an extra $120 on your bursar account for semester end.',
      verified: true,
      dueDate: null
    },
    {
      documentId: doc.id,
      category: 'Exception',
      severity: 'high',
      page: 38,
      quote: 'The housing authority reserves the sole discretion to exempt university administrative staff from noise or inspection restrictions while students forfeit all rights to dispute room entry without prior 48-hour notice',
      plainMeaning: 'Maintenance contractors can enter without standard advance warning and are exempt from quiet hours.',
      action: 'Keep valuables locked away in secure lockers during maintenance periods.',
      verified: true,
      dueDate: null
    },
    {
      documentId: doc.id,
      category: 'Deadline',
      severity: 'high',
      page: 42,
      quote: 'All annual housing renewal declarations must be submitted on or before December 15, 2026.',
      plainMeaning: 'You will lose your priority room choice and be pushed to the waitlist if you miss December 15.',
      action: 'Submit renewal application in student portal prior to December 15, 2026.',
      verified: true,
      dueDate: '2026-12-15'
    },
    {
      documentId: doc.id,
      category: 'Notice Period',
      severity: 'medium',
      page: 3,
      quote: 'Early move-in requests must be submitted fourteen business days in advance.',
      plainMeaning: 'You must apply at least 14 working days before early arrival or be denied access.',
      action: 'Submit early arrival request at least two weeks before planned move-in.',
      verified: true,
      dueDate: null
    },
    {
      documentId: doc.id,
      category: 'Penalty',
      severity: 'high',
      page: 23,
      quote: 'Firearms, airsoft guns, martial arts weapons, fireworks, and volatile chemical compounds are completely prohibited on university premises.',
      plainMeaning: 'Possession of prohibited items leads to immediate disciplinary review and possible expulsion.',
      action: 'Do not bring fireworks or prohibited items to the residence hall.',
      verified: true,
      dueDate: null
    }
  ];

  dbStore.createFlags(flags);

  console.log('[Seed] Seeding completed successfully! Document ID:', doc.id);
  return doc;
}

if (process.argv[1]?.endsWith('seed.js')) {
  runSeed().catch(err => {
    console.error('[Seed Error]:', err);
    process.exit(1);
  });
}
