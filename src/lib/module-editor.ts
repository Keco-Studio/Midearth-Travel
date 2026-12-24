import { validateFieldDefinition } from "./content-rules.ts";
import { homeModuleSeeds } from "../data/cms-seed.ts";
import type {
  ContentValue,
  FieldDefinition,
  HomeModuleId,
  HomeModuleRecord,
} from "../types/cms.ts";

export type FieldViewModel = {
  definition: FieldDefinition;
  value: ContentValue | "";
  errors: string[];
};

export type ModuleValidationResult = Record<string, string[]>;

export type ImageFieldAction =
  | { kind: "reset"; value: string }
  | { kind: "remove"; value: "" };

export function getImageFieldAction(
  moduleId: HomeModuleId,
  definition: FieldDefinition,
): ImageFieldAction {
  if (definition.allowEmpty) {
    return { kind: "remove", value: "" };
  }

  const seedValue = homeModuleSeeds.find((module) => module.id === moduleId)?.data[
    definition.key
  ];

  return {
    kind: "reset",
    value: typeof seedValue === "string" ? seedValue : "",
  };
}

export function getHomeModuleEditorKey(module: HomeModuleRecord): string {
  return `${module.id}:${module.updatedAt}:${module.draftVersion ?? "published"}`;
}

export function getFieldSectionHeader(
  moduleId: HomeModuleRecord["id"],
  fieldKey: string,
): string | null {
  if (moduleId === "bookingPage") {
    if (fieldKey === "confirmationEmailSubjectEn") {
      return "Payment success email — English";
    }
    if (fieldKey === "confirmationEmailSubjectZh") {
      return "Payment success email — Chinese";
    }
  }
  if (moduleId === "bookingPage" || moduleId === "contactPage") {
    return fieldKey === "backgroundImage" ? "Page media & copy" : null;
  }
  if (moduleId === "aboutSection") {
    if (fieldKey === "whatsappLabel") {
      return "English Service pages — WhatsApp";
    }
    if (fieldKey === "wechatLabel") {
      return "Chinese Service pages — WeChat";
    }
    return null;
  }
  if (moduleId !== "hero") return null;
  const cardMatch = /^card(\d)IconImage$/.exec(fieldKey);
  if (cardMatch) return `Feature card ${cardMatch[1]}`;
  if (fieldKey === "stat1Value") return "Stats";
  if (fieldKey === "primaryButtonText") return "Buttons";
  if (fieldKey === "titleMainFontSizeEn") return "Responsive typography sizes";
  if (fieldKey === "backgroundImage") return "Hero media & headline";
  return null;
}

export function getSliderFieldSettings(
  definition: FieldDefinition,
  value: ContentValue | "",
): {
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  value: number;
} {
  const min = definition.min ?? 0;
  const max = definition.max ?? 100;
  const step = definition.step ?? 1;
  const configuredDefault = definition.defaultValue ?? min;
  const defaultValue = Math.min(max, Math.max(min, configuredDefault));
  const numericValue =
    typeof value === "number" && Number.isFinite(value) ? value : defaultValue;

  return {
    min,
    max,
    step,
    defaultValue,
    value: Math.min(max, Math.max(min, numericValue)),
  };
}

export function getFieldValue(module: HomeModuleRecord, key: string): ContentValue | "" {
  return module.data[key] ?? "";
}

export function getModuleFieldViewModels(module: HomeModuleRecord): FieldViewModel[] {
  return module.fields.map((definition) => {
    const value = getFieldValue(module, definition.key);

    return {
      definition,
      value,
      errors: validateFieldDefinition({
        ...definition,
        value,
      }),
    };
  });
}

export function validateModuleData(module: HomeModuleRecord): ModuleValidationResult {
  return getModuleFieldViewModels(module).reduce<ModuleValidationResult>((result, field) => {
    if (field.errors.length > 0) {
      result[field.definition.key] = field.errors;
    }

    return result;
  }, {});
}
