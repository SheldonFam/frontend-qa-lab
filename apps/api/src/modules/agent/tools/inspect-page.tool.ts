import type { Locator } from "playwright";
import { z } from "zod";

import type { Tool } from "../types/tool.types.js";
import { isRecord } from "../utils/is-record.js";
import { toReadableAddress } from "../utils/to-readable-address.js";

const MAX_LINKS = 50;
const MAX_IMAGES = 50;
const MAX_FORM_ELEMENTS = 50;
// A form element can disappear while it is read, and Playwright would otherwise wait for it
const FORM_ELEMENT_TIMEOUT_MS = 1000;

type InspectPageResult = {
  url: string;
  title: string;
  headings: {
    level: number;
    name: string;
  }[];
  buttons: {
    name: string;
    disabled: boolean;
  }[];
  links: {
    name: string;
    href: string | null;
  }[];
  images: {
    name: string;
  }[];
  metadata: {
    totalLinks: number;
    collectedLinks: number;
    truncated: boolean;
  };
  formElements: FormElement[];
};

type FormElement = {
  tagName: "input" | "textarea" | "select";
  type: string | null;
  role: string | null;
  name: string | null;
  placeholder: string | null;
  disabled: boolean;
  options?: {
    text: string;
    value: string;
  }[];
};

type FormElementDetails = Omit<FormElement, "role" | "name">;

type PageItems = {
  headings: InspectPageResult["headings"];
  buttons: InspectPageResult["buttons"];
  links: InspectPageResult["links"];
  images: InspectPageResult["images"];
};

function collectPageItems(nodes: unknown, pageItems: PageItems): void {
  if (!Array.isArray(nodes)) {
    return;
  }

  for (const node of nodes) {
    if (!isRecord(node)) {
      continue;
    }

    const name = typeof node.name === "string" ? node.name : "";

    if (node.role === "heading" && name.length > 0) {
      pageItems.headings.push({
        level: typeof node.level === "number" ? node.level : 0,
        name,
      });
    }

    if (node.role === "button") {
      pageItems.buttons.push({
        name,
        disabled: node.disabled === true,
      });
    }

    if (node.role === "link" && name.length > 0) {
      pageItems.links.push({
        name,
        href: typeof node.url === "string" ? node.url : null,
      });
    }

    if (node.role === "img") {
      pageItems.images.push({ name });
    }

    collectPageItems(node.children, pageItems);
  }
}

function shortenLinkAddress(
  linkAddress: string,
  baseAddress: string,
  pageOrigin: string,
): string {
  if (!URL.canParse(linkAddress, baseAddress)) {
    return linkAddress;
  }

  const fullAddress = new URL(linkAddress, baseAddress);

  // Letters outside English come as %-codes, which cost the AI several times more tokens than the letters
  if (fullAddress.origin === pageOrigin) {
    return toReadableAddress(
      `${fullAddress.pathname}${fullAddress.search}${fullAddress.hash}`,
    );
  }

  return toReadableAddress(fullAddress.href);
}

async function readFormElement(
  formElementLocator: Locator,
): Promise<FormElement | null> {
  try {
    const details = await formElementLocator.evaluate(
      (element): FormElementDetails => {
        const tagName = element.tagName.toLowerCase();

        if (tagName === "input") {
          const input = element as HTMLInputElement;

          return {
            tagName: "input",
            type: input.type,
            placeholder: input.placeholder || null,
            disabled: input.disabled,
          };
        }

        if (tagName === "textarea") {
          const textarea = element as HTMLTextAreaElement;

          return {
            tagName: "textarea",
            type: null,
            placeholder: textarea.placeholder || null,
            disabled: textarea.disabled,
          };
        }

        const select = element as HTMLSelectElement;

        return {
          tagName: "select",
          type: null,
          placeholder: null,
          disabled: select.disabled,
          options: Array.from(select.options).map((option) => ({
            text: option.textContent?.trim() ?? "",
            value: option.value,
          })),
        };
      },
      undefined,
      { timeout: FORM_ELEMENT_TIMEOUT_MS },
    );

    // Gives the same role and name that getByRole uses in fill_input and assert_visible
    const accessibilityNodes = await formElementLocator.ariaSnapshotJSON({
      timeout: FORM_ELEMENT_TIMEOUT_MS,
    });
    const accessibilityNode = Array.isArray(accessibilityNodes)
      ? accessibilityNodes[0]
      : undefined;

    let role: string | null = null;
    let name: string | null = null;

    if (isRecord(accessibilityNode)) {
      if (typeof accessibilityNode.role === "string") {
        role = accessibilityNode.role;
      }

      if (
        typeof accessibilityNode.name === "string" &&
        accessibilityNode.name.length > 0
      ) {
        name = accessibilityNode.name;
      }
    }

    return { ...details, role, name };
  } catch {
    return null;
  }
}

const inspectPageParameters = z.strictObject({});

export const inspectPageTool: Tool<
  z.infer<typeof inspectPageParameters>,
  InspectPageResult
> = {
  name: "inspect_page",
  description:
    "Inspect the current webpage and retrieve its URL, title, headings, buttons, links, images, and form elements. Heading, button, link and image names are the names to use with click_element and assert_visible. Form element roles and names are the ones to use with fill_input, set_checked, select_option and assert_visible. An image with an empty name has no alt text, and a form element with no name has no label. Hidden headings, buttons, links, images and form elements are not listed.",
  parameters: inspectPageParameters,

  execute: async (_args, context) => {
    const { page } = context;

    const url = page.url();
    const title = await page.title();

    const pageItems: PageItems = {
      headings: [],
      buttons: [],
      links: [],
      images: [],
    };

    // A page that is not HTML, such as an SVG file, has no body and the snapshot would wait 30 seconds for one
    const hasBody = (await page.locator("body").count()) > 0;

    if (hasBody) {
      // Gives the same names that getByRole uses in click_element and assert_visible
      const accessibilityTree = await page.ariaSnapshotJSON();

      collectPageItems(accessibilityTree, pageItems);
    }

    const totalLinks = await page.locator("a").count();
    const baseAddress = await page.evaluate(() => document.baseURI);
    const pageOrigin = new URL(url).origin;

    const links = pageItems.links.slice(0, MAX_LINKS).map((link) => ({
      name: link.name,
      href:
        link.href === null
          ? null
          : shortenLinkAddress(link.href, baseAddress, pageOrigin),
    }));

    const formElementLocators = await page
      .locator("input:visible, textarea:visible, select:visible")
      .all();
    const formElements: FormElement[] = [];

    for (const formElementLocator of formElementLocators.slice(
      0,
      MAX_FORM_ELEMENTS,
    )) {
      const formElement = await readFormElement(formElementLocator);

      if (formElement !== null) {
        formElements.push(formElement);
      }
    }

    return {
      success: true,
      data: {
        url: toReadableAddress(url),
        title,
        headings: pageItems.headings,
        buttons: pageItems.buttons,
        links,
        images: pageItems.images.slice(0, MAX_IMAGES),
        metadata: {
          totalLinks,
          collectedLinks: links.length,
          truncated: pageItems.links.length > links.length,
        },
        formElements,
      },
      error: null,
    };
  },
};
