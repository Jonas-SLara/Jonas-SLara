require("dotenv").config()

const url = process.env.MONGODB_URI

if (!url) {
  throw new Error("Defina MONGODB_URI no arquivo .env antes de executar migrations.")
}

module.exports = {
  mongodb: { url, options: {} },
  migrationsDir: "migrations",
  changelogCollectionName: "changelog",
  migrationFileExtension: ".cjs",
  useFileHash: false,
  moduleSystem: "commonjs"
}
