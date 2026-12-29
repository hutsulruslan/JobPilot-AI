import type { CallToolResult } from "@modelcontextprotocol/server";
import type { z } from "zod";

function json(value: unknown): CallToolResult["content"] {
  return [{ type: "text", text: JSON.stringify(value) }];
}

export function success(value: Record<string, unknown>): CallToolResult {
  return { content: json(value) };
}

/** A refusal the model can act on: what is wrong and the one thing to do next. */
export function refusal(
  code: string,
  message: string,
  nextStep: string,
  details: Record<string, unknown> = {},
): CallToolResult {
  return { isError: true, content: json({ error: { code, message, next_step: nextStep, ...details } }) };
}

export function invalidInput(error: z.ZodError, nextStep: string, details?: Record<string, unknown>) {
  const problems = error.issues
    .slice(0, 10)
    .map((issue) => ({ field: issue.path.join(".") || "input", problem: issue.message }));
  return refusal("invalid_input", "The input does not match the schema.", nextStep, { problems, ...details });
}

/** Logs the cause for the developer. The client gets no internal details. */
export function internalError(tool: string, cause: { code?: string; message: string }) {
  console.error(`MCP tool ${tool} failed:`, cause.code, cause.message);
  return refusal(
    "internal_error",
    "JobPilot could not complete this call.",
    "Retry this call once. If it fails again, stop the run and tell the user.",
  );
}
