import { HtmlBasePlugin } from "@11ty/eleventy";

export default function (eleventyConfig) {
  // Rewrites absolute links ("/projects/") when the site lives in a sub-path
  // (e.g. carlesora.github.io/carlesora.com/ before the custom domain is set).
  eleventyConfig.addPlugin(HtmlBasePlugin);

  // House style: en dash (–) instead of em dash (—) everywhere, including text that comes from ORCID
  eleventyConfig.addTransform("en-dash", function (content) {
    return (this.page.outputPath || "").endsWith(".html") ? content.replaceAll("—", "–") : content;
  });

  // Links to other websites (publications, projects, profiles…) open in a new tab.
  // Applies to every page, including links written in Markdown; links inside the site are left alone.
  const ownSite = /^https?:\/\/(www\.)?(carlesora\.com|carlesora\.github\.io)(\/|$)/i;
  eleventyConfig.addTransform("external-links", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    return content.replace(/<a\s[^>]*>/gi, (tag) => {
      const href = (tag.match(/\shref="([^"]*)"/i) || [])[1] || "";
      if (!/^https?:\/\//i.test(href) || ownSite.test(href) || /\starget=/i.test(tag)) return tag;
      const rel = /\srel="/i.test(tag) ? "" : ' rel="noopener"';
      return tag.replace(/>$/, ` target="_blank"${rel}>`);
    });
  });

  // Files copied as-is
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/img");
  eleventyConfig.addPassthroughCopy("src/favicon.ico");

  // ---------- Collections ----------
  // Projects: newest first (by "year" in each project's front matter)
  eleventyConfig.addCollection("projects", (api) =>
    api.getFilteredByGlob("src/projects/*.md").sort((a, b) => (b.data.year || 0) - (a.data.year || 0))
  );
  // News: newest first (by "date")
  eleventyConfig.addCollection("news", (api) =>
    api.getFilteredByGlob("src/news/*.md").sort((a, b) => b.date - a.date)
  );

  // ---------- Filters ----------
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  eleventyConfig.addFilter("monthYear", (d) => `${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`);
  eleventyConfig.addFilter("isoDate", (d) => d.toISOString().slice(0, 10));
  eleventyConfig.addFilter("limit", (arr, n) => (arr || []).slice(0, n));

  // Publications grouped by year, newest year first → [{year, items}]
  eleventyConfig.addFilter("byYear", (pubs) => {
    const groups = new Map();
    for (const p of pubs) {
      if (!groups.has(p.year)) groups.set(p.year, []);
      groups.get(p.year).push(p);
    }
    return [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([year, items]) => ({ year, items }));
  });
  // Unique values of a key, keeping first-seen order (used for filter buttons)
  eleventyConfig.addFilter("countType", (arr, t) => (arr || []).filter((x) => x.type === t).length);
  eleventyConfig.addFilter("uniq", (arr, key) => [...new Set((arr || []).map((x) => (key ? x[key] : x)))]);

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    pathPrefix: process.env.PATH_PREFIX || "/",
  };
}
