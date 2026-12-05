import { useState } from "react";
import { Button, Stack, Text } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router";

import { authClient } from "../api/auth-client";

export function SignOutButton() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setErrorMessage(null);
    setIsSigningOut(true);

    try {
      const { error } = await authClient.signOut();

      if (error) {
        setErrorMessage("Could not sign out. Try again.");
        return;
      }

      queryClient.clear();
      navigate("/sign-in", { replace: true });
    } catch {
      setErrorMessage(
        "Cannot reach the server. Check that the API is running.",
      );
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <Stack gap="xs">
      <Text size="sm" c="dimmed" truncate>
        {session?.user.email}
      </Text>

      <Button
        variant="default"
        leftSection={<LogOut size={16} />}
        loading={isSigningOut}
        onClick={handleSignOut}
      >
        Sign out
      </Button>

      {errorMessage && (
        <Text size="sm" c="red">
          {errorMessage}
        </Text>
      )}
    </Stack>
  );
}
