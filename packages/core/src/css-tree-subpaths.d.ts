declare module 'css-tree/parser' {
  import type { parse as parseFn } from 'css-tree';
  const parse: typeof parseFn;
  export default parse;
}

declare module 'css-tree/walker' {
  import type { walk as walkFn } from 'css-tree';
  const walk: typeof walkFn;
  export default walk;
}

declare module 'css-tree/generator' {
  import type { generate as generateFn } from 'css-tree';
  const generate: typeof generateFn;
  export default generate;
}
