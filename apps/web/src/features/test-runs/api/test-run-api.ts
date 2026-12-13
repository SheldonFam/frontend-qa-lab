import type {
  ApiCreateTestRunInput,
  ApiErrorResponse,
  ApiRerunInput,
  ApiRerunScope,
  ApiSuccessResponse,
  ApiTestRun,
  ApiTestRunSummary,
} from "../../../types/api";

import { API_BASE_URL } from "../../../constants/api";
import { ApiError } from "./api-error";

const UNAUTHORIZED_STATUS = 401;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: "include",
    });
  } catch {
    throw new Error("Cannot reach the server. Check that the API is running.");
  }

  if (response.status === UNAUTHORIZED_STATUS) {
    // A full page load clears the saved session, so the sign-in check runs again
    window.location.assign("/sign-in");

    // Code keeps running until the sign-in page loads, so this never settles and no error shows in the meantime
    return new Promise<never>(() => {});
  }

  let body: ApiSuccessResponse<T> | ApiErrorResponse;

  try {
    body = (await response.json()) as ApiSuccessResponse<T> | ApiErrorResponse;
  } catch {
    throw new Error(
      `The server sent an unexpected answer (${response.status}).`,
    );
  }

  if (!body.success) {
    throw new ApiError(body.error.message, response.status);
  }

  if (!response.ok) {
    throw new ApiError(`Request failed (${response.status})`, response.status);
  }

  return body.data;
}

export function createTestRun(
  input: ApiCreateTestRunInput,
): Promise<ApiTestRun> {
  return request<ApiTestRun>("/runs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
}

export function getTestRuns(): Promise<ApiTestRunSummary[]> {
  return request<ApiTestRunSummary[]>("/runs");
}

export function getTestRun(runId: string): Promise<ApiTestRun> {
  return request<ApiTestRun>(`/runs/${encodeURIComponent(runId)}`);
}

export function cancelTestRun(runId: string): Promise<ApiTestRun> {
  return request<ApiTestRun>(`/runs/${encodeURIComponent(runId)}/cancel`, {
    method: "POST",
  });
}

interface RerunTestRunVariables {
  runId: string;
  scope: ApiRerunScope;
}

export function rerunTestRun({
  runId,
  scope,
}: RerunTestRunVariables): Promise<ApiTestRun> {
  const input: ApiRerunInput = { scope };

  return request<ApiTestRun>(`/runs/${encodeURIComponent(runId)}/rerun`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
}

export function getRunEventsUrl(runId: string): string {
  return `${API_BASE_URL}/runs/${encodeURIComponent(runId)}/events`;
}

export function getScenarioScreenshotUrl(
  runId: string,
  scenarioId: string,
): string {
  const baseUrl = API_BASE_URL.replace(/\/$/, "");

  return `${baseUrl}/runs/${encodeURIComponent(runId)}/scenarios/${encodeURIComponent(scenarioId)}/screenshot`;
}
