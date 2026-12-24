import Ajv from "ajv";
import { expect, it } from "vitest";
import { schemeVariants } from "@/registry/tokens/colors";
import schema from "../../../apps/www/public/schema.json";
import itemSchema from "../../../apps/www/public/schema/registry-item.json";
import { type Config, FLUID_RANGES, MOTION_SCHEMES } from "../src/utils/config";
import { fetchIndex, fetchItem, type RegistryItem } from "../src/utils/registry";
import { fileURLToPath } from "node:url";

const registry = fileURLToPath(new URL("../../../apps/www/public/r", import.meta.url));
const ajv = new Ajv();

it("describes legacy and current project settings", () => {
  const validate = ajv.compile(schema);
  const config: Config = {
    registry, framework: "unknown", rsc: false, css: "index.css", motion: "css",
    theme: { seed: "#6750A4", variant: "expressive", contrast: 0, font: { brand: "A", plain: "B" }, shape: "soft" },
    dirs: { components: "components", lib: "lib", tokens: "tokens", styles: "." },
    aliases: {},
  };
  expect(validate(config)).toBe(true);
  expect(validate({ ...config, rsc: "false" })).toBe(false);
  for (const motionScheme of ["fluid", "gooey"]) {
    expect(validate({ ...config, theme: { ...config.theme, motionScheme } }), motionScheme).toBe(false);
    expect(validate({ ...config, motion: "gsap", theme: { ...config.theme, motionScheme } }), motionScheme).toBe(true);
  }
  expect(schema.properties.theme.properties.variant.enum).toEqual(Object.keys(schemeVariants));
  expect(schema.properties.theme.properties.motionScheme.enum).toEqual(MOTION_SCHEMES);
  expect(validate({ ...config, theme: { ...config.theme, darkSelector: ".night", fluid: { wobble: 0.2 } } })).toBe(true);
  const { fluid } = schema.properties.theme.properties;
  expect(Object.fromEntries(Object.entries(fluid.properties).map(([name, { minimum, maximum }]) => [name, [minimum, maximum]]))).toEqual(FLUID_RANGES);
  expect(schema.required.sort()).toEqual(Object.keys(config).sort());
  expect(schema.properties.theme.required.sort()).toEqual(Object.keys(config.theme).sort());
});

it("validates every published registry item and its index metadata", async () => {
  const validate = ajv.compile<RegistryItem>(itemSchema);
  for (const entry of await fetchIndex(registry, ".")) {
    const item = await fetchItem(registry, entry.name, ".");
    expect(validate(item), entry.name).toBe(true);
    expect(item).toHaveProperty("$schema", itemSchema.$id);
    expect(entry).toMatchObject({ dependencies: item.dependencies, group: expect.any(String) });
    expect(validate({ ...item, files: [{ path: "bad" }] })).toBe(false);
  }
});
