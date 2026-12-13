import { useState } from "react";
import {
  Alert,
  Button,
  Center,
  Group,
  PasswordInput,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { ScanSearch } from "lucide-react";
import { Navigate, useNavigate } from "react-router";

import { LoadingState } from "../../../components/feedback/loading-state";
import { APP_NAME } from "../../../constants/app";
import { authClient } from "../api/auth-client";
import { SignInIntro } from "../components/sign-in-intro";
import { getSignInErrorMessage } from "../utils/get-sign-in-error-message";

interface SignInFormValues {
  email: string;
  password: string;
}

export function SignInPage() {
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const form = useForm<SignInFormValues>({
    mode: "controlled",
    initialValues: {
      email: "",
      password: "",
    },

    validate: {
      email: (value) => (value.trim() ? null : "Enter your email"),
      password: (value) => (value ? null : "Enter your password"),
    },
  });

  if (isPending) {
    return <LoadingState message="Checking sign-in..." fullScreen />;
  }

  if (session) {
    return <Navigate to="/test-runs" replace />;
  }

  async function handleSubmit(values: SignInFormValues) {
    setErrorMessage(null);
    setIsSigningIn(true);

    try {
      const { error } = await authClient.signIn.email({
        email: values.email.trim(),
        password: values.password,
      });

      if (error) {
        setErrorMessage(getSignInErrorMessage(error.status));
        return;
      }

      navigate("/test-runs", { replace: true });
    } catch {
      setErrorMessage(
        "Cannot reach the server. Check that the API is running.",
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing={0} mih="100dvh">
      <title>{`Sign in · ${APP_NAME}`}</title>

      <Center visibleFrom="md" p="xl" bg="var(--mantine-primary-color-filled)">
        <SignInIntro />
      </Center>

      <Center p="xl" bg="var(--mantine-color-body)">
        <Stack w="100%" maw={360} gap="xl">
          <Group gap="xs" hiddenFrom="md">
            <ScanSearch size={22} />

            <Text fw={700}>{APP_NAME}</Text>
          </Group>

          <form noValidate onSubmit={form.onSubmit(handleSubmit)}>
            <Stack gap="lg">
              <Title order={1} size="h2">
                Sign in
              </Title>

              {errorMessage && (
                <Alert color="red" title="Sign-in failed">
                  {errorMessage}
                </Alert>
              )}

              <TextInput
                id="email"
                name="email"
                label="Email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                placeholder="name@company.com"
                required
                {...form.getInputProps("email")}
              />

              <PasswordInput
                id="password"
                name="password"
                label="Password"
                autoComplete="current-password"
                required
                {...form.getInputProps("password")}
              />

              <Button type="submit" loading={isSigningIn}>
                Sign in
              </Button>
            </Stack>
          </form>

          <Text size="sm" c="dimmed">
            No account? Ask the owner of this app to create one.
          </Text>
        </Stack>
      </Center>
    </SimpleGrid>
  );
}
