import type { FieldDefinition, HomeModuleDefinition, HomeModuleId } from "../types/cms.ts";

export const EXPECTED_HOME_MODULE_IDS = [
  "navbar",
  "hero",
  "hotSales",
  "toursSection",
  "categoryGrid",
  "exploreByMonth",
  "aboutSection",
  "testimonials",
  "finalCta",
  "newsletter",
  "footer",
] as const satisfies readonly HomeModuleId[];

export const EXPECTED_CONTENT_MODULE_IDS = [
  ...EXPECTED_HOME_MODULE_IDS,
  "bookingPage",
  "contactPage",
] as const satisfies readonly HomeModuleId[];

export const HOME_MODULES: readonly HomeModuleDefinition[] = [
  { id: "navbar", name: "Navigation" },
  { id: "hero", name: "Hero" },
  { id: "hotSales", name: "Hot Sales" },
  { id: "toursSection", name: "Featured Tours" },
  { id: "categoryGrid", name: "Destination Categories" },
  { id: "exploreByMonth", name: "Explore By Month" },
  { id: "aboutSection", name: "Travel Services" },
  { id: "testimonials", name: "Testimonials" },
  { id: "finalCta", name: "Final CTA" },
  { id: "newsletter", name: "Quote Request" },
  { id: "footer", name: "Footer" },
];

export const PAGE_CONTENT_MODULES: readonly HomeModuleDefinition[] = [
  { id: "bookingPage", name: "Booking Page" },
  { id: "contactPage", name: "Contact Us" },
];

export const FIXED_CONTENT_MODULES: readonly HomeModuleDefinition[] = [
  ...HOME_MODULES,
  ...PAGE_CONTENT_MODULES,
];

export const FORBIDDEN_FIELD_KEYS = [
  "layout",
  "columns",
  "order",
  "width",
  "height",
  "style",
  "className",
  "css",
  "html",
  "script",
  "fontSize",
  "gridTemplate",
  "component",
  "moduleType",
] as const;

export function validateHomeModuleRegistry(
  modules: readonly Pick<HomeModuleDefinition, "id">[],
): string[] {
  const errors: string[] = [];

  EXPECTED_HOME_MODULE_IDS.forEach((expectedId, index) => {
    const actualId = modules[index]?.id;
    if (actualId !== expectedId) {
      errors.push(`Homepage module at position ${index + 1} must be ${expectedId}.`);
    }
  });

  if (modules.length !== EXPECTED_HOME_MODULE_IDS.length) {
    errors.push(
      `Homepage module registry must contain exactly ${EXPECTED_HOME_MODULE_IDS.length} modules.`,
    );
  }

  return errors;
}

export function validateFieldDefinition(field: FieldDefinition): string[] {
  const errors: string[] = [];

  if (FORBIDDEN_FIELD_KEYS.includes(field.key as (typeof FORBIDDEN_FIELD_KEYS)[number])) {
    errors.push(
      `Field key ${field.key} is not allowed because CMS content cannot control layout.`,
    );
  }

  if (field.required && isEmptyValue(field.value)) {
    errors.push(`${field.label} is required.`);
  }

  if (
    typeof field.value === "string" &&
    typeof field.maxLength === "number" &&
    field.value.length > field.maxLength
  ) {
    errors.push(`${field.label} must be ${field.maxLength} characters or fewer.`);
  }

  if (
    field.type === "slider" &&
    field.value !== undefined &&
    field.value !== "" &&
    (typeof field.value !== "number" || !Number.isFinite(field.value))
  ) {
    errors.push(`${field.label} must be a number.`);
  }

  if (field.type === "slider" && typeof field.value === "number") {
    if (typeof field.min === "number" && field.value < field.min) {
      errors.push(`${field.label} must be ${field.min} or more.`);
    }
    if (typeof field.max === "number" && field.value > field.max) {
      errors.push(`${field.label} must be ${field.max} or less.`);
    }
  }

  return errors;
}

function isEmptyValue(value: FieldDefinition["value"]): boolean {
  return value === undefined || value === null || value === "";
}
