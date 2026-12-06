import { Navigate, Route, Routes } from "react-router";
import { AppLayout } from "./app/layouts/app-layout";
import { TestRunsPage } from "./features/test-runs/pages/test-runs-page";
import { NotFoundPage } from "./app/pages/not-found-page";
import { TestConfigurationPage } from "./features/test-configuration/pages/test-configuration-page";
import { TestRunDetailPage } from "./features/test-runs/pages/test-run-detail-page";
import { RequireSignIn } from "./features/auth/components/require-sign-in";
import { SignInPage } from "./features/auth/pages/sign-in-page";

function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignInPage />} />

      <Route element={<RequireSignIn />}>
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
