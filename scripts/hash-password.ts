import bcrypt from "bcryptjs"

const password = process.argv[2]

if (!password) {
  console.error("Usage: pnpm admin:hash-password '<password>'")
  process.exit(1)
}

const hash = await bcrypt.hash(password, 12)
const escapedHash = hash.replaceAll("$", "\\$")

console.log("Add this line to your .env file:")
console.log(`ADMIN_PASSWORD_HASH="${escapedHash}"`)
