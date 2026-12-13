import { Navigate, Outlet } from "react-router";

import { LoadingState } from "../../../components/feedback/loading-state";
import { authClient } from "../api/auth-client";

export function RequireSignIn() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <LoadingState message="Checking sign-in..." fullScreen />;
  }

  if (!session) {
    return <Navigate to="/sign-in" replace />;
  }

  return <Outlet />;
}
