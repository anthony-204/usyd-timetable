import type { Plugin } from 'vite';

// Render share metadata at build time so crawlers do not need to run the planner.
export function pages(origin: string): Plugin {
  const planner = 'Weekline · USYD timetable planner';
  const description = 'A timetable planner for University of Sydney students.';
  return {
    name: 'weekline-pages',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (!index || index.type !== 'asset') throw Error('Missing planner page');
        const html = String(index.source);
        function page(path: string) {
          if (!origin) return html;
          const url = new URL(path, origin).href;
          return html
            .replaceAll('content="/social.png"', 'content="' + origin + '/social.png"')
            .replace(
              '</head>',
              '  <link rel="canonical" href="' +
                url +
                '" />\n    <meta property="og:url" content="' +
                url +
                '" />\n  </head>',
            );
        }
        index.source = page('/');
        this.emitFile({
          type: 'asset',
          fileName: 'about.html',
          source: page('/about')
            .replaceAll(planner, 'About ' + planner)
            .replaceAll(description, 'How Weekline checks clashes, schedules classes and saves your timetable.'),
        });
        if (origin) {
          this.emitFile({
            type: 'asset',
            fileName: 'sitemap.xml',
            source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc></url>
  <url><loc>${origin}/about</loc></url>
</urlset>\n`,
          });
        }
      },
    },
  };
}
