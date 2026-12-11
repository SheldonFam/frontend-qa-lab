import { z } from "zod";

import type { Tool } from "../types/tool.types.js";
import { addSavedItem, shortenText } from "../../../utils/saved-items.js";

const assertImagesLoadedParameters = z.strictObject({});

type AssertImagesLoadedResult = {
  passed: boolean;
  reason: "ALL_IMAGES_LOADED" | "BROKEN_IMAGES_FOUND" | "NO_IMAGES_TO_CHECK";
  checkedImages: number;
  brokenImages: string[];
  imagesStillLoading: number;
};

export const assertImagesLoadedTool: Tool<
  z.infer<typeof assertImagesLoadedParameters>,
  AssertImagesLoadedResult
> = {
  name: "assert_images_loaded",
  description:
    "Check that every image on the page has loaded. It fails and lists the address of each broken image. Images that are still loading, such as lazy images below the screen, are counted but not treated as broken.",
  parameters: assertImagesLoadedParameters,

  execute: async (_args, { page }) => {
    const images = await page.locator("img").evaluateAll((elements) =>
      elements.flatMap((element) => {
        if (!(element instanceof HTMLImageElement)) {
          return [];
        }

        return [
          {
            address: element.currentSrc,
            complete: element.complete,
            naturalWidth: element.naturalWidth,
          },
        ];
      }),
    );

    const brokenImages: string[] = [];
    let checkedImages = 0;
    let imagesStillLoading = 0;

    for (const image of images) {
      if (!image.complete) {
        imagesStillLoading += 1;
        continue;
      }

      // An image without an address was never requested, so it cannot have failed to load
      if (image.address.length === 0) {
        continue;
      }

      checkedImages += 1;

      // The browser reports a width of 0 when a requested image could not be loaded or read
      if (image.naturalWidth === 0) {
        addSavedItem(brokenImages, shortenText(image.address));
      }
    }

    let reason: AssertImagesLoadedResult["reason"] = "ALL_IMAGES_LOADED";

    if (brokenImages.length > 0) {
      reason = "BROKEN_IMAGES_FOUND";
    } else if (checkedImages === 0) {
      reason = "NO_IMAGES_TO_CHECK";
    }

    return {
      success: true,
      data: {
        passed: brokenImages.length === 0,
        reason,
        checkedImages,
        brokenImages,
        imagesStillLoading,
      },
      error: null,
    };
  },
};
