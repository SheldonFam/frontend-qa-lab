import { z } from "zod";

import type { Tool } from "../types/tool.types.js";
import { isRecord } from "../utils/is-record.js";

const MAX_LINKS = 50;
const MAX_IMAGES = 50;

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
  formElements: {
    tagName: "input" | "textarea" | "select";
    type: string | null;
    name: string | null;
    placeholder: string | null;
    disabled: boolean;
    options?: {
      text: string;
      value: string;
    }[];
  }[];
};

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

  if (fullAddress.origin === pageOrigin) {
    return `${fullAddress.pathname}${fullAddress.search}${fullAddress.hash}`;
  }

  return fullAddress.href;
}

const inspectPageParameters = z.strictObject({});

export const inspectPageTool: Tool<
  z.infer<typeof inspectPageParameters>,
  InspectPageResult
> = {
  name: "inspect_page",
  description:
    "Inspect the current webpage and retrieve its URL, title, headings, buttons, links, images, and form elements. Heading, button, link and image names are the names to use with click_element and assert_visible. An image with an empty name has no alt text. Hidden headings, buttons, links and images are not listed.",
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

    const formElements = await page
      .locator("input:visible, textarea:visible, select:visible")
      .evaluateAll((elements) =>
        elements.map((element) => {
          const tagName = element.tagName.toLowerCase();

          if (tagName === "input") {
            const input = element as HTMLInputElement;

            return {
              tagName: "input" as const,
              type: input.type,
              name: input.name || null,
              placeholder: input.placeholder || null,
              disabled: input.disabled,
            };
          }

          if (tagName === "textarea") {
            const textarea = element as HTMLTextAreaElement;

            return {
              tagName: "textarea" as const,
              type: null,
              name: textarea.name || null,
              placeholder: textarea.placeholder || null,
              disabled: textarea.disabled,
            };
          }

          const select = element as HTMLSelectElement;

          return {
            tagName: "select" as const,
            type: null,
            name: select.name || null,
            placeholder: null,
            disabled: select.disabled,
            options: Array.from(select.options).map((option) => ({
              text: option.textContent?.trim() ?? "",
              value: option.value,
            })),
          };
        }),
      );

    return {
      success: true,
      data: {
        url,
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
