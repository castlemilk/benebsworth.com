import type { Options } from 'rehype-pretty-code'

// The default GitHub Dark comment colour has 3:1 contrast on #24292e.
// Keep the syntax palette and make comments readable in small code blocks.
export const codeHighlight: Options = {
  theme: 'github-dark',
  transformers: [
    {
      name: 'readable-comments',
      preprocess(_code, options) {
        options.colorReplacements = { '#6a737d': '#9da9b7' }
      },
    },
  ],
}
