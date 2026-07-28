import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("composes the editor from five independent workspace components",()=>{
  const root=resolve("src/components/document");
  const editor=readFileSync(resolve(root,"document-editor.tsx"),"utf8");
  for(const file of ["customer-section","product-section","terms-section","document-preview","workspace-toolbar"]){
    expect(editor).toContain(`from "./${file}"`);
    expect(readFileSync(resolve(root,`${file}.tsx`),"utf8")).not.toContain("workspace-sections");
  }
  expect(existsSync(resolve(root,"workspace-sections.tsx"))).toBe(false);
  expect(editor).not.toContain("false&&");
  expect(editor).not.toContain("<aside className=\"preview\"");
});
