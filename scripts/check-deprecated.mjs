#!/usr/bin/env node
/**
 * CivitasRoll Pakistan — Strict Zero-Deprecated-API & Zero-Screen-Print AST Audit
 * Run with: node scripts/check-deprecated.mjs
 */
import path from "node:path";
import process from "node:process";
import ts from "typescript";

const configPath = ts.findConfigFile("./", ts.sys.fileExists, "tsconfig.json");
if (!configPath) {
  console.error("tsconfig.json not found.");
  process.exit(1);
}

const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, "./");
const program = ts.createProgram(parsed.fileNames, parsed.options);
const checker = program.getTypeChecker();

const srcDir = path.resolve("./src");
const deprecatedFindings = [];
const screenPrintFindings = [];

for (const sf of program.getSourceFiles()) {
  if (sf.isDeclarationFile || !sf.fileName.startsWith(srcDir)) continue;
  const rel = path.relative(process.cwd(), sf.fileName);

  function visit(node) {
    if (ts.isCallExpression(node)) {
      const exprText = node.expression.getText(sf);
      if (exprText === "window.print" || exprText === "globalThis.print") {
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        screenPrintFindings.push(`${rel}:${line + 1}:${character + 1} -> ${exprText}()`);
      }

      const sig = checker.getResolvedSignature(node);
      if (sig) {
        const dep = sig.getJsDocTags().find((t) => t.name === "deprecated");
        if (dep) {
          const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
          deprecatedFindings.push(`CALL ${rel}:${line + 1}:${character + 1} -> ${exprText}`);
        }
      }
    }

    if (ts.isTypeReferenceNode(node)) {
      const sym = checker.getSymbolAtLocation(node.typeName);
      if (sym && sym.getJsDocTags(checker).some((t) => t.name === "deprecated")) {
        const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        deprecatedFindings.push(`TYPE ${rel}:${line + 1}:${character + 1} -> ${node.typeName.getText(sf)}`);
      }
    }

    if (
      ts.isPropertyAccessExpression(node) &&
      !(ts.isCallExpression(node.parent) && node.parent.expression === node)
    ) {
      const sym = checker.getSymbolAtLocation(node.name);
      if (sym && sym.getJsDocTags(checker).some((t) => t.name === "deprecated")) {
        const { line, character } = sf.getLineAndCharacterOfPosition(node.name.getStart(sf));
        deprecatedFindings.push(`PROP ${rel}:${line + 1}:${character + 1} -> ${node.getText(sf)}`);
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);
}

console.log(`CivitasRoll AST Audit Complete:`);
console.log(`  • Deprecated calls/types/properties: ${deprecatedFindings.length}`);
console.log(`  • Forbidden window.print() calls:    ${screenPrintFindings.length}`);

for (const f of deprecatedFindings) console.error(`  [DEPRECATED] ${f}`);
for (const f of screenPrintFindings) console.error(`  [SCREEN-PRINT] ${f}`);

if (deprecatedFindings.length > 0 || screenPrintFindings.length > 0) {
  process.exit(1);
}
