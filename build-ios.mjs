import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = dirname(fileURLToPath(import.meta.url))
const webDirectory = resolve(projectRoot, "www")
const sourceHtml = await readFile(resolve(projectRoot, "index.html"), "utf8")
const appHtml = sourceHtml.replace(/\s*<script defer src="\/_vercel\/insights\/script\.js"><\/script>/, "")

await mkdir(webDirectory, { recursive: true })
await writeFile(resolve(webDirectory, "index.html"), appHtml)
await copyFile(resolve(projectRoot, "core.js"), resolve(webDirectory, "core.js"))
console.log("Prepared Ritmo web assets for the iOS app.")
