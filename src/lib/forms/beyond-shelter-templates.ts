export type TemplateFieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "email"
  | "phone"
  | "yes_no"
  | "select"
  | "multiselect"
  | "checkbox"
  | "currency"
  | "signature";

export type TemplateField = {
  id: string;
  type: TemplateFieldType;
  label: string;
  helpText: string;
  required: boolean;
  options?: string[];
};

export type TemplateSection = {
  id: string;
  title: string;
  description: string;
  fields: TemplateField[];
};

export type TemplateDefinition = {
  schemaVersion: 1;
  title: string;
  description: string;
  sections: TemplateSection[];
};

type TemplateRecord = {
  id: string;
  name: string;
  description: string;
  definition: TemplateDefinition;
};

function field(
  id: string,
  type: TemplateFieldType,
  label: string,
  required = false,
  options?: string[],
  helpText = ""
): TemplateField {
  return {
    id,
    type,
    label,
    helpText,
    required,
    ...(options ? { options } : {}),
  };
}

function section(
  id: string,
  title: string,
  fields: TemplateField[],
  description = ""
): TemplateSection {
  return { id, title, description, fields };
}

function definition(
  title: string,
  description: string,
  sections: TemplateSection[]
): TemplateDefinition {
  return { schemaVersion: 1, title, description, sections };
}

const riskStatuses = [
  "Concern identified",
  "No current concern",
  "Not yet known",
];

const readiness = ["Ready", "Pending", "Not needed"];

