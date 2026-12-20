import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// No criterion ID: this checks a deployment requirement in docs/engineering.md.
const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

test("Netlify sends the same security headers as nginx", () => {
  const netlify = read("netlify.toml");
  // Caching differs by path, and is checked below.
  const headers = [...read("nginx.conf").matchAll(/add_header (\S+) "([^"]*)"/g)];

  expect(headers.map(([, name]) => name)).toContain("Content-Security-Policy");
  for (const [, name, value] of headers) expect(netlify).toContain(`${name} = "${value}"`);
});

test("Netlify builds the app, caches its assets and serves it at every address", () => {
  const netlify = read("netlify.toml");

  expect(netlify).toContain('command = "npm run build"');
  expect(netlify).toContain('publish = "dist"');
  expect(netlify).toContain('Cache-Control = "public, max-age=31536000, immutable"');
  expect(netlify).toMatch(/from = "\/\*"\s+to = "\/index\.html"\s+status = 200/);
});
