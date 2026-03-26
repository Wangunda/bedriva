const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const ts = require('typescript');

const projectRoot = path.resolve(__dirname, '..');
const configPath = path.join(projectRoot, 'tsconfig.tests.json');
const outDir = path.join(projectRoot, '.test-dist');

function exitWithDiagnostics(diagnostics) {
  const host = {
    getCanonicalFileName: (fileName) => fileName,
    getCurrentDirectory: () => projectRoot,
    getNewLine: () => '\n',
  };

  const output = ts.formatDiagnosticsWithColorAndContext(diagnostics, host);
  console.error(output);
  process.exit(1);
}

const configFile = ts.readConfigFile(configPath, ts.sys.readFile);

if (configFile.error) {
  exitWithDiagnostics([configFile.error]);
}

const parsedConfig = ts.parseJsonConfigFileContent(
  configFile.config,
  ts.sys,
  projectRoot,
  undefined,
  configPath
);

if (parsedConfig.errors.length > 0) {
  exitWithDiagnostics(parsedConfig.errors);
}

fs.rmSync(outDir, { recursive: true, force: true });

const program = ts.createProgram({
  rootNames: parsedConfig.fileNames,
  options: parsedConfig.options,
});

const emitResult = program.emit();
const diagnostics = ts.getPreEmitDiagnostics(program).concat(emitResult.diagnostics);

if (diagnostics.length > 0) {
  exitWithDiagnostics(diagnostics);
}

const testFiles = [
  path.join('.test-dist', 'tests', 'validation.test.js'),
  path.join('.test-dist', 'tests', 'screenState.test.js'),
];

const result = spawnSync(process.execPath, ['--test', ...testFiles], {
  cwd: projectRoot,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
