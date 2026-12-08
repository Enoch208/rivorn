import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const noComments = {
  meta: { type: "suggestion", messages: { comment: "Code carries no comments; use names and types." } },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({ loc: comment.loc, messageId: "comment" });
        }
      },
    };
  },
};

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      ".reference/**",
      ".phoenix-programs/**",
      "**/next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
      "apps/sandbox/probes/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    plugins: { rivorn: { rules: { "no-comments": noComments } } },
    rules: {
      "rivorn/no-comments": "error",
      "no-console": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "max-lines": ["warn", { max: 230, skipBlankLines: true }],
    },
  },
);
