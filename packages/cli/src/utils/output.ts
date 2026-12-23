export function jsonMode() {
  return process.argv.slice(2).includes("--json");
}

export function result(data: unknown) {
  if (jsonMode()) process.stdout.write(JSON.stringify(data) + "\n");
}