const templates: TemplateRecord[] = [
  {
    id: "individual-risk-assessment",
    name: "Individual Risk Assessment",
    description:
      "Resident-centred assessment of identified risks, protective factors and immediate responses.",
    definition: definition(
      "Individual Risk Assessment",
      "Record actual concerns and protective factors with the resident. Use a separate risk and safety action record for each concern requiring action.",
      [
        section("resident-details", "Resident details", [
          field("resident-reference", "text", "Resident reference", true),
          field("resident-name", "text", "Resident name", true),
          field("resident-address-room", "textarea", "Address and room"),
          field("assessment-date", "date", "Assessment date", true),
          field("worker", "text", "Worker", true),
          field("people-present", "textarea", "People present"),
          field("language-interpreter", "text", "Language or interpreter"),
          field("assessment-reason", "textarea", "Reason for assessment and source of information", true),
        ]),
        section("risk-areas", "Areas discussed", [
          field("housing-loss", "select", "Housing loss or no safe place to stay", false, riskStatuses),
          field("exploitation", "select", "Exploitation, trafficking or financial abuse", false, riskStatuses),
          field("abuse-harassment", "select", "Abuse, harassment or hate crime", false, riskStatuses),
          field("health-wellbeing", "select", "Health, medication or wellbeing", false, riskStatuses),
          field("basic-needs", "select", "Basic needs, income or self neglect", false, riskStatuses),
          field("shared-living", "select", "Shared living, visitors or personal safety", false, riskStatuses),
          field("fire-safety", "select", "Fire safety or evacuation needs", false, riskStatuses),
          field("other-concern", "textarea", "Other concern identified by resident or worker"),
          field("risk-entry-action", "textarea", "Risk entry or action required today"),
        ]),
        section("immediate-response", "Immediate response", [
          field("immediate-danger", "yes_no", "Is anyone in immediate danger?", true),
          field("action-taken", "textarea", "What did you do and when?"),
          field("resident-safety-views", "textarea", "Resident's views, preferred safety steps and safe contacts"),
          field("safeguarding-referral", "textarea", "Manager or safeguarding referral and decision"),
          field("checks-required", "textarea", "What needs checking and by when?"),
        ]),
      ]
    ),
  },
  {
    id: "individual-risk-safety-action",
    name: "Individual Risk and Safety Action",
    description:
      "A separate action record for each identified concern, including evidence, safety measures and review.",
    definition: definition(
      "Individual Risk and Safety Action",
      "Copy this record for each concern. Judge likelihood and impact using the facts and the person's account.",
      [
        section("risk-identification", "Resident and concern details", [
          field("resident-reference", "text", "Resident reference", true),
          field("risk-entry-number", "text", "Risk entry number"),
          field("concern", "textarea", "Concern, who may be harmed and how", true),
          field("evidence", "textarea", "Evidence, date and source. Record what is uncertain."),
          field("resident-views", "textarea", "Resident's views and what already helps keep them safe"),
        ]),
        section("risk-assessment", "Risk assessment", [
          field("likelihood-before", "select", "Likelihood before actions", true, ["Low", "Medium", "High"]),
          field("likelihood-reasons", "textarea", "Reasons for likelihood rating"),
          field("impact-before", "select", "Impact before actions", true, ["Low", "Medium", "High"]),
          field("impact-reasons", "textarea", "Reasons for impact rating"),
        ]),
        section("safety-actions", "Safety measures and actions", [
          field("safety-measures", "textarea", "Agreed safety measures", true),
          field("action-owner", "text", "Who will act?", true),
          field("action-deadline", "date", "Action deadline"),
          field("referral-escalation", "textarea", "Referral, escalation or information-sharing decision and record reference"),
          field("remaining-risk", "textarea", "Risk remaining after actions and reason"),
          field("review-trigger", "textarea", "Review trigger"),
        ]),
        section("review-and-acknowledgement", "Review and acknowledgement", [
          field("review-date", "date", "Review date", true),
          field("responsible-worker", "text", "Responsible worker", true),
          field("resident-comments", "textarea", "Resident comments or acknowledgement"),
          field("resident-response-date", "date", "Resident response date"),
          field("worker-signature", "signature", "Worker signature"),
          field("manager-review", "textarea", "Manager review if needed"),
        ]),
      ]
    ),
  },
  {
    id: "my-support-plan",
    name: "My Support Plan",
    description:
      "A resident-centred support plan recording preferences, goals, actions and expected outcomes.",
    definition: definition(
      "My Support Plan",
      "Agree what the resident wants to achieve, the steps they want help with, and how you will know the help made a difference.",
      [
        section("plan-details", "About me and my preferences", [
          field("resident-reference", "text", "Resident reference", true),
          field("resident-name", "text", "Resident name", true),
          field("plan-date", "date", "Plan date", true),
          field("worker", "text", "Worker or keyworker", true),
          field("contact-details", "text", "Contact details"),
          field("preferred-language", "text", "Preferred language"),
          field("access-adjustments", "textarea", "Access adjustments"),
          field("what-matters", "textarea", "What matters to me now and what I already manage"),
          field("support-arrangements", "textarea", "What Beyond Shelter will help me with and how often we will meet"),
          field("first-review-date", "date", "First review date"),
          field("next-contact", "text", "Next contact"),
        ]),
        section("resident-goals", "My goals", [
          field("housing-rent-goal", "textarea", "Housing and rent: my goal and current barrier"),
          field("housing-actions", "textarea", "Housing and rent: resident and worker actions and deadline"),
          field("housing-outcome", "textarea", "Housing and rent: evidence or outcome to look for"),
          field("id-benefits-goal", "textarea", "ID and benefits: my goal and current barrier"),
          field("id-benefits-actions", "textarea", "ID and benefits: resident and worker actions and deadline"),
          field("id-benefits-outcome", "textarea", "ID and benefits: evidence or outcome to look for"),
          field("health-goal", "textarea", "GP and health: my goal and current barrier"),
          field("health-actions", "textarea", "GP and health: resident and worker actions and deadline"),
          field("health-outcome", "textarea", "GP and health: evidence or outcome to look for"),
          field("community-goal", "textarea", "English and community: my goal and current barrier"),
          field("community-actions", "textarea", "English and community: resident and worker actions and deadline"),
          field("community-outcome", "textarea", "English and community: evidence or outcome to look for"),
          field("other-goal", "textarea", "Move on or other goal"),
          field("other-actions", "textarea", "Other goal: actions and deadline"),
          field("other-outcome", "textarea", "Other goal: evidence or outcome to look for"),
        ]),
      ]
    ),
  },
  {
    id: "my-plan-first-review",
    name: "My Plan and First Review",
    description:
      "Record agreement to a support plan and the first review of progress.",
    definition: definition(
      "My Plan and First Review",
      "Complete the agreement together. Use the progress review form for later reviews and attach further goals if needed.",
      [
        section("plan-agreement", "Plan details and agreement", [
          field("resident-reference", "text", "Resident reference", true),
          field("plan-version-date", "text", "Plan version and date"),
          field("resident-agreed-actions", "textarea", "What I agreed to do and what helps me take part"),
          field("missed-meeting-plan", "textarea", "What to do if I miss a meeting or need more help"),
          field("plan-changes", "textarea", "What I want to change or add to the plan"),
          field("resident-signature", "signature", "Resident signature or response"),
          field("resident-signature-date", "date", "Resident response date"),
          field("keyworker-signature", "signature", "Keyworker signature"),
          field("keyworker-signature-date", "date", "Keyworker signature date"),
          field("interpreter-copy", "textarea", "Interpreter and language; copy provided, how and when"),
        ]),
        section("first-review", "First review and progress", [
          field("review-date", "date", "Review date", true),
          field("people-present", "textarea", "People present"),
          field("changes-progress", "textarea", "What has changed for me? My views and evidence of progress."),
          field("outstanding-actions", "textarea", "What still needs doing? Record barriers, owner and dates."),
          field("risk-support-change", "textarea", "Any change to the risk assessment or support frequency?"),
          field("next-review-date", "date", "Date of next review"),
          field("next-review-worker", "text", "Keyworker responsible for next review"),
        ]),
      ]
    ),
  },
  {
    id: "your-support-agreement",
    name: "Your Support Agreement",
    description:
      "Resident-facing support agreement with contact arrangements, expectations and acknowledgement.",
    definition: definition(
      "Your Support Agreement",
      "This agreement explains the support the resident and Beyond Shelter UK CIC have agreed. Keep a copy and ask for anything unclear to be explained.",
      [
        section("agreement-details", "Agreement information", [
          field("resident-name", "text", "Your name", true),
          field("agreement-date", "date", "Date", true),
          field("keyworker", "text", "Your keyworker"),
          field("keyworker-contact", "text", "Keyworker contact details"),
          field("meeting-arrangements", "textarea", "When and how we will meet"),
          field("language-interpreter", "text", "Preferred language or interpreter"),
          field("complaints-contact", "textarea", "Manager or complaints contact"),
        ]),
        section("support-arrangements", "Support arrangements", [
          field("support-needs", "multiselect", "Areas where support may be provided", false, [
            "ID or immigration status documents",
            "GP registration and health access",
            "English classes",
            "Benefits applications",
            "Housing options",
            "Other agreed support",
          ]),
          field("support-details", "textarea", "What support will be provided and agreed follow-up actions"),
          field("communication-needs", "textarea", "Communication, interpreter or other access arrangements"),
          field("information-use", "textarea", "Information-use explanation and any necessary referrals discussed"),
        ]),
        section("resident-expectations", "Resident responsibilities and expectations", [
          field("resident-preferences", "textarea", "What help the resident wants and how best to contact them"),
          field("missed-meetings", "textarea", "How the resident should tell the keyworker about missed meetings"),
          field("changed-circumstances", "textarea", "How to report a change in circumstances or feeling unsafe"),
          field("unsuitable-activity", "textarea", "How the resident can raise concerns about unsuitable activities or referrals"),
          field("home-rights", "textarea", "Accommodation agreement, rent, charges and housing rights discussed"),
          field("complaint-process", "textarea", "How to raise a concern or complaint"),
        ]),
        section("acknowledgement", "Acknowledgement and signatures", [
          field("resident-signature", "signature", "Resident signature or response"),
          field("resident-signature-date", "date", "Resident signature date"),
          field("worker-signature", "signature", "Worker signature"),
          field("worker-signature-date", "date", "Worker signature date"),
          field("interpreter-explanation", "textarea", "Interpreter or explanation given"),
          field("copy-provided", "text", "Copy provided and date"),
        ]),
      ]
    ),
  },
  {
    id: "housing-benefit-checklist",
    name: "Housing Benefit Claim Checklist",
    description:
      "Track the evidence and documents requested to support a housing benefit claim.",
    definition: definition(
      "Housing Benefit Claim Checklist",
      "Complete one checklist per resident. Check the council's route for supported accommodation against the accommodation and claimant circumstances.",
      [
        section("claim-details", "Resident and claim details", [
          field("resident-reference", "text", "Resident reference", true),
          field("worker", "text", "Worker"),
          field("checklist-date", "date", "Checklist date"),
          field("property-room", "text", "Property and room"),
          field("move-in-date", "date", "Move-in date"),
          field("rent-liability-start", "date", "Rent liability start date"),
          field("legal-landlord", "text", "Legal landlord"),
          field("accommodation-category", "text", "Accommodation category"),
          field("claim-route", "textarea", "Claim route checked with council, date and response"),
          field("existing-housing-costs", "textarea", "Existing Housing Benefit or Universal Credit housing costs; check for overlap"),
        ]),
        section("evidence-checklist", "Required information and evidence", [
          field("identity-evidence", "select", "Identity, immigration status and public funds position", true, readiness),
          field("identity-evidence-location", "text", "Identity evidence location or action"),
          field("ni-evidence", "select", "National Insurance number or steps taken if missing", true, readiness),
          field("ni-evidence-location", "text", "National Insurance evidence location or action"),
          field("tenancy-evidence", "select", "Signed accommodation agreement or evidence of liability", true, readiness),
          field("tenancy-evidence-location", "text", "Accommodation agreement evidence location or action"),
          field("rent-evidence", "select", "Base rent, itemised charges and payment frequency", true, readiness),
          field("rent-evidence-location", "text", "Rent evidence location or action"),
          field("household-evidence", "select", "Household, income, benefits, savings and bank evidence requested", true, readiness),
          field("household-evidence-location", "text", "Household and financial evidence location or action"),
          field("support-records", "select", "Support records requested by the council", false, readiness),
          field("support-records-location", "text", "Support records location or action"),
          field("council-authority", "select", "Authority for worker to speak with council if needed", false, readiness),
          field("council-authority-location", "text", "Authority evidence location or action"),
        ]),
        section("outstanding-evidence", "Outstanding evidence and next actions", [
          field("missing-items", "textarea", "Missing evidence and outstanding items"),
          field("next-action", "textarea", "Next action and who is responsible"),
          field("action-deadline", "date", "Next action deadline"),
          field("council-contact-proof", "textarea", "Council contact and proof of contact"),
          field("worker-signature", "signature", "Worker signature"),
          field("check-date", "date", "Date checked"),
        ]),
      ]
    ),
  },
  {
    id: "housing-benefit-follow-up",
    name: "Housing Benefit Submission and Follow-up",
    description:
      "Track rent and funding checks, claim submission, council decisions and resident follow-up.",
    definition: definition(
      "Housing Benefit Submission and Follow-up",
      "Record what was submitted, what the council decided, and what the resident needs to know.",
      [
        section("rent-funding-checks", "Rent and funding checks", [
          field("resident-reference", "text", "Resident reference", true),
          field("worker", "text", "Worker"),
          field("check-date", "date", "Check date"),
          field("base-rent", "currency", "Base rent"),
          field("rent-frequency", "select", "Rent frequency", true, ["Weekly", "Fortnightly", "Four-weekly", "Monthly", "Other"]),
          field("rent-schedule-reference", "text", "Rent schedule reference"),
          field("eligible-charges", "textarea", "Itemised eligible charges requested and schedule reference"),
          field("ineligible-charges", "textarea", "Ineligible charges, separate support costs and funding source"),
          field("resident-shortfall", "textarea", "Resident payment or estimated shortfall discussed, date and terms used"),
        ]),
        section("claim-tracking", "Claim submission and council tracking", [
          field("submission-date", "date", "Claim submitted date"),
          field("submission-channel", "text", "Submission channel"),
          field("council-reference", "text", "Council reference"),
          field("evidence-submitted", "textarea", "Evidence submitted, date and receipt reference"),
          field("council-request", "textarea", "Council request or missing item"),
          field("response-due-date", "date", "Response due date"),
          field("response-owner", "text", "Who will respond?"),
        ]),
        section("decision-and-resident", "Decision and resident communication", [
          field("decision-date", "date", "Decision date"),
          field("decision-outcome", "select", "Decision outcome", false, ["Award", "Refusal", "Pending", "Other"]),
          field("award-start-date", "date", "Award start date"),
          field("confirmed-payee", "text", "Confirmed payee"),
          field("payment-frequency", "text", "Payment frequency"),
          field("confirmed-amount", "currency", "Confirmed amount"),
          field("review-appeal-deadline", "date", "Review or appeal deadline stated in decision"),
          field("decision-explained", "textarea", "Decision explained to resident"),
          field("shortfall-arrears", "textarea", "Any shortfall or arrears and resident's response"),
        ]),
        section("follow-up", "Follow-up actions", [
          field("next-steps", "textarea", "Next steps"),
          field("council-contact-owner", "text", "Who will contact the council?"),
          field("next-action-date", "date", "Next action due date"),
          field("change-reporting", "textarea", "How the resident will report changes such as a move or change in income"),
          field("worker-signature", "signature", "Worker signature"),
          field("next-check-date", "date", "Next check date"),
        ]),
      ]
    ),
  },
  {
    id: "one-bedroom-tenancy",
    name: "One Bedroom Flat Tenancy Agreement",
    description:
      "Assured periodic tenancy details for the parties, property, rent, bills, support and signatures.",
    definition: definition(
      "One Bedroom Flat Tenancy Agreement",
      "Assured periodic tenancy in England. Complete the editable particulars and retain the standard agreement clauses with the tenancy paperwork.",
      [
        section("people-property", "Tenant, landlord and property details", [
          field("landlord-name", "textarea", "Full legal name of landlord and any joint landlords", true),
          field("landlord-notice-address", "textarea", "Postal address in England or Wales for notices to the landlord", true),
          field("tenant-name", "text", "Tenant's full name", true),
          field("property-address", "textarea", "Full property address", true),
          field("exclusive-flat", "text", "Flat let exclusively to this tenant"),
          field("permitted-child", "text", "Child permitted to live with the tenant"),
          field("possession-date", "date", "First date entitled to possession", true),
          field("rent-period", "select", "Rent period", true, ["Weekly", "Fortnightly", "Four-weekly", "Monthly", "Other"]),
          field("rent-period-start", "date", "Start of each rent period"),
          field("repairs-contact", "text", "Repairs contact"),
          field("emergency-contact", "text", "Emergency contact"),
        ]),
        section("rent-payments", "Rent, payments and bills", [
          field("core-rent", "currency", "Core rent per period", true),
          field("included-housing-services", "textarea", "Housing services included in rent, item and amount"),
          field("total-rent", "currency", "Total rent due per period", true),
          field("payment-due-dates", "textarea", "First and subsequent payment due dates"),
          field("payment-details", "textarea", "Payee, payment method and reference"),
          field("bills-included", "textarea", "Bills included in rent"),
          field("bills-landlord", "textarea", "Bills payable separately to landlord or agent"),
          field("bills-suppliers", "textarea", "Bills tenant pays directly to suppliers"),
          field("deposit-amount", "currency", "Deposit agreed and amount received"),
          field("deposit-date", "date", "Deposit date received"),
        ]),
        section("support-arrangements", "Support arrangements and benefits", [
          field("support-purpose", "textarea", "Purpose and individual support arrangements"),
          field("support-plan-reference", "text", "Separate support plan reference"),
          field("benefit-payment-arrangements", "textarea", "How benefit paid directly to landlord is credited to the tenant's rent account"),
          field("rent-statement", "textarea", "How the tenant can request a rent statement"),
        ]),
        section("tenancy-particulars", "Tenancy terms and conditions", [
          field("tenant-notice-period", "text", "Any shorter agreed tenant notice period"),
          field("prior-notice", "textarea", "Any applicable prior notice given at the outset"),
          field("special-schedules", "textarea", "Agreed schedules or additional particulars"),
        ]),
        section("signatures", "Declarations and signatures", [
          field("tenant-signature", "signature", "Tenant signature"),
          field("tenant-signature-date", "date", "Tenant signature date"),
          field("landlord-representative", "text", "Landlord or authorised representative name and role"),
          field("landlord-signature", "signature", "Signature for landlord"),
          field("landlord-signature-date", "date", "Landlord signature date"),
          field("interpreter-language", "text", "Interpreter or language used if requested"),
          field("schedules-supplied", "textarea", "Schedules supplied and date copy given"),
        ]),
      ]
    ),
  },
];


