import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ApiCurrentScenario, ApiRunStatus } from "../../../types/api";

import { ApiError } from "../api/api-error";
import {
  cancelTestRun,
  createTestRun,
  getRunEventsUrl,
  getTestRun,
  getTestRuns,
  rerunTestRun,
} from "../api/test-run-api";

import { isRunFinished } from "../utils/is-run-finished";
import { readRunUpdate } from "../utils/read-run-update";
import { toTestRun } from "../utils/to-test-run";

const TEST_RUNS_KEY = ["test-runs"];

const LIST_REFRESH_INTERVAL = 3000;

const MAX_RETRIES = 3;
const NOT_FOUND_STATUS = 404;

function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && error.status === NOT_FOUND_STATUS) {
    return false;
  }

  return failureCount < MAX_RETRIES;
}

export function useCreateTestRun() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTestRun,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TEST_RUNS_KEY,
        exact: true,
      });
    },
  });
}

export function useRerunTestRun() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: rerunTestRun,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TEST_RUNS_KEY,
        exact: true,
      });
    },
  });
}

export function useCancelTestRun() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelTestRun,

    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: TEST_RUNS_KEY,
      });
    },
  });
}

export function useTestRuns() {
  return useQuery({
    queryKey: TEST_RUNS_KEY,
    queryFn: async () => {
      const apiRuns = await getTestRuns();
      const testRuns = apiRuns.map(toTestRun);

      return testRuns.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    },
    refetchInterval: (query) => {
      if (query.state.status === "error") {
        return false;
      }

      const testRuns = query.state.data ?? [];

      const hasRunInProgress = testRuns.some(
        (testRun) => !isRunFinished(testRun.status),
      );

      return hasRunInProgress ? LIST_REFRESH_INTERVAL : false;
    },
  });
}

export function useTestRun(id: string | undefined) {
  return useQuery({
    queryKey: [...TEST_RUNS_KEY, id],
    queryFn: () => {
      if (!id) {
        throw new Error("Test Run ID is missing");
      }

      return getTestRun(id);
    },
    enabled: Boolean(id),
    retry: shouldRetry,
  });
}

export function useTestRunUpdates(
  id: string | undefined,
  runStatus: ApiRunStatus | undefined,
): ApiCurrentScenario | null {
  const queryClient = useQueryClient();
  const [currentScenario, setCurrentScenario] =
    useState<ApiCurrentScenario | null>(null);

  const shouldListen =
    id !== undefined && runStatus !== undefined && !isRunFinished(runStatus);

  useEffect(() => {
    if (!id || !shouldListen) {
      return;
    }

    const eventSource = new EventSource(getRunEventsUrl(id), {
      withCredentials: true,
    });

    eventSource.onmessage = (event: MessageEvent<string>) => {
      const runUpdate = readRunUpdate(event.data);

      if (runUpdate === null) {
        // Reload the run from the API so the page still shows the latest state
        void queryClient.invalidateQueries({
          queryKey: [...TEST_RUNS_KEY, id],
        });
        return;
      }

      queryClient.setQueryData([...TEST_RUNS_KEY, id], runUpdate.run);
      setCurrentScenario(runUpdate.currentScenario);
    };

    eventSource.onerror = () => {
      // The browser stops retrying only when the server refuses (such as 401 or 404), so reload the run to show why
      if (eventSource.readyState === EventSource.CLOSED) {
        void queryClient.invalidateQueries({
          queryKey: [...TEST_RUNS_KEY, id],
        });
      }
    };

    return () => {
      eventSource.close();
    };
  }, [id, shouldListen, queryClient]);

  return currentScenario;
}
