import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
let js = (
  await build({
    entryPoints: ["app.js"],
    loader: { ".jpg": "dataurl" },
    write: false,
    bundle: true,
    minify: true,
    legalComments: "inline",
  })
).outputFiles[0].text;
let licenses = ["world-atlas", "topojson-client"]
  .map((x) => read("node_modules/" + x + "/LICENSE", "utf8"))
  .join("\n");
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/index.html",
  read("template.html", "utf8") +
    "\n<!--" +
    licenses +
    "-->\n<script>" +
    js +
    "</script></body></html>",
);
