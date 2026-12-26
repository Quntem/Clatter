const fs = require("node:fs")
const path = require("node:path")

const nextRoot = path.join(
  __dirname,
  "..",
  "apps",
  "web",
  "node_modules",
  "next",
  "dist"
)

function patchDirectory(directory) {
  if (!fs.existsSync(directory)) return

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      patchDirectory(file)
      continue
    }
    if (!entry.isFile() || !file.endsWith(".js")) continue

    const source = fs.readFileSync(file, "utf8")
    const patched = source.replace(
      /\b(rawHeaders|headers)\.hasOwnProperty\(/g,
      "Object.prototype.hasOwnProperty.call($1, "
    )
    if (patched !== source) fs.writeFileSync(file, patched)
  }
}

patchDirectory(nextRoot)
