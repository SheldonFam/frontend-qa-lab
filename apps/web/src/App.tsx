import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AppLayout } from "./app/layouts/app-layout";
import { NotFoundPage } from "./app/pages/not-found-page";
import { RequireSignIn } from "./features/auth/components/require-sign-in";
import { SignInPage } from "./features/auth/pages/sign-in-page";
import { ErrorBoundary } from "./components/feedback/error-boundary";
import { ErrorState } from "./components/feedback/error-state";
import { LoadingState } from "./components/feedback/loading-state";

// Pages after sign-in load their code only when opened, so the sign-in page downloads less
const TestRunsPage = lazy(
  () => import("./features/test-runs/pages/test-runs-page"),
);
const TestConfigurationPage = lazy(
  () => import("./features/test-configuration/pages/test-configuration-page"),
);
const TestRunDetailPage = lazy(
  () => import("./features/test-runs/pages/test-run-detail-page"),
);
const TestRunReportPage = lazy(
  () => import("./features/test-runs/pages/test-run-report-page"),
);

function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignInPage />} />

      <Route element={<RequireSignIn />}>
        {/* Outside the app layout, so the report reads and prints like a document */}
        <Route
          path="/test-runs/:id/report"
          element={
            <ErrorBoundary
              fallback={
                <ErrorState
                  title="Something went wrong"
                  message="This page could not be shown. Try reloading it."
                  onRetry={() => window.location.reload()}
                />
              }
            >
              <Suspense
                fallback={<LoadingState message="Loading page..." fullScreen />}
              >
                <TestRunReportPage />
              </Suspense>
            </ErrorBoundary>
          }
        />

        <Route path="/" element={<AppLayout />}>
          <Route index element={<Navigate to="/test-runs" replace />} />
          <Route path="test-runs" element={<TestRunsPage />} />
          <Route
            path="test-configuration"
            element={<TestConfigurationPage />}
          />
          <Route path="test-runs/:id" element={<TestRunDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
