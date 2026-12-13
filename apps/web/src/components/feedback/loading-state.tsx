import { Center, Loader, Stack, Text } from "@mantine/core";

const FULL_SCREEN_HEIGHT =
  "calc(100dvh - var(--app-shell-header-offset, 0rem))";

interface LoadingStateProps {
  message?: string;
  fullScreen?: boolean;
}

export function LoadingState({
  message = "Loading...",
  fullScreen = false,
}: LoadingStateProps) {
  let minimumHeight: number | string = 300;

  if (fullScreen) {
    minimumHeight = FULL_SCREEN_HEIGHT;
  }

  return (
    <Center mih={minimumHeight} role="status">
      <Stack align="center" gap="sm">
        <Loader size="lg" />
        <Text size="sm" c="dimmed">
          {message}
        </Text>
      </Stack>
    </Center>
  );
}
