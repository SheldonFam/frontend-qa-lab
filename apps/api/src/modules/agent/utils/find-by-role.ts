import type { Locator, Page } from "playwright";
import { createNameMatcher } from "./create-name-matcher.js";

type Role = Parameters<Page["getByRole"]>[0];

type FindByRoleResult =
  | { status: "visible"; visibleMatches: Locator; visibleCount: number }
  | { status: "hidden" }
  | { status: "not_found" };

export async function findByRole(
  page: Page,
  role: Role,
  name: string,
): Promise<FindByRoleResult> {
  const nameMatcher = createNameMatcher(name);

  // includeHidden would also read hidden text, such as an aria-hidden icon, into the name, so it would no longer match inspect_page
  const matches = page.getByRole(role, { name: nameMatcher });
  const visibleMatches = matches.filter({ visible: true });
  const visibleCount = await visibleMatches.count();

  if (visibleCount > 0) {
    return { status: "visible", visibleMatches, visibleCount };
  }

  const hiddenMatchCount =
    (await matches.count()) +
    (await page
      .getByRole(role, { name: nameMatcher, includeHidden: true })
      .count());

  if (hiddenMatchCount > 0) {
    return { status: "hidden" };
  }

  return { status: "not_found" };
}