export type TemplateCatalogItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  purpose: string;
  sourcePages: string;
  sections: string[];
  accent: string;
};

const templatePresentation: Record<
  string,
  Omit<TemplateCatalogItem, "id" | "name" | "description" | "sections">
> = {
  "individual-risk-assessment": {
    category: "Risk & safety",
    purpose:
      "Record resident details, assess the identified risk areas, document their current status and record any immediate response.",
    sourcePages: "PDF pages 1 and 3",
    accent: "rose",
  },
  "individual-risk-safety-action": {
    category: "Risk & safety",
    purpose:
      "Document the concern, supporting evidence, likelihood and impact, safety measures, referrals and review arrangements.",
    sourcePages: "PDF pages 2 and 4",
    accent: "orange",
  },
  "my-support-plan": {
    category: "Support planning",
    purpose:
      "Capture what matters to the resident and organise support goals into practical actions with deadlines and expected outcomes.",
    sourcePages: "PDF page 5",
    accent: "blue",
  },
  "my-plan-first-review": {
    category: "Support planning",
    purpose:
      "Document the plan agreement, signatures and the first review of progress.",
    sourcePages: "PDF page 6",
    accent: "indigo",
  },
  "your-support-agreement": {
    category: "Agreements",
    purpose:
      "Present the support agreement information and record the resident's acknowledgement.",
    sourcePages: "PDF pages 7–11",
    accent: "violet",
  },
  "housing-benefit-checklist": {
    category: "Housing & benefits",
    purpose:
      "Provide a checklist for required evidence and record which supporting documents have been obtained.",
    sourcePages: "PDF pages 12, 14 and 16",
    accent: "emerald",
  },
  "housing-benefit-follow-up": {
    category: "Housing & benefits",
    purpose:
      "Record claim submission details, monitor council responses and document follow-up actions.",
    sourcePages: "PDF pages 13, 15 and 17",
    accent: "teal",
  },
  "one-bedroom-tenancy": {
    category: "Tenancy & housing",
    purpose:
      "Record the tenancy details and terms agreed between the relevant parties, including signatures.",
    sourcePages: "PDF pages 18–27",
    accent: "cyan",
  },
};

export const beyondShelterTemplateCatalogue: TemplateCatalogItem[] =
  templates.map((template) => {
    const presentation = templatePresentation[template.id];

    if (!presentation) {
      throw new Error(
        `Missing catalogue presentation for template: ${template.id}`
      );
    }

    return {
      id: template.id,
      name: template.name,
      description: template.description,
      ...presentation,
      sections: template.definition.sections.map(
        (templateSection) => templateSection.title
      ),
    };
  });
export function getBeyondShelterTemplate(id: string): TemplateRecord | null {
  return templates.find((template) => template.id === id) ?? null;
}

export function listBeyondShelterTemplateIds(): string[] {
  return templates.map((template) => template.id);
}
