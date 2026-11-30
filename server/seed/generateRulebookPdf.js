import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const RULEBOOK_FILENAME = 'university_housing_handbook.pdf';
export const RULEBOOK_PATH = path.join(UPLOADS_DIR, RULEBOOK_FILENAME);

export async function generateRulebookPdf() {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false, margin: 50 });
    const writeStream = fs.createWriteStream(RULEBOOK_PATH);

    doc.pipe(writeStream);

    const chapters = [
      { page: 1, title: 'UNIVERSITY RESIDENCE AND HOUSING REGULATIONS', text: 'This handbook sets forth the official policies, rules, and residential requirements governing all student accommodation. Every resident student is legally bound by these terms.' },
      { page: 2, title: 'SECTION 1: GENERAL ELIGIBILITY AND ADMISSION', text: 'To qualify for campus residential status, a student must be enrolled in at least twelve credit units per semester and remain in good academic standing.' },
      { page: 3, title: 'SECTION 2: OCCUPANCY PERIOD AND CHECK-IN', text: 'Occupancy begins at 09:00 on the designated move-in day. Early move-in requests must be submitted fourteen business days in advance.' },
      { page: 4, title: 'SECTION 3: ROOM ASSIGNMENTS AND TRANSFERS', text: 'Room allocations are determined based on seniority, health accommodations, and application timestamps. Unapproved room swaps will not be tolerated.' },
      { page: 5, title: 'SECTION 4: PAYMENT SCHEDULE AND BILLING', text: 'Housing fees are assessed on a per-semester basis and are payable through the student bursar portal prior to the start of classes.' },
      { page: 6, title: 'SECTION 5: SECURITY DEPOSIT REQUIREMENTS', text: 'All residents must maintain a refundable security deposit of $500 on file. Deductions will be assessed for any physical damages beyond ordinary wear and tear.' },
      { page: 7, title: 'SECTION 6: QUIET HOURS AND COURTESY POLICY', text: 'Quiet hours are observed Sunday through Thursday from 22:00 to 07:00, and Friday through Saturday from 23:00 to 08:00. Courtesy hours are in effect 24 hours a day.' },
      { page: 8, title: 'SECTION 7: GUEST AND VISITATION POLICIES', text: 'Non-resident guests must be registered at the security desk and must be accompanied by their student host at all times. Overnight guest stays are limited to two consecutive nights.' },
      { page: 9, title: 'SECTION 8: ELECTRICAL APPLIANCES AND SAFETY', text: 'High-wattage appliances including hot plates, halogen lamps, and space heaters are strictly prohibited in residence hall bedrooms due to fire safety codes.' },
      { page: 10, title: 'SECTION 9: SMOKING, VAPING, AND OPEN FLAMES', text: 'All university housing facilities are 100% smoke-free environments. Candles, incense, and open flames are subject to immediate confiscation.' },
      { page: 11, title: 'SECTION 10: ALCOHOL AND SUBSTANCE RESTRICTIONS', text: 'Possession or consumption of alcoholic beverages by individuals under legal age is prohibited. Common-source alcohol containers such as kegs are banned.' },
      { page: 12, title: 'SECTION 11: PETS AND ANIMAL REGULATIONS', text: 'Only non-carnivorous fish in aquariums under ten gallons are permitted. Approved service and assistance animals must be pre-registered with Disability Services.' },
      { page: 13, title: 'SECTION 12: ROOM CLEANLINESS AND HYGIENE', text: 'Residents are responsible for maintaining reasonable standards of sanitary cleanliness within private bedrooms and shared suite bathrooms.' },
      { page: 14, title: 'SECTION 13: TRASH DISPOSAL AND RECYCLING', text: 'All refuse must be deposited in designated exterior dumpsters. Leaving garbage bags in interior hallways constitutes a health violation.' },
      { page: 15, title: 'SECTION 14: INTERNET USAGE AND NETWORK SECURITY', text: 'Campus network connectivity is provided for academic purposes. Commercial operations, torrenting copyrighted media, and network tampering are prohibited.' },
      { page: 16, title: 'SECTION 15: KEYS, ACCESS CARDS, AND LOCKOUTS', text: 'Duplication of room keys is strictly forbidden. Residents will receive one complimentary lockout assistance per term; subsequent lockouts incur administrative fees.' },
      { page: 17, title: 'SECTION 16: PARKING AND VEHICLE STORAGE', text: 'Vehicle permits are issued through Parking Services. Bicycles must be secured in exterior bike racks or designated indoor storage sheds.' },
      { page: 18, title: 'SECTION 17: COMMON AREA FURNITURE AND AMENITIES', text: 'Lounge chairs, study tables, and recreation equipment must remain within designated common rooms and cannot be relocated to private quarters.' },
      { page: 19, title: 'SECTION 18: COOKING IN SHARED KITCHENS', text: 'Cooking is restricted to community kitchen spaces equipped with ventilation hoods. Unattended cookware will be disconnected by residential staff.' },
      { page: 20, title: 'SECTION 19: FACILITY REPAIR REQUESTS', text: 'Routine maintenance requests should be submitted electronically via the facilities portal. Emergency repairs should be reported by phone immediately.' },
      { page: 21, title: 'SECTION 20: PEST CONTROL AND PREVENTION', text: 'Residents must cooperate with university pest control inspections and follow preparation guidelines when eradication measures are scheduled.' },
      { page: 22, title: 'SECTION 21: POSTING AND SOLICITATION RULES', text: 'Commercial solicitation and door-to-door sales are strictly prohibited within housing complexes. Bulletin board flyers require prior approval.' },
      { page: 23, title: 'SECTION 22: WEAPONS AND EXPLOSIVE MATERIALS', text: 'Firearms, airsoft guns, martial arts weapons, fireworks, and volatile chemical compounds are completely prohibited on university premises.' },
      { page: 24, title: 'SECTION 23: RESIDENCE HALL SECURITY PROTOCOLS', text: 'Propping open exterior entrance doors is a serious breach of residence security. Violators are subject to residential review and formal reprimand.' },
      { page: 25, title: 'SECTION 24: DISCIPLINARY SANCTIONS OVERVIEW', text: 'The Residential Conduct Board is empowered to administer progressive disciplinary sanctions ranging from written warnings to immediate housing suspension.' },
      { page: 26, title: 'SECTION 25: APPEALS AND GRIEVANCE PROCESS', text: 'Residents may appeal disciplinary findings within five business days of official electronic delivery. Appeals must be founded upon new evidence or procedural defect.' },
      { page: 27, title: 'SECTION 26: HEALTH AND WELLBEING SERVICES', text: 'Residential advisors work collaboratively with Student Counseling Services to support mental wellness and emergency wellness checkups.' },
      { page: 28, title: 'SECTION 27: SUSTAINABILITY AND ENERGY CONSERVATION', text: 'Residents are requested to turn off lights and air-conditioning units when leaving rooms for extended periods to minimize university carbon footprint.' },
      { page: 29, title: 'SECTION 28: FIRE DRILLS AND EVACUATION MANDATES', text: 'Participation in mandatory building evacuation drills is required by municipal fire safety ordinances. Failure to evacuate will result in formal citation.' },
      { page: 30, title: 'SECTION 29: WINTER BREAK HOUSING POLICIES', text: 'Residence halls close during winter break unless interim housing has been pre-approved and supplemental housing surcharges paid.' },

      // PAGE 31: CRITICAL PLANTED NEEDLE (PENALTY & EVICTION)
      {
        page: 31,
        title: 'SECTION 30: TERMINATION CLAUSES AND EXPULSION SANCTIONS',
        text: 'The university may cancel this residential contract for severe disciplinary violations, unauthorized subletting, or repeated misconduct. Failure to vacate the premises within 24 hours of notification will incur a mandatory fine of $150 per day plus immediate forfeiture of the entire semester deposit. In addition, the Registrar may place an academic hold preventing course registration and official transcript release until all residential balances are satisfied.'
      },

      { page: 32, title: 'SECTION 31: ABANDONED PROPERTY DISPOSITION', text: 'Personal belongings left behind following contract completion will be stored for thirty calendar days. Unclaimed property will subsequently be donated or liquidated.' },
      { page: 33, title: 'SECTION 32: MAIL AND PACKAGE DISTRIBUTION', text: 'Packages delivered by postal carriers are received at the central mail center. Perishable items not retrieved within forty-eight hours may be discarded.' },
      { page: 34, title: 'SECTION 33: LAUNDRY SERVICES AND FACILITY ACCESS', text: 'Laundry facilities are accessible twenty-four hours daily for building residents. Misuse of washing machines with oversized comforters is not permitted.' },

      // PAGE 35: CRITICAL PLANTED NEEDLE (SURCHARGE / FEE IN FOOTNOTE)
      {
        page: 35,
        title: 'SECTION 34: END OF TERM CHECK-OUT PROCEDURES',
        text: 'Residents must schedule an in-person room inspection with their resident advisor at least forty-eight hours before departing.\n\nFootnote 4: A mandatory non-refundable deep cleaning surcharge of $120 will be debited from student bursar accounts automatically upon semester end regardless of documented room handover condition. This fee covers professional sanitization and environmental upkeep.'
      },

      { page: 36, title: 'SECTION 35: DAMAGE ASSESSMENT SCHEDULE', text: 'Standardized replacement costs for broken drywall, damaged mattress pads, and missing window screens are listed in the appendix price guide.' },
      { page: 37, title: 'SECTION 36: SUBLEASING AND CO-OCCUPANCY PROHIBITION', text: 'Subleasing, assigning, or permitting unauthorized secondary occupancy of residential quarters constitutes immediate contractual breach and loss of housing privilege.' },

      // PAGE 38: CRITICAL PLANTED NEEDLE (EXCEPTION / ADMINISTRATIVE CLAUSE)
      {
        page: 38,
        title: 'SECTION 37: ADMINISTRATIVE ACCESS AND REGULATORY EXEMPTIONS',
        text: 'Authorized university officials may enter student rooms during reasonable daytime hours for maintenance and health checks. Special Clause: The housing authority reserves the sole discretion to exempt university administrative staff from noise or inspection restrictions while students forfeit all rights to dispute room entry without prior 48-hour notice during scheduled maintenance cycles.'
      },

      { page: 39, title: 'SECTION 38: TITLE IX AND NON-DISCRIMINATION STATEMENT', text: 'The university does not discriminate on the basis of race, color, national origin, religion, sex, sexual orientation, disability, or age in its accommodation programs.' },
      { page: 40, title: 'SECTION 39: FORCE MAJEURE AND EMERGENCY CLOSURES', text: 'The university is not financially liable for residential disruptions arising from weather emergencies, natural disasters, municipal infrastructure failures, or government quarantines.' },
      { page: 41, title: 'SECTION 40: AMENDMENTS AND CONTRACT EXECUTION', text: 'Housing authorities reserve the right to amend housing guidelines with thirty days written notice posted to the official university portal.' },

      // PAGE 42: CRITICAL PLANTED NEEDLE (DEADLINE & SIGNATURE)
      {
        page: 42,
        title: 'SECTION 41: KEY DATES, DEADLINES, AND ACKNOWLEDGEMENT',
        text: 'Important Calendar Requirements:\nAll annual housing renewal declarations must be submitted on or before December 15, 2026. Submissions after this date will be relegated to the general lottery waitlist. By signing or confirming your electronic agreement, you certify that you have read and agreed to adhere strictly to all residential terms.'
      }
    ];

    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      doc.addPage();

      // Header
      doc.fontSize(8).fillColor('#666666').text('OFFICIAL UNIVERSITY RESIDENCE MANUAL — 2026-2027 ACADEMIC YEAR', 50, 30, { align: 'center' });
      doc.moveTo(50, 42).lineTo(560, 42).strokeColor('#dddddd').stroke();

      // Heading
      doc.moveDown(2);
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#111827').text(ch.title, 50, 60);

      // Body text
      doc.moveDown(1);
      doc.fontSize(10).font('Helvetica').fillColor('#374151').lineGap(4).text(ch.text, 50, 95, { width: 510, align: 'justify' });

      // Footer with page number
      doc.fontSize(9).font('Helvetica').fillColor('#9ca3af').text(`Page ${ch.page} of 42`, 50, 710, { align: 'center', lineBreak: false });
    }

    doc.end();
    writeStream.on('finish', () => resolve(RULEBOOK_PATH));
    writeStream.on('error', reject);
  });
}
