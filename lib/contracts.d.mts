export const PROFILE_ENUMS: Readonly<Record<string, readonly string[]>>;
export function isAllowedProfileValue(field: string, value: unknown): boolean;
export function validateProfileSettings(input?: Record<string, unknown>): Record<string, string>;
export function validateProfileBasics(input?: Record<string, unknown>): Record<string, string>;
export function toPublicErrorMessage(error: unknown, fallback?: string): string;

export const DATABASE_ENUMS: Readonly<Record<string, readonly string[]>>;
export function validateCampaignPayload(campaign: unknown, questions: unknown): Record<string, string>;
export function validateQuestionBankItem(item: unknown): Record<string, string>;
