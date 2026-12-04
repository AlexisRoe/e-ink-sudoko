import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { stubMatchMedia } from "e-ink-ui-lib/testing";
import { afterEach, beforeEach } from "vitest";
import { HOME_ROUTE, useNavigation } from "@/shared/navigation/navigation.store";
import { useStorageStatus } from "@/shared/storage/storage-status.store";

stubMatchMedia();

beforeEach(() => {
  useNavigation.setState({ route: HOME_ROUTE });
  useStorageStatus.setState({ saveFailed: false });
});

afterEach(() => {
  cleanup();
});
