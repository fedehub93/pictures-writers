import { Link } from "@tiptap/extension-link";
import { ReactMarkViewRenderer } from "@tiptap/react";

import { LinkButton } from "./ui/LinkButton";

export const CustomLink = Link.extend({
  parseHTML() {
    return [
      {
        tag: "a[href]",
        getAttrs: (element) => {
          let href = element.getAttribute("href") ?? "";
          const origin =
            typeof window === "undefined" ? "" : window.location.origin;

          // An internal link pasted from this site is stored as a path, so it
          // keeps working when the Installation is served on another domain.
          // Compare parsed origins so `example.com.evil.com` is not mistaken
          // for this site.
          if (origin) {
            try {
              const url = new URL(href);

              if (url.origin === origin) {
                href = `${url.pathname}${url.search}${url.hash}`;
                element.setAttribute("href", href);
              }
            } catch {
              // A relative link has no origin to strip.
            }
          }

          const relAttr = element.getAttribute("rel") ?? "";
          const relValues = relAttr.split(/\s+/);
          const nofollow = relValues.includes("nofollow");

          return {
            href,
            nofollow,
          };
        },
      },
    ];
  },

  addAttributes() {
    return {
      ...this.parent?.(),
      nofollow: {
        default: true,
        renderHTML: (attributes) => {
          if (attributes.nofollow) {
            // Aggiungi anche noopener noreferrer se vuoi
            return { rel: "nofollow noopener noreferrer" };
          }
          return {};
        },
      },
    };
  },

  addMarkView() {
    return ReactMarkViewRenderer(LinkButton);
  },
});
